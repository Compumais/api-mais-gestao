import { consultarSituacaoChaveSefazGateway } from "@/lib/nfe-gateway-client.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarDav,
	buscarDavPorId,
	listarDavsPorNotaFiscal,
} from "@/repositories/dav-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	atualizarNotaFiscal,
	buscarNotaFiscalPorChaveNfe,
	buscarNotaFiscalPorId,
} from "@/repositories/nota-fiscal-repositories.js";
import { enfileirarEnvioDominioSilencioso } from "@/service/dominio/enfileirar-envio-dominio.js";
import { montarCredenciaisGatewayNfe } from "@/service/nfe-emissao/montar-credenciais-gateway-nfe.js";
import { arquivarXmlNotaFiscal } from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import { estornarIntegracaoNotaFiscalVendaService } from "@/service/nota-fiscal/estornar-integracao-nota-fiscal-venda.js";
import { integrarNotaFiscalVendaAutorizadaService } from "@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js";
import { extrairDadosEmissaoNfeSalvos } from "@/util/dados-emissao-nfe-nota.js";
import {
	agoraBrasiliaIsoOffset,
	agoraBrasiliaNaiveIso,
} from "@/util/data-hora-brasilia.js";
import { resolverDataHoraAutorizacao } from "@/util/extrair-dh-recbto-xml.js";
import { extrairEventoCancelamentoConsultaNfe } from "@/util/extrair-evento-cancelamento-consulta-nfe.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import {
	extrairChaveDuplicidadeNfe,
	lerConciliacaoNfePersistida,
	mesclarConciliacaoNfe,
	validarEstruturaChaveDuplicidadeNfe,
} from "@/util/identidade-emissao-nfe.js";
import {
	MENSAGEM_NFCE_NO_FLUXO_NFE,
	notaEhModeloNfe55,
	notaEhModeloNfce65,
} from "@/util/modelo-documento-fiscal-fluxo.js";
import { obterCodigoUfIbge } from "@/util/montar-config-sped-nfe.js";
import { NFE_STATUS, statusEhCancelada } from "@/util/nfe-status.js";
import { STATUS_RASCUNHO_IMPORTACAO } from "@/util/nota-fiscal-constants.js";
import { normalizarCodigoStatusNfe } from "@/util/resolver-status-emissao-nfe.js";
import { classificarConsultaSituacaoNfe } from "@/util/validar-eventos-nfe.js";
import { salvarXmlEventoEmDisco } from "@/util/xml-storage.js";

const JUSTIFICATIVA_CONSULTA =
	"Cancelamento identificado na consulta de situação da SEFAZ";

const STATUS_PERMITIDOS_CONSULTA = new Set<number>([
	NFE_STATUS.PENDENTE,
	NFE_STATUS.TRANSMITINDO,
	NFE_STATUS.PENDENTE_CONSULTA,
	NFE_STATUS.RECUPERANDO,
	NFE_STATUS.AUTORIZADA,
	NFE_STATUS.REJEITADA,
]);

const CSTAT_DENEGADA = new Set(["110", "205", "301", "302", "303"]);
const CSTAT_PROCESSANDO = new Set(["103", "104", "105", "108", "109"]);
const CSTAT_DUPLICIDADE = new Set(["204", "539"]);

export type ResultadoConsultaSituacaoNfe = {
	idnotafiscal: string;
	status: number;
	alterouStatus: boolean;
	situacao: "autorizada" | "cancelada" | "inalterada";
	cStat?: string;
	xMotivo?: string;
	chave?: string;
	protocolo?: string;
	recuperada?: boolean;
	avisos?: string[];
};

function chave44(valor?: string | null): string | null {
	const digitos = valor?.replace(/\D/g, "") ?? "";
	return digitos.length === 44 ? digitos : null;
}

