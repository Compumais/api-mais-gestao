import { v4 as uuidv4 } from "uuid";
import type { HttpResponse } from "@/model/http-model.js";
import { buscarCfopPorCodigo } from "@/repositories/cfop-repositories.js";
import {
	buscarEntidadePorId,
	verificarUsuarioPertenceEmpresa,
} from "@/repositories/entidade-repositories.js";
import {
	buscarNfeSeriePorId,
	buscarNfeSeriePorNumeroSerie,
	reservarProximoNumeroSerie,
} from "@/repositories/nfe-serie-repositories.js";
import { buscarNotaFiscalPorId } from "@/repositories/nota-fiscal-repositories.js";
import { buscarTipoDocumentoFinanceiroPorId } from "@/repositories/tipo-documento-financeiro-repositories.js";
import { ErroCalculoRtc } from "@/service/fiscal/aplicar-calculo-rtc.js";
import {
	avaliarEmissaoFiscalService,
	mensagemBloqueioFiscal,
} from "@/service/fiscal/avaliar-emissao-fiscal-service.js";
import { completarRastrosItensEmissao } from "@/service/lote/completar-rastros-emissao.js";
import { calcularTributosAproximadosIbpt } from "@/service/nfe-emissao/calcular-tributos-aproximados-ibpt.js";
import { aplicarTributacaoItensEmissaoNfe } from "@/service/nfe-emissao/calcular-tributos-itens-emissao-nfe.js";
import {
	carregarContextoEmissaoNfe,
	type DestinatarioPayloadNfe,
	type DocumentoReferenciadoPayloadNfe,
	type EnderecoEntregaPayloadNfe,
	type ItemPayloadNfe,
	type LocalEntregaPayloadNfe,
	montarPayloadGatewayEmissaoItens,
	type PagamentoPayloadNfe,
	type TotaisPayloadNfe,
	type TransportePayloadNfe,
} from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { resolverDocumentoReferenciadoEmissao } from "@/service/nfe-emissao/resolver-documento-referenciado-emissao.js";
import type { FormaPagamentoNfVenda } from "@/service/nota-fiscal/gerar-contas-receber-nf.js";
import {
	isAmbienteHomologacao,
	resolverAmbienteSefaz,
} from "@/util/ambiente-sefaz.js";
import { aplicarGrupoCombustivelItens } from "@/util/aplicar-grupo-combustivel-item-nfe.js";
import { round2 } from "@/util/arredondar-moeda.js";
import { calcularTotaisFiscaisEmissaoNfe } from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import {
	emissaoRequerDocumentoReferenciado,
	FIN_NFE_DEVOLUCAO,
	FIN_NFE_NORMAL,
	resolverTipoDevolucaoEmissao,
	resolverTpNfDevolucao,
	type TipoDevolucaoNfe,
} from "@/util/cfop-devolucao-emissao-nfe.js";
import { extrairDadosEmissaoNfeSalvos } from "@/util/dados-emissao-nfe-nota.js";
import { agoraBrasiliaIsoOffset } from "@/util/data-hora-brasilia.js";
import { resolverEnderecoEntregaNfe } from "@/util/endereco-entrega-nfe.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import {
	type ConciliacaoPersistidaNfe,
	type IdentidadeEmissaoNfe,
	lerConciliacaoNfePersistida,
	resolverIdentidadeEmissaoNfe,
} from "@/util/identidade-emissao-nfe.js";
import { obterCodigoUfIbge } from "@/util/montar-config-sped-nfe.js";
import { montarObservacaoRemessaFeiraNfe } from "@/util/montar-observacao-remessa-feira-nfe.js";
import { montarObservacoesLegaisNfe } from "@/util/montar-observacoes-legais-nfe.js";
import { NFE_STATUS, statusEhCancelada } from "@/util/nfe-status.js";
import {
	normalizarIeParaNfe,
	resolverIndIeDestNfe,
} from "@/util/normalizar-ie-nfe.js";
import { normalizarPagamentoEmissaoNfe } from "@/util/normalizar-pagamento-emissao-nfe.js";
import { STATUS_RASCUNHO_IMPORTACAO } from "@/util/nota-fiscal-constants.js";
import { resolverCobrancaEmissaoNfe } from "@/util/resolver-cobranca-emissao-nfe.js";
import {
	omitirEnderecoEntregaCadastralPresencial,
	resolverIdeEmissaoNfe,
} from "@/util/resolver-ide-emissao-nfe.js";
import { resolverNatOpEmissaoNfe } from "@/util/resolver-nat-op-emissao-nfe.js";
import { validarCestItensEmissaoNfe } from "@/util/validar-cest-item-emissao-nfe.js";
import { validarLocalEntregaCfopInterestadual } from "@/util/validar-local-entrega-cfop-interestadual.js";

export const AVISO_PREVIEW_DANFE =
	"*** PRÉ-VISUALIZAÇÃO - DOCUMENTO SEM VALOR FISCAL ***";

export type TotaisInformadosEmissaoNfe = {
	vProd?: number;
	vNF?: number;
	vDesc?: number;
	vFrete?: number;
	vSeg?: number;
	vOutro?: number;
};

