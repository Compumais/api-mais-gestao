import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { v4 as uuidv4 } from "uuid";
import {
	ApiError,
	atualizarFechamentoCaixaRemoto,
	baixaEstoqueVenda,
	buscarEmpresa,
	buscarEmpresaFiscal,
	buscarNfceConfig,
	buscarConfiguracaoPdvRemota,
	buscarPdvFiscal,
	buscarVendaPdvPorIdLocal,
	criarFechamentoCaixaRemoto,
	criarItemVendaPdv,
	criarVendaPdv,
	extrairNfceDaBaixa,
	isEmpresaAcessoNegado,
	isNaoAutorizado,
	listarAtalhosRemotos,
	listarBandeirasCartao,
	listarClientes,
	listarCredenciaisPdv,
	listarGrupos,
	listarGruposGourmet,
	listarProdutos,
	listarTiposDocumentoFinanceiro,
	listarUnidadesMedida,
	pingApi,
	STATUS_CAIXA_ABERTO,
	STATUS_CAIXA_FECHADO,
	substituirAtalhosRemotos,
	transmitirNfceContingencia,
	VENDA_LOCAL_PDV_HIBRIDO,
} from "../api/client";
import {
	execute,
	getConfig,
	isBancoIndisponivelError,
	setConfig,
} from "../db/database";
import {
	lancamentoUnico,
	normalizarLancamentos,
	normalizarMeioPagamento,
	pagamentosErpDosLancamentos,
	pagamentosNativosParaApi,
	totaisParaSync,
} from "../db/pagamento";
import {
	atualizarCaixaIdRemoto,
	atualizarNfceLocalCampos,
	atualizarNumeracaoNfce,
	atualizarVendaSync,
	calcularResumoTurno,
	contarOutboxPendentes,
	type ItemCarrinho,
	type LancamentoPagamento,
	listarNfceLocalParaConflitoNumeracao,
	marcarNfceTransmitida,
	marcarOutboxConcluido,
	marcarOutboxErro,
	marcarProdutosAusentesInativos,
	obterCaixaTurno,
	obterMaxNumeroNfceOcupado,
	obterNumeracaoNfce,
	obterSessao,
	obterVenda,
	operadorUltimoTurnoCaixa,
	reivindicarOutboxPendentes,
	salvarAtalhos,
	salvarSessao,
	desativarUsuariosAusentesDaEmpresa,
	upsertBandeirasCartao,
	upsertClientes,
	upsertGrupos,
	upsertGruposGourmet,
	upsertMeiosPagamento,
	upsertProdutos,
	upsertUsuariosCache,
} from "../db/repos";
import { calcularConferenciaCaixa } from "../db/resumo-turno-caixa";
import { persistirMeiosPagamentoNfceConfig } from "../fiscal/avaliar-emissao-nfce-venda";
import {
	avaliarEmissaoNfcePorPagamento,
	CHAVE_CONFIG_MEIOS_NFCE,
	parseMeiosPagamentoNfceConfig,
	resumoPagamentoParaNfce,
} from "../fiscal/meios-pagamento-nfce";
import {
	classificarConflitosNumeracao,
	resolverProximoNumeroMonotonico,
} from "../fiscal/numeracao-nfce";
import { sincronizarImagensProdutos } from "./imagens-produtos";
import { sincronizarImagensGruposGourmet } from "./imagens-grupos-gourmet";
import { invalidarSessaoExpirada } from "./sessao-expirada";
import { escolherAutorSync } from "./autor-sync";
import { temAuthNuvem, usaApiKeyDevice } from "./auth-nuvem";
import { atualizarCacheTerminaisPdv } from "./terminais-pdv";

export type DetalheCicloOutbox = {
	tipo: string;
	idvenda?: string;
	idremoto?: string;
	sucesso: boolean;
	mensagem: string;
};

export type ResultadoCicloOutbox = {
	processados: number;
	erros: number;
	totalVendas: number;
	vendasConfirmadas: number;
	restantes: number;
	primeiraFalha?: DetalheCicloOutbox;
	detalhes: DetalheCicloOutbox[];
	/** Por que o ciclo saiu sem processar itens (auth, autor, offline…). */
	motivoParada?: string;
};

let cicloEmAndamento: Promise<ResultadoCicloOutbox> | null = null;
const OUTBOX_WORKER_ID = uuidv4();

export function atrasoBackoffOutboxMs(tentativasAnteriores: number): number {
	return Math.min(15 * 60_000, 30_000 * 2 ** Math.max(0, tentativasAnteriores));
}

export function classificarErroOutbox(
	err: unknown,
): "transitorio" | "permanente" {
	if (err instanceof ApiError) {
		const status = err.status ?? 0;
		if (
			status === 0 ||
			status === 401 ||
			status === 403 ||
			status === 408 ||
			status === 409 ||
			status === 429 ||
			status >= 500
		) {
			return "transitorio";
		}
		if (status >= 400 && status < 500) return "permanente";
	}
	if (err instanceof SyntaxError || err instanceof TypeError)
		return "permanente";
	return "transitorio";
}

export function deveEmitirNfceNaBaixa(params: {
	emitirGlobal: boolean;
	statusNfceLocal?: string | null;
	pagamentoDeveEmitir: boolean;
}): boolean {
	const possuiNfceLocal = [
		"contingencia",
		"transmitida",
		"autorizada",
	].includes(params.statusNfceLocal ?? "");
	return params.emitirGlobal && !possuiNfceLocal && params.pagamentoDeveEmitir;
}

export async function sincronizarItensAntesDaBaixa<T>(
	itens: T[],
	sincronizarItem: (item: T) => Promise<void>,
	baixarVenda: () => Promise<void>,
): Promise<void> {
	for (const item of itens) {
		await sincronizarItem(item);
	}
	await baixarVenda();
}

