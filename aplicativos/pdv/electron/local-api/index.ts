import { mkdir } from "node:fs/promises";
import { BrowserWindow, dialog, shell } from "electron";
import { v4 as uuidv4 } from "uuid";
import {
	ApiError,
	apiBaseUrl,
	baixaEstoqueVenda,
	buscarVendaPdvGourmet,
	cancelarNfceVendaPdv,
	cancelarVendaNaoFiscalPdv,
	criarItemVendaPdv,
	criarVendaPdv,
	extrairNfceDaBaixa,
	inutilizarNfceVendaPdv,
	isEmpresaAcessoNegado,
	isNaoAutorizado,
	listarEmpresas,
	loginEmail,
	obterMeuPlano,
	obterPerfilUsuario,
	pingApi,
	autenticarDevicePdv as autenticarDevicePdvApi,
	retransmitirNfceVendaPdv,
	substituirAtalhosRemotos,
	transmitirNfceContingencia,
	VENDA_LOCAL_PDV_HIBRIDO,
} from "../api/client";
import {
	CHAVES_CONFIG_GOURMET,
	CHAVES_CONFIG_OPERADOR,
	CHAVES_CONFIG_PRE_LOGIN,
	normalizarPerfis,
	payloadSoTemChaves,
	planoTemGourmet,
	podeConfigurarPdv,
	sessaoTemGourmet,
} from "../db/acesso";
import {
	DATABASE_URL_PADRAO,
	getAllConfig,
	getConfig,
	isBancoIndisponivelError,
	isDbReady,
	obterDatabaseUrl,
	reconectarDb,
	salvarDatabaseUrlArquivo,
	setConfig,
} from "../db/database";
import {
	ehMeioPagamento,
	lancamentoUnico,
	pagamentosErpDosLancamentos,
	pagamentosNativosParaApi,
	totaisParaSync,
} from "../db/pagamento";
import {
	ehModalidadeEntrega,
	rotuloProducaoEntrega,
} from "../db/pedido-entrega";
import {
	abrirCaixa,
	abrirContaMesa,
	abrirPedidoEntrega,
	adicionarItemConta,
	adicionarItemNaMesa,
	aplicarAjustesConta,
	aplicarTaxaEntrega,
	atualizarDadosEntrega,
	atualizarNfceLocalCampos,
	atualizarNomeClienteConta,
	atualizarStatusEntrega,
	atualizarVendaSync,
	buscarClientesLocal,
	buscarClientesPdv,
	buscarProdutoPorCodigo,
	buscarProdutoPorEan,
	buscarProdutosLocal,
	buscarProdutosLocalPaginado,
	buscarUsuarioCachePorId,
	buscarUsuarioCachePorLogin,
	type ClienteVenda,
	type ContaMesaLocal,
	caixaAberto,
	caixaAbertoOutroOperador,
	calcularResumoTurnoAberto,
	cancelarContaMesa as cancelarContaMesaRepo,
	cancelarItemConta as cancelarItemContaRepo,
	cancelarOutboxCriarVendaPendente,
	concluirOutboxCriarVendaLocal,
	contarNfcePendentesTransmissao,
	contarOutboxFalhasPermanentes,
	contarOutboxPendentes,
	criarVendaRapida,
	empresasDoUsuarioCache,
	enfileirarOutbox,
	enviarPedidoConta,
	exigirSenhaGerencial,
	fecharCaixa,
	fecharContaMesa,
	fecharFatiaItens,
	type ItemCarrinho,
	ingestPedidoDelivery,
	juntarContas,
	juntarVariasContas as juntarVariasContasRepo,
	type LancamentoPagamento,
	limparContasVazias,
	limparFilaPedidos,
	limparSessao,
	listarAtalhos,
	listarBandeirasCartaoLocal,
	listarCatalogoCarga,
	listarGruposGourmetLocal,
	listarGruposLocal,
	listarItensVendidosTurnoAberto,
	listarLancamentosVenda,
	listarMapeamentoImpressorasGourmet,
	listarMeiosPagamentoLocal,
	listarMesas,
	listarPedidosEntrega,
	listarPedidosFila,
	listarPizzasLocal,
	listarProdutosPorGrupo,
	listarProdutosPorGrupoGourmet,
	listarProdutosPorGrupoGourmetPaginado,
	listarProdutosPorGrupoPaginado,
	listarSangriasTurnoAberto,
	registrarSangriaCaixa,
	LIMITE_HISTORICO_VENDAS,
	listarVendas,
	listarVendasNaoSincronizadas,
	type MeioPagamento,
	normalizarLimiteHistoricoVendas,
	repararFilaSyncVendasPendentes,
	marcarNfceTransmitida,
	marcarPedidoEntregue,
	marcarVendaCanceladaLocal,
	obterContaMesa,
	obterContaPorNumero,
	obterMesa,
	obterNfcePorVenda,
	atualizarNumeracaoNfce,
	obterNumeracaoNfce,
	obterSessao,
	obterSyncMeta,
	obterVenda,
	salvarAtalhos as persistirAtalhosLocal,
	registrarPagamentoConta,
	rotuloOrigemConta,
	type SessaoLocal,
	salvarClientePdv,
	salvarConfiguracoes,
	salvarMapeamentoImpressorasGourmet,
	salvarSessao,
	senhaGerencialDefinida,
	senhaGerencialExigida,
	transferirConta,
	transferirItens,
	upsertUsuariosCache,
	validarSenhaGerencial,
} from "../db/repos";
import { verificarSenhaUsuario } from "../db/senha-usuario";
import {
	listarVistoria,
	type AtorVistoria,
	type FiltroVistoria,
} from "../db/vistoria";
import {
	buscarConversaPorConta,
	contarNaoLidasWhatsapp,
	finalizarConversaPorConta,
	listarMensagensConversa,
	marcarConversaLida,
	naoLidasPorConta,
	obterOuCriarConversa,
	obterWhatsappSessao,
} from "../db/whatsapp-chat";
import {
	avisarPedidoDeliveryNovo,
	marcarPedidosDeliveryVistos,
	pedidosDeliveryNaoVistos,
} from "../delivery/alertas";
import { avaliarEmissaoNfceDaVenda } from "../fiscal/avaliar-emissao-nfce-venda";
import { sessaoPdvProntaParaPos } from "../lan-api/sessao-pos";
import { usaApiKeyDevice } from "../sync/auth-nuvem";
import { emitirOuContingencia } from "../fiscal/contingencia";
import { exportarXmlsNfce as gravarXmlsNfcePeriodo } from "../fiscal/exportar-xml-nfce";
import {
	reemitirContingenciaComNovaNumeracao as executarReemitirContingenciaNovaNumeracao,
	listarConflitosNumeracaoNfceUi,
} from "../fiscal/reemitir-contingencia-nova-numeracao";
import {
	imprimirComprovanteFechamentoCaixa,
	imprimirComprovanteSangriaCaixa,
	imprimirCupomNaoFiscal,
	imprimirDanfce,
	imprimirEmergenciaContas as enviarImpressaoEmergenciaContas,
	imprimirItensVendidosTurno,
	imprimirPreConta,
	listarImpressoras,
	testarImpressora,
} from "../impressora/escpos";
import { selecionarContasEmergencia } from "../impressora/emergencia-contas-layout";
import {
	agruparLinhasPedidoFila,
	imprimirProducaoPedido,
	rotuloOrigemMesa,
} from "../impressora/producao";
import { svgQrCode } from "../impressora/qr-svg";
import {
	configEtiquetaDeMapa,
	montarLancamentoEtiqueta,
	parsearEtiquetaBalanca,
} from "../integracao/balanca/etiqueta";
import {
	lerPesoBalanca,
	listarPortasBalanca,
	resetarConexaoBalanca,
	statusBalanca,
	testarBalanca,
} from "../integracao/balanca/servico";
import {
	sitefCancelar,
	sitefPagar,
	statusSitef,
} from "../integracao/sitef/servico";
import {
	reiniciarTecnibra,
	statusTecnibra,
	syncTecnibra,
} from "../integracao/tecnibra/servico";
import { normalizarTelefoneE164 } from "../integracao/whatsapp/normalizar-telefone";
import {
	desconectarWhatsapp,
	enviarTextoWhatsapp,
	iniciarWhatsapp,
	notificarStatusPedidoWhatsapp,
	reconectarWhatsapp,
	statusWhatsapp,
} from "../integracao/whatsapp/servico";
import { montarCopiaPedidoWhatsapp } from "../integracao/whatsapp/templates";
import {
	abrirMesaExigirNome,
	abrirMesaExigirTelefone,
	modalAbrirMesaHabilitado,
} from "../lan-api/config-pos";
import { criarConexoesQrPos } from "../lan-api/qr-pos";
import * as remoto from "../pdv-secundario/operacoes-remoto";
import { assertNumeroPrincipalLivre } from "../pdv-secundario/registro";
import { normalizarModoPdv, parseNumeroPdv } from "../pdv-secundario/regras";
import {
	buscarOpcoesPdvNoPrincipal,
	ehSecundario,
	garantirOperacaoSecundario,
	puxarDoPrincipal,
	statusPrincipalCache,
	testarConexaoPrincipal,
	validarIdentidadeAoSalvar,
} from "../pdv-secundario/servico";
import {
	executarBackupPdv,
	listarBackupsPdv,
	reiniciarBackupAgendado,
	restaurarBackupPdv,
	statusBackupPdv,
} from "../sync/backup-agendado";
import { executarCargaLocal } from "../sync/carga-local";
import { puxarNfceDaRetaguarda } from "../sync/nfce-retaguarda";
import {
	processarOutbox,
	pullCatalogo,
	sincronizarFiscalPdv as puxarFiscalRetaguarda,
	sincronizarFiscalPdv,
	statusConexao,
	validarConfirmacaoVenda,
} from "../sync/outbox";
import { reconciliarNfce } from "../sync/reconciliar-nfce";
import {
	consumirAvisoSessaoExpirada,
	invalidarSessaoExpirada,
} from "../sync/sessao-expirada";
import { obterTerminaisPdvLocais } from "../sync/terminais-pdv";
import {
	arquivarSeTrocaEmpresa,
	consumirAvisoBackupEmpresa,
	lembrarEmpresaDaSessao,
} from "../sync/troca-empresa";

export type {
	LancamentoPagamento,
	MeioPagamento,
	StatusLancamentoPagamento,
} from "../db/pagamento";

function parseJsonSeguro(valor: string | null): unknown {
	if (!valor) return null;
	try {
		return JSON.parse(valor);
	} catch {
		return null;
	}
}

function avisarTecnibra(): void {
	void syncTecnibra();
}

function copiaPedidoWhatsapp(conta: ContaMesaLocal): string {
	return montarCopiaPedidoWhatsapp({
		modalidade: conta.modalidade,
		senha: conta.senha_chamada,
		itens: conta.itens,
		valordesconto: conta.valordesconto,
		valorentrega: conta.valorentrega,
		valortotal: conta.valortotal,
		endereco: conta.endereco,
		bairro: conta.bairro,
		complemento: conta.complemento,
		referencia: conta.referencia,
		obs: conta.obs,
	});
}

async function sincronizarRolesSessao(
	sessao: SessaoLocal,
): Promise<SessaoLocal> {
	if (!sessao.token) return sessao;
	try {
		const perfil = await obterPerfilUsuario();
		return await salvarSessao({
			roles: JSON.stringify(normalizarPerfis(perfil.perfil)),
		});
	} catch (err) {
		if (isNaoAutorizado(err)) {
			await invalidarSessaoExpirada();
			return obterSessao();
		}
		return sessao;
	}
}

async function sincronizarModuloGourmet(
	sessao: SessaoLocal,
): Promise<SessaoLocal> {
	if (!sessao.token || !sessao.idempresa) return sessao;
	try {
		const plano = await obterMeuPlano(sessao.idempresa);
		return await salvarSessao({
			modulogourmet: planoTemGourmet(plano.modulos) ? "1" : "0",
		});
	} catch (err) {
		if (isNaoAutorizado(err)) {
			await invalidarSessaoExpirada();
			return obterSessao();
		}
		return sessao;
	}
}

const ERRO_SEM_GOURMET =
	"O plano desta empresa não inclui o módulo Gourmet. Mesas e comandas ficam indisponíveis.";

async function assertModuloGourmet(): Promise<void> {
	const sessao = await obterSessao();
	if (!sessaoTemGourmet(sessao.modulogourmet)) {
		throw new Error(ERRO_SEM_GOURMET);
	}
}

/** Mesas/comandas ocupadas com conta aberta. Não inclui delivery/retirada. */
async function coletarContasEmergenciaSalao() {
	const secundario = await ehSecundario();
	const mesas = secundario
		? ((await remoto.listarMesasRemoto()) as Awaited<
				ReturnType<typeof listarMesas>
			>)
		: await listarMesas();
	const ocupadas = mesas
		.filter((mesa) => mesa.status === "ocupada" && mesa.idconta)
		.sort((a, b) => a.numero - b.numero);
	const fontes = [];
	for (const mesa of ocupadas) {
		const idconta = mesa.idconta;
		if (!idconta) continue;
		const conta = secundario
			? await remoto.obterContaMesaRemoto(idconta)
			: await obterContaMesa(idconta);
		if (!conta) continue;
		fontes.push({
			numero: Number(conta.numero_mesa) || mesa.numero,
			status: conta.status,
			modalidade: conta.modalidade,
			nomecliente: conta.nomecliente,
			valorrestante: Number(conta.valorrestante) || 0,
			itens: conta.itens,
		});
	}
	return selecionarContasEmergencia(fontes);
}