export type PrepararPayloadEmissaoNfeVendaParams = {
	idusuario: string;
	idempresa: string;
	idnotafiscal?: string;
	iddestinatario?: string;
	idserienfe?: string;
	confirmarProducao?: boolean;
	natOp?: string;
	indPres?: number;
	idDest?: number;
	itens: ItemPayloadNfe[];
	totais?: TotaisPayloadNfe;
	totaisInformados?: TotaisInformadosEmissaoNfe;
	pagamento?: PagamentoPayloadNfe;
	dataFaturamento?: string;
	diasPagamento?: number;
	transporte?: TransportePayloadNfe;
	informarEnderecoEntregaManual?: boolean;
	enderecoEntrega?: EnderecoEntregaPayloadNfe;
	enderecoEntregaPersistido?: EnderecoEntregaPayloadNfe;
	localEntrega?: LocalEntregaPayloadNfe;
	informacoesAdicionais?: string;
	documentoReferenciado?: {
		tipoDevolucao?: TipoDevolucaoNfe;
		idnotafiscalReferenciada?: string;
		chaveNfe?: string;
		xml?: string;
	};
	idplanocontas?: string;
	idcondicaopagto?: string;
	idlocalestoque?: string;
	idtipodocumento?: string;
	iddav?: string;
	iddavs?: string[];
	codigosPedidos?: number[];
	formasPagamento?: FormaPagamentoNfVenda[];
	gerarFinanceiro?: boolean;
	gerarEstoque?: boolean;
	idordemservico?: string;
	codigoOS?: number;
};

export type NumeracaoEmissaoPreparada = {
	numeroNf: number;
	serie: string;
	idserie: string;
	idnotafiscal: string;
	reemissao: boolean;
};

export type PayloadEmissaoNfeVendaPreparado = {
	pendencias?: Array<{ codigo: string; mensagem: string }>;
	numeracao: NumeracaoEmissaoPreparada;
	empresa: NonNullable<
		Awaited<ReturnType<typeof carregarContextoEmissaoNfe>>["empresa"]
	>;
	empresaFiscal: NonNullable<
		Awaited<ReturnType<typeof carregarContextoEmissaoNfe>>["empresaFiscal"]
	>;
	nfeConfiguracao: NonNullable<
		Awaited<ReturnType<typeof carregarContextoEmissaoNfe>>["nfeConfiguracao"]
	>;
	certificadoAtivo: NonNullable<
		Awaited<ReturnType<typeof carregarContextoEmissaoNfe>>["certificadoAtivo"]
	>;
	ambiente: number;
	destinatario?: DestinatarioPayloadNfe;
	identidade?: string;
	identidadeNfe: IdentidadeEmissaoNfe;
	emissaoSalvaReemissao?: ReturnType<typeof extrairDadosEmissaoNfeSalvos>;
	conciliacaoAnterior?: ConciliacaoPersistidaNfe;
	itensNormalizados: ItemPayloadNfe[];
	transporteAjustado?: TransportePayloadNfe;
	localEntrega?: LocalEntregaPayloadNfe;
	natOpResolvida: string;
	pagamentoNormalizado: PagamentoPayloadNfe;
	cobrancaResolvida?: import("@/util/resolver-cobranca-emissao-nfe.js").CobrancaPayloadNfe;
	dataFaturamentoResolvida?: string;
	diasPagamentoResolvido?: number;
	documentoReferenciado?: DocumentoReferenciadoPayloadNfe;
	finNFe: number;
	tpNF: number;
	tipoDevolucao?: TipoDevolucaoNfe | null;
	ideEmissao: ReturnType<typeof resolverIdeEmissaoNfe>;
	totaisFiscais: ReturnType<typeof calcularTotaisFiscaisEmissaoNfe>;
	vProd: number;
	vFrete: number;
	vDesc: number;
	informarEnderecoEntregaManual?: boolean;
	enderecoEntrega?: EnderecoEntregaPayloadNfe;
	enderecoEntregaResolvido?: EnderecoEntregaPayloadNfe;
	payloadGateway: Awaited<ReturnType<typeof montarPayloadGatewayEmissaoItens>>;
	idplanocontasResolvido?: string;
	idcondicaopagtoResolvido?: string;
	idlocalestoqueResolvido?: string;
	idtipodocumentoResolvido?: string;
	formasPagamentoResolvidas?: FormaPagamentoNfVenda[];
	gerarFinanceiroResolvido?: boolean;
	gerarEstoqueResolvido?: boolean;
	iddavResolvido?: string;
	iddavsResolvidos?: string[];
	codigosPedidosResolvidos?: number[];
	informacoesAdicionais?: string;
	totais?: TotaisPayloadNfe;
	idAuditoriaFiscal?: string;
};

type ResultadoPreparacaoComPendencias = {
	pendencias: Array<{ codigo: string; mensagem: string }>;
	idnotafiscal: "";
};

function normalizarUf(uf?: string | null): string {
	return uf?.trim().toUpperCase() ?? "";
}

async function possuiCfopInterestadualDestinatarioMesmaUf(
	idempresa: string,
	itens: ItemPayloadNfe[],
): Promise<boolean> {
	const cfops = [
		...new Set(
			itens
				.map((item) => item.cfop.replace(/\D/g, ""))
				.filter((codigo) => codigo.startsWith("6")),
		),
	];

	const naturezas = await Promise.all(
		cfops.map((codigo) => buscarCfopPorCodigo(idempresa, codigo)),
	);

	return naturezas.some((natureza) => natureza?.interestadualdestmesmauf === 1);
}

