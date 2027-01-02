import { v4 as uuidv4 } from "uuid";
import {
	emitirNfeGateway,
	formatarErroConexaoGateway,
} from "@/lib/nfe-gateway-client.js";
import type { HttpResponse } from "@/model/http-model.js";
import type { NovoNotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NovaNotaFiscal } from "@/model/nota-fiscal-model.js";
import { buscarCfopPorCodigo } from "@/repositories/cfop-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	buscarNfeSeriePorId,
	buscarNfeSeriePorNumeroSerie,
	reservarProximoNumeroSerie,
} from "@/repositories/nfe-serie-repositories.js";
import {
	atualizarNotaFiscal,
	buscarNotaFiscalNfcePorSerieNumero,
	buscarNotaFiscalPorId,
	criarNotaFiscalComItens,
	substituirItensNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { executarComLockEmissaoNfce } from "@/repositories/reconciliacao-nfce-pdv-repositories.js";
import { buscarTerminalPdvAtivoPorNumero } from "@/repositories/terminal-pdv-repositories.js";
import {
	atualizarVendaPdvGourmet,
	buscarVendaPdvGourmetPorId,
} from "@/repositories/venda-pdv-gourmet-repositories.js";
import { enfileirarEnvioDominioSilencioso } from "@/service/dominio/enfileirar-envio-dominio.js";
import { ErroCalculoRtc } from "@/service/fiscal/aplicar-calculo-rtc.js";
import { conciliarNfceDocumento } from "@/service/nfce-emissao/conciliar-nfce-documento.js";
import {
	carregarContextoEmissaoNfce,
	montarPayloadGatewayEmissaoNfce,
} from "@/service/nfce-emissao/contexto-emissao-nfce.js";
import { montarItensEmissaoPdv } from "@/service/nfce-emissao/montar-itens-emissao-pdv.js";
import { registrarTentativaEmissaoNfce } from "@/service/nfce-emissao/registrar-tentativa-emissao-nfce.js";
import { empresaDestacaIbsCbsDanfce } from "@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js";
import { persistirTributosNfcePdv } from "@/service/nfce-emissao/persistir-tributos-nfce-pdv.js";
import { transmitirNfceContingenciaService } from "@/service/nfce-emissao/transmitir-nfce-contingencia.js";
import { aplicarCreditoIcmsSnItensEmissao } from "@/service/nfe-emissao/aplicar-credito-icms-sn-itens.js";
import { enriquecerItensEmissaoComProduto } from "@/service/nfe-emissao/enriquecer-itens-emissao-produto.js";
import { arquivarXmlNotaFiscal } from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import { ajustarBaseIcmsLiquidaItensCrt3 } from "@/util/ajustar-base-icms-liquida-itens-crt3.js";
import { resolverAmbienteSefaz } from "@/util/ambiente-sefaz.js";
import { aplicarGrupoCombustivelItens } from "@/util/aplicar-grupo-combustivel-item-nfe.js";
import {
	distribuirValoresComerciaisEmissaoNfe,
	type LinhaDistribuicaoComercialNfe,
	recalcularIcmsStItensEmissao,
} from "@/util/calcular-icms-st-item-emissao-nfe.js";
import { calcularTotaisFiscaisEmissaoNfe } from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import { camposTributariosItemEmissao } from "@/util/campos-tributarios-item-emissao.js";
import { classificarResultadoTransmissaoNfce } from "@/util/conciliacao-nfce/classificar-resultado-transmissao-nfce.js";
import {
	lerConciliacaoPersistida,
	mesclarConciliacaoNfce,
	resolverIdentidadeEmissaoNfce,
} from "@/util/conciliacao-nfce/identidade-emissao-nfce.js";
import {
	mensagemConflitoNumeracao,
	mensagemNfceAguardandoConsulta,
	mensagemNfceConcorrencia,
	mensagemNfceRecuperada,
} from "@/util/conciliacao-nfce/mensagens-conciliacao-nfce.js";
import { decidirProximaAcaoEmissaoNfce } from "@/util/conciliacao-nfce/regras-conciliacao-nfce.js";
import { montarDadosImportacaoItemEmissaoNfe } from "@/util/dados-emissao-nfe-nota.js";
import {
	agoraBrasiliaIsoOffset,
	agoraBrasiliaNaiveIso,
	hojeBrasiliaIsoDate,
} from "@/util/data-hora-brasilia.js";
import { resolverDataHoraAutorizacao } from "@/util/extrair-dh-recbto-xml.js";
import {
	extrairQrCodeNfceXml,
	extrairTotaisIbsCbsNfceXml,
	extrairTributosNfceXml,
	type TotaisIbsCbsCupomNfce,
} from "@/util/extrair-qr-code-nfce-xml.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import { validarIbsCbsItensEmissao } from "@/util/ibs-cbs-emissao-nfe.js";
import { obterCodigoUfIbge } from "@/util/montar-config-sped-nfe.js";
import { montarDestinatarioPorIdentidade } from "@/util/montar-destinatario-entidade-nfe.js";
import { montarPagamentosPdvParaNfce } from "@/util/montar-pagamentos-pdv-nfce.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import { normalizarGtinItensEmissao } from "@/util/normalizar-gtin-item-emissao-nfe.js";
import { normalizarPagamentoEmissaoNfe } from "@/util/normalizar-pagamento-emissao-nfe.js";
import { normalizarItensEmissaoNfe } from "@/util/normalizar-tributacao-item-emissao-nfe.js";
import { obterXmlAutorizadoNotaFiscal } from "@/util/obter-xml-nota-fiscal.js";
import type { PagamentosRegistro } from "@/util/pagamentos-pdv-util.js";
import { parseValorMonetario } from "@/util/recebimentos-venda-util.js";
import { resolverNatOpEmissaoNfe } from "@/util/resolver-nat-op-emissao-nfe.js";
import {
	normalizarCodigoStatusNfe,
	normalizarCStatGateway,
} from "@/util/resolver-status-emissao-nfe.js";
import { validarCestItensEmissaoNfe } from "@/util/validar-cest-item-emissao-nfe.js";

export type EmitirNfceVendaPdvParametros = {
	idusuario: string;
	idempresa: string;
	idvenda: string;
	pagamentos?: PagamentosRegistro;
};

export type ResultadoEmissaoNfcePdv = {
	emitida: boolean;
	idnotafiscal?: string;
	chave?: string;
	protocolo?: string;
	qrCode?: string;
	urlChave?: string;
	cStat?: string;
	xMotivo?: string;
	serie?: string;
	numero?: number;
	xml?: string;
	ibsCbs?: TotaisIbsCbsCupomNfce;
	vTotTrib?: number;
	destacarIbsCbs?: boolean;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
	erro?: string;
	situacao?:
		| "autorizada"
		| "recuperada"
		| "rejeitada"
		| "pendente_consulta"
		| "conflito"
		| "transmitindo";
	mensagemOperacional?: string;
	recuperada?: boolean;
};

type NumeracaoEmissaoNfce = {
	idnotafiscal: string;
	numeroNf: number;
	serie: string;
	idserie: string;
	reemissao: boolean;
};

async function persistirFalhaPreValidacaoNfce({
	idusuario,
	idempresa,
	venda,
	ambiente,
	mensagem,
}: {
	idusuario: string;
	idempresa: string;
	venda: NonNullable<Awaited<ReturnType<typeof buscarVendaPdvGourmetPorId>>>;
	ambiente: number;
	mensagem: string;
}): Promise<HttpResponse<ResultadoEmissaoNfcePdv>> {
	const agora = agoraBrasiliaNaiveIso();
	const valorVenda = parseValorMonetario(venda.valortotal);
	const notaExistente = venda.idnotafiscalnfce
		? await buscarNotaFiscalPorId(venda.idnotafiscalnfce)
		: undefined;
	const idnotafiscal = notaExistente?.id ?? uuidv4();
	const dadosNota: NovaNotaFiscal = {
		id: idnotafiscal,
		idempresa,
		idusuarioinclusao: idusuario,
		datainclusao: agora,
		emissao: hojeBrasiliaIsoDate(),
		datahoraemissao: agora,
		currenttimemillis: Date.now(),
		modelo: "65",
		tipoambientenfe: ambiente,
		tipoorigem: 1,
		status: NFE_STATUS.REJEITADA,
		valortotalnota: valorVenda > 0 ? valorVenda.toFixed(2) : null,
		totalproduto: valorVenda > 0 ? valorVenda.toFixed(2) : null,
		mensagemtransmissaonfe: `Pré-validação NFC-e: ${mensagem}`,
		finalidadeemissaonfe: 1,
		tipofrete: 9,
		dadosimportacao: {
			origem: "pdv-gourmet",
			idvenda: venda.id,
			preValidacao: true,
		},
	};

	const statusTerminal =
		notaExistente?.status === NFE_STATUS.AUTORIZADA ||
		notaExistente?.status === NFE_STATUS.CANCELADA ||
		notaExistente?.status === NFE_STATUS.CANCELADA_FORA_PRAZO ||
		notaExistente?.status === NFE_STATUS.INUTILIZADA;

	if (notaExistente && !statusTerminal) {
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.REJEITADA,
			mensagemtransmissaonfe: dadosNota.mensagemtransmissaonfe,
			dadosimportacao: dadosNota.dadosimportacao,
		});
	} else {
		// Não sobrescreve nota terminal (ex.: inutilizada 102) — cria nova pendência
		const idNova = statusTerminal ? uuidv4() : idnotafiscal;
		await criarNotaFiscalComItens({ ...dadosNota, id: idNova }, []);
		await atualizarVendaPdvGourmet(venda.id, {
			idnotafiscalnfce: idNova,
			deveemitirnfce: true,
		});
		return httpOk({
			emitida: false,
			idnotafiscal: idNova,
			...(notaExistente?.serie ? { serie: notaExistente.serie } : {}),
			...(Number(notaExistente?.numeronotafiscal) > 0
				? { numero: Number(notaExistente?.numeronotafiscal) }
				: {}),
			erro: mensagem,
		});
	}

	await atualizarVendaPdvGourmet(venda.id, {
		idnotafiscalnfce: idnotafiscal,
		deveemitirnfce: true,
	});

	return httpOk({
		emitida: false,
		idnotafiscal,
		...(notaExistente?.serie ? { serie: notaExistente.serie } : {}),
		...(Number(notaExistente?.numeronotafiscal) > 0
			? { numero: Number(notaExistente?.numeronotafiscal) }
			: {}),
		erro: mensagem,
	});
}