function protocoloDeProtNFe(
	protNFe: unknown,
	xml?: string,
): string | undefined {
	if (protNFe && typeof protNFe === "object") {
		const rec = protNFe as Record<string, unknown>;
		const inf =
			rec.infProt && typeof rec.infProt === "object"
				? (rec.infProt as Record<string, unknown>)
				: rec;
		const nProt = inf.nProt;
		if (nProt != null && String(nProt).trim() !== "") {
			return String(nProt).trim();
		}
	}
	if (xml?.trim()) {
		const match = xml.match(
			/<(?:[\w.]+:)?nProt(?:\s[^>]*)?>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/(?:[\w.]+:)?nProt>/i,
		);
		const bruto = match?.[1]?.trim();
		if (bruto) return bruto;
	}
	return undefined;
}

function dhRecbtoDeProtNFe(protNFe: unknown): string | null {
	if (!protNFe || typeof protNFe !== "object") return null;
	const rec = protNFe as Record<string, unknown>;
	const inf =
		rec.infProt && typeof rec.infProt === "object"
			? (rec.infProt as Record<string, unknown>)
			: rec;
	const dh = inf.dhRecbto;
	if (dh == null || String(dh).trim() === "") return null;
	const bruto = String(dh).trim();
	return Number.isFinite(Date.parse(bruto)) ? bruto : null;
}