async function loginOfflineLocal(
	login: string,
	password: string,
	persistirSessao = true,
) {
	const usuario = await buscarUsuarioCachePorLogin(login);
	if (!usuario?.password_hash) {
		return null;
	}
	const ok = await verificarSenhaUsuario(password, usuario.password_hash);
	if (!ok) {
		throw new Error("Usuário ou senha inválidos (modo offline).");
	}
	const empresas = empresasDoUsuarioCache(usuario);
	const username = usuario.nome || usuario.email;
	if (!persistirSessao) {
		return {
			userid: usuario.id,
			username,
			empresas,
			offline: true as const,
		};
	}
	const tokenOffline = `offline:${usuario.id}:${uuidv4()}`;
	await lembrarEmpresaDaSessao();
	const sessaoAtual = await obterSessao();
	const apiKey = (await getConfig("pdv_api_key", "")).trim();
	const manterEmpresaDevice =
		apiKey.startsWith("pdv_") && Boolean(sessaoAtual.idempresa);
	await salvarSessao({
		token: tokenOffline,
		userid: usuario.id,
		username,
		roles: usuario.perfil,
		idempresa: manterEmpresaDevice ? sessaoAtual.idempresa : null,
		nomeempresa: manterEmpresaDevice ? sessaoAtual.nomeempresa : null,
		modulogourmet: manterEmpresaDevice ? sessaoAtual.modulogourmet : null,
	});
	return {
		userid: usuario.id,
		username,
		empresas: manterEmpresaDevice
			? empresas.filter((e) => e.id === sessaoAtual.idempresa).length
				? empresas.filter((e) => e.id === sessaoAtual.idempresa)
				: [
						{
							id: sessaoAtual.idempresa as string,
							nome: sessaoAtual.nomeempresa || "Empresa",
						},
					]
			: empresas,
		offline: true as const,
	};
}

async function assertPodeSalvarConfig(
	dados: Record<string, string>,
): Promise<void> {
	let sessao: SessaoLocal | null = null;
	try {
		sessao = await obterSessao();
	} catch {
		sessao = null;
	}
	if (podeConfigurarPdv(sessao?.roles)) return;
	const logado = Boolean(sessao?.token);
	if (!logado) {
		if (!payloadSoTemChaves(dados, CHAVES_CONFIG_PRE_LOGIN)) {
			throw new Error(
				"Faça login como administrador ou proprietário para alterar as configurações.",
			);
		}
		return;
	}
	if (!payloadSoTemChaves(dados, CHAVES_CONFIG_OPERADOR)) {
		throw new Error(
			"Somente administrador ou proprietário pode alterar as configurações.",
		);
	}
}