function ajustarTransporteComFrete(
	transporte: TransportePayloadNfe | undefined,
	frete: number,
): TransportePayloadNfe | undefined {
	if (frete <= 0) {
		return transporte;
	}

	const modFrete = transporte?.modFrete;
	if (modFrete !== undefined && modFrete !== 9) {
		return transporte;
	}

	return {
		...transporte,
		modFrete: 0,
	};
}

function anexarAvisoPreview(infoAdic?: string): string {
	const aviso = AVISO_PREVIEW_DANFE;
	const atual = infoAdic?.trim() ?? "";
	if (!atual) {
		return aviso;
	}
	if (atual.includes(aviso)) {
		return atual.slice(0, 2000);
	}
	return `${aviso}\n${atual}`.slice(0, 2000);
}

type NotaExistenteReemissao = NonNullable<
	Awaited<ReturnType<typeof buscarNotaFiscalPorId>>
>;
type SerieNfeSelecionada = NonNullable<
	Awaited<ReturnType<typeof carregarContextoEmissaoNfe>>["seriePadrao"]
>;

type PreRequisitosNumeracaoValidados =
	| {
			tipo: "nova";
			serieParaUsar: SerieNfeSelecionada;
			reemissao: false;
	  }
	| {
			tipo: "rascunho";
			notaExistente: NotaExistenteReemissao;
			serieParaUsar: SerieNfeSelecionada;
			reemissao: true;
	  }
	| {
			tipo: "reemissao_existente";
			notaExistente: NotaExistenteReemissao;
			numeroNf: number;
			serie: string;
			idserie: string;
			reemissao: true;
	  };

async function selecionarSerieParaEmissao({
	idserienfe,
	seriePadrao,
	idserieFallback,
}: {
	idserienfe?: string;
	seriePadrao: Awaited<
		ReturnType<typeof carregarContextoEmissaoNfe>
	>["seriePadrao"];
	idserieFallback?: string | null;
}): Promise<SerieNfeSelecionada | undefined> {
	let serieParaUsar = seriePadrao;
	if (idserienfe) {
		const serieBuscada = await buscarNfeSeriePorId(idserienfe);
		if (
			serieBuscada &&
			(!seriePadrao || serieBuscada.ambiente === seriePadrao.ambiente)
		) {
			serieParaUsar = serieBuscada;
		}
	}
	if (!serieParaUsar && idserieFallback) {
		const serieSalva = await buscarNfeSeriePorId(idserieFallback);
		if (serieSalva) {
			serieParaUsar = serieSalva;
		}
	}
	return serieParaUsar ?? undefined;
}

async function validarPreRequisitosNumeracaoSemReservar({
	idempresa,
	idnotafiscal,
	idserienfe,
	seriePadrao,
}: {
	idempresa: string;
	idnotafiscal?: string;
	idserienfe?: string;
	seriePadrao: Awaited<
		ReturnType<typeof carregarContextoEmissaoNfe>
	>["seriePadrao"];
}): Promise<HttpResponse<PreRequisitosNumeracaoValidados>> {
	if (idnotafiscal) {
		const notaExistente = await buscarNotaFiscalPorId(idnotafiscal);
		if (!notaExistente) {
			return httpNaoEncontrado();
		}
		if (notaExistente.idempresa !== idempresa) {
			return httpProibido();
		}
		if (notaExistente.tipoorigem !== 1) {
			return httpBadRequest("Somente NF-e de venda podem ser reemitidas");
		}
		if (notaExistente.status === NFE_STATUS.AUTORIZADA) {
			return httpBadRequest("NF-e já autorizada não pode ser reemitida");
		}
		if (statusEhCancelada(notaExistente.status)) {
			return httpBadRequest("NF-e cancelada não pode ser reemitida");
		}
		if (notaExistente.codigostatusprotocolonfe === 206) {
			return httpBadRequest(
				"NF-e com numeração inutilizada ou encerrada na SEFAZ (cStat 206) não pode ser reemitida",
			);
		}
		if (
			notaExistente.status === NFE_STATUS.DENEGADA ||
			notaExistente.status === NFE_STATUS.INUTILIZADA ||
			notaExistente.status === NFE_STATUS.CONFLITO
		) {
			return httpBadRequest(
				"NF-e denegada, inutilizada ou em conflito não pode ser reemitida",
			);
		}

		if (notaExistente.status === STATUS_RASCUNHO_IMPORTACAO) {
			const serieParaUsar = await selecionarSerieParaEmissao({
				idserienfe,
				seriePadrao,
				idserieFallback: notaExistente.idserie,
			});

			if (!serieParaUsar) {
				return httpBadRequest("Selecione a série NF-e para emitir o rascunho");
			}

			return httpOk({
				tipo: "rascunho",
				notaExistente,
				serieParaUsar,
				reemissao: true,
			});
		}

		if (
			notaExistente.status !== NFE_STATUS.REJEITADA &&
			notaExistente.status !== NFE_STATUS.PENDENTE
		) {
			return httpBadRequest(
				"Somente NF-e rejeitadas ou pendentes podem ser reemitidas",
			);
		}
		if (!notaExistente.serie || !notaExistente.numeronotafiscal) {
			return httpBadRequest("NF-e sem numeração para reemissão");
		}

		const numeroNf = Number(notaExistente.numeronotafiscal);
		if (!Number.isFinite(numeroNf) || numeroNf <= 0) {
			return httpBadRequest("Numeração da NF-e inválida para reemissão");
		}

		let idserie = notaExistente.idserie ?? undefined;
		if (!idserie) {
			const serieRegistrada = await buscarNfeSeriePorNumeroSerie(
				idempresa,
				"55",
				notaExistente.serie,
				resolverAmbienteSefaz(notaExistente.tipoambientenfe),
			);
			idserie = serieRegistrada?.id;
		}

		if (!idserie) {
			return httpBadRequest("Série da NF-e não encontrada para reemissão");
		}

		return httpOk({
			tipo: "reemissao_existente",
			notaExistente,
			numeroNf,
			serie: notaExistente.serie,
			idserie,
			reemissao: true,
		});
	}

	const serieParaUsar = await selecionarSerieParaEmissao({
		idserienfe,
		seriePadrao,
	});

	if (!serieParaUsar) {
		return httpBadRequest("Nenhuma série NF-e disponível");
	}

	return httpOk({
		tipo: "nova",
		serieParaUsar,
		reemissao: false,
	});
}