export async function consultarSituacaoNfeVendaService(params: {
	idusuario: string;
	idnotafiscal: string;
}): Promise<HttpResponse<ResultadoConsultaSituacaoNfe>> {
	const nota = await buscarNotaFiscalPorId(params.idnotafiscal);
	if (!nota) return httpNaoEncontrado();

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		params.idusuario,
		nota.idempresa,
	);
	if (!usuarioPertenceEmpresa) return httpProibido();

	if (!notaEhModeloNfe55(nota.modelo)) {
		return httpBadRequest(
			notaEhModeloNfce65(nota.modelo)
				? MENSAGEM_NFCE_NO_FLUXO_NFE
				: "Somente NF-e (modelo 55) podem ter a situação consultada",
		);
	}

	if (nota.tipoorigem !== 1) {
		return httpBadRequest(
			"Somente NF-e de saída podem ter a situação consultada",
		);
	}

	const statusAtual = nota.status ?? NFE_STATUS.PENDENTE;
	if (statusEhCancelada(statusAtual)) {
		return httpOk({
			idnotafiscal: nota.id,
			status: statusAtual,
			alterouStatus: false,
			situacao: "cancelada",
			xMotivo: "NF-e já está cancelada no sistema",
		});
	}

	if (statusAtual === NFE_STATUS.INUTILIZADA) {
		return httpBadRequest("NF-e inutilizada não permite consulta na SEFAZ");
	}
	if (statusAtual === NFE_STATUS.DENEGADA) {
		return httpBadRequest("NF-e denegada não permite consulta na SEFAZ");
	}
	if (statusAtual === NFE_STATUS.CONFLITO) {
		return httpBadRequest(
			"NF-e em conflito de chave requer intervenção manual antes de nova consulta",
		);
	}
	if (statusAtual === STATUS_RASCUNHO_IMPORTACAO) {
		return httpBadRequest("NF-e em rascunho ainda não foi transmitida");
	}
	if (!STATUS_PERMITIDOS_CONSULTA.has(statusAtual)) {
		return httpBadRequest(
			"Status atual da NF-e não permite consulta de situação na SEFAZ",
		);
	}

	const conciliacaoAtual = lerConciliacaoNfePersistida(nota.dadosimportacao);
	const chaveLocal =
		chave44(nota.chavenfe) ?? chave44(conciliacaoAtual.chavePrevista);
	const chaveDuplicidadeInicial = extrairChaveDuplicidadeNfe(
		nota.mensagemtransmissaonfe,
	);

	let contextoEmitente:
		| { cUf: number; cnpj: string }
		| null
		| undefined;
	const carregarContextoEmitente = async () => {
		if (contextoEmitente !== undefined) return contextoEmitente;
		const [empresa, empresaFiscal] = await Promise.all([
			buscarEmpresaPorId(nota.idempresa),
			buscarEmpresaFiscalPorEmpresa(nota.idempresa),
		]);
		if (!empresa?.cnpj || !empresaFiscal?.uf) {
			contextoEmitente = null;
			return null;
		}
		contextoEmitente = {
			cUf: obterCodigoUfIbge(empresaFiscal.uf),
			cnpj: empresa.cnpj,
		};
		return contextoEmitente;
	};

	const validarChaveAlternativa = async (chaveCandidata: string) => {
		const ctx = await carregarContextoEmitente();
		if (!ctx) {
			return {
				ok: false as const,
				motivo:
					"Dados da empresa emitente incompletos para validar a chave informada na duplicidade.",
			};
		}
		return validarEstruturaChaveDuplicidadeNfe({
			chave: chaveCandidata,
			cUfEsperado: ctx.cUf,
			cnpjEmitenteEsperado: ctx.cnpj,
			serieEsperada: nota.serie ?? "",
			numeroEsperado: nota.numeronotafiscal ?? "",
			modeloEsperado: "55",
		});
	};

	let chaveConsulta = chaveLocal;
	if (
		chaveDuplicidadeInicial &&
		(!chaveLocal || chaveDuplicidadeInicial !== chaveLocal)
	) {
		const validacao = await validarChaveAlternativa(chaveDuplicidadeInicial);
		if (!validacao.ok) {
			await atualizarNotaFiscal(nota.id, {
				status: NFE_STATUS.CONFLITO,
				mensagemtransmissaonfe: validacao.motivo,
				dadosimportacao: mesclarConciliacaoNfe(nota.dadosimportacao, {
					conflito: {
						motivo: validacao.motivo,
						chaveDivergente: chaveDuplicidadeInicial,
					},
				}),
			});
			return httpBadRequest(validacao.motivo, {
				code: "CONFLITO_CHAVE_NFE",
			});
		}
		chaveConsulta = chaveDuplicidadeInicial;
	}

	if (!chaveConsulta || chaveConsulta.length !== 44) {
		return httpBadRequest("NF-e sem chave de acesso válida");
	}

	const credenciais = await montarCredenciaisGatewayNfe(nota.idempresa);
	if (!credenciais.ok) {
		return httpBadRequest(
			credenciais.pendencias.map((pendencia) => pendencia.mensagem).join("; "),
		);
	}

	let resposta = await consultarSituacaoChaveSefazGateway({
		configJson: credenciais.configJson,
		pfxBase64: credenciais.pfxBase64,
		senha: credenciais.senha,
		chaveNfe: chaveConsulta,
	});

	const cStatInicial = String(resposta.cStat ?? "").trim();
	if (!resposta.sucesso || CSTAT_DUPLICIDADE.has(cStatInicial)) {
		const chaveAlt = extrairChaveDuplicidadeNfe(
			resposta.xMotivo ?? resposta.erro,
		);
		if (chaveAlt && chaveAlt !== chaveConsulta) {
			const validacaoAlt = await validarChaveAlternativa(chaveAlt);
			if (!validacaoAlt.ok) {
				await atualizarNotaFiscal(nota.id, {
					status: NFE_STATUS.CONFLITO,
					mensagemtransmissaonfe: validacaoAlt.motivo,
					dadosimportacao: mesclarConciliacaoNfe(nota.dadosimportacao, {
						conflito: {
							motivo: validacaoAlt.motivo,
							chaveDivergente: chaveAlt,
						},
					}),
				});
				return httpBadRequest(validacaoAlt.motivo, {
					code: "CONFLITO_CHAVE_NFE",
				});
			}
			chaveConsulta = chaveAlt;
			resposta = await consultarSituacaoChaveSefazGateway({
				configJson: credenciais.configJson,
				pfxBase64: credenciais.pfxBase64,
				senha: credenciais.senha,
				chaveNfe: chaveConsulta,
			});
		}
	}

	if (!resposta.sucesso) {
		return httpBadRequest(
			resposta.xMotivo ??
				resposta.erro ??
				"Não foi possível consultar a situação da NF-e na SEFAZ",
		);
	}

	const cStat = String(resposta.cStat ?? "").trim();
	const xMotivo = resposta.xMotivo?.trim() || undefined;
	const xmlConsulta = resposta.xml?.trim() || undefined;
	const classificacao = classificarConsultaSituacaoNfe(cStat);
	const consultaPersistida = {
		datahoraconsultasituacao: agoraBrasiliaNaiveIso(),
		...(xmlConsulta ? { arquivoxmlconsultasituacao: xmlConsulta } : {}),
	};

	if (classificacao.situacao === "autorizada") {
		if (statusAtual === NFE_STATUS.AUTORIZADA) {
			await atualizarNotaFiscal(nota.id, consultaPersistida);
			return httpOk({
				idnotafiscal: nota.id,
				status: statusAtual,
				alterouStatus: false,
				situacao: "autorizada",
				...(cStat ? { cStat } : {}),
				...(xMotivo ? { xMotivo } : {}),
			});
		}

		const outraNota = await buscarNotaFiscalPorChaveNfe(
			nota.idempresa,
			chaveConsulta,
			nota.id,
		);
		if (outraNota) {
			const motivoConflito =
				"Chave fiscal já vinculada a outra NF-e no sistema";
			await atualizarNotaFiscal(nota.id, {
				...consultaPersistida,
				status: NFE_STATUS.CONFLITO,
				mensagemtransmissaonfe: motivoConflito,
				dadosimportacao: mesclarConciliacaoNfe(nota.dadosimportacao, {
					conflito: {
						motivo: motivoConflito,
						chaveDivergente: chaveConsulta,
						idnotafiscalConflitante: outraNota.id,
					},
				}),
			});
			return httpBadRequest(motivoConflito, {
				code: "CONFLITO_CHAVE_NFE",
			});
		}

		const protocolo =
			protocoloDeProtNFe(resposta.protNFe, xmlConsulta) ??
			nota.protocolonfe ??
			undefined;
		const agoraIso = agoraBrasiliaIsoOffset();
		const datahoraautorizacao =
			dhRecbtoDeProtNFe(resposta.protNFe) ??
			resolverDataHoraAutorizacao({
				xmlAutorizado: xmlConsulta,
				fallbackIso: agoraIso,
			});

		await atualizarNotaFiscal(nota.id, {
			...consultaPersistida,
			status: NFE_STATUS.AUTORIZADA,
			chavenfe: chaveConsulta,
			protocolonfe: protocolo ?? null,
			codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
			mensagemprotocolonfe: xMotivo ?? null,
			mensagemtransmissaonfe:
				xMotivo ?? "NF-e autorizada na consulta de situação",
			datahoraautorizacao,
			arquivoxmlautorizada: xmlConsulta ?? nota.arquivoxmlautorizada,
			dadosimportacao: mesclarConciliacaoNfe(nota.dadosimportacao, {
				...conciliacaoAtual,
				recuperada: true,
				chaveSefaz: chaveConsulta,
				...(chaveLocal ? { chavePrevista: chaveLocal } : {}),
			}),
		});

		if (xmlConsulta) {
			await arquivarXmlNotaFiscal({
				idnotafiscal: nota.id,
				idempresa: nota.idempresa,
				xml: xmlConsulta,
				chavenfe: chaveConsulta,
				protocolonfe: protocolo,
				tipo: "autorizado",
			}).catch(console.error);
		}

		const emissaoSalva = extrairDadosEmissaoNfeSalvos(nota.dadosimportacao);
		const davsVinculados = await listarDavsPorNotaFiscal(nota.id).catch(
			() => [],
		);
		const idsDavParaAtualizar = Array.from(
			new Set([
				...(emissaoSalva?.iddavs ?? []),
				...(emissaoSalva?.iddav ? [emissaoSalva.iddav] : []),
				...davsVinculados.map((dav) => dav.id),
			]),
		);

		for (const idDav of idsDavParaAtualizar) {
			const davAtual = await buscarDavPorId(idDav).catch(() => undefined);
			if (
				davAtual &&
				((davAtual.idnotafiscal && davAtual.idnotafiscal !== nota.id) ||
					davAtual.status === 4)
			) {
				continue;
			}
			await atualizarDav(idDav, {
				idnotafiscal: nota.id,
				datahorafaturamento: agoraIso,
				idusuariofaturamento: params.idusuario,
				status: 4,
			}).catch(console.error);
		}

		const integracaoJaExecutada = Boolean(
			emissaoSalva?.integracao?.financeiroGeradoEm ||
				emissaoSalva?.integracao?.estoqueGeradoEm ||
				emissaoSalva?.integracao?.vendaDashboardGeradaEm,
		);

		let avisos: string[] = [];
		if (!integracaoJaExecutada) {
			const integracao = await integrarNotaFiscalVendaAutorizadaService({
				idusuario: params.idusuario,
				idnotafiscal: nota.id,
				gerarFinanceiro: emissaoSalva?.gerarFinanceiro,
				gerarEstoque: emissaoSalva?.gerarEstoque,
			}).catch((erro) => {
				console.error(
					"Erro na integração operacional da NF-e recuperada na consulta:",
					erro,
				);
				return null;
			});
			avisos = integracao?.success
				? (integracao.body?.avisos ?? [])
				: ["Não foi possível concluir a integração operacional automaticamente"];
		}

		void enfileirarEnvioDominioSilencioso({
			idempresa: nota.idempresa,
			idnotafiscal: nota.id,
			tipo: "autorizada",
		});

		return httpOk({
			idnotafiscal: nota.id,
			status: NFE_STATUS.AUTORIZADA,
			alterouStatus: true,
			situacao: "autorizada",
			...(cStat ? { cStat } : {}),
			...(xMotivo ? { xMotivo } : {}),
			chave: chaveConsulta,
			...(protocolo ? { protocolo } : {}),
			recuperada: true,
			...(avisos.length > 0 ? { avisos } : {}),
		});
	}

	if (classificacao.situacao === "cancelada") {
		const evento = extrairEventoCancelamentoConsultaNfe(xmlConsulta);
		const justificativa = (evento?.justificativa ?? JUSTIFICATIVA_CONSULTA).slice(
			0,
			255,
		);

		if (evento?.xml) {
			try {
				await salvarXmlEventoEmDisco(
					nota.idempresa,
					chaveConsulta,
					"cancelado",
					evento.xml,
				);
			} catch (erro) {
				console.error("Falha ao salvar XML de cancelamento da consulta:", erro);
			}
		}

		await atualizarNotaFiscal(nota.id, {
			...consultaPersistida,
			status: classificacao.status,
			cancelamento: new Date().toISOString(),
			justificativacancelamentonfe: justificativa,
			mensagemprotocolonfe: xMotivo ?? null,
			codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
			...(evento?.xml ? { arquivoxmlcancelada: evento.xml } : {}),
		});

		void enfileirarEnvioDominioSilencioso({
			idempresa: nota.idempresa,
			idnotafiscal: nota.id,
			tipo: "cancelamento",
		});

		const estorno = await estornarIntegracaoNotaFiscalVendaService({
			idusuario: params.idusuario,
			idnotafiscal: nota.id,
		}).catch((erro) => {
			console.error(
				"Falha ao estornar integração operacional da NF cancelada na consulta:",
				erro,
			);
			return null;
		});

		const avisos = estorno?.success
			? (estorno.body?.avisos ?? [])
			: ["Não foi possível estornar estoque e financeiro automaticamente"];

		return httpOk({
			idnotafiscal: nota.id,
			status: classificacao.status,
			alterouStatus: true,
			situacao: "cancelada",
			...(cStat ? { cStat } : {}),
			...(xMotivo ? { xMotivo } : {}),
			chave: chaveConsulta,
			...(avisos.length > 0 ? { avisos } : {}),
		});
	}

	if (CSTAT_DENEGADA.has(cStat)) {
		await atualizarNotaFiscal(nota.id, {
			...consultaPersistida,
			status: NFE_STATUS.DENEGADA,
			codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
			mensagemprotocolonfe: xMotivo ?? null,
			mensagemtransmissaonfe: xMotivo ?? "NF-e denegada na SEFAZ",
			arquivoxmldenegada: xmlConsulta ?? nota.arquivoxmldenegada,
		});
		return httpOk({
			idnotafiscal: nota.id,
			status: NFE_STATUS.DENEGADA,
			alterouStatus: statusAtual !== NFE_STATUS.DENEGADA,
			situacao: "inalterada",
			...(cStat ? { cStat } : {}),
			...(xMotivo ? { xMotivo } : {}),
			chave: chaveConsulta,
		});
	}

	if (cStat === "217") {
		if (statusAtual === NFE_STATUS.AUTORIZADA) {
			await atualizarNotaFiscal(nota.id, consultaPersistida);
			return httpOk({
				idnotafiscal: nota.id,
				status: statusAtual,
				alterouStatus: false,
				situacao: "inalterada",
				cStat,
				...(xMotivo ? { xMotivo } : {}),
			});
		}

		const deveLiberarRetransmissao =
			statusAtual === NFE_STATUS.TRANSMITINDO ||
			statusAtual === NFE_STATUS.PENDENTE_CONSULTA ||
			statusAtual === NFE_STATUS.RECUPERANDO;
		const novoStatus = deveLiberarRetransmissao
			? NFE_STATUS.PENDENTE
			: statusAtual;

		await atualizarNotaFiscal(nota.id, {
			...consultaPersistida,
			...(deveLiberarRetransmissao ? { status: NFE_STATUS.PENDENTE } : {}),
			codigostatusprotocolonfe: 217,
			mensagemprotocolonfe: xMotivo ?? null,
			...(deveLiberarRetransmissao
				? {
						mensagemtransmissaonfe:
							xMotivo ??
							"NF-e não localizada na SEFAZ; pronta para retransmissão.",
					}
				: {}),
		});

		return httpOk({
			idnotafiscal: nota.id,
			status: novoStatus,
			alterouStatus: deveLiberarRetransmissao,
			situacao: "inalterada",
			cStat,
			...(xMotivo ? { xMotivo } : {}),
			chave: chaveConsulta,
		});
	}

	if (statusAtual === NFE_STATUS.AUTORIZADA) {
		await atualizarNotaFiscal(nota.id, consultaPersistida);
		return httpOk({
			idnotafiscal: nota.id,
			status: statusAtual,
			alterouStatus: false,
			situacao: "inalterada",
			...(cStat ? { cStat } : {}),
			...(xMotivo ? { xMotivo } : {}),
		});
	}

	if (
		statusAtual === NFE_STATUS.TRANSMITINDO ||
		statusAtual === NFE_STATUS.PENDENTE_CONSULTA ||
		statusAtual === NFE_STATUS.RECUPERANDO
	) {
		const novoStatus = CSTAT_PROCESSANDO.has(cStat)
			? NFE_STATUS.PENDENTE_CONSULTA
			: NFE_STATUS.REJEITADA;
		await atualizarNotaFiscal(nota.id, {
			...consultaPersistida,
			status: novoStatus,
			codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
			mensagemprotocolonfe: xMotivo ?? null,
			mensagemtransmissaonfe:
				xMotivo ?? "Retorno registrado na consulta de situação da SEFAZ",
		});
		return httpOk({
			idnotafiscal: nota.id,
			status: novoStatus,
			alterouStatus: statusAtual !== novoStatus,
			situacao: "inalterada",
			...(cStat ? { cStat } : {}),
			...(xMotivo ? { xMotivo } : {}),
			chave: chaveConsulta,
		});
	}

	await atualizarNotaFiscal(nota.id, {
		...consultaPersistida,
		codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
		mensagemprotocolonfe: xMotivo ?? null,
	});
	return httpOk({
		idnotafiscal: nota.id,
		status: statusAtual,
		alterouStatus: false,
		situacao: "inalterada",
		...(cStat ? { cStat } : {}),
		...(xMotivo ? { xMotivo } : {}),
		chave: chaveConsulta,
	});
}