async function resolverNumeracaoEmissaoNfce(
	idempresa: string,
	idnotafiscalVenda: string | null | undefined,
	serieParaUsar: NonNullable<Awaited<ReturnType<typeof buscarNfeSeriePorId>>>,
): Promise<NumeracaoEmissaoNfce | null> {
	if (idnotafiscalVenda) {
		const notaExistente = await buscarNotaFiscalPorId(idnotafiscalVenda);

		const statusReutilizaNumero =
			notaExistente?.status === NFE_STATUS.REJEITADA ||
			notaExistente?.status === NFE_STATUS.PENDENTE ||
			notaExistente?.status === NFE_STATUS.PENDENTE_CONSULTA ||
			notaExistente?.status === NFE_STATUS.TRANSMITINDO ||
			notaExistente?.status === NFE_STATUS.RECUPERANDO;
		const numeroEncerrado = notaExistente?.codigostatusprotocolonfe === 206;

		if (
			notaExistente &&
			notaExistente.idempresa === idempresa &&
			statusReutilizaNumero &&
			!numeroEncerrado
		) {
			const numeroNf = Number(notaExistente.numeronotafiscal);
			if (
				!notaExistente.numeronotafiscal ||
				!notaExistente.serie ||
				!Number.isFinite(numeroNf) ||
				numeroNf <= 0
			) {
				const novaReserva = await reservarProximoNumeroSerie(serieParaUsar.id);
				if (!novaReserva) return null;
				return {
					idnotafiscal: notaExistente.id,
					numeroNf: novaReserva.numeroReservado,
					serie: novaReserva.serie,
					idserie: serieParaUsar.id,
					reemissao: true,
				};
			}

			let idserie = notaExistente.idserie ?? undefined;
			if (!idserie) {
				const serieRegistrada = await buscarNfeSeriePorNumeroSerie(
					idempresa,
					"65",
					notaExistente.serie,
					resolverAmbienteSefaz(notaExistente.tipoambientenfe),
				);
				idserie = serieRegistrada?.id;
			}

			if (!idserie) return null;

			return {
				idnotafiscal: notaExistente.id,
				numeroNf,
				serie: notaExistente.serie,
				idserie,
				reemissao: true,
			};
		}

		if (
			notaExistente &&
			notaExistente.idempresa === idempresa &&
			notaExistente.status === NFE_STATUS.DENEGADA
		) {
			const reservaDenegada = await reservarProximoNumeroSerie(
				serieParaUsar.id,
			);
			if (!reservaDenegada) return null;

			return {
				idnotafiscal: notaExistente.id,
				numeroNf: reservaDenegada.numeroReservado,
				serie: reservaDenegada.serie,
				idserie: serieParaUsar.id,
				reemissao: true,
			};
		}
	}

	const reserva = await reservarProximoNumeroSerie(serieParaUsar.id);
	if (!reserva) return null;

	return {
		idnotafiscal: uuidv4(),
		numeroNf: reserva.numeroReservado,
		serie: reserva.serie,
		idserie: serieParaUsar.id,
		reemissao: false,
	};
}