export async function statusConexao(): Promise<{
	online: boolean;
	outboxPendentes: number;
}> {
	const online = await pingApi();
	return { online, outboxPendentes: await contarOutboxPendentes() };
}

export async function pullCatalogo(): Promise<{
	produtos: number;
	atalhos: number;
	grupos: number;
	gruposGourmet: number;
	clientes: number;
	bandeiras: number;
	meiosPagamento: number;
	usuarios: number;
	acessoNegado?: boolean;
}> {
	const sessao = await obterSessao();
	if (!sessao.idempresa || !(await temAuthNuvem())) {
		return {
			produtos: 0,
			atalhos: 0,
			grupos: 0,
			gruposGourmet: 0,
			clientes: 0,
			bandeiras: 0,
			meiosPagamento: 0,
			usuarios: 0,
		};
	}

	try {
		return await puxarCatalogoDaEmpresa(sessao.idempresa);
	} catch (err) {
		if (isEmpresaAcessoNegado(err)) {
			// Com API key, 403 de membership é bug de auth device — não desfaz o bind.
			if (!(await usaApiKeyDevice())) {
				await salvarSessao({
					idempresa: null,
					nomeempresa: null,
					modulogourmet: null,
				});
			}
			return {
				produtos: 0,
				atalhos: 0,
				grupos: 0,
				gruposGourmet: 0,
				clientes: 0,
				bandeiras: 0,
				meiosPagamento: 0,
				usuarios: 0,
				acessoNegado: true,
			};
		}
		if (isNaoAutorizado(err)) {
			await invalidarSessaoExpirada();
			throw new Error("Sessão expirada. Faça login novamente.");
		}
		throw err;
	}
}

async function puxarCatalogoDaEmpresa(idempresa: string): Promise<{
	produtos: number;
	atalhos: number;
	grupos: number;
	gruposGourmet: number;
	clientes: number;
	bandeiras: number;
	meiosPagamento: number;
	usuarios: number;
}> {
	let totalGrupos = 0;
	{
		let page = 1;
		for (;;) {
			const grupos = await listarGrupos({
				idempresa,
				page,
				limit: 100,
			});
			if (!grupos.length) {
				break;
			}
			await upsertGrupos(grupos);
			totalGrupos += grupos.length;
			if (grupos.length < 100 || page >= 10_000) {
				break;
			}
			page += 1;
		}
	}

	let totalGruposGourmet = 0;
	{
		let page = 1;
		for (;;) {
			const grupos = await listarGruposGourmet({
				idempresa,
				page,
				limit: 100,
			});
			if (!grupos.length) {
				break;
			}
			await upsertGruposGourmet(
				await sincronizarImagensGruposGourmet(grupos),
			);
			totalGruposGourmet += grupos.length;
			if (grupos.length < 100 || page >= 10_000) {
				break;
			}
			page += 1;
		}
	}

	const unidades = await listarUnidadesMedida(idempresa).catch(
		() =>
			[] as Array<{ id: string; codigo: string | null; nome: string | null }>,
	);
	const mapaUnidades = new Map(unidades.map((u) => [u.id, u] as const));

	let page = 1;
	let total = 0;
	const idsSincronizados: string[] = [];
	const LIMITE_PAGINA = 100;
	const LIMITE_PAGINAS = 10_000;
	for (;;) {
		const lote = await listarProdutos({
			idempresa,
			page,
			limit: LIMITE_PAGINA,
		});
		const produtos = lote.produtos;
		if (!produtos.length) {
			break;
		}
		const produtosNormalizados = produtos.map((p) => {
			const atual = p.unidademedida?.trim();
			if (atual) return p;
			const unidade = p.idunidademedida
				? mapaUnidades.get(p.idunidademedida)
				: undefined;
			const sigla = unidade?.codigo?.trim() || unidade?.nome?.trim() || null;
			return { ...p, unidademedida: sigla };
		});
		await upsertProdutos(await sincronizarImagensProdutos(produtosNormalizados));
		for (const p of produtos) {
			idsSincronizados.push(p.id);
		}
		total += produtos.length;
		const totalPages = lote.paginacao.totalPages;
		if (
			produtos.length < LIMITE_PAGINA ||
			(totalPages > 0 && page >= totalPages) ||
			page >= LIMITE_PAGINAS
		) {
			break;
		}
		page += 1;
	}

	if (idsSincronizados.length) {
		await marcarProdutosAusentesInativos(idsSincronizados);
	}

	const ids = await listarAtalhosRemotos(idempresa);
	if (ids.length) {
		await salvarAtalhos(ids);
	}

	let totalClientes = 0;
	try {
		let page = 1;
		for (;;) {
			const clientes = await listarClientes({
				idempresa,
				page,
				limit: 100,
			});
			if (!clientes.length) {
				break;
			}
			await upsertClientes(clientes);
			totalClientes += clientes.length;
			if (clientes.length < 100 || page >= 10_000) {
				break;
			}
			page += 1;
		}
	} catch {
		// catálogo de clientes opcional no pull
	}

	let totalBandeiras = 0;
	try {
		let page = 1;
		for (;;) {
			const bandeiras = await listarBandeirasCartao({
				idempresa,
				page,
				limit: 100,
			});
			if (!bandeiras.length) {
				break;
			}
			await upsertBandeirasCartao(bandeiras);
			totalBandeiras += bandeiras.length;
			if (bandeiras.length < 100 || page > 20) {
				break;
			}
			page += 1;
		}
	} catch {
		// cadastro de bandeiras opcional no pull
	}

	let totalMeios = 0;
	try {
		let page = 1;
		for (;;) {
			const meios = await listarTiposDocumentoFinanceiro({
				idempresa,
				page,
				limit: 100,
			});
			if (!meios.length) {
				break;
			}
			await upsertMeiosPagamento(meios);
			totalMeios += meios.length;
			if (meios.length < 100 || page > 20) {
				break;
			}
			page += 1;
		}
	} catch {
		// formas ERP opcionais no pull
	}

	try {
		const fiscal = await sincronizarFiscalPdv();
		const cfg = await buscarNfceConfig(idempresa);
		await persistirMeiosPagamentoNfceConfig(cfg.meiospagamentonfce);
		if (!fiscal.ok) {
			const ambiente = Number(cfg.ambiente ?? 2);
			const cscId = ambiente === 1 ? cfg.idcsc_producao : cfg.idcsc_homologacao;
			const cscToken =
				ambiente === 1 ? cfg.csctoken_producao : cfg.csctoken_homologacao;
			let cnpj = cfg.cnpj ?? null;
			let uf: string | null = null;
			try {
				const empresa = await buscarEmpresa(idempresa);
				cnpj = empresa.cnpj ?? cnpj;
				uf = empresa.uf ?? null;
			} catch {
				// empresa opcional
			}
			await atualizarNumeracaoNfce({
				csc_id: cscId ?? null,
				csc_token: cscToken ?? null,
				ambiente,
				cnpj,
				uf,
			});
			await cachearEmitenteDanfce(idempresa, cnpj, uf);
		}
	} catch {
		// config NFC-e opcional no pull
	}

	try {
		await atualizarCacheTerminaisPdv();
	} catch {
		// cadastro de terminais opcional no pull
	}

	let totalUsuarios = 0;
	try {
		const sessao = await obterSessao();
		const empresaSync = {
			id: idempresa,
			nome: sessao.nomeempresa?.trim() || idempresa,
		};
		const credenciais = await listarCredenciaisPdv(idempresa);
		await upsertUsuariosCache(
			credenciais.map((u) => ({
				id: u.id,
				email: u.email,
				nome: u.nome,
				passwordHash: u.passwordHash,
				limparHash: !u.passwordHash,
				perfil: u.perfil,
				ativo: u.ativo,
				empresa: empresaSync,
			})),
		);
		await desativarUsuariosAusentesDaEmpresa(
			idempresa,
			credenciais.map((u) => u.id),
		);
		totalUsuarios = credenciais.length;
	} catch {
		// sync de usuários/credenciais opcional no pull
	}

	await execute(
		`INSERT INTO sync_meta (chave, valor, atualizadoem) VALUES ('ultimo_pull', $1, $2)
		 ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor, atualizadoem = excluded.atualizadoem`,
		[String(total), new Date().toISOString()],
	);

	return {
		produtos: total,
		atalhos: ids.length,
		grupos: totalGrupos,
		gruposGourmet: totalGruposGourmet,
		clientes: totalClientes,
		bandeiras: totalBandeiras,
		meiosPagamento: totalMeios,
		usuarios: totalUsuarios,
	};
}