async function emitirNfceOnlineDaVenda(
	vendaId: string,
	emitirNfce = true,
): Promise<{
	ok: boolean;
	chave?: string;
	qrCode?: string;
	protocolo?: string;
	idnotafiscal?: string;
	cStat?: string;
	erro?: string;
	situacao?: string;
	indisponivel?: boolean;
	naoFiscal?: boolean;
	xml?: string;
	serie?: string;
	numero?: number;
	modelo?: "55" | "65";
}> {
	const venda = await obterVenda(vendaId);
	if (!venda) {
		return { ok: false, erro: "Venda não encontrada" };
	}

	const online = await pingApi();
	if (!online) {
		const { documentoEhCnpj, mensagemBloqueioCnpjOffline } = await import(
			"../fiscal/nfe55-pdv"
		);
		if (emitirNfce && documentoEhCnpj(venda.cnpjcpf)) {
			let flagLigada = false;
			try {
				const sessao = await obterSessao();
				if (sessao.idempresa) {
					const { buscarConfiguracaoPdvRemota } = await import("../api/client");
					const remota = await buscarConfiguracaoPdvRemota(sessao.idempresa);
					flagLigada = remota.emitir_nfe55_cnpj === "1";
				}
			} catch {
				flagLigada = true;
			}
			return {
				ok: false,
				indisponivel: false,
				erro: mensagemBloqueioCnpjOffline(flagLigada),
			};
		}
		return { ok: false, indisponivel: true, erro: "API offline" };
	}

	try {
		const sessao = await obterSessao();
		if (!sessao.idempresa || !sessao.userid) {
			return { ok: false, erro: "Sessão inválida" };
		}
		const pagamentos =
			venda.pagamentos.length > 0
				? venda.pagamentos
				: await listarLancamentosVenda(venda.id);
		const sync = totaisParaSync(pagamentos, venda.valortroco);
		const pagamentosErp = pagamentosErpDosLancamentos(pagamentos);
		let idremoto = venda.idremoto;
		if (!idremoto) {
			const criada = await criarVendaPdv({
				idempresa: sessao.idempresa,
				numeropdv: Number(await getConfig("numeropdv", "1")),
				idvendalocal: venda.id,
				usuarioquefechouvenda: sessao.userid,
				vendalocal: VENDA_LOCAL_PDV_HIBRIDO,
				valortotal: venda.valortotal,
				valortroco: sync.valortroco,
				valordinheiro: sync.valordinheiro,
				valorpix: sync.valorpix,
				valorcartaocredito: sync.valorcartaocredito,
				valorcartaodebito: sync.valorcartaodebito,
				valorcartao: sync.valorcartao,
				valorprepago: sync.valorprepago,
				pagamentos: pagamentosNativosParaApi(pagamentos),
				...(pagamentosErp.length ? { pagamentosErp } : {}),
				...(venda.idcliente?.trim()
					? { identidade: venda.idcliente.trim() }
					: {}),
			});
			idremoto = validarConfirmacaoVenda(criada, venda.id);

			for (const item of venda.itens) {
				await criarItemVendaPdv({
					idempresa: sessao.idempresa,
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
			}

			await atualizarVendaSync(vendaId, {
				idremoto,
				sync_status: "sincronizado",
			});
		}

		const baixa = await baixaEstoqueVenda({
			idempresa: sessao.idempresa,
			idvenda: idremoto,
			itens: venda.itens.map((i) => ({
				idproduto: i.idproduto,
				quantidade: i.quantidade,
				precounitario: i.precounitario,
				nomeproduto: i.descricao,
			})),
			pagamentos: {
				valortotal: venda.valortotal,
				valortroco: sync.valortroco,
				valordinheiro: sync.valordinheiro,
				valorpix: sync.valorpix,
				valorcartaocredito: sync.valorcartaocredito,
				valorcartaodebito: sync.valorcartaodebito,
				valorcartao: sync.valorcartao,
				valorprepago: sync.valorprepago,
				desconto: venda.valordesconto ?? 0,
				valoracrescimo: venda.valoracrescimo ?? 0,
				valortaxaservico: venda.valortaxaservico ?? 0,
				valorcouverartistico: venda.valorcouvert ?? 0,
			},
			emitirNfce,
		});
		await concluirOutboxCriarVendaLocal(vendaId);
		if (!emitirNfce) {
			await atualizarVendaSync(vendaId, { nfce_status: "nao_fiscal" });
			return { ok: true, naoFiscal: true };
		}
		const nfce = extrairNfceDaBaixa(baixa);
		if (!nfce.deveEmitirNfce) {
			await atualizarVendaSync(vendaId, { nfce_status: "nao_fiscal" });
			return { ok: true, naoFiscal: true };
		}
		if (nfce.modelo === "55") {
			if (nfce.emitida && nfce.idnotafiscal) {
				try {
					const { abrirDanfeNfeRemoto } = await import("../api/client");
					await abrirDanfeNfeRemoto(nfce.idnotafiscal);
				} catch {
					// DANFE pode ser reaberto depois; a autorização não depende da impressão
				}
			}
			return {
				ok: nfce.emitida,
				chave: nfce.chave,
				protocolo: nfce.protocolo,
				idnotafiscal: nfce.idnotafiscal,
				cStat: nfce.cStat,
				erro: nfce.erro,
				indisponivel: false,
				modelo: "55",
			};
		}
		const { aplicarEmissaoNfceNaVendaLocal } = await import(
			"../fiscal/persistir-nfce-online"
		);
		await aplicarEmissaoNfceNaVendaLocal(vendaId, nfce);
		return {
			ok: nfce.emitida,
			chave: nfce.chave,
			qrCode: nfce.qrCode,
			protocolo: nfce.protocolo,
			idnotafiscal: nfce.idnotafiscal,
			cStat: nfce.cStat,
			erro: nfce.erro,
			situacao: nfce.situacao,
			indisponivel: !nfce.emitida && !nfce.erro,
			xml: nfce.xml,
			serie: nfce.serie,
			numero: nfce.numero,
			modelo: nfce.modelo ?? "65",
		};
	} catch (err) {
		const { documentoEhCnpj, mensagemBloqueioCnpjOffline } = await import(
			"../fiscal/nfe55-pdv"
		);
		if (documentoEhCnpj(venda.cnpjcpf)) {
			return {
				ok: false,
				indisponivel: false,
				erro:
					err instanceof Error
						? err.message
						: mensagemBloqueioCnpjOffline(true),
			};
		}
		const indisponivel =
			err instanceof ApiError &&
			(err.status === 0 || err.status === 408 || (err.status ?? 0) >= 500);
		if (indisponivel) {
			const vendaAtual = await obterVenda(vendaId);
			const idremoto = vendaAtual?.idremoto;
			if (idremoto) {
				try {
					const remota = await buscarVendaPdvGourmet(idremoto);
					if (remota.idnotafiscalnfce) {
						return {
							ok: false,
							idnotafiscal: remota.idnotafiscalnfce,
							erro:
								err instanceof Error
									? err.message
									: "Falha na emissão (nota já na retaguarda)",
						};
					}
				} catch {
					// segue como indisponível e pode cair em contingência
				}
			}
		}
		return {
			ok: false,
			indisponivel,
			erro: err instanceof Error ? err.message : "Falha emissão",
		};
	}
}

async function imprimirCupomNaoFiscalSeguro(vendaId: string) {
	try {
		await imprimirCupomNaoFiscal(vendaId);
	} catch {
		// impressão não bloqueia o fechamento da venda
	}
}

async function concluirFiscalVenda(vendaId: string) {
	const avaliacao = await avaliarEmissaoNfceDaVenda(vendaId);
	if (!avaliacao.global) {
		await emitirNfceOnlineDaVenda(vendaId, false);
		await imprimirCupomNaoFiscalSeguro(vendaId);
		return {
			modo: "nao_fiscal" as const,
			mensagem: "Venda registrada (cupom não fiscal)",
		};
	}
	if (!avaliacao.porMeio) {
		await emitirNfceOnlineDaVenda(vendaId, false);
		await atualizarVendaSync(vendaId, { nfce_status: "nao_fiscal" });
		await imprimirCupomNaoFiscalSeguro(vendaId);
		return {
			modo: "nao_fiscal" as const,
			mensagem: "NFC-e não emitida para este meio de pagamento",
		};
	}
	const resultado = await emitirOuContingencia({
		idvenda: vendaId,
		onlineEmitir: () => emitirNfceOnlineDaVenda(vendaId),
	});
	// Não fiscal (meio/retaguarda) ou rejeição SEFAZ: comprovante no lugar do DANFC-e.
	if (resultado.modo === "erro" || resultado.modo === "nao_fiscal") {
		await imprimirCupomNaoFiscalSeguro(vendaId);
	}
	return resultado;
}

async function atorNoPrincipal(
	informado?: AtorVistoria | null,
): Promise<AtorVistoria> {
	const nome = informado?.usuario?.trim();
	if (nome) {
		return { usuario: nome.slice(0, 80), origem: informado?.origem ?? "pos" };
	}
	const sessao = await obterSessao();
	return { usuario: sessao.username, origem: "pdv" };
}

/**
 * Fachada local-api: usada pela UI via IPC e exposta na LAN para o POS Android.
 */
export const localApi = {
	async health() {
		const { app } = await import("electron");
		return {
			ok: true,
			app: "pdv-mais-gestao",
			version: app.getVersion(),
		};
	},

	async verificarUpdatePdv() {
		const { verificarEAtualizarPdv } = await import(
			"../update/verificar-update"
		);
		return verificarEAtualizarPdv();
	},

	async statusUpdatePdv() {
		const { app } = await import("electron");
		const { buscarManifestoUpdate } = await import(
			"../update/verificar-update"
		);
		const { versaoRemotaMaior } = await import("../update/semver");
		const local = app.getVersion();
		const { manifesto, erro } = await buscarManifestoUpdate();
		const checkEm = await getConfig("update_check_em", "");
		return {
			local,
			remoto: manifesto?.version ?? null,
			disponivel: manifesto
				? versaoRemotaMaior(local, manifesto.version)
				: false,
			artifact: manifesto?.artifact ?? null,
			updateCheckEm: checkEm || null,
			erroConsulta: manifesto ? null : (erro ?? "indisponível"),
		};
	},

	async getStatus() {
		const conexao = await statusConexao();
		let sessao = await obterSessao();
		if (sessao.token && sessao.roles == null && conexao.online) {
			sessao = await sincronizarRolesSessao(sessao);
		}
		if (
			sessao.token &&
			sessao.idempresa &&
			sessao.modulogourmet == null &&
			conexao.online
		) {
			sessao = await sincronizarModuloGourmet(sessao);
		}
		const caixa = await caixaAberto();
		const caixaOutroOperador = caixa ? null : await caixaAbertoOutroOperador();
		const modo = normalizarModoPdv(await getConfig("pdv_modo", "principal"));
		const principal = modo === "secundario" ? statusPrincipalCache() : null;
		const [
			nfceSyncUltimaOk,
			nfceSyncUltimoErro,
			nfceSyncUltimoResumo,
			outboxFalhasPermanentes,
			nfcePendentesTransmissao,
		] = await Promise.all([
			obterSyncMeta("nfce_sync_ultima_ok"),
			obterSyncMeta("nfce_sync_ultimo_erro"),
			obterSyncMeta("nfce_sync_ultimo_resumo"),
			contarOutboxFalhasPermanentes(),
			contarNfcePendentesTransmissao(),
		]);
		return {
			...conexao,
			podeConfigurar: podeConfigurarPdv(sessao.roles),
			moduloGourmet: sessaoTemGourmet(sessao.modulogourmet),
			sessao: {
				logado: Boolean(sessao.token),
				username: sessao.username,
				idempresa: sessao.idempresa,
				nomeempresa: sessao.nomeempresa,
			},
			caixa,
			caixaOutroOperador,
			emitirNfce: (await getConfig("emitir_nfce", "1")) === "1",
			modeloAtendimento:
				(await getConfig("modelo_atendimento", "mesa")) === "comanda"
					? "comanda"
					: "mesa",
			modalAbrirMesaHabilitado: modalAbrirMesaHabilitado(
				await getConfig("modal_abrir_mesa_habilitado", "1"),
			),
			abrirMesaExigirNome: abrirMesaExigirNome(
				await getConfig("abrir_mesa_exigir_nome", "1"),
			),
			abrirMesaExigirTelefone: abrirMesaExigirTelefone(
				await getConfig("abrir_mesa_exigir_telefone", "1"),
			),
			comandaPedirMesaLocal:
				(await getConfig("comanda_pedir_mesa_local", "0")) === "1",
			qtdMesas: Math.max(1, Number(await getConfig("qtd_mesas", "20")) || 20),
			numeropdv: Math.max(1, Number(await getConfig("numeropdv", "1")) || 1),
			modo,
			principalOnline: principal ? principal.online : null,
			principalErro: principal?.erro ?? null,
			balancaHabilitada: (await getConfig("balanca_habilitada", "0")) === "1",
			outboxFalhasPermanentes,
			nfcePendentesTransmissao,
			nfceSyncUltimaOk,
			nfceSyncUltimoErro: nfceSyncUltimoErro || null,
			nfceSyncUltimoResumo: parseJsonSeguro(nfceSyncUltimoResumo),
			certificadoValidade:
				(await getConfig("certificado_validade", "")).trim() || null,
			certificadoApelido:
				(await getConfig("certificado_apelido", "")).trim() || null,
		};
	},

	async login(
		email: string,
		password: string,
		opcoes?: { persistirSessao?: boolean },
	) {
		const url = await apiBaseUrl();
		const login = email.trim();
		const persistirSessao = opcoes?.persistirSessao !== false;
		const apiKey = (await getConfig("pdv_api_key", "")).trim();
		const usaApiKey = apiKey.startsWith("pdv_");

		// Modelo B: com API key, operador autentica só no cache local.
		if (usaApiKey) {
			const local = await loginOfflineLocal(login, password, persistirSessao);
			if (local) return local;
			throw new Error(
				"Usuário ou senha inválidos. Em «Configurar conexão», valide a API key para sincronizar as credenciais (ou limpe a key para logar pela nuvem).",
			);
		}

		let emailParaApi = login;
		if (!login.includes("@")) {
			const cached = await buscarUsuarioCachePorLogin(login);
			if (cached?.email) {
				emailParaApi = cached.email;
			}
		}
		try {
			if (persistirSessao) {
				await lembrarEmpresaDaSessao();
			}
			const result = await loginEmail(emailParaApi, password);
			let empresas: Array<{ id: string; nome: string; cnpj?: string | null }>;
			if (persistirSessao) {
				await salvarSessao({
					token: result.token,
					userid: result.userid,
					username: result.username,
					roles: null,
					idempresa: null,
					nomeempresa: null,
					modulogourmet: null,
				});
				await sincronizarRolesSessao(await obterSessao());
				empresas = await listarEmpresas(result.userid);
			} else {
				try {
					empresas = await listarEmpresas(result.userid, result.token);
				} catch {
					const cached =
						(result.userid
							? await buscarUsuarioCachePorId(result.userid)
							: null) ?? (await buscarUsuarioCachePorLogin(login));
					empresas = cached ? empresasDoUsuarioCache(cached) : [];
				}
			}
			if (result.userid) {
				await upsertUsuariosCache([
					{
						id: result.userid,
						email: result.email ?? emailParaApi,
						nome: result.username ?? login,
						empresas,
						ativo: true,
					},
				]).catch(() => undefined);
			}
			return {
				userid: result.userid,
				username: result.username,
				empresas,
				offline: false as const,
			};
		} catch (err) {
			const offlineRede =
				err instanceof ApiError && (err.status === 0 || err.status === 408);
			if (offlineRede || !login.includes("@")) {
				const local = await loginOfflineLocal(
					login,
					password,
					persistirSessao,
				);
				if (local) return local;
			}
			if (offlineRede) {
				throw new Error(
					`Não foi possível conectar em ${url}. Verifique a URL e se a API está no ar. Faça login online ao menos uma vez (com empresa selecionada) para habilitar o modo offline.`,
				);
			}
			if (err instanceof ApiError) {
				throw new Error(`${err.message} (${url})`);
			}
			throw err instanceof Error ? err : new Error(`Falha no login (${url})`);
		}
	},

	async autenticarDevicePdv(forcar = false) {
		const device = await autenticarDevicePdvApi({ forcar });
		await setConfig("numeropdv", String(device.numeropdv));
		const empresaNome =
			(await getConfig("nomeempresa_device", "")) || device.descricao || "";
		await salvarSessao({
			idempresa: device.idempresa,
			nomeempresa: empresaNome || `Empresa ${device.idempresa.slice(0, 8)}`,
		});
		await sincronizarModuloGourmet(await obterSessao());
		// Fiscal/numeração/certificado primeiro — independente do catálogo.
		await sincronizarFiscalPdv().catch(() => undefined);
		let usuarios = 0;
		let catalogoErro: string | null = null;
		try {
			const pull = await pullCatalogo();
			usuarios = pull.usuarios ?? 0;
		} catch (err) {
			// sync de catálogo opcional no bind; não desfaz o vínculo do device
			catalogoErro =
				err instanceof Error ? err.message : "Falha ao sincronizar catálogo";
		}
		return { ...device, usuarios, catalogoErro };
	},

	async selecionarEmpresa(idempresa: string, nomeempresa: string) {
		const sessaoAtual = await obterSessao();
		if (sessaoAtual.userid && sessaoAtual.token?.startsWith("offline:")) {
			const local = await buscarUsuarioCachePorId(sessaoAtual.userid);
			const empresas = local ? empresasDoUsuarioCache(local) : [];
			if (!empresas.some((e) => e.id === idempresa)) {
				throw new Error(
					"Este usuário não tem acesso à empresa selecionada (modo offline).",
				);
			}
		}
		const backup = await arquivarSeTrocaEmpresa(idempresa, nomeempresa);
		await salvarSessao({ idempresa, nomeempresa, modulogourmet: null });
		await sincronizarModuloGourmet(await obterSessao());
		const vazio = {
			produtos: 0,
			atalhos: 0,
			grupos: 0,
			gruposGourmet: 0,
			clientes: 0,
			bandeiras: 0,
			meiosPagamento: 0,
			usuarios: 0,
		};
		const pull = (await ehSecundario())
			? await puxarDoPrincipal().catch(() => vazio)
			: await pullCatalogo().catch((err) => {
					if (isEmpresaAcessoNegado(err)) {
						throw err;
					}
					return vazio;
				});
		if ("acessoNegado" in pull && pull.acessoNegado) {
			throw new Error(
				"Este usuário não tem acesso à empresa selecionada. Escolha outra empresa.",
			);
		}
		if (sessaoAtual.userid) {
			await upsertUsuariosCache([
				{
					id: sessaoAtual.userid,
					email: sessaoAtual.username?.includes("@")
						? sessaoAtual.username
						: (sessaoAtual.username ?? sessaoAtual.userid),
					nome: sessaoAtual.username ?? sessaoAtual.userid,
					empresa: { id: idempresa, nome: nomeempresa },
				},
			]).catch(() => undefined);
		}
		void processarOutbox();
		return { ok: true, pull, backup };
	},

	async logout() {
		await lembrarEmpresaDaSessao();
		if (await usaApiKeyDevice()) {
			// Terminal vinculado por API key: sai só o operador. A empresa continua
			// ativa para o serviço (LAN, sync, fiscal) seguir sem ninguém logado.
			await salvarSessao({
				token: null,
				userid: null,
				username: null,
				roles: null,
			});
		} else {
			await limparSessao();
		}
		return { ok: true };
	},

	async listarEmpresasSessao() {
		const sessao = await obterSessao();
		if (!sessao.token || !sessao.userid) {
			throw new Error("Faça login para listar as empresas");
		}
		try {
			const empresas = await listarEmpresas(sessao.userid);
			if (sessao.userid && empresas.length) {
				await upsertUsuariosCache([
					{
						id: sessao.userid,
						email: sessao.username?.includes("@")
							? sessao.username
							: (sessao.username ?? sessao.userid),
						nome: sessao.username ?? sessao.userid,
						empresas,
					},
				]).catch(() => undefined);
			}
			return empresas;
		} catch (err) {
			if (err instanceof ApiError && (err.status === 0 || err.status === 408)) {
				const local =
					(await buscarUsuarioCachePorId(sessao.userid)) ??
					(await buscarUsuarioCachePorLogin(sessao.username ?? sessao.userid));
				if (local) {
					return empresasDoUsuarioCache(local);
				}
			}
			throw err;
		}
	},

	async consumirAvisoBackupEmpresa() {
		return consumirAvisoBackupEmpresa();
	},

	async consumirAvisoSessaoExpirada() {
		return consumirAvisoSessaoExpirada();
	},

	async statusBackup() {
		return statusBackupPdv();
	},

	async gerarBackup(pasta?: string) {
		return executarBackupPdv({
			motivo: "manual",
			pasta,
			forcar: true,
		});
	},

	async listarBackups(pasta?: string) {
		return listarBackupsPdv(pasta);
	},

	async escolherArquivoBackup() {
		const win = BrowserWindow.getFocusedWindow();
		if (!win) {
			return null;
		}
		const resultado = await dialog.showOpenDialog(win, {
			title: "Escolher backup do PDV",
			properties: ["openFile"],
			filters: [{ name: "Backup PDV", extensions: ["gz"] }],
		});
		if (resultado.canceled || !resultado.filePaths[0]) {
			return null;
		}
		return resultado.filePaths[0];
	},

	async restaurarBackup(arquivo: string) {
		const resultado = await restaurarBackupPdv(arquivo);
		await reiniciarBackupAgendado().catch(() => undefined);
		await reconectarDb().catch(() => undefined);
		return resultado;
	},

	async escolherPastaBackup() {
		const win = BrowserWindow.getFocusedWindow();
		if (!win) {
			return null;
		}
		const resultado = await dialog.showOpenDialog(win, {
			title: "Pasta para backups do PDV",
			properties: ["openDirectory", "createDirectory"],
		});
		if (resultado.canceled || !resultado.filePaths[0]) {
			return null;
		}
		return resultado.filePaths[0];
	},

	async abrirPastaBackup(pasta?: string) {
		const status = await statusBackupPdv();
		const destino = (pasta?.trim() || status.pastaEfetiva).trim();
		if (!destino) {
			throw new Error("Pasta de backup não configurada");
		}
		await mkdir(destino, { recursive: true });
		const erro = await shell.openPath(destino);
		if (erro) {
			throw new Error(erro);
		}
		return { ok: true, pasta: destino };
	},

	async exportarXmlsNfce(params: {
		dataInicio: string;
		dataFim: string;
		criterio: "emissao" | "autorizacao";
	}) {
		const win = BrowserWindow.getFocusedWindow();
		if (!win) {
			throw new Error("Janela do PDV indisponível");
		}
		const escolha = await dialog.showOpenDialog(win, {
			title: "Pasta para salvar os XMLs da NFC-e",
			properties: ["openDirectory", "createDirectory"],
		});
		if (escolha.canceled || !escolha.filePaths[0]) {
			return { cancelado: true as const, total: 0, ignorados: 0, pasta: "" };
		}
		const resultado = await gravarXmlsNfcePeriodo({
			dataInicio: params.dataInicio,
			dataFim: params.dataFim,
			criterio: params.criterio,
			pasta: escolha.filePaths[0],
		});
		const erro = await shell.openPath(resultado.pasta);
		if (erro) {
			throw new Error(erro);
		}
		return { cancelado: false as const, ...resultado };
	},

	async getConfig() {
		const database_url = obterDatabaseUrl();
		try {
			const config = await getAllConfig();
			const definida = Boolean(config.senha_gerencial_hash);
			const habilitada =
				definida && config.senha_gerencial_habilitada !== "0" ? "1" : "0";
			delete config.senha_gerencial_hash;
			delete config.senha_gerencial_salt;
			return {
				...config,
				database_url,
				senha_gerencial: "",
				senha_gerencial_definida: definida ? "1" : "0",
				senha_gerencial_habilitada: habilitada,
			};
		} catch (err) {
			if (isBancoIndisponivelError(err)) {
				return { database_url };
			}
			throw err;
		}
	},

	async buscarVendaSemEstoque() {
		const sessao = await obterSessao();
		if (!sessao.idempresa) return "0";
		const { buscarConfiguracaoPdvRemota } = await import("../api/client");
		const remota = await buscarConfiguracaoPdvRemota(sessao.idempresa);
		return remota.venda_sem_estoque === "1" ? "1" : "0";
	},

	async buscarEmitirNfe55Cnpj() {
		const sessao = await obterSessao();
		if (!sessao.idempresa) return "0";
		const { buscarConfiguracaoPdvRemota } = await import("../api/client");
		const remota = await buscarConfiguracaoPdvRemota(sessao.idempresa);
		return remota.emitir_nfe55_cnpj === "1" ? "1" : "0";
	},

	async salvarEmitirNfe55Cnpj(habilitada: boolean) {
		const sessao = await obterSessao();
		if (!sessao.idempresa) {
			throw new Error("Empresa não selecionada");
		}
		const { salvarEmitirNfe55CnpjRemota } = await import("../api/client");
		await salvarEmitirNfe55CnpjRemota(sessao.idempresa, habilitada === true);
		return habilitada === true ? "1" : "0";
	},

	async buscarDestacarIbsCbsDanfce() {
		const local = await getConfig("destacar_ibs_cbs_danfce", "1");
		const sessao = await obterSessao();
		if (!sessao.idempresa) return local === "0" ? "0" : "1";
		try {
			const { buscarConfiguracaoPdvRemota } = await import("../api/client");
			const remota = await buscarConfiguracaoPdvRemota(sessao.idempresa);
			const valor = remota.destacar_ibs_cbs_danfce === "0" ? "0" : "1";
			await setConfig("destacar_ibs_cbs_danfce", valor);
			return valor;
		} catch {
			return local === "0" ? "0" : "1";
		}
	},

	async salvarDestacarIbsCbsDanfce(habilitada: boolean) {
		const sessao = await obterSessao();
		if (!sessao.idempresa) {
			throw new Error("Empresa não selecionada");
		}
		const { salvarDestacarIbsCbsDanfceRemota } = await import("../api/client");
		await salvarDestacarIbsCbsDanfceRemota(
			sessao.idempresa,
			habilitada === true,
		);
		const valor = habilitada === true ? "1" : "0";
		await setConfig("destacar_ibs_cbs_danfce", valor);
		return valor;
	},

	async salvarVendaSemEstoque(habilitada: boolean) {
		const sessao = await obterSessao();
		if (!sessao.idempresa) {
			throw new Error("Empresa não selecionada");
		}
		const { salvarVendaSemEstoqueRemota } = await import("../api/client");
		await salvarVendaSemEstoqueRemota(sessao.idempresa, habilitada === true);
		return habilitada === true ? "1" : "0";
	},

	async saveConfig(dados: Record<string, string>) {
		const payload = { ...dados };
		let sessao: SessaoLocal | null = null;
		try {
			sessao = await obterSessao();
		} catch {
			sessao = null;
		}
		if (!sessaoTemGourmet(sessao?.modulogourmet)) {
			for (const chave of CHAVES_CONFIG_GOURMET) {
				delete payload[chave];
			}
		}
		await assertPodeSalvarConfig(payload);
		const { database_url, ...resto } = payload;
		if (database_url !== undefined) {
			const atual = obterDatabaseUrl();
			const url = database_url.trim() || DATABASE_URL_PADRAO;
			salvarDatabaseUrlArquivo(url);
			if (url !== atual || !isDbReady()) {
				await reconectarDb();
			}
		}
		if (resto.senha_gerencial !== undefined) {
			const senha = resto.senha_gerencial.trim();
			delete resto.senha_gerencial;
			delete resto.senha_gerencial_definida;
			if (senha) {
				const { hashSenhaGerencial } = await import("../db/senha-gerencial");
				const { salt, hash } = hashSenhaGerencial(senha);
				resto.senha_gerencial_salt = salt;
				resto.senha_gerencial_hash = hash;
				if (resto.senha_gerencial_habilitada === undefined) {
					resto.senha_gerencial_habilitada = "1";
				}
			}
		}
		if (resto.senha_gerencial_habilitada !== undefined) {
			resto.senha_gerencial_habilitada =
				resto.senha_gerencial_habilitada === "0" ? "0" : "1";
		}
		if (Object.keys(resto).length) {
			await validarIdentidadeAoSalvar(resto);
			const modo = normalizarModoPdv(
				resto.pdv_modo ?? (await getConfig("pdv_modo", "principal")),
			);
			if (modo === "principal" && resto.numeropdv !== undefined) {
				const numero = parseNumeroPdv(resto.numeropdv);
				if (numero) {
					await assertNumeroPrincipalLivre(numero);
				}
			}
		}
		const saved = Object.keys(resto).length
			? await salvarConfiguracoes(resto)
			: {};
		if (resto.iniciar_fullscreen !== undefined) {
			const { aplicarFullscreenNaJanela } = await import(
				"../janela-fullscreen"
			);
			const win =
				BrowserWindow.getFocusedWindow() ??
				BrowserWindow.getAllWindows().find((w) => !w.isDestroyed()) ??
				null;
			aplicarFullscreenNaJanela(win, resto.iniciar_fullscreen !== "0");
		}
		if (
			resto.lan_habilitada !== undefined ||
			resto.lan_porta !== undefined ||
			resto.pdv_modo !== undefined
		) {
			const { restartLanServer } = await import("../lan-api/server");
			await restartLanServer();
		}
		if (await ehSecundario()) {
			await puxarDoPrincipal().catch(() => undefined);
		}
		if (
			resto.tecnibra_habilitada !== undefined ||
			resto.tecnibra_xml_path !== undefined ||
			resto.tecnibra_intervalo_ms !== undefined ||
			resto.tecnibra_xml_root !== undefined ||
			resto.tecnibra_xml_item !== undefined ||
			resto.tecnibra_casas_comanda !== undefined ||
			resto.tecnibra_ignorar_dv_comanda !== undefined
		) {
			await reiniciarTecnibra();
		}
		// Só religa o Baileys quando a flag muda. Templates não precisam
		// derrubar a sessão (isso matava o QR no meio do pair-device).
		if (resto.whatsapp_habilitado !== undefined) {
			const ligado = resto.whatsapp_habilitado === "1";
			if (ligado) {
				await iniciarWhatsapp().catch(() => undefined);
			} else {
				await desconectarWhatsapp().catch(() => undefined);
			}
		}
		if (
			resto.sitef_habilitado !== undefined ||
			resto.sitef_ip !== undefined ||
			resto.sitef_loja !== undefined ||
			resto.sitef_terminal !== undefined ||
			resto.sitef_parametros !== undefined ||
			resto.sitef_porta_pinpad !== undefined ||
			resto.sitef_dll_path !== undefined
		) {
			const { resetarDllCarregada } = await import("../integracao/sitef/dll");
			const { resetarConfiguracaoSitef } = await import(
				"../integracao/sitef/servico"
			);
			resetarDllCarregada();
			resetarConfiguracaoSitef();
		}
		if (
			resto.balanca_habilitada !== undefined ||
			resto.balanca_porta !== undefined ||
			resto.balanca_baud !== undefined ||
			resto.balanca_protocolo !== undefined
		) {
			await resetarConexaoBalanca();
		}
		if (
			resto.backup_habilitado !== undefined ||
			resto.backup_pasta !== undefined ||
			resto.backup_frequencia !== undefined ||
			resto.backup_hora !== undefined ||
			resto.backup_manter !== undefined
		) {
			await reiniciarBackupAgendado();
		}
		return { ...saved, database_url: obterDatabaseUrl() };
	},

	async statusTecnibra() {
		return statusTecnibra();
	},

	async "whatsapp.status"() {
		if (await ehSecundario()) {
			return {
				...statusWhatsapp(),
				habilitado: false,
				status: "desconectado" as const,
				indisponivel: true,
				motivo: "WhatsApp só no PDV principal",
			};
		}
		const sessao = isDbReady() ? await obterWhatsappSessao() : null;
		const runtime = statusWhatsapp();
		// Runtime tem prioridade no QR (atualiza antes do DB e sobrevive a closes transitórios).
		const ultimoQr = runtime.ultimoQr ?? sessao?.ultimo_qr ?? null;
		const status =
			runtime.status === "aguardando_qr" || runtime.status === "conectado"
				? runtime.status
				: (sessao?.status ?? runtime.status);
		return {
			...runtime,
			status: ultimoQr && status !== "conectado" ? "aguardando_qr" : status,
			ultimoQr,
			ultimoErro: runtime.ultimoErro ?? sessao?.ultimo_erro ?? null,
			atualizadoem: runtime.atualizadoem ?? sessao?.atualizadoem ?? null,
			indisponivel: false,
		};
	},

	async "whatsapp.obterQr"() {
		if (await ehSecundario()) {
			throw new Error("WhatsApp só no PDV principal");
		}
		const st = await localApi["whatsapp.status"]();
		const qr = st.ultimoQr;
		if (!qr) {
			return { qr: null, svg: null, status: st.status };
		}
		try {
			return { qr, svg: svgQrCode(qr), status: st.status };
		} catch (err) {
			console.error(
				"[whatsapp] falha ao gerar SVG do QR:",
				err instanceof Error ? err.message : err,
			);
			return { qr, svg: null, status: st.status };
		}
	},

	async "whatsapp.reconectar"() {
		if (await ehSecundario()) {
			throw new Error("WhatsApp só no PDV principal");
		}
		await reconectarWhatsapp();
		return localApi["whatsapp.status"]();
	},

	async "whatsapp.desconectar"() {
		if (await ehSecundario()) {
			throw new Error("WhatsApp só no PDV principal");
		}
		await desconectarWhatsapp();
		return localApi["whatsapp.status"]();
	},

	async "whatsapp.iniciar"() {
		if (await ehSecundario()) {
			throw new Error("WhatsApp só no PDV principal");
		}
		await iniciarWhatsapp();
		return localApi["whatsapp.status"]();
	},

	async "whatsapp.listarMensagens"(params: {
		idconta?: string;
		telefone?: string;
	}) {
		await assertModuloGourmet();
		const telefone = normalizarTelefoneE164(params.telefone ?? "");
		let conversa = params.idconta
			? await buscarConversaPorConta(params.idconta)
			: null;
		if (!conversa && telefone) {
			conversa = await obterOuCriarConversa({
				telefoneE164: telefone,
				idconta: params.idconta ?? null,
			});
		}
		if (!conversa) {
			return { conversa: null, mensagens: [] };
		}
		const mensagens = await listarMensagensConversa(conversa.id);
		return { conversa, mensagens };
	},

	async "whatsapp.enviarMensagem"(params: {
		idconta?: string;
		telefone?: string;
		corpo: string;
	}) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			throw new Error("WhatsApp só no PDV principal");
		}
		let telefone = normalizarTelefoneE164(params.telefone ?? "");
		if (!telefone && params.idconta) {
			const conta = await obterContaMesa(params.idconta);
			telefone = normalizarTelefoneE164(conta?.telefone ?? "");
		}
		if (!telefone) {
			throw new Error("Informe o telefone do cliente");
		}
		return enviarTextoWhatsapp({
			telefoneE164: telefone,
			corpo: params.corpo,
			idconta: params.idconta ?? null,
		});
	},

	async "whatsapp.marcarLidas"(params: {
		idconta?: string;
		telefone?: string;
	}) {
		await assertModuloGourmet();
		const conversa = params.idconta
			? await buscarConversaPorConta(params.idconta)
			: null;
		if (!conversa) return { ok: true };
		await marcarConversaLida(conversa.id);
		return { ok: true };
	},

	async "whatsapp.contarNaoLidas"() {
		if (!(await isDbReady())) return 0;
		try {
			return await contarNaoLidasWhatsapp();
		} catch {
			return 0;
		}
	},

	async "whatsapp.naoLidasPorConta"() {
		if (!(await isDbReady())) return [];
		try {
			return await naoLidasPorConta();
		} catch {
			return [];
		}
	},

	async "sitef.status"() {
		return statusSitef();
	},

	async "sitef.pagar"(params: {
		valor: number;
		cupom?: string;
		operador?: string;
	}) {
		return sitefPagar(params);
	},

	async "sitef.cancelar"(params: {
		nsu?: string | null;
		valor?: number;
		cupom?: string;
		operador?: string;
	}) {
		return sitefCancelar(params);
	},

	async "balanca.status"() {
		return statusBalanca();
	},

	async "balanca.lerPeso"() {
		return lerPesoBalanca();
	},

	async "balanca.listarPortas"() {
		return listarPortasBalanca();
	},

	async "balanca.testar"() {
		return testarBalanca();
	},

	async listarEmpresasLan() {
		const sessao = await obterSessao();
		if (!sessaoPdvProntaParaPos(sessao)) {
			throw new Error(
				"Faça login e selecione a empresa no PDV antes de usar o POS.",
			);
		}
		return [
			{
				id: sessao.idempresa as string,
				nome: sessao.nomeempresa || "Empresa",
			},
		];
	},

	async catalogoCarga() {
		return listarCatalogoCarga();
	},

	async buscarClientes(termo?: string) {
		return buscarClientesLocal(termo ?? "", 20);
	},

	async listarBandeirasCartao() {
		return listarBandeirasCartaoLocal();
	},

	async listarMeiosPagamento() {
		return listarMeiosPagamentoLocal();
	},

	async statusLan() {
		const { statusLanAtual } = await import("../lan-api/server");
		const atual = statusLanAtual();
		let habilitada = atual.habilitada;
		let portaConfigurada = 5050;
		try {
			habilitada = (await getConfig("lan_habilitada", "1")) === "1";
			portaConfigurada = Number(await getConfig("lan_porta", "5050")) || 5050;
		} catch {
			// banco ainda indisponível — usa o que o servidor já sabe
		}
		return {
			habilitada,
			ouvindo: atual.ouvindo,
			porta: atual.porta,
			portaConfigurada,
			ips: atual.ips,
			erro: atual.erro,
			motivo: atual.motivo,
		};
	},

	async conexoesQrPos() {
		const { statusLanAtual } = await import("../lan-api/server");
		const atual = statusLanAtual();
		if (!atual.ouvindo || atual.porta <= 0) {
			return [];
		}
		return criarConexoesQrPos(atual.ips, atual.porta);
	},

	async reiniciarLan() {
		const { restartLanServer } = await import("../lan-api/server");
		return restartLanServer();
	},

	async listarImpressoras() {
		return listarImpressoras();
	},

	async testarImpressora(destino: {
		tipo: "sistema" | "rede" | "arquivo";
		nome?: string;
		host?: string;
		porta?: number;
	}) {
		return testarImpressora(destino);
	},

	async abrirCaixa(valorabertura: number) {
		const caixa = await abrirCaixa(valorabertura);
		void processarOutbox();
		return caixa;
	},

	async resumoTurnoCaixa() {
		return calcularResumoTurnoAberto();
	},

	async listarItensVendidosTurno() {
		return listarItensVendidosTurnoAberto();
	},

	async imprimirItensVendidosTurno(dados?: {
		nomeempresa?: string | null;
		username?: string | null;
		numeropdv: number;
		abertoem: string;
		itens: Array<{ descricao: string; quantidade: number }>;
	}) {
		if (dados) {
			return imprimirItensVendidosTurno({
				nomeempresa: dados.nomeempresa,
				username: dados.username,
				numeropdv: dados.numeropdv,
				abertoem: dados.abertoem,
				emitidoem: new Date().toISOString(),
				itens: dados.itens,
			});
		}
		const [caixa, sessao, itens] = await Promise.all([
			caixaAberto(),
			obterSessao(),
			listarItensVendidosTurnoAberto(),
		]);
		if (!caixa) {
			throw new Error("Nenhum caixa aberto para este operador");
		}
		return imprimirItensVendidosTurno({
			nomeempresa: sessao.nomeempresa,
			username: sessao.username,
			numeropdv: caixa.numeropdv,
			abertoem: caixa.abertoem,
			emitidoem: new Date().toISOString(),
			itens: itens.map((item) => ({
				descricao: item.descricao,
				quantidade: item.quantidade,
			})),
		});
	},

	async registrarSangria(params: {
		valor: number;
		motivo?: string | null;
		senha?: string;
		imprimir?: boolean;
	}) {
		const resultado = await registrarSangriaCaixa({
			valor: params.valor,
			motivo: params.motivo,
			senha: params.senha,
		});
		if (params.imprimir !== false) {
			try {
				await imprimirComprovanteSangriaCaixa({
					nomeempresa: resultado.nomeempresa,
					username: resultado.sangria.username,
					numeropdv: resultado.sangria.numeropdv,
					datahora: resultado.sangria.criadoem,
					valor: resultado.sangria.valor,
					motivo: resultado.sangria.motivo,
					saldoRestanteGaveta: resultado.saldoRestanteGaveta,
				});
			} catch (err) {
				console.error(
					"Falha ao imprimir comprovante de sangria:",
					err instanceof Error ? err.message : err,
				);
			}
		}
		return resultado;
	},

	async listarSangriasTurno() {
		return listarSangriasTurnoAberto();
	},

	async imprimirComprovanteSangria(dados: {
		valor: number;
		motivo?: string | null;
		datahora?: string;
		saldoRestanteGaveta?: number;
	}) {
		const [caixa, sessao] = await Promise.all([caixaAberto(), obterSessao()]);
		return imprimirComprovanteSangriaCaixa({
			nomeempresa: sessao.nomeempresa,
			username: sessao.username ?? caixa?.username,
			numeropdv: caixa?.numeropdv ?? 1,
			datahora: dados.datahora ?? new Date().toISOString(),
			valor: dados.valor,
			motivo: dados.motivo,
			saldoRestanteGaveta: dados.saldoRestanteGaveta,
		});
	},

	async fecharCaixa(saldoinformado: number, observacao?: string) {
		const fechamento = await fecharCaixa({
			saldoinformado: Number(saldoinformado) || 0,
			observacao,
		});
		void processarOutbox();
		void executarBackupPdv({ motivo: "caixa" }).catch((err) => {
			console.error(
				err instanceof Error
					? err.message
					: "Falha no backup ao fechar o caixa",
			);
		});
		try {
			await imprimirComprovanteFechamentoCaixa({
				nomeempresa: fechamento.nomeempresa,
				username: fechamento.username,
				numeropdv: fechamento.numeropdv,
				abertoem: fechamento.abertoem,
				fechadoem: fechamento.fechadoem,
				resumo: fechamento.resumo,
				conferencia: fechamento.conferencia,
				observacao: fechamento.observacao,
			});
		} catch (err) {
			console.error(
				err instanceof Error
					? err.message
					: "Falha ao imprimir comprovante de caixa",
			);
		}
		return {
			ok: true as const,
			itensVendidos: fechamento.itensVendidos,
			vendasTurno: fechamento.vendasTurno,
			nomeempresa: fechamento.nomeempresa,
			username: fechamento.username,
			numeropdv: fechamento.numeropdv,
			abertoem: fechamento.abertoem,
			fechadoem: fechamento.fechadoem,
		};
	},

	async buscarProdutos(termo?: string) {
		return buscarProdutosLocal(termo ?? "", 80);
	},

	async buscarProdutosPaginado(termo?: string, page?: number, limit?: number) {
		return buscarProdutosLocalPaginado(termo ?? "", page ?? 1, limit ?? 24);
	},

	async listarAtalhos() {
		return listarAtalhos();
	},

	async salvarAtalhos(ids: string[]) {
		if (await ehSecundario()) {
			throw new Error(
				"No PDV secundário os atalhos vêm do principal. Configure no PDV principal e use Carga local.",
			);
		}
		const unicos = [...new Set(ids.filter(Boolean))];
		await persistirAtalhosLocal(unicos);
		const sessao = await obterSessao();
		if (!sessao.token || !sessao.idempresa) {
			return {
				ok: true as const,
				quantidade: unicos.length,
				nuvem: false,
			};
		}
		try {
			await substituirAtalhosRemotos(sessao.idempresa, unicos);
			return {
				ok: true as const,
				quantidade: unicos.length,
				nuvem: true,
			};
		} catch {
			await enfileirarOutbox("atalhos_pdv", {
				idempresa: sessao.idempresa,
				idsProdutos: unicos,
			});
			return {
				ok: true as const,
				quantidade: unicos.length,
				nuvem: false,
			};
		}
	},

	async listarGrupos() {
		return listarGruposLocal();
	},

	async listarProdutosPorGrupo(idgrupo: string, termo?: string) {
		return listarProdutosPorGrupo(idgrupo, termo ?? "", 200);
	},

	async listarProdutosPorGrupoPaginado(
		idgrupo: string,
		page?: number,
		limit?: number,
		termo?: string,
	) {
		return listarProdutosPorGrupoPaginado(
			idgrupo,
			page ?? 1,
			limit ?? 24,
			termo ?? "",
		);
	},

	async listarGruposGourmet() {
		return listarGruposGourmetLocal();
	},

	async listarProdutosPorGrupoGourmet(idgrupogourmet: string, termo?: string) {
		return listarProdutosPorGrupoGourmet(idgrupogourmet, termo ?? "", 200);
	},

	async listarProdutosPorGrupoGourmetPaginado(
		idgrupogourmet: string,
		page?: number,
		limit?: number,
		termo?: string,
	) {
		return listarProdutosPorGrupoGourmetPaginado(
			idgrupogourmet,
			page ?? 1,
			limit ?? 24,
			termo ?? "",
		);
	},

	async listarPizzas(excetoId?: string) {
		return listarPizzasLocal(excetoId ?? "", 200);
	},

	async listarMapeamentoImpressorasGourmet() {
		return listarMapeamentoImpressorasGourmet();
	},

	async salvarMapeamentoImpressorasGourmet(
		itens: Array<{
			idgrupogourmet: string;
			destino?: string;
			impressora_nome?: string;
			host?: string;
			porta?: number;
		}>,
	) {
		await salvarMapeamentoImpressorasGourmet(itens);
		return { ok: true };
	},

	async buscarProdutoPorEan(ean: string) {
		return buscarProdutoPorEan(ean);
	},

	async buscarLeituraCodigoBarras(codigo: string) {
		const lido = codigo.trim();
		if (!lido) return null;
		const cfg = configEtiquetaDeMapa(await getAllConfig());
		const parse = parsearEtiquetaBalanca(lido, cfg);
		if (parse) {
			const produto = await buscarProdutoPorCodigo(parse.codigo);
			if (produto) {
				const lancamento = montarLancamentoEtiqueta(produto, parse, cfg);
				return {
					produto,
					...lancamento,
					origem: "etiqueta-balanca" as const,
				};
			}
		}
		const porEan = await buscarProdutoPorEan(lido);
		if (porEan) {
			return {
				produto: porEan,
				quantidade: 1,
				precounitario: porEan.preco,
				precototal: porEan.preco,
				pesado: false,
				origem: "ean" as const,
			};
		}
		if (/^\d+$/.test(lido)) {
			const plu = Number(lido);
			if (Number.isInteger(plu) && plu > 0) {
				const porCodigo = await buscarProdutoPorCodigo(plu);
				if (porCodigo) {
					return {
						produto: porCodigo,
						quantidade: 1,
						precounitario: porCodigo.preco,
						precototal: porCodigo.preco,
						pesado: false,
						origem: "ean" as const,
					};
				}
			}
			return null;
		}
		const porNome = await buscarProdutosLocal(lido, 8);
		if (porNome.length === 1) {
			const produto = porNome[0];
			return {
				produto,
				quantidade: 1,
				precounitario: produto.preco,
				precototal: produto.preco,
				pesado: false,
				origem: "nome" as const,
			};
		}
		return null;
	},

	async syncAgora() {
		const carga = await executarCargaLocal();
		const pull = {
			produtos: carga.produtos,
			grupos: carga.grupos,
			gruposGourmet: carga.gruposGourmet,
			atalhos: carga.atalhos,
			clientes: carga.clientes,
			bandeiras: carga.bandeiras,
			meiosPagamento: carga.meiosPagamento,
			acessoNegado: carga.acessoNegado,
		};
		const outbox = await processarOutbox();
		return { pull, outbox, pendentes: await contarOutboxPendentes() };
	},

	/** Processa só a fila outbox (sem nova carga de catálogo). */
	async processarOutboxAgora() {
		if (await ehSecundario()) {
			return { outbox: null, pendentes: 0 };
		}
		const outbox = await processarOutbox();
		return { outbox, pendentes: await contarOutboxPendentes() };
	},

	async sincronizarFiscalPdv() {
		if (await ehSecundario()) {
			throw new Error("Sincronize o certificado no PDV principal.");
		}
		const resultado = await puxarFiscalRetaguarda();
		if (!resultado.ok) {
			throw new Error(resultado.erro ?? "Falha ao buscar dados fiscais");
		}
		return resultado;
	},

	async definirProximoNumeroNfce(numero: number) {
		if (await ehSecundario()) {
			throw new Error("A numeração NFC-e só é gravada no PDV principal.");
		}
		const proximo = Math.floor(Number(numero));
		if (!Number.isInteger(proximo) || proximo < 1) {
			throw new Error("O próximo número deve ser um inteiro maior que zero.");
		}
		await atualizarNumeracaoNfce({ proximo_numero: proximo });
		return { proximoNumero: proximo };
	},

	async statusFiscalPdv() {
		const numeracao = await obterNumeracaoNfce().catch(() => null);
		return {
			apelido: await getConfig("certificado_apelido", ""),
			validade: await getConfig("certificado_validade", ""),
			serie: numeracao?.serie ?? null,
			proximoNumero: numeracao?.proximo_numero ?? null,
			ultimaSync: await getConfig("fiscal_ultima_sync", ""),
			erro: await getConfig("fiscal_sync_erro", ""),
			caminho: await getConfig("certificado_path", ""),
		};
	},

	async listarTerminaisPdv() {
		return obterTerminaisPdvLocais();
	},

	async cargaLocal() {
		return executarCargaLocal();
	},

	async testarPrincipal(params: {
		host: string;
		porta: string;
		numeropdv: string;
	}) {
		return testarConexaoPrincipal(params);
	},

	async buscarTerminaisPrincipal(params: { host: string; porta: string }) {
		return buscarOpcoesPdvNoPrincipal(params);
	},

	async conectarPrincipal() {
		const { conectarNoPrincipal } = await import("../pdv-secundario/servico");
		return conectarNoPrincipal();
	},

	async criarVendaRapida(input: {
		itens: ItemCarrinho[];
		lancamentos?: LancamentoPagamento[];
		meio?: MeioPagamento;
		troco?: number;
		cliente?: ClienteVenda | null;
		valordesconto?: number;
		garcom?: string | null;
	}) {
		const desconto = Number(input.valordesconto) || 0;
		const subtotal = input.itens.reduce(
			(acc, item) => acc + item.precototal,
			0,
		);
		const total = Math.max(0, subtotal - desconto);
		const lancamentos = input.lancamentos?.length
			? input.lancamentos
			: [lancamentoUnico(input.meio ?? "DINHEIRO", total)];
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const result = await remoto.criarVendaRapidaRemoto({
				...input,
				lancamentos,
				valordesconto: desconto,
			});
			avisarTecnibra();
			return result;
		}
		const venda = await criarVendaRapida({
			itens: input.itens,
			lancamentos,
			troco: input.troco,
			cliente: input.cliente,
			valordesconto: desconto,
		});
		const fiscal = await concluirFiscalVenda(venda.id);

		// Em rejeição NFC-e o cupom não fiscal já foi impresso; não imprime produção/pedido.
		if (fiscal.modo !== "erro") {
			const sessao = await obterSessao();
			void imprimirProducaoPedido({
				origem: "Balcão",
				garcom: input.garcom?.trim() || sessao.username,
				itens: input.itens,
			});
		}

		void processarOutbox();
		return { venda, fiscal };
	},

	async listarVendas(limit?: number) {
		const lim = normalizarLimiteHistoricoVendas(
			limit ?? LIMITE_HISTORICO_VENDAS,
		);
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			// Secundário usa a mesma API LAN; o principal aplica o limite.
			return remoto.listarVendasRemoto(lim);
		}
		return listarVendas(lim);
	},

	async listarVendasNaoSincronizadas() {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			const vendas = await remoto.listarVendasRemoto();
			return vendas.filter(
				(v) =>
					v.sync_status === "pendente" ||
					v.nfce_status === "pendente" ||
					v.nfce_status === "pendente_contingencia" ||
					v.nfce_status === "contingencia" ||
					(v.nfce_status === "erro" && v.idremoto),
			);
		}
		return listarVendasNaoSincronizadas(100);
	},

	async sincronizarNfce() {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.sincronizarNfceRemoto();
		}
		return reconciliarNfce();
	},

	async enviarParaRetaguarda() {
		if (await ehSecundario()) {
			throw new Error(
				"No PDV secundário a sincronização com a retaguarda é feita no PDV principal (onde fica o banco local).",
			);
		}
		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Verifique a internet e tente novamente.",
			);
		}
		const reparo = await repararFilaSyncVendasPendentes();
		const outbox = await processarOutbox();
		const nfceAtualizadas = await puxarNfceDaRetaguarda(80);
		const pendentes = await contarOutboxPendentes();
		return {
			outboxProcessados: outbox.processados,
			outboxErros: outbox.erros,
			totalVendas: outbox.totalVendas,
			vendasConfirmadas: outbox.vendasConfirmadas,
			restantes: outbox.restantes,
			primeiraFalha: outbox.primeiraFalha,
			detalhes: outbox.detalhes,
			motivoParada: outbox.motivoParada,
			reparo,
			nfceAtualizadas,
			pendentes,
		};
	},

	/**
	 * Processa outbox/contingência e retransmite em lote todas as NFC-e
	 * locais ainda pendentes (contingência, pendente ou erro).
	 */
	async transmitirTodasNfcePendentes() {
		if (await ehSecundario()) {
			throw new Error(
				"No PDV secundário a sincronização com a retaguarda é feita no PDV principal.",
			);
		}
		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Verifique a internet e tente novamente.",
			);
		}

		const pendentesSync = (await listarVendasNaoSincronizadas(100)).filter(
			(venda) => venda.sync_status === "pendente",
		);
		if (pendentesSync.length > 0) {
			throw new Error(
				`Há ${pendentesSync.length} cupom(ns) não sincronizado(s) com a retaguarda. Use "Enviar para retaguarda" antes de transmitir as pendentes.`,
			);
		}

		const outbox = await processarOutbox();
		await sincronizarFiscalPdv().catch(() => undefined);
		const vendas = await listarVendasNaoSincronizadas(100);
		const elegiveis = vendas.filter((venda) => {
			const status = venda.nfce_status;
			return (
				status === "pendente" ||
				status === "pendente_contingencia" ||
				status === "contingencia" ||
				status === "erro" ||
				status === "erro_config"
			);
		});

		let sucesso = 0;
		let falhas = 0;
		const detalhes: Array<{
			vendaId: string;
			sucesso: boolean;
			mensagem: string;
		}> = [];

		for (const venda of elegiveis) {
			try {
				const result = await localApi.retransmitirNfce(venda.id);
				const ok = result.modo !== "erro";
				if (ok) {
					sucesso += 1;
				} else {
					falhas += 1;
				}
				detalhes.push({
					vendaId: venda.id,
					sucesso: ok,
					mensagem: result.mensagem,
				});
			} catch (err) {
				falhas += 1;
				detalhes.push({
					vendaId: venda.id,
					sucesso: false,
					mensagem:
						err instanceof Error ? err.message : "Falha ao retransmitir NFC-e",
				});
			}
		}

		const nfceAtualizadas = await puxarNfceDaRetaguarda(80);
		const outboxPendentes = await contarOutboxPendentes();

		return {
			outboxProcessados: outbox.processados,
			outboxErros: outbox.erros,
			outboxPendentes,
			nfceAtualizadas,
			total: elegiveis.length,
			sucesso,
			falhas,
			detalhes,
		};
	},

	async listarConflitosNumeracaoNfce() {
		if (await ehSecundario()) {
			throw new Error(
				"No PDV secundário a sincronização com a retaguarda é feita no PDV principal.",
			);
		}
		return listarConflitosNumeracaoNfceUi();
	},

	async reemitirContingenciaComNovaNumeracao(vendaId: string) {
		if (await ehSecundario()) {
			throw new Error(
				"No PDV secundário a sincronização com a retaguarda é feita no PDV principal.",
			);
		}
		const resultado = await executarReemitirContingenciaNovaNumeracao({
			idvenda: vendaId,
		});
		if (resultado.modo === "contingencia" && resultado.chave) {
			try {
				await imprimirDanfce({
					vendaId,
					chave: resultado.chave,
					contingencia: true,
					motivo: "Reemissão por conflito de numeração",
				});
			} catch {
				/* impressão best-effort */
			}
		}
		return resultado;
	},

	async obterVenda(id: string) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.obterVendaRemoto(id);
		}
		return obterVenda(id);
	},

	async listarMesas() {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.listarMesasRemoto();
		}
		return listarMesas();
	},

	async obterMesa(numero: number) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.obterMesaRemoto(numero);
		}
		return obterMesa(numero);
	},

	async obterContaPorNumero(numero: number) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.obterContaPorNumeroRemoto(numero);
		}
		return obterContaPorNumero(numero);
	},

	async limparContasVazias() {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			const removidas = await remoto.limparContasVaziasRemoto();
			avisarTecnibra();
			return removidas;
		}
		const removidas = await limparContasVazias();
		avisarTecnibra();
		return removidas;
	},

	async listarVistoria(filtro?: FiltroVistoria | null) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.listarVistoriaRemoto(filtro ?? undefined);
		}
		return listarVistoria(filtro ?? undefined);
	},

	async cancelarContaMesa(idconta: string, ator?: AtorVistoria | null) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const result = await remoto.cancelarContaMesaRemoto(
				idconta,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return result;
		}
		const conta = await obterContaMesa(idconta);
		await cancelarContaMesaRepo(idconta, ator);
		if (conta && ehModalidadeEntrega(conta.modalidade)) {
			void notificarStatusPedidoWhatsapp({
				idconta: conta.id,
				telefone: conta.telefone,
				nomecliente: conta.nomecliente,
				protocolo: conta.orderidintegracao ?? conta.senha_chamada,
				modalidade: conta.modalidade,
				statusEntrega: "cancelado",
			}).catch(() => {
				// WhatsApp não impede o cancelamento
			});
		}
		avisarTecnibra();
		return { ok: true as const };
	},

	async cancelarItemConta(
		idconta: string,
		iditem: string,
		senha?: string,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.cancelarItemContaRemoto(
				idconta,
				iditem,
				senha,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await cancelarItemContaRepo(idconta, iditem, senha, ator);
		avisarTecnibra();
		return conta;
	},

	async abrirContaMesa(
		numero: number,
		nomecliente?: string,
		telefone?: string | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.abrirContaMesaRemoto(
				numero,
				nomecliente,
				telefone,
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await abrirContaMesa(numero, nomecliente, telefone);
		avisarTecnibra();
		return conta;
	},

	async obterContaMesa(id: string) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.obterContaMesaRemoto(id);
		}
		return obterContaMesa(id);
	},

	async adicionarItemConta(
		idconta: string,
		item: {
			idproduto: string;
			descricao: string;
			quantidade: number;
			precounitario: number;
			observacao?: string | null;
			iditem?: string | null;
		},
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.adicionarItemContaRemoto(
				idconta,
				item,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await adicionarItemConta(idconta, item, ator);
		avisarTecnibra();
		return conta;
	},

	async atualizarNomeClienteConta(idconta: string, nomecliente: string) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.atualizarNomeClienteContaRemoto(idconta, nomecliente);
		}
		return atualizarNomeClienteConta(idconta, nomecliente);
	},

	async enviarPedidoConta(
		idconta: string,
		clientOrderId: string,
		itens: Array<{
			idproduto: string;
			quantidade: number;
			observacao?: string | null;
			idprodutomeio?: string | null;
		}>,
		observacaoPedido?: string | null,
		mesaFisica?: string | null,
		localizacao?: string | null,
		garcom?: string | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		const obs = observacaoPedido?.trim() || null;
		const mesa = mesaFisica?.trim() || null;
		const local = localizacao?.trim() || null;
		if (await ehSecundario()) {
			const conta = await remoto.enviarPedidoContaRemoto(
				idconta,
				clientOrderId,
				itens,
				obs,
				mesa,
				local,
				garcom?.trim() || (await obterSessao()).username,
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await enviarPedidoConta({
			idconta,
			clientOrderId,
			itens,
			observacaoPedido: obs,
			mesaFisica: mesa,
			localizacao: local,
			garcom,
		});
		if (conta.pedidoNovo) {
			try {
				const sessao = await obterSessao();
				void imprimirProducaoPedido({
					origem: await rotuloOrigemConta(conta),
					cliente: conta.nomecliente,
					observacaoPedido: conta.observacaoPedido,
					mesaFisica: conta.mesaFisica,
					localizacao: conta.localizacao,
					garcom: conta.garcom || sessao.username,
					itens: conta.itensProducao,
				});
			} catch {
				// produção não falha o pedido
			}
		}
		avisarTecnibra();
		return conta;
	},

	async listarPedidosFila(pendentes: boolean) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.listarPedidosFilaRemoto(pendentes);
		}
		return listarPedidosFila(pendentes);
	},

	async listarPedidosProducao(idconta?: string) {
		const linhas = await listarPedidosFila(false);
		const filtradas = idconta
			? linhas.filter((linha) => linha.idconta === idconta)
			: linhas;
		const grupos = agruparLinhasPedidoFila(filtradas);
		const pedidos = [];
		for (const itens of grupos) {
			const primeiro = itens[0];
			if (!primeiro) {
				continue;
			}
			const conta = await obterContaMesa(primeiro.idconta);
			const origem = conta
				? await rotuloOrigemConta(conta)
				: await rotuloOrigemMesa(primeiro.numero_mesa);
			pedidos.push({
				clientOrderId: primeiro.client_order_id,
				idconta: primeiro.idconta,
				numeroMesa: primeiro.numero_mesa,
				nomecliente: primeiro.nomecliente,
				origem,
				criadoem: primeiro.criadoem,
				observacaoPedido: primeiro.observacao_pedido,
				mesaFisica: primeiro.mesa_fisica,
				localizacao: primeiro.localizacao,
				garcom: primeiro.garcom,
				status: itens.some((item) => item.status === "pendente")
					? "pendente"
					: "entregue",
				itens: itens.map((item) => ({
					id: item.id,
					idproduto: item.idproduto,
					descricao: item.descricao,
					quantidade: item.quantidade,
					observacao: item.observacao,
				})),
			});
		}
		return pedidos;
	},

	async reimprimirPedidoProducao(clientOrderId: string) {
		const id = clientOrderId.trim();
		if (!id) {
			throw new Error("Pedido inválido");
		}
		const pedidos = await localApi.listarPedidosProducao();
		const pedido = pedidos.find((item) => item.clientOrderId === id);
		if (!pedido) {
			throw new Error("Pedido não encontrado");
		}
		await imprimirProducaoPedido({
			origem: pedido.origem,
			cliente: pedido.nomecliente,
			observacaoPedido: pedido.observacaoPedido,
			mesaFisica: pedido.mesaFisica,
			localizacao: pedido.localizacao,
			garcom: pedido.garcom || (await obterSessao()).username,
			itens: pedido.itens,
			reimpressao: true,
		});
		return { ok: true };
	},

	async marcarPedidoEntregue(id: string) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.marcarPedidoEntregueRemoto(id);
		}
		await marcarPedidoEntregue(id);
		return { ok: true };
	},

	async limparFilaPedidos() {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.limparFilaPedidosRemoto();
		}
		await limparFilaPedidos();
		return { ok: true };
	},

	async adicionarItemNaMesa(
		numero: number,
		item: {
			idproduto: string;
			descricao: string;
			quantidade: number;
			precounitario: number;
			observacao?: string | null;
		},
		nomecliente?: string,
		garcom?: string | null,
		origem?: "pdv" | "pos",
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		const atorItem = garcom?.trim()
			? { usuario: garcom, origem: origem ?? "pos" }
			: undefined;
		if (await ehSecundario()) {
			const conta = await remoto.adicionarItemNaMesaRemoto(
				numero,
				item,
				nomecliente,
				await atorNoPrincipal(atorItem),
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await adicionarItemNaMesa(numero, item, nomecliente, atorItem);
		try {
			void imprimirProducaoPedido({
				origem: await rotuloOrigemMesa(conta.numero_mesa),
				cliente: conta.nomecliente,
				garcom: garcom?.trim() || (await obterSessao()).username,
				itens: [
					{
						idproduto: item.idproduto,
						descricao: item.descricao,
						quantidade: item.quantidade,
						observacao: item.observacao,
					},
				],
			});
		} catch {
			// produção não falha o pedido
		}
		avisarTecnibra();
		return conta;
	},

	async fecharContaMesa(
		idconta: string,
		lancamentosOuMeio: LancamentoPagamento[] | MeioPagamento,
		troco?: number,
		cliente?: ClienteVenda | null,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		const secundario = await ehSecundario();
		let lancamentos: LancamentoPagamento[];
		if (typeof lancamentosOuMeio === "string") {
			if (!ehMeioPagamento(lancamentosOuMeio)) {
				throw new Error("Meio de pagamento inválido");
			}
			const conta = secundario
				? await remoto.obterContaMesaRemoto(idconta)
				: await obterContaMesa(idconta);
			if (!conta) {
				throw new Error("Conta inválida");
			}
			lancamentos = [lancamentoUnico(lancamentosOuMeio, conta.valorrestante)];
		} else {
			lancamentos = lancamentosOuMeio;
		}
		if (secundario) {
			const result = await remoto.fecharContaMesaRemoto(
				idconta,
				lancamentos,
				troco,
				cliente,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return result;
		}
		const venda = await fecharContaMesa({
			idconta,
			lancamentos,
			troco,
			cliente,
			ator,
		});
		const fiscal = await concluirFiscalVenda(venda.id);

		void processarOutbox();
		avisarTecnibra();
		return { venda, fiscal };
	},

	async listarPedidosEntrega(statusFiltro?: string | null) {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.listarPedidosEntregaRemoto(statusFiltro);
		}
		return listarPedidosEntrega(statusFiltro);
	},

	async contarPedidosEntregaNovos() {
		await assertModuloGourmet();
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.contarPedidosEntregaNovosRemoto();
		}
		// Badge do menu: só pedidos cujo alerta ainda não foi visto.
		// Não soma WhatsApp nem o SQL de status "recebido" (isso duplicava o contador).
		return pedidosDeliveryNaoVistos();
	},

	async marcarPedidosDeliveryVistos() {
		marcarPedidosDeliveryVistos();
		return { ok: true as const };
	},

	async abrirPedidoEntrega(params: {
		modalidade: "delivery" | "retirada";
		nomecliente?: string | null;
		telefone?: string | null;
		endereco?: string | null;
		bairro?: string | null;
		complemento?: string | null;
		referencia?: string | null;
		valorentrega?: number | null;
		idcliente?: string | null;
		obs?: string | null;
	}) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.abrirPedidoEntregaRemoto(params);
			avisarTecnibra();
			return conta;
		}
		const conta = await abrirPedidoEntrega(params);
		avisarTecnibra();
		return conta;
	},

	async atualizarStatusEntrega(
		idconta: string,
		status?: "recebido" | "producao" | "saiu" | "entregue" | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			return remoto.atualizarStatusEntregaRemoto(idconta, status);
		}
		const atualizada = await atualizarStatusEntrega(idconta, status);
		const notificar = () =>
			notificarStatusPedidoWhatsapp({
				idconta: atualizada.id,
				telefone: atualizada.telefone,
				nomecliente: atualizada.nomecliente,
				protocolo: atualizada.orderidintegracao ?? atualizada.senha_chamada,
				modalidade: atualizada.modalidade,
				statusEntrega: atualizada.status_entrega || "recebido",
				copiaPedido:
					atualizada.status_entrega === "producao"
						? copiaPedidoWhatsapp(atualizada)
						: undefined,
			});
		if (atualizada.status_entrega === "entregue") {
			try {
				await notificar();
			} catch {
				// notificação não falha o avanço de status
			}
			await finalizarConversaPorConta(atualizada.id);
		} else {
			void notificar().catch(() => {
				// notificação não falha o avanço de status
			});
		}
		return atualizada;
	},

	async aplicarTaxaEntrega(idconta: string, valorentrega: number) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.aplicarTaxaEntregaRemoto(
				idconta,
				valorentrega,
			);
			avisarTecnibra();
			return conta;
		}
		const conta = await aplicarTaxaEntrega(idconta, valorentrega);
		avisarTecnibra();
		return conta;
	},

	async atualizarDadosEntrega(
		idconta: string,
		dados: {
			nomecliente?: string | null;
			telefone?: string | null;
			endereco?: string | null;
			bairro?: string | null;
			complemento?: string | null;
			referencia?: string | null;
			obs?: string | null;
		},
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			return remoto.atualizarDadosEntregaRemoto(idconta, dados);
		}
		return atualizarDadosEntrega(idconta, dados);
	},

	async buscarClientesPdv(termo?: string, limit?: number) {
		await assertModuloGourmet();
		return buscarClientesPdv(termo, limit);
	},

	async salvarClientePdv(params: {
		id?: string;
		nome: string;
		telefone?: string | null;
		cnpjcpf?: string | null;
		endereco?: string | null;
		bairro?: string | null;
		complemento?: string | null;
		referencia?: string | null;
	}) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		return salvarClientePdv(params);
	},

	async ingestPedidoDelivery(params: {
		protocol: string;
		modalidade?: "delivery" | "retirada";
		nomecliente?: string | null;
		telefone?: string | null;
		endereco?: string | null;
		bairro?: string | null;
		complemento?: string | null;
		referencia?: string | null;
		documento?: string | null;
		valorentrega?: number | null;
		obs?: string | null;
		itens: Array<{
			idproduto?: string | null;
			ean?: string | null;
			codigo?: string | null;
			codigoproduto?: string | null;
			nomeproduto?: string | null;
			quantidade: number;
			precounitario?: number | null;
			observacao?: string | null;
			idprodutomeio?: string | null;
		}>;
	}) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		const result = await ingestPedidoDelivery(params);
		if (result.action === "created" && result.itensProducao.length) {
			try {
				void imprimirProducaoPedido({
					origem:
						(await rotuloOrigemConta(result.conta)) ||
						rotuloProducaoEntrega({
							modalidade: result.conta.modalidade,
							senhaChamada: result.conta.senha_chamada,
							protocolo: result.conta.orderidintegracao,
						}),
					cliente: result.conta.nomecliente,
					garcom: (await obterSessao()).username,
					itens: result.itensProducao,
				});
			} catch {
				// produção não falha o ingest
			}
		}
		if (result.action === "created") {
			avisarPedidoDeliveryNovo({
				id: result.conta.id,
				modalidade: result.conta.modalidade,
				senha: result.conta.senha_chamada,
				nomecliente: result.conta.nomecliente,
			});
			void notificarStatusPedidoWhatsapp({
				idconta: result.conta.id,
				telefone: result.conta.telefone,
				nomecliente: result.conta.nomecliente,
				protocolo: result.conta.orderidintegracao ?? result.conta.senha_chamada,
				modalidade: result.conta.modalidade,
				statusEntrega: result.conta.status_entrega || "producao",
				copiaPedido: copiaPedidoWhatsapp(result.conta),
			}).catch(() => {
				// notificação não falha o ingest
			});
		}
		avisarTecnibra();
		return result;
	},

	async aplicarAjustesConta(
		idconta: string,
		ajustes: {
			numeropessoas?: number;
			taxaAtiva?: boolean;
			desconto?: number;
			acrescimo?: number;
			senha?: string;
		},
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			return remoto.aplicarAjustesContaRemoto(idconta, ajustes);
		}
		return aplicarAjustesConta({ idconta, ...ajustes });
	},

	async validarSenhaGerencial(senha: string) {
		return validarSenhaGerencial(senha);
	},

	async senhaGerencialDefinida() {
		return senhaGerencialDefinida();
	},

	async senhaGerencialExigida() {
		return senhaGerencialExigida();
	},

	async imprimirPreConta(idconta: string) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.obterContaMesaRemoto(idconta);
			if (!conta) {
				throw new Error("Conta inválida");
			}
			return imprimirPreConta(conta);
		}
		return imprimirPreConta(idconta);
	},

	async imprimirEmergenciaContas() {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		const rotulo =
			(await getConfig("modelo_atendimento", "mesa")) === "comanda"
				? "Comanda"
				: "Mesa";
		const contas = await coletarContasEmergenciaSalao();
		if (!contas.length) {
			return { ok: false as const, vazio: true as const, qtd: 0 };
		}
		const impresso = await enviarImpressaoEmergenciaContas(contas, rotulo);
		return { ...impresso, vazio: false as const, qtd: contas.length };
	},

	async registrarPagamentoConta(
		idconta: string,
		lancamentos: LancamentoPagamento[],
		troco?: number,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const result = await remoto.registrarPagamentoContaRemoto(
				idconta,
				lancamentos,
				troco,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return result;
		}
		const result = await registrarPagamentoConta({
			idconta,
			lancamentos,
			troco,
			ator,
		});
		if (result.venda) {
			await concluirFiscalVenda(result.venda.id);
			void processarOutbox();
			avisarTecnibra();
		}
		return result;
	},

	async fecharFatiaItens(
		idconta: string,
		idsItens: string[],
		lancamentos: LancamentoPagamento[],
		troco?: number,
		cliente?: ClienteVenda | null,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const result = await remoto.fecharFatiaItensRemoto(
				idconta,
				idsItens,
				lancamentos,
				troco,
				cliente,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return result;
		}
		const result = await fecharFatiaItens({
			idconta,
			idsItens,
			lancamentos,
			troco,
			cliente,
			ator,
		});
		await concluirFiscalVenda(result.venda.id);
		void processarOutbox();
		avisarTecnibra();
		return result;
	},

	async transferirConta(idconta: string, numeroDestino: number) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.transferirContaRemoto(idconta, numeroDestino);
			avisarTecnibra();
			return conta;
		}
		const conta = await transferirConta(idconta, numeroDestino);
		avisarTecnibra();
		return conta;
	},

	async transferirItens(
		idcontaOrigem: string,
		idsItens: string[],
		numeroDestino: number,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const result = await remoto.transferirItensRemoto(
				idcontaOrigem,
				idsItens,
				numeroDestino,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return result;
		}
		const result = await transferirItens({
			idcontaOrigem,
			idsItens,
			numeroDestino,
			ator,
		});
		avisarTecnibra();
		return result;
	},

	async juntarContas(
		idOrigem: string,
		numeroDestino: number,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			const conta = await remoto.juntarContasRemoto(
				idOrigem,
				numeroDestino,
				await atorNoPrincipal(ator),
			);
			avisarTecnibra();
			return conta;
		}
		const mesa = await obterMesa(numeroDestino);
		if (!mesa.idconta) {
			throw new Error("Destino sem conta aberta");
		}
		const conta = await juntarContas(idOrigem, mesa.idconta, ator);
		avisarTecnibra();
		return conta;
	},

	async juntarVariasContas(
		idsOrigem: string[],
		idDestino: string,
		ator?: AtorVistoria | null,
	) {
		await assertModuloGourmet();
		await garantirOperacaoSecundario();
		if (await ehSecundario()) {
			throw new Error(
				"Juntar várias contas no secundário ainda não é suportado. Use o PDV principal.",
			);
		}
		const conta = await juntarVariasContasRepo(idsOrigem, idDestino, ator);
		avisarTecnibra();
		return conta;
	},

	async reimprimir(vendaId: string) {
		const nfce = await obterNfcePorVenda(vendaId);
		if (nfce?.chave) {
			return imprimirDanfce({
				vendaId,
				chave: nfce.chave ?? undefined,
				qrcode: nfce.qrcode ?? undefined,
				contingencia: nfce.tpemis === 9,
				motivo: nfce.motivo_contingencia ?? undefined,
			});
		}
		return imprimirCupomNaoFiscal(vendaId);
	},

	async retransmitirNfce(vendaId: string) {
		const venda = await obterVenda(vendaId);
		if (!venda) {
			throw new Error("Venda não encontrada");
		}

		const nfce = await obterNfcePorVenda(vendaId);
		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Tente novamente quando estiver online.",
			);
		}

		const sessao = await obterSessao();
		if (!sessao.idempresa || !sessao.userid) {
			throw new Error("Sessão inválida");
		}

		const { aplicarEmissaoNfceNaVendaLocal } = await import(
			"../fiscal/persistir-nfce-online"
		);

		if (
			nfce &&
			(nfce.status === "conflito_numeracao" ||
				venda.nfce_status === "conflito_numeracao")
		) {
			return {
				modo: "erro" as const,
				mensagem:
					"NFC-e com conflito de numeração. Use “Reemitir com nova numeração” em vez de retransmitir.",
			};
		}

		if (
			nfce &&
			nfce.tpemis === 9 &&
			nfce.status !== "transmitida" &&
			nfce.status !== "autorizada"
		) {
			const { xmlContingenciaEhLegado } = await import(
				"../fiscal/contingencia"
			);
			if (
				nfce.revisao_manual === 1 ||
				!nfce.xml ||
				xmlContingenciaEhLegado(nfce.xml)
			) {
				throw new Error(
					"XML de contingência legado ou incompleto. Transmissão automática bloqueada; encaminhe para revisão manual.",
				);
			}
			let notaRemotaJaExiste = false;
			if (venda.idremoto) {
				try {
					const remota = await buscarVendaPdvGourmet(venda.idremoto);
					notaRemotaJaExiste = Boolean(remota.idnotafiscalnfce);
				} catch {
					notaRemotaJaExiste = false;
				}
			}

			if (!notaRemotaJaExiste) {
				if (!venda.idremoto || venda.sync_status !== "sincronizado") {
					throw new Error(
						"Venda ainda não confirmada na retaguarda. Envie o cupom antes de transmitir a contingência.",
					);
				}
				await processarOutbox();
				const depois = await obterNfcePorVenda(vendaId);
				if (
					depois?.status === "transmitida" ||
					depois?.status === "autorizada"
				) {
					return {
						modo: "contingencia" as const,
						mensagem: "NFC-e de contingência enviada à retaguarda",
						chave: depois.chave ?? undefined,
					};
				}
				if (!nfce.xml) {
					throw new Error(
						"XML de contingência não encontrado para retransmitir",
					);
				}
				if (!nfce.data_contingencia) {
					throw new Error(
						"Data original da contingência não encontrada. Transmissão bloqueada para preservar dhCont.",
					);
				}
				const result = await transmitirNfceContingencia({
					idempresa: sessao.idempresa,
					idvenda: venda.idremoto,
					xml: nfce.xml,
					chave: nfce.chave ?? undefined,
					serie: nfce.serie,
					numero: nfce.numero,
					motivo: nfce.motivo_contingencia ?? "Contingencia offline PDV",
					datacontingencia: nfce.data_contingencia,
				});
				if (result.transmitida) {
					await marcarNfceTransmitida(nfce.id);
				}
				await atualizarVendaSync(vendaId, {
					nfce_status: result.transmitida ? "transmitida" : "contingencia",
				});
				return {
					modo: "contingencia" as const,
					mensagem: result.transmitida
						? "NFC-e de contingência enviada à retaguarda"
						: (result.erro ??
							"Contingência registrada na retaguarda, aguardando SEFAZ"),
					chave: nfce.chave ?? undefined,
				};
			}
		}

		if (!venda.idremoto) {
			const resultado = await emitirNfceOnlineDaVenda(vendaId);
			if (resultado.ok) {
				await imprimirDanfce({
					chave: resultado.chave,
					qrcode: resultado.qrCode,
					contingencia: false,
					vendaId,
				});
				return {
					modo: "online" as const,
					mensagem: "NFC-e autorizada",
					chave: resultado.chave,
					qrcode: resultado.qrCode,
				};
			}
			return {
				modo: "erro" as const,
				mensagem: resultado.cStat
					? `NFC-e rejeitada (${resultado.cStat}): ${resultado.erro}`
					: (resultado.erro ?? "Falha na retransmissão da NFC-e"),
				cStat: resultado.cStat,
			};
		}

		const emissao = await retransmitirNfceVendaPdv({
			idempresa: sessao.idempresa,
			idvenda: venda.idremoto,
		});
		await aplicarEmissaoNfceNaVendaLocal(vendaId, {
			emitida: emissao.emitida,
			idnotafiscal: emissao.idnotafiscal,
			chave: emissao.chave,
			qrCode: emissao.qrCode,
			protocolo: emissao.protocolo,
			xml: emissao.xml,
			serie: emissao.serie,
			numero: emissao.numero,
		});

		if (emissao.emitida) {
			await imprimirDanfce({
				chave: emissao.chave,
				qrcode: emissao.qrCode,
				contingencia: false,
				vendaId,
			});
			return {
				modo: "online" as const,
				mensagem: "NFC-e autorizada",
				chave: emissao.chave,
				qrcode: emissao.qrCode,
			};
		}

		const motivo =
			emissao.erro ??
			emissao.xMotivo ??
			emissao.pendencias?.map((p) => p.mensagem).join("; ") ??
			"Falha na retransmissão da NFC-e";
		return {
			modo: "erro" as const,
			mensagem: emissao.cStat
				? `NFC-e rejeitada (${emissao.cStat}): ${motivo}`
				: `NFC-e rejeitada: ${motivo}`,
			cStat: emissao.cStat,
		};
	},

	async inutilizarNfce(vendaId: string, justificativa: string) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.inutilizarNfceRemoto(vendaId, justificativa);
		}

		const venda = await obterVenda(vendaId);
		if (!venda) {
			throw new Error("Venda não encontrada");
		}

		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Tente novamente quando estiver online.",
			);
		}

		const sessao = await obterSessao();
		if (!sessao.idempresa || !sessao.userid) {
			throw new Error("Sessão inválida");
		}

		if (!venda.idremoto) {
			await processarOutbox();
		}
		const vendaAtual = (await obterVenda(vendaId)) ?? venda;
		if (!vendaAtual.idremoto) {
			throw new Error(
				"Venda ainda não está na retaguarda. Sincronize e tente novamente.",
			);
		}

		let resultado: Awaited<ReturnType<typeof inutilizarNfceVendaPdv>>;
		try {
			resultado = await inutilizarNfceVendaPdv({
				idempresa: sessao.idempresa,
				idvenda: vendaAtual.idremoto,
				justificativa,
			});
		} catch (err) {
			if (
				err instanceof ApiError &&
				/não encontrada na retaguarda/i.test(err.message)
			) {
				throw new Error(
					`${err.message} Envie a venda para a retaguarda em Vendas → Notas não sincronizadas e tente inutilizar novamente.`,
				);
			}
			throw err;
		}

		const nfce = await obterNfcePorVenda(vendaId);
		if (nfce) {
			await atualizarNfceLocalCampos(nfce.id, {
				status: "inutilizada",
				transmitida: false,
			});
		}
		await atualizarVendaSync(vendaId, { nfce_status: "inutilizada" });

		return {
			modo: "inutilizada" as const,
			mensagem:
				resultado.xMotivo?.trim() || "Numeração da NFC-e inutilizada na SEFAZ",
			idnotafiscal: resultado.idnotafiscal,
			cStat: resultado.cStat,
			protocolo: resultado.protocolo,
		};
	},

	async cancelarNfce(vendaId: string, justificativa: string) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.cancelarNfceRemoto(vendaId, justificativa);
		}

		const venda = await obterVenda(vendaId);
		if (!venda) {
			throw new Error("Venda não encontrada");
		}

		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Tente novamente quando estiver online.",
			);
		}

		const sessao = await obterSessao();
		if (!sessao.idempresa || !sessao.userid) {
			throw new Error("Sessão inválida");
		}

		if (!venda.idremoto) {
			await processarOutbox();
		}
		const vendaAtual = (await obterVenda(vendaId)) ?? venda;
		if (!vendaAtual.idremoto) {
			throw new Error(
				"Venda ainda não está na retaguarda. Sincronize e tente novamente.",
			);
		}

		let resultado: Awaited<ReturnType<typeof cancelarNfceVendaPdv>>;
		try {
			resultado = await cancelarNfceVendaPdv({
				idempresa: sessao.idempresa,
				idvenda: vendaAtual.idremoto,
				justificativa,
			});
		} catch (err) {
			if (
				err instanceof ApiError &&
				/não encontrada na retaguarda/i.test(err.message)
			) {
				throw new Error(
					`${err.message} Envie a venda para a retaguarda em Vendas → Notas não sincronizadas e tente cancelar novamente.`,
				);
			}
			throw err;
		}

		const nfce = await obterNfcePorVenda(vendaId);
		if (nfce) {
			await atualizarNfceLocalCampos(nfce.id, {
				status: "cancelada",
				transmitida: false,
			});
		}
		await atualizarVendaSync(vendaId, { nfce_status: "cancelada" });

		return {
			modo: "cancelada" as const,
			mensagem: resultado.xMotivo?.trim() || "NFC-e cancelada na SEFAZ",
			idnotafiscal: resultado.idnotafiscal,
			cStat: resultado.cStat,
			protocolo: resultado.protocolo,
		};
	},

	async cancelarVendaNaoFiscal(
		vendaId: string,
		opts?: { senha?: string; motivo?: string },
	) {
		if (await ehSecundario()) {
			await garantirOperacaoSecundario();
			return remoto.cancelarVendaNaoFiscalRemoto(vendaId, opts);
		}

		const venda = await obterVenda(vendaId);
		if (!venda) {
			throw new Error("Venda não encontrada");
		}
		if (venda.status === "cancelada" || venda.nfce_status === "cancelada") {
			throw new Error("Venda já está cancelada");
		}

		const statusPermitidos = new Set([
			"nao_fiscal",
			"nenhuma",
			"erro",
			"erro_config",
			"inutilizada",
		]);
		if (!statusPermitidos.has(venda.nfce_status)) {
			if (venda.nfce_status === "autorizada") {
				throw new Error(
					"Esta venda possui NFC-e autorizada. Use Cancelar NFC-e.",
				);
			}
			throw new Error(
				"Só é possível cancelar vendas finalizadas sem NFC-e autorizada (não fiscal, rejeitada ou inutilizada).",
			);
		}

		if (await senhaGerencialExigida()) {
			await exigirSenhaGerencial(opts?.senha);
		}

		const motivo = opts?.motivo?.trim() || "Cancelamento de venda não fiscal";

		if (!venda.idremoto) {
			await cancelarOutboxCriarVendaPendente(vendaId);
			await marcarVendaCanceladaLocal(vendaId);
			return {
				modo: "cancelada" as const,
				mensagem: "Venda cancelada localmente (ainda não estava na retaguarda)",
			};
		}

		const online = await pingApi();
		if (!online) {
			throw new Error(
				"Sem conexão com a retaguarda. Tente novamente quando estiver online.",
			);
		}

		const sessao = await obterSessao();
		if (!sessao.idempresa || !sessao.userid) {
			throw new Error("Sessão inválida");
		}

		await cancelarVendaNaoFiscalPdv({
			idempresa: sessao.idempresa,
			idvenda: venda.idremoto,
			motivo,
		});

		await marcarVendaCanceladaLocal(vendaId);

		return {
			modo: "cancelada" as const,
			mensagem: "Venda não fiscal cancelada (estoque/financeiro estornados)",
		};
	},
};

export type LocalApi = typeof localApi;