async function resolverNumeracaoEmissao({
	preRequisitos,
	idnotafiscalPreGerado,
	modo,
}: {
	preRequisitos: PreRequisitosNumeracaoValidados;
	idnotafiscalPreGerado: string;
	modo: "emitir" | "preview";
}): Promise<HttpResponse<NumeracaoEmissaoPreparada>> {
	if (preRequisitos.tipo === "reemissao_existente") {
		return httpOk({
			numeroNf: preRequisitos.numeroNf,
			serie: preRequisitos.serie,
			idserie: preRequisitos.idserie,
			idnotafiscal: preRequisitos.notaExistente.id,
			reemissao: true,
		});
	}

	const { serieParaUsar } = preRequisitos;
	const idnotafiscalDestino =
		preRequisitos.tipo === "rascunho"
			? preRequisitos.notaExistente.id
			: idnotafiscalPreGerado;

	if (modo === "preview") {
		return httpOk({
			numeroNf: serieParaUsar.numeroproximo,
			serie: serieParaUsar.serie,
			idserie: serieParaUsar.id,
			idnotafiscal: idnotafiscalDestino,
			reemissao: preRequisitos.reemissao,
		});
	}

	const reserva = await reservarProximoNumeroSerie(serieParaUsar.id);
	if (!reserva) {
		return httpBadRequest("Não foi possível reservar numeração da série");
	}

	return httpOk({
		numeroNf: reserva.numeroReservado,
		serie: reserva.serie,
		idserie: serieParaUsar.id,
		idnotafiscal: idnotafiscalDestino,
		reemissao: preRequisitos.reemissao,
	});
}

export async function prepararPayloadEmissaoNfeVenda(
	params: PrepararPayloadEmissaoNfeVendaParams,
	opcoes: { modo: "emitir" | "preview" },
): Promise<
	HttpResponse<
		PayloadEmissaoNfeVendaPreparado | ResultadoPreparacaoComPendencias
	>