async function gravarCertificadoPfx(
	pfxBase64: string,
	senha: string,
): Promise<void> {
	const dir = join(app.getPath("userData"), "certificados");
	await mkdir(dir, { recursive: true });
	const caminho = join(dir, "nfce.pfx");
	await writeFile(caminho, Buffer.from(pfxBase64, "base64"));
	await setConfig("certificado_path", caminho);
	await setConfig("certificado_senha", senha);
}

async function cachearEmitenteDanfce(
	idempresa: string,
	cnpj?: string | null,
	uf?: string | null,
): Promise<void> {
	const { CHAVE_EMITENTE_DANFCE } = await import("../impressora/danfce");
	let nome = "";
	let ie: string | undefined;
	let logradouro: string | undefined;
	let numero: string | undefined;
	let complemento: string | undefined;
	let bairro: string | undefined;
	let municipio: string | undefined;
	let codigoMunicipio: string | undefined;
	let cep: string | undefined;
	let timezone: string | undefined;
	let fone: string | undefined;
	let crt: number | undefined;
	let cnpjFinal = cnpj ?? undefined;
	let ufFinal = uf ?? undefined;
	try {
		const fiscal = await buscarEmpresaFiscal(idempresa);
		nome = (fiscal.razaosocial || fiscal.nomefantasia || "").trim();
		ie = fiscal.inscricaoestadual ?? undefined;
		logradouro = fiscal.logradouro ?? undefined;
		numero = fiscal.numero ?? undefined;
		complemento = fiscal.complemento ?? undefined;
		bairro = fiscal.bairro ?? undefined;
		municipio = fiscal.municipio ?? undefined;
		codigoMunicipio =
			fiscal.codigomunicipio == null
				? undefined
				: String(fiscal.codigomunicipio);
		cep = fiscal.cep ?? undefined;
		timezone = fiscal.timezone ?? undefined;
		ufFinal = fiscal.uf ?? ufFinal;
		fone = fiscal.telefone ?? undefined;
		if (fiscal.crt != null && Number.isFinite(fiscal.crt)) {
			crt = fiscal.crt;
		}
	} catch {
		// cadastro fiscal opcional
	}
	try {
		const empresa = await buscarEmpresa(idempresa);
		nome = nome || (empresa.nome ?? empresa.razaosocial ?? "");
		cnpjFinal = cnpjFinal || empresa.cnpj || undefined;
		ufFinal = ufFinal || empresa.uf || undefined;
		fone = fone || empresa.telefone || undefined;
		logradouro = logradouro || empresa.endereco || undefined;
		numero = numero || empresa.numero || undefined;
		bairro = bairro || empresa.bairro || undefined;
	} catch {
		// empresa opcional
	}
	await setConfig(
		CHAVE_EMITENTE_DANFCE,
		JSON.stringify({
			nome,
			cnpj: cnpjFinal ?? "",
			ie,
			logradouro,
			numero,
			complemento,
			bairro,
			municipio,
			codigoMunicipio,
			cep,
			timezone,
			uf: ufFinal,
			fone,
			crt,
		}),
	);
}