async function resolverAbaterIcmsPorCfop(
	idempresa: string,
	itens: Array<{ cfop?: string | null }>,
): Promise<Map<string, boolean>> {
	const mapa = new Map<string, boolean>();
	const cfopsUnicos = [
		...new Set(
			itens
				.map((item) => item.cfop?.replace(/\D/g, "") ?? "")
				.filter((codigo) => codigo.length > 0),
		),
	];

	for (const codigo of cfopsUnicos) {
		const cfop = await buscarCfopPorCodigo(idempresa, codigo);
		mapa.set(codigo, Number(cfop?.abatericmsbasepiscofins) === 1);
	}

	return mapa;
}

function montarItensPersistencia(
	idnotafiscal: string,
	itens: Awaited<ReturnType<typeof enriquecerItensEmissaoComProduto>>,
	opcoes?: {
		crt?: number;
		linhasComerciais?: LinhaDistribuicaoComercialNfe[];
		abaterIcmsPorCfop?: ReadonlyMap<string, boolean>;
	},
): NovoNotaFiscalItem[] {
	return itens.map((item, index) => {
		const linha = opcoes?.linhasComerciais?.[index];
		const cfopNorm = item.cfop?.replace(/\D/g, "") ?? "";
		const abaterIcmsBasePisCofins =
			opcoes?.abaterIcmsPorCfop?.get(cfopNorm) ?? false;

		return {
			id: uuidv4(),
			idnotafiscal,
			idproduto: item.idproduto ?? null,
			descricao: item.descricao,
			quantidade: String(item.quantidade),
			precounitario: String(item.valorUnitario),
			total: String(item.quantidade * item.valorUnitario),
			cfop: item.cfop,
			ncm: item.ncm,
			unidade: item.unidade,
			situacaotributaria: item.cst ?? item.csosn ?? null,
			cstpis: item.cstPis ?? null,
			cstcofins: item.cstCofins ?? null,
			aliquotapis: item.aliquotaPis != null ? String(item.aliquotaPis) : null,
			aliquotacofins:
				item.aliquotaCofins != null ? String(item.aliquotaCofins) : null,
			baseicms: item.baseIcms != null ? String(item.baseIcms) : null,
			percentualicms:
				item.aliquotaIcms != null ? String(item.aliquotaIcms) : null,
			icms: item.valorIcms != null ? String(item.valorIcms) : null,
			ipi: item.valorIpi != null ? String(item.valorIpi) : null,
			origem: item.orig ?? 0,
			contador: index + 1,
			tipo: "P",
			currenttimemillis: Date.now(),
			...camposTributariosItemEmissao(item, {
				...(opcoes?.crt != null ? { crt: opcoes.crt } : {}),
				...(linha
					? {
							baseLiquida: linha.baseLiquida,
							frete: linha.frete,
							seguro: linha.seguro,
							outrasDespesas: linha.outrasDespesas,
							descontoEfetivo: linha.descontoEfetivo,
						}
					: {}),
				abaterIcmsBasePisCofins,
			}),
			dadosimportacao: montarDadosImportacaoItemEmissaoNfe(item) ?? null,
		};
	});
}