> {
	const {
		idusuario,
		idempresa,
		idnotafiscal: idnotafiscalReemissao,
		iddestinatario,
		idserienfe,
		natOp,
		indPres,
		idDest,
		itens,
		totais,
		totaisInformados,
		pagamento,
		dataFaturamento,
		diasPagamento,
		transporte,
		informarEnderecoEntregaManual,
		enderecoEntrega,
		enderecoEntregaPersistido,
		localEntrega,
		informacoesAdicionais,
		documentoReferenciado: documentoReferenciadoInput,
		idplanocontas,
		idcondicaopagto,
		idlocalestoque,
		idtipodocumento,
		iddav,
		iddavs,
		codigosPedidos,
		formasPagamento,
		gerarFinanceiro,
		gerarEstoque,
	} = params;

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);
	if (!usuarioPertenceEmpresa) return httpProibido();

	if (!itens || itens.length === 0) {
		return httpBadRequest("Informe ao menos um item na nota fiscal");
	}

	const contexto = await carregarContextoEmissaoNfe(idempresa);

	if (contexto.pendencias.length > 0) {
		return httpOk({
			idnotafiscal: "",
			pendencias: contexto.pendencias,
		});
	}

	const { empresa, empresaFiscal, nfeConfiguracao, certificadoAtivo } =
		contexto;
	if (!empresa || !empresaFiscal || !nfeConfiguracao || !certificadoAtivo) {
		return httpBadRequest(
			"Contexto de emissão incompleto. Verifique os pré-requisitos.",
		);
	}
	const ambiente = nfeConfiguracao.ambiente;

	const preReqNumeracao = await validarPreRequisitosNumeracaoSemReservar({
		idempresa,
		idnotafiscal: idnotafiscalReemissao,
		idserienfe,
		seriePadrao: contexto.seriePadrao,
	});

	if (!preReqNumeracao.success || !preReqNumeracao.body) {
		return {
			success: false,
			status: preReqNumeracao.status,
			error:
				preReqNumeracao.success === false
					? preReqNumeracao.error
					: "Falha na numeração",
			code:
				preReqNumeracao.success === false ? preReqNumeracao.code : "NUMERACAO",
		};
	}

	const notaExistente =
		preReqNumeracao.body.tipo === "nova"
			? undefined
			: preReqNumeracao.body.notaExistente;

	let idplanocontasResolvido = idplanocontas;
	let idcondicaopagtoResolvido = idcondicaopagto;
	let idlocalestoqueResolvido = idlocalestoque;
	let idtipodocumentoResolvido = idtipodocumento;
	let formasPagamentoResolvidas = formasPagamento;
	let gerarFinanceiroResolvido = gerarFinanceiro;
	let gerarEstoqueResolvido = gerarEstoque;
	let iddavResolvido = iddav;
	let iddavsResolvidos = iddavs;
	let codigosPedidosResolvidos = codigosPedidos;

	const emissaoSalvaReemissao = notaExistente
		? extrairDadosEmissaoNfeSalvos(notaExistente.dadosimportacao)
		: undefined;
	const conciliacaoAnterior = notaExistente
		? lerConciliacaoNfePersistida(notaExistente.dadosimportacao)
		: undefined;

	if (notaExistente) {
		idplanocontasResolvido ??= notaExistente.idplanocontas ?? undefined;
		idcondicaopagtoResolvido ??= notaExistente.idcondicaopagto ?? undefined;
		idlocalestoqueResolvido ??= notaExistente.idlocalestoque ?? undefined;
		idtipodocumentoResolvido ??= notaExistente.idtipodocumento ?? undefined;
		formasPagamentoResolvidas ??= emissaoSalvaReemissao?.formasPagamento;
		gerarFinanceiroResolvido ??= emissaoSalvaReemissao?.gerarFinanceiro;
		gerarEstoqueResolvido ??= emissaoSalvaReemissao?.gerarEstoque;
		iddavResolvido ??= emissaoSalvaReemissao?.iddav;
		iddavsResolvidos ??= emissaoSalvaReemissao?.iddavs;
		codigosPedidosResolvidos ??= emissaoSalvaReemissao?.codigosPedidos;
	}

	if (isAmbienteHomologacao(ambiente)) {
		gerarFinanceiroResolvido = false;
		gerarEstoqueResolvido = false;
	}

	if ((!iddavsResolvidos || iddavsResolvidos.length === 0) && iddavResolvido) {
		iddavsResolvidos = [iddavResolvido];
	}

	if (iddavsResolvidos && iddavsResolvidos.length > 0 && !iddavResolvido) {
		iddavResolvido = iddavsResolvidos[0];
	}

	const freteComercial = totais?.frete ?? 0;
	const transporteAjustado = ajustarTransporteComFrete(
		transporte,
		freteComercial,
	);

	let destinatario: DestinatarioPayloadNfe | undefined;
	let identidade: string | undefined;
	if (iddestinatario) {
		const entidade = await buscarEntidadePorId(iddestinatario);
		if (entidade) {
			identidade = entidade.id;
			const indIEDest = resolverIndIeDestNfe({
				inscricaoestadual: entidade.inscricaoestadual,
				indiedest: entidade.indiedest,
				cnpjcpf: entidade.cnpjcpf,
			});
			destinatario = {
				cnpjcpf: entidade.cnpjcpf ?? undefined,
				razaosocial: entidade.razaosocial ?? entidade.nome,
				ie: normalizarIeParaNfe(entidade.inscricaoestadual, indIEDest),
				logradouro: entidade.endereco ?? undefined,
				numero: entidade.numeroendereco ?? undefined,
				bairro: entidade.bairro ?? undefined,
				cep: entidade.cep ?? undefined,
				estado: entidade.idestado ?? undefined,
				codigomunicipioibge: entidade.idcidade ?? undefined,
				pais: entidade.pais ?? undefined,
				indIEDest,
			};
		}
	}

	const natOpResolvida = await resolverNatOpEmissaoNfe({
		idempresa,
		natOp,
		cfopItem: itens[0]?.cfop,
	});

	const requerReferencia = await emissaoRequerDocumentoReferenciado(
		idempresa,
		itens.map((item) => item.cfop),
	);

	const tipoDevolucao = await resolverTipoDevolucaoEmissao(
		idempresa,
		itens.map((item) => item.cfop),
		documentoReferenciadoInput?.tipoDevolucao,
	);

	let documentoReferenciado: DocumentoReferenciadoPayloadNfe | undefined;
	if (documentoReferenciadoInput) {
		const resolvido = await resolverDocumentoReferenciadoEmissao(idempresa, {
			tipoDevolucao:
				documentoReferenciadoInput.tipoDevolucao ?? tipoDevolucao ?? "compra",
			idnotafiscalReferenciada:
				documentoReferenciadoInput.idnotafiscalReferenciada,
			chaveNfe: documentoReferenciadoInput.chaveNfe,
			xml: documentoReferenciadoInput.xml,
		});

		if (!resolvido.success) {
			return {
				success: false,
				status: resolvido.status,
				error: resolvido.error,
				code: resolvido.code,
			};
		}

		documentoReferenciado = resolvido.body ?? undefined;
	} else if (notaExistente) {
		const chavePersistida = notaExistente.chavedocumentoreferenciado?.replace(
			/\D/g,
			"",
		);
		if (chavePersistida?.length === 44) {
			documentoReferenciado = {
				chave: chavePersistida,
				modelo: notaExistente.modelodocumentoreferenciado ?? "55",
				serie: notaExistente.seriedocumentoreferenciado ?? undefined,
				numero: notaExistente.numerodocumentoreferenciado ?? undefined,
				dataEmissao: notaExistente.datadocumentoreferenciado ?? undefined,
			};
		}
	}

	if (requerReferencia && !documentoReferenciado?.chave) {
		const mensagem =
			tipoDevolucao === "venda"
				? "CFOP de devolução de venda exige referência à NF-e de saída. Informe a nota de venda ou a chave/XML."
				: "CFOP de devolução de compra exige referência à NF-e de entrada. Informe a nota de compra ou a chave/XML.";
		return httpBadRequest(mensagem);
	}

	const finNFe = requerReferencia ? FIN_NFE_DEVOLUCAO : FIN_NFE_NORMAL;
	const tpNF =
		requerReferencia && tipoDevolucao
			? resolverTpNfDevolucao(tipoDevolucao)
			: 1;

	const localEntregaNormalizado = localEntrega
		? {
				...localEntrega,
				uf: normalizarUf(localEntrega.uf),
				cnpjcpf:
					localEntrega.cnpjcpf?.replace(/\D/g, "") ||
					destinatario?.cnpjcpf?.replace(/\D/g, ""),
				nome: localEntrega.nome?.trim() || destinatario?.razaosocial?.trim(),
				cep: localEntrega.cep.replace(/\D/g, ""),
				ie: localEntrega.ie?.replace(/\D/g, "") || undefined,
			}
		: undefined;

	const enderecoEntregaCalculado = await resolverEnderecoEntregaNfe({
		informarManual: informarEnderecoEntregaManual,
		enderecoInformado: enderecoEntrega ?? enderecoEntregaPersistido,
		destinatario,
	});
	const enderecoEntregaResolvido =
		enderecoEntregaCalculado ??
		(enderecoEntregaPersistido
			? {
					...enderecoEntregaPersistido,
					...(!enderecoEntregaPersistido.ie &&
					destinatario?.ie?.replace(/\D/g, "") &&
					(!destinatario.estado ||
						normalizarUf(destinatario.estado) ===
							normalizarUf(enderecoEntregaPersistido.uf))
						? { ie: destinatario.ie.replace(/\D/g, "") }
						: {}),
				}
			: undefined);

	const indPresInformado =
		indPres ?? emissaoSalvaReemissao?.indPres ?? nfeConfiguracao.ultimoindpres;
	const idDestInformado = idDest ?? emissaoSalvaReemissao?.idDest;
	const ufEntregaExplicita =
		localEntregaNormalizado?.uf ??
		(informarEnderecoEntregaManual ? enderecoEntregaResolvido?.uf : undefined);

	const ideEmissao = resolverIdeEmissaoNfe({
		ufEmitente: empresaFiscal.uf,
		ufDestinatario: destinatario?.estado,
		ufLocalEntrega: ufEntregaExplicita,
		paisDestinatario: destinatario?.pais,
		indPres: indPresInformado,
		finNFe,
		modFrete: transporteAjustado?.modFrete,
		valorFrete: freteComercial,
		indIEDest: destinatario?.indIEDest,
		idDest: idDestInformado,
	});

	const crt = empresaFiscal.crt ?? 3;
	const paramsTributacao = {
		crt,
		itens,
		totais: totais ?? {},
		idempresa,
		contexto: {
			idempresa,
			ufEmitente: empresaFiscal.uf ?? undefined,
			ufDestinatario: destinatario?.estado,
			idDest: ideEmissao.idDest,
			crt,
			indFinal: ideEmissao.indFinal,
			indIEDest: destinatario?.indIEDest,
		},
	};
	const { itens: itensTributados, pendencias: pendenciasTributacao } =
		await aplicarTributacaoItensEmissaoNfe(paramsTributacao);

	if (pendenciasTributacao.length > 0) {
		return httpBadRequest(pendenciasTributacao.join("; "));
	}

	const pendenciasCest = validarCestItensEmissaoNfe(itensTributados);
	if (pendenciasCest.length > 0) {
		return httpBadRequest(pendenciasCest.join("; "));
	}

	const { itens: itensComRastros, pendencias: pendenciasLote } =
		await completarRastrosItensEmissao({
			idempresa,
			itens: itensTributados,
		});
	if (pendenciasLote.length > 0) {
		return httpBadRequest(pendenciasLote.join("; "));
	}

	const grupoCombustivel = aplicarGrupoCombustivelItens(
		itensComRastros,
		(destinatario?.estado ?? empresaFiscal.uf ?? "").trim(),
	);
	if (grupoCombustivel.pendencias.length > 0) {
		return httpBadRequest(grupoCombustivel.pendencias.join("; "));
	}
	const itensEmissao = grupoCombustivel.itens;

	const permiteInterestadualMesmaUf =
		await possuiCfopInterestadualDestinatarioMesmaUf(idempresa, itensEmissao);

	const erroLocalEntrega = validarLocalEntregaCfopInterestadual({
		ufEmitente: empresaFiscal.uf,
		ufDestinatario: destinatario?.estado,
		localEntrega,
		possuiCfopInterestadual: itensEmissao.some((item) =>
			item.cfop.replace(/\D/g, "").startsWith("6"),
		),
		possuiCfopInterestadualDestinatarioMesmaUf: permiteInterestadualMesmaUf,
	});
	if (erroLocalEntrega) {
		return httpBadRequest(erroLocalEntrega);
	}

	const vFrete = totais?.frete ?? 0;
	const totaisFiscais = calcularTotaisFiscaisEmissaoNfe(
		crt,
		itensComRastros,
		totais ?? {},
	);
	const vProd = totaisFiscais.totalProdutos;
	const vDesc = totaisFiscais.desconto;

	let pagamentoResolvido: PagamentoPayloadNfe | undefined =
		pagamento?.formas && pagamento.formas.length > 0
			? pagamento
			: emissaoSalvaReemissao?.pagamento?.formas &&
					emissaoSalvaReemissao.pagamento.formas.length > 0
				? emissaoSalvaReemissao.pagamento
				: undefined;
	if (
		(!pagamentoResolvido?.formas || pagamentoResolvido.formas.length === 0) &&
		idtipodocumentoResolvido
	) {
		const tipoDoc = await buscarTipoDocumentoFinanceiroPorId(
			idtipodocumentoResolvido,
		);
		if (tipoDoc?.formapagamentonfe) {
			pagamentoResolvido = {
				formas: [
					{
						tPag: tipoDoc.formapagamentonfe,
						vPag: totaisFiscais.totalNota,
						indPag: tipoDoc.aprazo === 1 ? 1 : 0,
					},
				],
			};
		}
	} else if (
		(!pagamentoResolvido?.formas || pagamentoResolvido.formas.length === 0) &&
		emissaoSalvaReemissao?.formaPagamento
	) {
		pagamentoResolvido = {
			formas: [
				{
					tPag: emissaoSalvaReemissao.formaPagamento,
					vPag: totaisFiscais.totalNota,
				},
			],
		};
	}

	const pagamentoBase = normalizarPagamentoEmissaoNfe(pagamentoResolvido, {
		finNFe,
		valorNota: totaisFiscais.totalNota,
	});
	// Alinha eventual divergência de 1 centavo de arredondamento em pagamento único sem troco
	if (
		finNFe !== FIN_NFE_DEVOLUCAO &&
		pagamentoBase.formas.length === 1 &&
		(pagamentoResolvido?.vTroco ?? 0) === 0
	) {
		const unicaForma = pagamentoBase.formas[0];
		if (
			unicaForma &&
			unicaForma.tPag !== "90" &&
			Math.abs(round2(unicaForma.vPag) - totaisFiscais.totalNota) <= 0.01
		) {
			unicaForma.vPag = totaisFiscais.totalNota;
		}
	}
	const pagamentoNormalizado: PagamentoPayloadNfe =
		finNFe !== FIN_NFE_DEVOLUCAO && pagamentoResolvido?.vTroco !== undefined
			? { ...pagamentoBase, vTroco: pagamentoResolvido.vTroco }
			: pagamentoBase;

	const enderecoEntregaParaEmissao =
		enderecoEntregaResolvido &&
		!omitirEnderecoEntregaCadastralPresencial({
			indPres: ideEmissao.indPres,
			informarManual: informarEnderecoEntregaManual,
			ufEmitente: empresaFiscal.uf,
			ufEndereco: enderecoEntregaResolvido.uf,
		})
			? enderecoEntregaResolvido
			: undefined;

	const idnotafiscalOperacao =
		notaExistente?.id ??
		(opcoes.modo === "preview"
			? "00000000-0000-0000-0000-000000000000"
			: uuidv4());

	const { relatorio: relatorioFiscal, idAuditoria } =
		await avaliarEmissaoFiscalService({
			operacaoId: idnotafiscalOperacao,
			idempresa,
			idnotafiscal: idnotafiscalOperacao,
			dataOperacao: agoraBrasiliaIsoOffset(),
			crt,
			ufEmitente: empresaFiscal.uf,
			ufDestinatario: destinatario?.estado,
			ufLocalEntrega: localEntregaNormalizado?.uf,
			idDest: ideEmissao.idDest,
			indPres: ideEmissao.indPres,
			modFrete: transporteAjustado?.modFrete,
			finNFe,
			consumidorFinal: true,
			indIEDest: destinatario?.indIEDest,
			itens: itensEmissao,
			totais: totais ?? {},
			totaisInformados: totaisInformados ?? {
				vProd: totaisFiscais.totalProdutos,
				vNF: totaisFiscais.totalNota,
				vDesc: totaisFiscais.desconto,
				vFrete: totaisFiscais.frete,
				vSeg: totaisFiscais.seguro,
				vOutro: totaisFiscais.outrasDespesas,
			},
		});

	if (!relatorioFiscal.permitir_transmissao) {
		return httpBadRequest(mensagemBloqueioFiscal(relatorioFiscal), {
			code:
				relatorioFiscal.classificacao_final === "BUG_DE_SISTEMA"
					? "BUG_DE_SISTEMA"
					: relatorioFiscal.classificacao_final === "ERRO_DE_CONFIGURACAO"
						? "ERRO_DE_CONFIGURACAO"
						: "REGRA_FISCAL_NAO_CONFIRMADA",
			relatorioFiscal,
		});
	}

	const numeracao = await resolverNumeracaoEmissao({
		preRequisitos: preReqNumeracao.body,
		idnotafiscalPreGerado: idnotafiscalOperacao,
		modo: opcoes.modo,
	});

	if (!numeracao.success || !numeracao.body) {
		return {
			success: false,
			status: numeracao.status,
			error:
				numeracao.success === false ? numeracao.error : "Falha na numeração",
			code: numeracao.success === false ? numeracao.code : "NUMERACAO",
		};
	}

	const { numeroNf, serie, idserie, idnotafiscal, reemissao } = numeracao.body;

	const cobrancaResolvida = await resolverCobrancaEmissaoNfe({
		valorNota: totaisFiscais.totalNota,
		dataFaturamento,
		diasPagamento,
		idcondicaopagto: idcondicaopagtoResolvido,
		idtipodocumento: idtipodocumentoResolvido,
		nFat: String(numeroNf),
		gerarCobranca: finNFe !== 4 && gerarFinanceiroResolvido !== false,
	});

	const identidadeNfe = resolverIdentidadeEmissaoNfe({
		dhEmiAgora: agoraBrasiliaIsoOffset(),
		dhEmiFallback: notaExistente?.datahoraemissao,
		cUF: obterCodigoUfIbge(empresaFiscal.uf ?? ""),
		cnpj: empresa.cnpj,
		serie,
		numero: numeroNf,
		chaveAtual: notaExistente?.chavenfe,
		conciliacao: conciliacaoAnterior,
		cStatAnterior: notaExistente?.codigostatusprotocolonfe,
	});

	const infoAdicBase =
		opcoes.modo === "preview"
			? anexarAvisoPreview(informacoesAdicionais)
			: informacoesAdicionais;

	const tributosIbpt = await calcularTributosAproximadosIbpt({
		uf: empresaFiscal.uf ?? "",
		itens: itensEmissao,
	});

	const itensComIbpt = tributosIbpt.itens;

	const observacoesLegais = montarObservacoesLegaisNfe({
		informacoesAdicionais: infoAdicBase,
		crt,
		itens: itensComIbpt,
		tributosIbpt,
		observacaoRemessaFeira: montarObservacaoRemessaFeiraNfe(
			localEntregaNormalizado,
		),
	});

	const infoAdic = observacoesLegais.informacoesAdicionais;

	let payloadGateway: Awaited<
		ReturnType<typeof montarPayloadGatewayEmissaoItens>
	>;
	try {
		payloadGateway = await montarPayloadGatewayEmissaoItens({
			empresa,
			empresaFiscal,
			nfeConfiguracao,
			certificadoAtivo,
			numeroNf,
			serie,
			cNF: identidadeNfe.cNF,
			dhEmi: identidadeNfe.dhEmi,
			destinatario,
			itens: itensComIbpt,
			totais,
			pagamento: pagamentoNormalizado,
			cobranca: cobrancaResolvida,
			transporte: transporteAjustado,
			localEntrega: localEntregaNormalizado,
			enderecoEntrega: localEntregaNormalizado
				? undefined
				: enderecoEntregaParaEmissao,
			natOp: natOpResolvida,
			informacoesAdicionais: infoAdic,
			finNFe,
			tpNF,
			documentosReferenciados: documentoReferenciado
				? [documentoReferenciado]
				: [],
			indPres: ideEmissao.indPres,
			idDest: ideEmissao.idDest,
		});
	} catch (erro) {
		if (erro instanceof ErroCalculoRtc) {
			return httpBadRequest(erro.message);
		}
		throw erro;
	}

	return httpOk({
		numeracao: {
			numeroNf,
			serie,
			idserie,
			idnotafiscal,
			reemissao,
		},
		empresa,
		empresaFiscal,
		nfeConfiguracao,
		certificadoAtivo,
		ambiente,
		destinatario,
		identidade,
		identidadeNfe,
		emissaoSalvaReemissao,
		conciliacaoAnterior,
		itensNormalizados: itensComIbpt,
		transporteAjustado,
		localEntrega: localEntregaNormalizado,
		natOpResolvida,
		pagamentoNormalizado,
		cobrancaResolvida,
		dataFaturamentoResolvida: dataFaturamento,
		diasPagamentoResolvido: diasPagamento,
		documentoReferenciado,
		finNFe,
		tpNF,
		tipoDevolucao,
		ideEmissao,
		totaisFiscais,
		vProd,
		vFrete,
		vDesc,
		informarEnderecoEntregaManual,
		enderecoEntrega,
		enderecoEntregaResolvido,
		payloadGateway,
		idplanocontasResolvido,
		idcondicaopagtoResolvido,
		idlocalestoqueResolvido,
		idtipodocumentoResolvido,
		formasPagamentoResolvidas,
		gerarFinanceiroResolvido,
		gerarEstoqueResolvido,
		iddavResolvido,
		iddavsResolvidos,
		codigosPedidosResolvidos,
		informacoesAdicionais: infoAdic,
		totais,
		idAuditoriaFiscal: idAuditoria,
	});
}