export async function sincronizarFiscalPdv(): Promise<{
	ok: boolean;
	erro?: string;
}> {
	const sessao = await obterSessao();
	if (!sessao.idempresa || !(await temAuthNuvem())) {
		return { ok: false, erro: "Sessão inválida" };
	}

	const numeropdv = Math.max(1, Number(await getConfig("numeropdv", "1")) || 1);

	try {
		const fiscal = await buscarPdvFiscal(sessao.idempresa, numeropdv);
		const serie = Number(fiscal.serie);
		const serieEfetiva =
			Number.isFinite(serie) && serie > 0 ? serie : undefined;
		const atual = await obterNumeracaoNfce(fiscal.ambiente);
		const serieParaMax = serieEfetiva ?? atual.serie;
		const maxLocal = await obterMaxNumeroNfceOcupado(
			serieParaMax,
			fiscal.ambiente,
		);
		const proximo = resolverProximoNumeroMonotonico({
			remoto: Number(fiscal.numeroproximo),
			localAtual: atual.proximo_numero,
			maxNumeroUsadoLocal: maxLocal,
		});
		await atualizarNumeracaoNfce({
			...(serieEfetiva ? { serie: serieEfetiva } : {}),
			proximo_numero: proximo,
			csc_id: fiscal.csc_id,
			csc_token: fiscal.csc_token,
			ambiente: fiscal.ambiente,
			cnpj: fiscal.cnpj,
			uf: fiscal.uf,
		});

		if (fiscal.certificado?.pfxBase64) {
			await gravarCertificadoPfx(
				fiscal.certificado.pfxBase64,
				fiscal.certificado.senha,
			);
			await setConfig("certificado_apelido", fiscal.certificado.apelido);
			await setConfig(
				"certificado_validade",
				fiscal.certificado.validadefim ?? "",
			);
		} else {
			await setConfig("certificado_apelido", "");
			await setConfig("certificado_validade", "");
		}

		await marcarConflitosNumeracaoNfceLocal();
		await setConfig("fiscal_sync_erro", "");
		await setConfig("fiscal_ultima_sync", new Date().toISOString());
		await cachearEmitenteDanfce(sessao.idempresa, fiscal.cnpj, fiscal.uf);
		try {
			const cfg = await buscarNfceConfig(sessao.idempresa);
			await persistirMeiosPagamentoNfceConfig(cfg.meiospagamentonfce);
		} catch {
			// meios de pagamento NFC-e opcionais neste sync
		}
		try {
			const cfgPdv = await buscarConfiguracaoPdvRemota(sessao.idempresa);
			await setConfig(
				"destacar_ibs_cbs_danfce",
				cfgPdv.destacar_ibs_cbs_danfce === "0" ? "0" : "1",
			);
		} catch {
			// flag de cupom opcional neste sync; default local permanece ligado
		}
		return { ok: true };
	} catch (err) {
		const erro =
			err instanceof Error ? err.message : "Falha ao buscar dados fiscais";
		await setConfig("fiscal_sync_erro", erro);
		return { ok: false, erro };
	}
}

/** Marca NFC-e locais órfãs com o mesmo nNF de outra nota como conflito. */
export async function marcarConflitosNumeracaoNfceLocal(): Promise<number> {
	const registros = await listarNfceLocalParaConflitoNumeracao();
	const conflitos = classificarConflitosNumeracao(registros);
	let marcados = 0;
	for (const conflito of conflitos) {
		for (const id of conflito.idsOrfaos) {
			await atualizarNfceLocalCampos(id, { status: "conflito_numeracao" });
			const nfce = conflito.nfces.find((n) => n.id === id);
			if (nfce) {
				await atualizarVendaSync(nfce.idvenda, {
					nfce_status: "conflito_numeracao",
				});
			}
			marcados += 1;
		}
	}
	return marcados;
}

export function processarOutbox(): Promise<ResultadoCicloOutbox> {
	if (cicloEmAndamento) {
		return cicloEmAndamento;
	}
	cicloEmAndamento = executarCicloOutbox().finally(() => {
		cicloEmAndamento = null;
	});
	return cicloEmAndamento;
}