async function emitirNfceVendaPdvInterno({
	idusuario,
	idempresa,
	idvenda,
	pagamentos = {},
}: EmitirNfceVendaPdvParametros): Promise<
	HttpResponse<ResultadoEmissaoNfcePdv>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);
	if (!usuarioPertenceEmpresa) return httpProibido();

	const venda = await buscarVendaPdvGourmetPorId(idvenda);
	if (!venda || venda.idempresa !== idempresa) {
		return httpNaoEncontrado();
	}

	if (venda.idnotafiscalnfce) {
		const notaExistente = await buscarNotaFiscalPorId(venda.idnotafiscalnfce);
		const xmlContingencia = notaExistente?.arquivoxmlcontingencia?.trim();
		const ehContingencia =
			Boolean(xmlContingencia) &&
			/<tpEmis>\s*9\s*<\/tpEmis>/i.test(xmlContingencia ?? "");
		if (notaExistente && xmlContingencia && ehContingencia) {
			const serie = Number(notaExistente.serie);
			const numero = Number(notaExistente.numeronotafiscal);
			if (
				!notaExistente.chavenfe ||
				!Number.isInteger(serie) ||
				!Number.isInteger(numero)
			) {
				return httpBadRequest(
					"NFC-e de contingência com identidade incompleta; revisão manual obrigatória",
				);
			}
			const contingencia = await transmitirNfceContingenciaService({
				idusuario,
				idempresa,
				idvenda,
				xml: xmlContingencia,
				chave: notaExistente.chavenfe,
				serie,
				numero,
				motivo:
					notaExistente.motivocontingencia ?? "Contingência offline NFC-e",
				datacontingencia: `${notaExistente.datacontingencia ?? ""}T${notaExistente.horacontingencia ?? "00:00:00"}`,
			});
			if (!contingencia.success) {
				return contingencia as HttpResponse<ResultadoEmissaoNfcePdv>;
			}
			return httpOk({
				emitida: contingencia.body?.transmitida ?? false,
				idnotafiscal: notaExistente.id,
				chave: notaExistente.chavenfe,
				cStat: contingencia.body?.cStat,
				xMotivo: contingencia.body?.motivo,
				protocolo: contingencia.body?.protocolo,
				xml: contingencia.body?.xmlAutorizado ?? contingencia.body?.xmlAssinado,
				serie: notaExistente.serie ?? undefined,
				numero,
			});
		}
		if (notaExistente?.status === NFE_STATUS.AUTORIZADA) {
			const resultadoExistente: ResultadoEmissaoNfcePdv = {
				emitida: true,
				idnotafiscal: notaExistente.id,
			};
			if (notaExistente.chavenfe)
				resultadoExistente.chave = notaExistente.chavenfe;
			if (notaExistente.protocolonfe) {
				resultadoExistente.protocolo = notaExistente.protocolonfe;
			}

			const xmlExistente = await obterXmlAutorizadoNotaFiscal(notaExistente.id);
			const qrExtraido = extrairQrCodeNfceXml(xmlExistente);
			if (qrExtraido.qrCode) resultadoExistente.qrCode = qrExtraido.qrCode;
			if (qrExtraido.urlChave)
				resultadoExistente.urlChave = qrExtraido.urlChave;
			if (xmlExistente) resultadoExistente.xml = xmlExistente;
			if (notaExistente.serie) resultadoExistente.serie = notaExistente.serie;
			const numeroExistente = Number(notaExistente.numeronotafiscal);
			if (Number.isFinite(numeroExistente) && numeroExistente > 0) {
				resultadoExistente.numero = numeroExistente;
			}
			if (lerConciliacaoPersistida(notaExistente.dadosimportacao).recuperada) {
				const mensagem = mensagemNfceRecuperada({
					chave: notaExistente.chavenfe ?? "",
					protocolo: notaExistente.protocolonfe,
				});
				resultadoExistente.situacao = "recuperada";
				resultadoExistente.recuperada = true;
				resultadoExistente.mensagemOperacional = mensagem;
				resultadoExistente.xMotivo = mensagem;
			} else {
				resultadoExistente.situacao = "autorizada";
			}

			return httpOk(resultadoExistente);
		}

		if (notaExistente && notaExistente.idempresa === idempresa) {
			const acao = decidirProximaAcaoEmissaoNfce(notaExistente);
			const chaveConhecida =
				(notaExistente.chavenfe?.replace(/\D/g, "").length ?? 0) === 44 ||
				Boolean(
					lerConciliacaoPersistida(notaExistente.dadosimportacao).chavePrevista,
				);
			if (acao === "bloquear") {
				return httpOk({
					emitida: false,
					idnotafiscal: notaExistente.id,
					situacao: "rejeitada",
					erro: "NFC-e cancelada ou inutilizada não pode ser transmitida novamente.",
					xMotivo:
						"NFC-e cancelada ou inutilizada não pode ser transmitida novamente.",
				});
			}
			if (
				acao === "conciliar" ||
				(acao === "transmitir_mesma_identidade" && chaveConhecida)
			) {
				const conciliacao = await conciliarNfceDocumento({
					nota: notaExistente,
					idusuario,
					motivoTentativa: "antes_de_transmitir",
				});
				if (!conciliacao.prosseguirTransmissao) {
					return httpOk(conciliacao.resultado);
				}
			}
		}
	}

	const contexto = await carregarContextoEmissaoNfce(idempresa);
	if (contexto.pendencias.length > 0) {
		return httpOk({
			emitida: false,
			pendencias: contexto.pendencias,
		});
	}

	const { empresa, empresaFiscal, nfceConfiguracao, certificadoAtivo } =
		contexto;
	if (!empresa || !empresaFiscal || !nfceConfiguracao || !certificadoAtivo) {
		return httpBadRequest("Contexto de emissão NFC-e incompleto");
	}

	const terminal = await buscarTerminalPdvAtivoPorNumero(
		idempresa,
		venda.numeropdv,
	);
	if (!terminal) {
		return httpOk({
			emitida: false,
			pendencias: [
				{
					codigo: "TERMINAL_PDV_AUSENTE",
					mensagem: `Cadastre o PDV ${venda.numeropdv} no retaguarda com série NFC-e própria`,
				},
			],
		});
	}

	const serieVinculada = await buscarNfeSeriePorId(terminal.idnfeserie);
	const serieParaUsar = serieVinculada
		? await buscarNfeSeriePorNumeroSerie(
				idempresa,
				"65",
				serieVinculada.serie,
				resolverAmbienteSefaz(nfceConfiguracao.ambiente),
			)
		: undefined;
	if (!serieParaUsar?.ativo) {
		return httpOk({
			emitida: false,
			pendencias: [
				{
					codigo: "TERMINAL_PDV_AUSENTE",
					mensagem: `Série NFC-e do PDV ${venda.numeropdv} inválida ou inativa`,
				},
			],
		});
	}

	const crt = empresaFiscal.crt ?? 3;
	const { itens: itensBrutos, pendencias: pendenciasItens } =
		await montarItensEmissaoPdv(idvenda, crt);

	if (itensBrutos.length === 0 && pendenciasItens.length === 0) {
		return httpBadRequest("A venda PDV não possui itens para emissão da NFC-e");
	}

	if (pendenciasItens.length > 0) {
		return persistirFalhaPreValidacaoNfce({
			idusuario,
			idempresa,
			venda,
			ambiente: nfceConfiguracao.ambiente,
			mensagem: pendenciasItens.join("; "),
		});
	}

	const desconto = parseValorMonetario(pagamentos.desconto);
	const valorentrega = parseValorMonetario(
		(pagamentos as { valorentrega?: string | null }).valorentrega,
	);
	const valoracrescimo = parseValorMonetario(
		(pagamentos as { valoracrescimo?: string | null }).valoracrescimo,
	);
	const totaisComerciais = {
		...(desconto > 0 ? { desconto } : {}),
		...(valorentrega > 0 ? { frete: valorentrega } : {}),
		...(valoracrescimo > 0 ? { outrasDespesas: valoracrescimo } : {}),
	};

	const itensEnriquecidos = await enriquecerItensEmissaoComProduto(
		itensBrutos,
		{
			idempresa,
			crt,
		},
	);
	const itensBaseTributacao = normalizarGtinItensEmissao(
		normalizarItensEmissaoNfe(crt, itensEnriquecidos),
	);
	const distribuicaoComercial = distribuirValoresComerciaisEmissaoNfe(
		itensBaseTributacao,
		totaisComerciais,
	);
	const itensBaseLiquida = ajustarBaseIcmsLiquidaItensCrt3(
		crt,
		itensBaseTributacao,
		distribuicaoComercial.linhas,
	);
	const itensTributacao = recalcularIcmsStItensEmissao(
		itensBaseLiquida,
		totaisComerciais,
	);
	const { itens: itensNormalizados, pendencias: pendenciasCreditoSn } =
		await aplicarCreditoIcmsSnItensEmissao(itensTributacao);

	if (pendenciasCreditoSn.length > 0) {
		return persistirFalhaPreValidacaoNfce({
			idusuario,
			idempresa,
			venda,
			ambiente: nfceConfiguracao.ambiente,
			mensagem: pendenciasCreditoSn.join("; "),
		});
	}

	const pendenciasCest = validarCestItensEmissaoNfe(itensNormalizados);
	if (pendenciasCest.length > 0) {
		return persistirFalhaPreValidacaoNfce({
			idusuario,
			idempresa,
			venda,
			ambiente: nfceConfiguracao.ambiente,
			mensagem: pendenciasCest.join("; "),
		});
	}

	const grupoCombustivel = aplicarGrupoCombustivelItens(
		itensNormalizados,
		(empresaFiscal.uf ?? "").trim(),
	);
	if (grupoCombustivel.pendencias.length > 0) {
		return persistirFalhaPreValidacaoNfce({
			idusuario,
			idempresa,
			venda,
			ambiente: nfceConfiguracao.ambiente,
			mensagem: grupoCombustivel.pendencias.join("; "),
		});
	}

	const pendenciasIbsCbs = validarIbsCbsItensEmissao(
		itensNormalizados,
		"nfce",
		crt,
	);
	if (pendenciasIbsCbs.length > 0) {
		return persistirFalhaPreValidacaoNfce({
			idusuario,
			idempresa,
			venda,
			ambiente: nfceConfiguracao.ambiente,
			mensagem: pendenciasIbsCbs.join("; "),
		});
	}

	const reserva = await resolverNumeracaoEmissaoNfce(
		idempresa,
		venda.idnotafiscalnfce,
		serieParaUsar,
	);
	if (!reserva) {
		return httpBadRequest("Não foi possível reservar numeração da série NFC-e");
	}

	const valorTotalVenda = Number.parseFloat(venda.valortotal ?? "0");
	const pagamentoBruto = montarPagamentosPdvParaNfce(
		pagamentos.valortotal
			? pagamentos
			: {
					valordinheiro: venda.valordinheiro,
					valorcartao: venda.valorcartao,
					valorcartaocredito: venda.valorcartaocredito,
					valorcartaodebito: venda.valorcartaodebito,
					valorpix: venda.valorpix,
					valorprepago: venda.valorprepago,
					valortroco: venda.valortroco,
					valortotal: venda.valortotal,
				},
		valorTotalVenda,
	);

	const abaterIcmsPorCfop = await resolverAbaterIcmsPorCfop(
		idempresa,
		itensNormalizados,
	);
	const totaisFiscais = calcularTotaisFiscaisEmissaoNfe(
		crt,
		itensNormalizados,
		totaisComerciais,
		{ abaterIcmsBasePorCfop: abaterIcmsPorCfop },
	);
	const pagamentoNormalizado = normalizarPagamentoEmissaoNfe(pagamentoBruto, {
		finNFe: 1,
		valorNota: totaisFiscais.totalNota,
	});

	const natOp = await resolverNatOpEmissaoNfe({
		idempresa,
		...(itensNormalizados[0]?.cfop
			? { cfopItem: itensNormalizados[0].cfop }
			: {}),
	});

	const destinatarioResolvido = await montarDestinatarioPorIdentidade(
		venda.identidade,
	);

	const idnotafiscal = reserva.idnotafiscal;
	const ambiente = nfceConfiguracao.ambiente;
	const notaIdentidade = reserva.reemissao
		? await buscarNotaFiscalPorId(idnotafiscal)
		: null;
	const identidade = resolverIdentidadeEmissaoNfce({
		dhEmi: agoraBrasiliaIsoOffset(),
		cUF: obterCodigoUfIbge(empresaFiscal.uf ?? ""),
		cnpj: empresa.cnpj,
		serie: reserva.serie,
		numero: reserva.numeroNf,
		chaveAtual: notaIdentidade?.chavenfe,
		conciliacao: lerConciliacaoPersistida(notaIdentidade?.dadosimportacao),
		tpEmisPadrao: 1,
	});

	const notaOcupandoNumero = await buscarNotaFiscalNfcePorSerieNumero(
		idempresa,
		reserva.serie,
		reserva.numeroNf,
		ambiente,
	);
	if (notaOcupandoNumero && notaOcupandoNumero.id !== idnotafiscal) {
		const mensagem = mensagemConflitoNumeracao({
			numero: reserva.numeroNf,
			serie: reserva.serie,
		});
		return httpOk({
			emitida: false,
			idnotafiscal: notaOcupandoNumero.id,
			serie: reserva.serie,
			numero: reserva.numeroNf,
			situacao: "conflito",
			erro: mensagem,
			xMotivo: mensagem,
			mensagemOperacional: mensagem,
		});
	}

	let payload: Awaited<ReturnType<typeof montarPayloadGatewayEmissaoNfce>>;
	try {
		payload = await montarPayloadGatewayEmissaoNfce({
			empresa,
			empresaFiscal,
			nfceConfiguracao,
			certificadoAtivo,
			numeroNf: reserva.numeroNf,
			serie: reserva.serie,
			itens: grupoCombustivel.itens,
			pagamento: pagamentoNormalizado,
			natOp,
			dhEmi: identidade.dhEmi,
			cNF: identidade.cNF,
			...(desconto > 0 || valorentrega > 0 || valoracrescimo > 0
				? {
						totais: {
							...(desconto > 0 ? { desconto } : {}),
							...(valorentrega > 0 ? { frete: valorentrega } : {}),
							...(valoracrescimo > 0 ? { outrasDespesas: valoracrescimo } : {}),
						},
					}
				: {}),
			...(destinatarioResolvido?.destinatario
				? { destinatario: destinatarioResolvido.destinatario }
				: {}),
		});
	} catch (erro) {
		if (erro instanceof ErroCalculoRtc) {
			return persistirFalhaPreValidacaoNfce({
				idusuario,
				idempresa,
				venda,
				ambiente: nfceConfiguracao.ambiente,
				mensagem: erro.message,
			});
		}
		throw erro;
	}

	const agora = agoraBrasiliaNaiveIso();
	const dataEmissao = hojeBrasiliaIsoDate();
	const valortotalnota = totaisFiscais.totalNota.toFixed(2);

	const dadosNota: NovaNotaFiscal = {
		id: idnotafiscal,
		idempresa,
		identidade: destinatarioResolvido?.identidade ?? venda.identidade ?? null,
		idplanocontas: null,
		idcondicaopagto: null,
		idlocalestoque: null,
		idtipodocumento: null,
		idusuarioinclusao: idusuario,
		datainclusao: agora,
		emissao: dataEmissao,
		datahoraemissao: agora,
		currenttimemillis: Date.now(),
		modelo: "65",
		serie: reserva.serie,
		idserie: reserva.idserie,
		numeronotafiscal: String(reserva.numeroNf),
		chavenfe: identidade.chavePrevista,
		protocolonfe: null,
		tipoambientenfe: ambiente,
		tipoorigem: 1,
		status: NFE_STATUS.TRANSMITINDO,
		razaosocial: destinatarioResolvido?.destinatario?.razaosocial ?? null,
		cnpjcpf: destinatarioResolvido?.destinatario?.cnpjcpf ?? null,
		inscricaoestadual: destinatarioResolvido?.destinatario?.ie ?? null,
		endereco: destinatarioResolvido?.destinatario?.logradouro ?? null,
		numeroendereco: destinatarioResolvido?.destinatario?.numero ?? null,
		bairro: destinatarioResolvido?.destinatario?.bairro ?? null,
		cep: destinatarioResolvido?.destinatario?.cep ?? null,
		cidade: destinatarioResolvido?.destinatario?.cidade ?? null,
		estado: destinatarioResolvido?.destinatario?.estado ?? null,
		valortotalnota,
		totalproduto: totaisFiscais.totalProdutos.toFixed(2),
		frete: valorentrega > 0 ? valorentrega.toFixed(2) : null,
		seguro: null,
		descontosubtotal: desconto > 0 ? desconto.toFixed(2) : null,
		outrasdespesas: valoracrescimo > 0 ? valoracrescimo.toFixed(2) : null,
		tipofrete: 9,
		baseicms: totaisFiscais.baseIcms.toFixed(2),
		icms: totaisFiscais.valorIcms.toFixed(2),
		ipi: null,
		pis: totaisFiscais.valorPis.toFixed(2),
		cofins: totaisFiscais.valorCofins.toFixed(2),
		baseicmssubstituicao:
			totaisFiscais.baseIcmsSt > 0 ? totaisFiscais.baseIcmsSt.toFixed(2) : null,
		icmssubstituicao:
			totaisFiscais.valorIcmsSt > 0
				? totaisFiscais.valorIcmsSt.toFixed(2)
				: null,
		datahoraautorizacao: null,
		mensagemtransmissaonfe: "Transmitindo NFC-e para a SEFAZ.",
		codigostatusprotocolonfe: null,
		codigostatustransmissaonfe: null,
		observacao: null,
		finalidadeemissaonfe: 1,
		chavedocumentoreferenciado: null,
		modelodocumentoreferenciado: null,
		seriedocumentoreferenciado: null,
		numerodocumentoreferenciado: null,
		datadocumentoreferenciado: null,
		tiponotadocumentoreferenciado: null,
		dadosimportacao: mesclarConciliacaoNfce(
			{
				origem: "pdv-gourmet",
				idvenda,
				natOp,
				pagamento: pagamentoNormalizado,
			},
			{
				cNF: identidade.cNF,
				tpEmis: identidade.tpEmis,
				dhEmi: identidade.dhEmi,
				...(identidade.chavePrevista
					? { chavePrevista: identidade.chavePrevista }
					: {}),
			},
		),
	};

	const itensPersistencia = montarItensPersistencia(
		idnotafiscal,
		itensNormalizados,
		{
			crt,
			linhasComerciais: distribuicaoComercial.linhas,
			abaterIcmsPorCfop,
		},
	);

	if (reserva.reemissao) {
		await atualizarNotaFiscal(idnotafiscal, dadosNota);
		await substituirItensNotaFiscal(idnotafiscal, itensPersistencia);
	} else {
		await criarNotaFiscalComItens(dadosNota, itensPersistencia);
	}

	await atualizarVendaPdvGourmet(idvenda, {
		idnotafiscalnfce: idnotafiscal,
		deveemitirnfce: true,
	});

	let respostaGateway: Awaited<ReturnType<typeof emitirNfeGateway>>;
	try {
		respostaGateway = await emitirNfeGateway(payload);
	} catch (erro) {
		const mensagem = mensagemNfceAguardandoConsulta();
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.PENDENTE_CONSULTA,
			mensagemtransmissaonfe: mensagem,
		});
		await registrarTentativaEmissaoNfce({
			idusuario,
			idempresa,
			idnotafiscal,
			idvenda,
			tipo: "erro_comunicacao",
			motivo: "excecao_durante_transmissao",
			statusAnterior: NFE_STATUS.TRANSMITINDO,
			statusPosterior: NFE_STATUS.PENDENTE_CONSULTA,
			numero: String(reserva.numeroNf),
			serie: reserva.serie,
			chave: identidade.chavePrevista,
			tpEmis: identidade.tpEmis,
			xMotivo: formatarErroConexaoGateway("", erro),
		});
		return httpOk({
			emitida: false,
			idnotafiscal,
			serie: reserva.serie,
			numero: reserva.numeroNf,
			chave: identidade.chavePrevista ?? undefined,
			situacao: "pendente_consulta",
			erro: mensagem,
			xMotivo: mensagem,
			mensagemOperacional: mensagem,
		});
	}

	const cStat = normalizarCStatGateway(respostaGateway.cStat);
	const cStatLote = normalizarCStatGateway(respostaGateway.cStatLote);
	const xMotivo =
		respostaGateway.xMotivo?.trim() ||
		(!respostaGateway.sucesso ? respostaGateway.erro?.trim() : undefined) ||
		null;
	const classe = classificarResultadoTransmissaoNfce({
		cStat,
		protocolo: respostaGateway.protocolo,
		erro: respostaGateway.erro,
		xMotivo,
		sucesso: respostaGateway.sucesso,
	});
	const statusPersistido =
		classe === "autorizada"
			? NFE_STATUS.AUTORIZADA
			: classe === "desconhecida"
				? NFE_STATUS.PENDENTE_CONSULTA
				: classe === "duplicidade"
					? NFE_STATUS.RECUPERANDO
					: NFE_STATUS.REJEITADA;
	const mensagemUsuario =
		classe === "desconhecida" ? mensagemNfceAguardandoConsulta() : xMotivo;

	await atualizarNotaFiscal(idnotafiscal, {
		status: statusPersistido,
		chavenfe: respostaGateway.chave ?? identidade.chavePrevista,
		protocolonfe: respostaGateway.protocolo ?? null,
		...(respostaGateway.xmlEnviado
			? { arquivoxmlassinado: respostaGateway.xmlEnviado }
			: {}),
		...(statusPersistido === NFE_STATUS.AUTORIZADA && respostaGateway.xmlRetorno
			? { arquivoxmlautorizada: respostaGateway.xmlRetorno }
			: {}),
		datahoraautorizacao:
			statusPersistido === NFE_STATUS.AUTORIZADA
				? resolverDataHoraAutorizacao({
						xmlAutorizado: respostaGateway.xmlRetorno,
						fallbackIso: agora,
					})
				: null,
		mensagemtransmissaonfe: mensagemUsuario,
		codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
		codigostatustransmissaonfe: normalizarCodigoStatusNfe(cStatLote ?? cStat),
	});

	await registrarTentativaEmissaoNfce({
		idusuario,
		idempresa,
		idnotafiscal,
		idvenda,
		tipo: "transmissao",
		motivo: "retorno_sefaz",
		statusAnterior: NFE_STATUS.TRANSMITINDO,
		statusPosterior: statusPersistido,
		numero: String(reserva.numeroNf),
		serie: reserva.serie,
		chave: identidade.chavePrevista,
		chaveRetornada: respostaGateway.chave,
		tpEmis: identidade.tpEmis,
		cStat,
		xMotivo,
		protocolo: respostaGateway.protocolo,
	});

	if (respostaGateway.xmlEnviado && respostaGateway.chave) {
		await arquivarXmlNotaFiscal({
			idnotafiscal,
			idempresa,
			xml: respostaGateway.xmlEnviado,
			chavenfe: respostaGateway.chave,
			tipo: "assinado",
		}).catch(console.error);
	}

	if (
		statusPersistido === NFE_STATUS.AUTORIZADA &&
		respostaGateway.xmlRetorno &&
		respostaGateway.chave
	) {
		await arquivarXmlNotaFiscal({
			idnotafiscal,
			idempresa,
			xml: respostaGateway.xmlRetorno,
			chavenfe: respostaGateway.chave,
			protocolonfe: respostaGateway.protocolo,
			tipo: "autorizado",
		}).catch(console.error);
	}

	if (statusPersistido === NFE_STATUS.AUTORIZADA) {
		void enfileirarEnvioDominioSilencioso({
			idempresa,
			idnotafiscal,
			tipo: "autorizada",
		});
	}

	if (classe === "duplicidade") {
		const notaParaConciliar = await buscarNotaFiscalPorId(idnotafiscal);
		if (notaParaConciliar) {
			const conciliacao = await conciliarNfceDocumento({
				nota: {
					...notaParaConciliar,
					mensagemtransmissaonfe: xMotivo,
					codigostatusprotocolonfe: normalizarCodigoStatusNfe(cStat),
					chavenfe: respostaGateway.chave ?? notaParaConciliar.chavenfe,
				},
				idusuario,
				motivoTentativa: "rejeicao_duplicidade",
			});
			return httpOk(conciliacao.resultado);
		}
	}

	const emitida = statusPersistido === NFE_STATUS.AUTORIZADA;
	const resultado: ResultadoEmissaoNfcePdv = {
		emitida,
		idnotafiscal,
	};

	if (respostaGateway.chave) resultado.chave = respostaGateway.chave;
	if (respostaGateway.protocolo)
		resultado.protocolo = respostaGateway.protocolo;
	if (cStat) resultado.cStat = cStat;
	if (mensagemUsuario) resultado.xMotivo = mensagemUsuario;
	resultado.serie = reserva.serie;
	resultado.numero = reserva.numeroNf;
	resultado.situacao = emitida
		? "autorizada"
		: classe === "desconhecida"
			? "pendente_consulta"
			: "rejeitada";
	if (mensagemUsuario) resultado.mensagemOperacional = mensagemUsuario;
	if (!emitida) {
		resultado.erro = mensagemUsuario ?? respostaGateway.erro;
	}

	const xmlQr =
		respostaGateway.xmlRetorno ??
		(statusPersistido === NFE_STATUS.AUTORIZADA
			? respostaGateway.xmlEnviado
			: undefined);
	const qrExtraido = extrairQrCodeNfceXml(xmlQr);
	if (qrExtraido.qrCode) resultado.qrCode = qrExtraido.qrCode;
	if (qrExtraido.urlChave) resultado.urlChave = qrExtraido.urlChave;
	const xmlCliente = emitida
		? (xmlQr ?? respostaGateway.xmlEnviado)
		: (respostaGateway.xmlEnviado ?? xmlQr);
	const destacaIbsCbs = await empresaDestacaIbsCbsDanfce(idempresa);
	resultado.destacarIbsCbs = destacaIbsCbs;
	if (xmlCliente) {
		resultado.xml = xmlCliente;
		if (destacaIbsCbs) {
			const ibsCbs = extrairTotaisIbsCbsNfceXml(xmlCliente);
			if (ibsCbs) resultado.ibsCbs = ibsCbs;
			const tributosXml = extrairTributosNfceXml(xmlCliente);
			if (tributosXml.vTotTrib != null && tributosXml.vTotTrib > 0) {
				resultado.vTotTrib = tributosXml.vTotTrib;
			}
		}
	}

	if (emitida && xmlCliente) {
		await persistirTributosNfcePdv({
			idempresa,
			idnotafiscal,
			xml: xmlCliente,
		}).catch(console.error);
	}

	return httpOk(resultado);
}

export async function emitirNfceVendaPdvService(
	params: EmitirNfceVendaPdvParametros,
): Promise<HttpResponse<ResultadoEmissaoNfcePdv>> {
	const lock = await executarComLockEmissaoNfce(
		params.idempresa,
		params.idvenda,
		() => emitirNfceVendaPdvInterno(params),
	);
	if (!lock.adquirido) {
		const mensagem = mensagemNfceConcorrencia();
		return httpOk({
			emitida: false,
			situacao: "pendente_consulta",
			erro: mensagem,
			xMotivo: mensagem,
			mensagemOperacional: mensagem,
		});
	}
	return lock.resultado;
}