async function executarCicloOutbox(): Promise<ResultadoCicloOutbox> {
	let processados = 0;
	let erros = 0;
	let vendasConfirmadas = 0;
	let motivoParada: string | undefined;
	const detalhes: DetalheCicloOutbox[] = [];
	const totalVendas = await contarVendasCriarPendentes();

	try {
		const online = await pingApi();
		if (!online) {
			motivoParada =
				"Sem conexão com a retaguarda (ping falhou). Verifique a internet e a URL da API.";
			return montarResultado();
		}

		const sessao = await obterSessao();
		if (!sessao.idempresa) {
			motivoParada =
				"Empresa não vinculada neste PDV. Configure a conexão / API key antes de enviar.";
			return montarResultado();
		}
		if (!(await temAuthNuvem())) {
			motivoParada =
				"Sem autenticação na nuvem: faça login ou configure a API key do terminal (pdv_…).";
			return montarResultado();
		}

		await sincronizarFiscalPdv().catch(() => undefined);

		// Push de vendas/outbox exige um autor válido. Com API key do terminal,
		// não precisa de operador logado: usa o do último turno de caixa.
		const userid = await resolverAutorSync(sessao.userid);
		if (!userid) {
			motivoParada = (await usaApiKeyDevice())
				? "Não há operador para enviar as vendas: faça login ou abra/feche um caixa neste terminal para registrar o autor."
				: "Operador não logado. Faça login para enviar as vendas à retaguarda.";
			return montarResultado();
		}

		for (;;) {
			const [item] = await reivindicarOutboxPendentes(OUTBOX_WORKER_ID, 1);
			if (!item) break;
			try {
				const payload = JSON.parse(item.payload) as Record<string, unknown>;
				if (item.tipo === "criar_venda") {
					const confirmacao = await syncCriarVenda(
						payload,
						sessao.idempresa,
						userid,
					);
					vendasConfirmadas += 1;
					detalhes.push({
						tipo: item.tipo,
						idvenda: confirmacao.idvendalocal,
						idremoto: confirmacao.idremoto,
						sucesso: true,
						mensagem: "Venda confirmada pela retaguarda",
					});
				} else if (item.tipo === "transmitir_nfce_contingencia") {
					await syncTransmitirContingencia(payload, sessao.idempresa);
				} else if (item.tipo === "atalhos_pdv") {
					const ids = Array.isArray(payload.idsProdutos)
						? payload.idsProdutos.map((id) => String(id))
						: [];
					await substituirAtalhosRemotos(sessao.idempresa, ids);
				} else if (item.tipo === "abrir_caixa") {
					await syncAbrirCaixa(payload);
				} else if (item.tipo === "fechamento_caixa") {
					await syncFecharCaixa(payload, sessao.idempresa, userid);
				} else if (item.tipo === "conta_mesa") {
					// Espelhamento remoto best-effort; marcado concluído para não travar a fila
				}
				await marcarOutboxConcluido(item.id, OUTBOX_WORKER_ID);
				processados += 1;
			} catch (err) {
				erros += 1;
				const sessaoExpirada = isNaoAutorizado(err);
				const classificacao = classificarErroOutbox(err);
				const detalhe: DetalheCicloOutbox = {
					tipo: item.tipo,
					idvenda:
						typeof JSON.parse(item.payload).idlocal === "string"
							? JSON.parse(item.payload).idlocal
							: typeof JSON.parse(item.payload).idvenda === "string"
								? JSON.parse(item.payload).idvenda
								: undefined,
					sucesso: false,
					mensagem: err instanceof Error ? err.message : "Erro desconhecido",
				};
				detalhes.push(detalhe);
				await marcarOutboxErro(
					item.id,
					err instanceof Error ? err.message : "Erro desconhecido",
					{
						classificacao,
						workerId: OUTBOX_WORKER_ID,
						// 401: sem backoff — retenta assim que houver login novo.
						proximaTentativa:
							sessaoExpirada
								? null
								: classificacao === "transitorio"
									? new Date(
											Date.now() + atrasoBackoffOutboxMs(item.tentativas),
										).toISOString()
									: null,
					},
				);
				if (sessaoExpirada) {
					motivoParada =
						"Sessão expirada na retaguarda. Faça login novamente (ou valide a API key).";
					await invalidarSessaoExpirada();
					break;
				}
				// Venda não confirmada é uma barreira FIFO: não permite que
				// dependências fiscais nem vendas posteriores avancem neste ciclo.
				if (item.tipo === "criar_venda") {
					motivoParada = `Fila parada na venda: ${detalhe.mensagem}`;
					break;
				}
			}
		}

		if (
			!motivoParada &&
			processados === 0 &&
			erros === 0 &&
			totalVendas > 0
		) {
			motivoParada =
				"Há vendas na fila, mas nenhum item pôde ser reivindicado agora (lease de outro worker ou backoff). Tente de novo em instantes.";
		} else if (
			!motivoParada &&
			processados === 0 &&
			erros === 0 &&
			totalVendas === 0
		) {
			const orfas = await contarVendasSyncPendentesSemOutbox();
			if (orfas > 0) {
				motivoParada = `${orfas} cupom(ns) com sync pendente sem item na fila (órfãos). Use “Enviar para retaguarda” para recriar a fila.`;
			}
		}
	} catch (err) {
		if (!isBancoIndisponivelError(err)) {
			throw err;
		}
		motivoParada = "Banco local indisponível durante o sync.";
	}

	return montarResultado();

	function montarResultado(): ResultadoCicloOutbox {
		const primeiraFalha = detalhes.find((detalhe) => !detalhe.sucesso);
		return {
			processados,
			erros,
			totalVendas,
			vendasConfirmadas,
			restantes: Math.max(0, totalVendas - vendasConfirmadas),
			...(primeiraFalha ? { primeiraFalha } : {}),
			...(motivoParada ? { motivoParada } : {}),
			detalhes,
		};
	}
}

async function contarVendasSyncPendentesSemOutbox(): Promise<number> {
	const { queryOne } = await import("../db/database");
	const row = await queryOne<{ total: number }>(
		`SELECT COUNT(*)::int AS total
		 FROM venda v
		 WHERE v.sync_status = 'pendente'
		   AND v.idremoto IS NULL
		   AND NOT EXISTS (
			 SELECT 1 FROM outbox o
			 WHERE o.tipo = 'criar_venda'
			   AND o.status IN ('pendente', 'processando')
			   AND o.payload LIKE '%' || v.id || '%'
		   )`,
	);
	return row?.total ?? 0;
}

async function contarVendasCriarPendentes(): Promise<number> {
	const { queryOne } = await import("../db/database");
	const row = await queryOne<{ total: number }>(
		`SELECT COUNT(*)::int AS total
		 FROM outbox
		 WHERE tipo = 'criar_venda' AND status IN ('pendente', 'processando')`,
	);
	return row?.total ?? 0;
}

function moneyApi(valor: unknown): string {
	const n = Number(valor ?? 0);
	return (Number.isFinite(n) ? n : 0).toFixed(2);
}

async function garantirCaixaRemoto(
	payload: Record<string, unknown>,
	idempresa: string,
	userid: string,
): Promise<string> {
	const idlocal = String(payload.idlocal ?? "");
	const local = idlocal ? await obterCaixaTurno(idlocal) : null;
	if (local?.idremoto) {
		return local.idremoto;
	}

	const idusuario = String(payload.idusuario ?? local?.idusuario ?? userid);
	const idremoto = await criarFechamentoCaixaRemoto({
		idempresa: String(payload.idempresa ?? local?.idempresa ?? idempresa),
		pdv: Number(payload.numeropdv ?? local?.numeropdv ?? 1),
		idusuario,
		idusuariosuprimento: idusuario,
		suprimentoinicial: moneyApi(
			payload.valorabertura ?? local?.valorabertura ?? 0,
		),
		status: STATUS_CAIXA_ABERTO,
		local: 1,
		datahora: String(
			payload.abertoem ?? local?.abertoem ?? new Date().toISOString(),
		),
	});

	if (idlocal) {
		await atualizarCaixaIdRemoto(idlocal, idremoto);
	}
	return idremoto;
}

async function resolverAutorSync(
	useridSessao: string | null,
): Promise<string | null> {
	const apiKeyDevice = await usaApiKeyDevice();
	return escolherAutorSync({
		useridSessao,
		apiKeyDevice,
		operadorUltimoTurno:
			useridSessao || !apiKeyDevice ? null : await operadorUltimoTurnoCaixa(),
	});
}

async function syncAbrirCaixa(payload: Record<string, unknown>): Promise<void> {
	const sessao = await obterSessao();
	const userid = await resolverAutorSync(sessao.userid);
	if (!sessao.idempresa || !userid) {
		throw new Error("Sessão inválida para abrir caixa remoto");
	}
	await garantirCaixaRemoto(payload, sessao.idempresa, userid);
}

async function syncFecharCaixa(
	payload: Record<string, unknown>,
	idempresa: string,
	userid: string,
): Promise<void> {
	const idremoto = await garantirCaixaRemoto(payload, idempresa, userid);
	const idlocal = String(payload.idlocal ?? "");
	const local = idlocal ? await obterCaixaTurno(idlocal) : null;

	let saldoapurado = Number(payload.saldoapurado);
	let sobra = Number(payload.sobra);
	let falta = Number(payload.falta);
	let saldoinformadoNum = Number(
		payload.saldoinformado ?? payload.valorfechamento ?? 0,
	);

	const precisaRecalcular =
		!Number.isFinite(saldoapurado) ||
		!Number.isFinite(sobra) ||
		!Number.isFinite(falta);

	if (precisaRecalcular && local) {
		const resumo = await calcularResumoTurno(local);
		const conferencia = calcularConferenciaCaixa(
			saldoinformadoNum,
			resumo.saldoCaixaFisico,
		);
		saldoapurado = resumo.saldoapurado;
		sobra = conferencia.sobra;
		falta = conferencia.falta;
		saldoinformadoNum = conferencia.saldoinformado;
	}

	const saldoinformado = moneyApi(saldoinformadoNum);
	await atualizarFechamentoCaixaRemoto(idremoto, {
		status: STATUS_CAIXA_FECHADO,
		saldoapurado: moneyApi(saldoapurado),
		saldoinformado,
		saldoconferido: moneyApi(payload.saldoconferido ?? saldoinformado),
		sobra: moneyApi(sobra),
		falta: moneyApi(falta),
		idusuariofechamento: userid,
		observacao:
			typeof payload.observacao === "string" && payload.observacao.trim()
				? payload.observacao.trim()
				: null,
		datahora: String(payload.fechadoem ?? new Date().toISOString()),
	});
}

async function baixarEstoqueVendaOutbox(params: {
	idlocal: string;
	idremoto: string;
	idempresa: string;
	itens: ItemCarrinho[];
	total: number;
	sync: ReturnType<typeof totaisParaSync>;
	payload: Record<string, unknown>;
}): Promise<void> {
	const emitirGlobal = (await getConfig("emitir_nfce", "1")) === "1";
	const meios = parseMeiosPagamentoNfceConfig(
		await getConfig(CHAVE_CONFIG_MEIOS_NFCE, ""),
	);
	const vendaLocal = await obterVenda(params.idlocal);
	const possuiNfceLocalPendente = [
		"contingencia",
		"transmitida",
		"autorizada",
	].includes(vendaLocal?.nfce_status ?? "");
	const emitir = deveEmitirNfceNaBaixa({
		emitirGlobal,
		statusNfceLocal: vendaLocal?.nfce_status,
		pagamentoDeveEmitir: avaliarEmissaoNfcePorPagamento(
			resumoPagamentoParaNfce(params.sync),
			meios,
		).deveEmitir,
	});
	try {
		const baixa = await baixaEstoqueVenda({
			idempresa: params.idempresa,
			idvenda: params.idremoto,
			itens: params.itens.map((i) => ({
				idproduto: i.idproduto,
				quantidade: i.quantidade,
				precounitario: i.precounitario,
				nomeproduto: i.descricao,
			})),
			pagamentos: {
				valortotal: params.total,
				valortroco: params.sync.valortroco,
				valordinheiro: params.sync.valordinheiro,
				valorpix: params.sync.valorpix,
				valorcartaocredito: params.sync.valorcartaocredito,
				valorcartaodebito: params.sync.valorcartaodebito,
				valorcartao: params.sync.valorcartao,
				valorprepago: params.sync.valorprepago,
				desconto: Number(params.payload.valordesconto ?? 0),
				valoracrescimo: Number(params.payload.valoracrescimo ?? 0),
				valortaxaservico: Number(params.payload.valortaxaservico ?? 0),
				valorcouverartistico: Number(params.payload.valorcouvert ?? 0),
				valorentrega: Number(params.payload.valorentrega ?? 0),
			},
			emitirNfce: emitir,
		});
		if (!emitir) {
			if (!possuiNfceLocalPendente) {
				await atualizarVendaSync(params.idlocal, { nfce_status: "nao_fiscal" });
			}
			return;
		}
		const nfce = extrairNfceDaBaixa(baixa);
		if (!nfce.deveEmitirNfce) {
			await atualizarVendaSync(params.idlocal, { nfce_status: "nao_fiscal" });
			return;
		}
		if (nfce.modelo === "55") {
			await atualizarVendaSync(params.idlocal, {
				nfce_status: nfce.emitida ? "autorizada" : "erro",
			});
			return;
		}
		const { aplicarEmissaoNfceNaVendaLocal } = await import(
			"../fiscal/persistir-nfce-online"
		);
		await aplicarEmissaoNfceNaVendaLocal(params.idlocal, nfce);
		if (nfce.emitida) {
			await atualizarVendaSync(params.idlocal, { nfce_status: "autorizada" });
		}
	} catch (err) {
		if (
			err instanceof ApiError &&
			(err.status === 0 || err.status === 408 || (err.status ?? 0) >= 500)
		) {
			const { documentoEhCnpj } = await import("../fiscal/nfe55-pdv");
			if (emitir && documentoEhCnpj(vendaLocal?.cnpjcpf)) {
				await atualizarVendaSync(params.idlocal, { nfce_status: "erro" });
				return;
			}
			if (emitir) {
				await atualizarVendaSync(params.idlocal, {
					nfce_status: "pendente_contingencia",
				});
			}
			throw err;
		}
		if (emitir) {
			await atualizarVendaSync(params.idlocal, { nfce_status: "erro" });
		}
	}
}

async function syncCriarVenda(
	payload: Record<string, unknown>,
	idempresa: string,
	userid: string,
): Promise<{ idvendalocal: string; idremoto: string }> {
	const total = Number(payload.valortotal ?? 0);
	const idlocal = String(payload.idlocal);
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	const valortroco = Number(payload.valortroco ?? 0);
	const pagamentos = resolverPagamentosPayload(payload, total);
	const sync = totaisParaSync(pagamentos, valortroco);

	const local = await obterVenda(idlocal);
	if (!local) {
		throw new Error(
			`Venda local não encontrada para sincronização: ${idlocal}`,
		);
	}
	const itens = local.itens;
	let idremoto = local?.idremoto ?? null;
	if (!idremoto) {
		const pagamentosErp = pagamentosErpDosLancamentos(pagamentos);
		const identidade = [payload.identidade, local?.idcliente]
			.map((valor) => (typeof valor === "string" ? valor.trim() : ""))
			.find(Boolean);
		try {
			const venda = await criarVendaPdv({
				idempresa,
				numeropdv,
				idvendalocal: idlocal,
				usuarioquefechouvenda: userid,
				vendalocal: VENDA_LOCAL_PDV_HIBRIDO,
				valortotal: total,
				valortroco: sync.valortroco,
				valordinheiro: sync.valordinheiro,
				valorpix: sync.valorpix,
				valorcartaocredito: sync.valorcartaocredito,
				valorcartaodebito: sync.valorcartaodebito,
				valorcartao: sync.valorcartao,
				valorprepago: sync.valorprepago,
				pagamentos: pagamentosNativosParaApi(pagamentos),
				...(pagamentosErp.length ? { pagamentosErp } : {}),
				...(identidade ? { identidade } : {}),
			});
			idremoto = validarConfirmacaoVenda(venda, idlocal);
		} catch (err) {
			if (
				!(err instanceof ApiError) ||
				(err.status !== 0 && err.status !== 408 && (err.status ?? 0) < 500)
			) {
				throw err;
			}
			const reconciliada = await buscarVendaPdvPorIdLocal({
				idempresa,
				numeropdv,
				idvendalocal: idlocal,
			});
			idremoto = validarConfirmacaoVenda(reconciliada, idlocal);
		}
	}

	await sincronizarItensAntesDaBaixa(
		itens,
		async (item) => {
			await criarItemVendaPdv({
				idempresa,
				idvenda: idremoto,
				iditemlocal: item.id,
				idproduto: item.idproduto,
				quantidade: item.quantidade,
				precounitario: item.precounitario,
				precototal: item.precototal,
				precopromocao: 0,
				precoalterado: 0,
				descricao: item.descricao,
			});
		},
		async () => {
			await atualizarVendaSync(idlocal, {
				idremoto,
				sync_status: "sincronizado",
			});

			await baixarEstoqueVendaOutbox({
				idlocal,
				idremoto,
				idempresa,
				itens,
				total,
				sync,
				payload,
			});
		},
	);
	return { idvendalocal: idlocal, idremoto };
}

export function validarConfirmacaoVenda(
	resposta: {
		id?: string;
		idremoto?: string;
		idvendalocal?: string;
		encontrada?: boolean;
	},
	idvendalocal: string,
): string {
	const confirmado = resposta.idvendalocal?.trim();
	const idremoto = (resposta.idremoto ?? resposta.id)?.trim();
	if (confirmado !== idvendalocal || !idremoto) {
		throw new ApiError(
			`Retaguarda não confirmou a venda local ${idvendalocal} com idremoto`,
			409,
			"VENDA_PDV_NAO_CONFIRMADA",
		);
	}
	return idremoto;
}

async function syncTransmitirContingencia(
	payload: Record<string, unknown>,
	idempresa: string,
): Promise<void> {
	const idlocal = payload.idvenda ? String(payload.idvenda) : "";
	const local = idlocal ? await obterVenda(idlocal) : null;
	if (!local?.idremoto || local.sync_status !== "sincronizado") {
		throw new ApiError(
			"Venda ainda não confirmada na retaguarda; transmissão da contingência adiada",
			409,
			"VENDA_PDV_NAO_CONFIRMADA",
		);
	}
	if (
		local.nfce_status === "autorizada" ||
		local.nfce_status === "transmitida"
	) {
		if (payload.idnfce_local) {
			await marcarNfceTransmitida(String(payload.idnfce_local));
		}
		return;
	}
	if (local.nfce_status === "conflito_numeracao") {
		throw new ApiError(
			"NFC-e com conflito de numeração — reemita com nova numeração",
			400,
			"NFCE_NUMERO_JA_USADO",
		);
	}
	const xml = String(payload.xml ?? "");
	const chavePayload = payload.chave ? String(payload.chave) : "";
	const { xmlContingenciaEhLegado } = await import("../fiscal/contingencia");
	const hashCalculado = createHash("sha256").update(xml, "utf8").digest("hex");
	const hashEsperado = String(payload.xmlSha256 ?? "");
	if (
		!xml.trim() ||
		xmlContingenciaEhLegado(xml) ||
		!chavePayload ||
		!xml.includes(`Id="NFe${chavePayload}"`) ||
		!/<mod>65<\/mod>/.test(xml) ||
		!/<tpEmis>9<\/tpEmis>/.test(xml) ||
		(hashEsperado && hashEsperado !== hashCalculado)
	) {
		if (payload.idnfce_local) {
			await atualizarNfceLocalCampos(String(payload.idnfce_local), {
				status: "revisao_manual",
				revisaoManual: true,
				ultimoErro:
					"XML legado, incompleto ou divergente; transmissão automática bloqueada",
			});
		}
		await atualizarVendaSync(idlocal, { nfce_status: "revisao_manual" });
		throw new ApiError(
			"XML de contingência legado, incompleto ou divergente; encaminhado para revisão manual",
			422,
			"NFCE_XML_REVISAO_MANUAL",
		);
	}
	const serie = Number(payload.serie);
	const numero = Number(payload.numero);
	if (
		Number.isFinite(serie) &&
		Number.isFinite(numero) &&
		numero >= 1 &&
		payload.idnfce_local
	) {
		const { numeroNfceLocalJaUsado, atualizarNfceLocalCampos } = await import(
			"../db/repos"
		);
		const ambiente = (await obterNumeracaoNfce()).ambiente;
		const colide = await numeroNfceLocalJaUsado(
			serie,
			numero,
			ambiente,
			String(payload.idnfce_local),
		);
		if (colide) {
			await atualizarNfceLocalCampos(String(payload.idnfce_local), {
				status: "conflito_numeracao",
			});
			if (idlocal) {
				await atualizarVendaSync(idlocal, {
					nfce_status: "conflito_numeracao",
				});
			}
			throw new ApiError(
				`Número ${numero} série ${serie} já usado por outra NFC-e local`,
				400,
				"NFCE_NUMERO_JA_USADO",
			);
		}
	}

	try {
		const result = await transmitirNfceContingencia({
			idempresa,
			idvenda: local.idremoto,
			xml,
			chave: chavePayload || undefined,
			serie,
			numero,
			motivo: String(payload.motivo ?? "Contingencia offline PDV"),
			datacontingencia: String(payload.datacontingencia),
		});

		if (payload.idnfce_local && result.transmitida) {
			await marcarNfceTransmitida(String(payload.idnfce_local));
		}
		if (idlocal) {
			await atualizarVendaSync(idlocal, {
				nfce_status: result.transmitida ? "transmitida" : "contingencia",
			});
		}
		if (Number.isFinite(serie) && Number.isFinite(numero) && numero >= 1) {
			const { avancarNumeracaoNfceAposEmissao } = await import("../db/repos");
			await avancarNumeracaoNfceAposEmissao(serie, numero);
		}
		if (!result.transmitida) {
			throw new ApiError(
				result.erro ??
					"Retaguarda não confirmou a transmissão/autorização da NFC-e",
				503,
				"NFCE_TRANSMISSAO_NAO_CONFIRMADA",
			);
		}
	} catch (err) {
		if (
			err instanceof ApiError &&
			(/NFCE_NUMERO_JA_USADO/i.test(err.message) ||
				err.code === "NFCE_NUMERO_JA_USADO")
		) {
			if (payload.idnfce_local) {
				const { atualizarNfceLocalCampos } = await import("../db/repos");
				await atualizarNfceLocalCampos(String(payload.idnfce_local), {
					status: "conflito_numeracao",
				});
			}
			if (idlocal) {
				await atualizarVendaSync(idlocal, {
					nfce_status: "conflito_numeracao",
				});
			}
		}
		throw err;
	}
}

function resolverPagamentosPayload(
	payload: Record<string, unknown>,
	total: number,
): LancamentoPagamento[] {
	const lista = normalizarLancamentos(
		payload.pagamentos ?? payload.lancamentos,
	);
	if (lista.length) {
		return lista;
	}
	const fromTotais: LancamentoPagamento[] = [];
	const dinheiro = Number(payload.valordinheiro ?? 0);
	const pix = Number(payload.valorpix ?? 0);
	const cartao = Number(payload.valorcartao ?? 0);
	if (dinheiro > 0) {
		fromTotais.push(lancamentoUnico("DINHEIRO", dinheiro));
	}
	if (pix > 0) {
		fromTotais.push(lancamentoUnico("PIX", pix));
	}
	if (cartao > 0) {
		fromTotais.push(lancamentoUnico("CARTAO", cartao));
	}
	if (fromTotais.length) {
		return fromTotais;
	}
	const meio = String(payload.meio ?? "")
		.trim()
		.toUpperCase();
	if (meio && meio !== "MISTO" && total > 0) {
		return [lancamentoUnico(normalizarMeioPagamento(meio), total)];
	}
	return [];
}

export function iniciarSyncPeriodico(intervalMs = 30000): NodeJS.Timeout {
	return setInterval(() => {
		void (async () => {
			try {
				const { sincronizarSecundarioPeriodico } = await import(
					"../pdv-secundario/servico"
				);
				await sincronizarSecundarioPeriodico();
			} catch {
				// status do principal já fica no cache
			}
			void processarOutbox();
		})();
	}, intervalMs);
}
