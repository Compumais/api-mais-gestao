import type { HttpResponse } from "@/model/http-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	buscarNotaFiscalPorId,
	listarItensPorNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { consultarSituacaoNfeVendaService } from "@/service/nfe-emissao/consultar-situacao-nfe-venda.js";
import type { EnderecoEntregaPayloadNfe, LocalEntregaPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import {
	emitirNfeVendaService,
	type ResultadoEmissaoNfeVenda,
} from "@/service/nfe-emissao/emitir-nfe-venda.js";
import { mapearItensNotaParaEmissao } from "@/service/nfe-emissao/mapear-itens-nota-para-emissao.js";
import {
	FIN_NFE_DEVOLUCAO,
	resolverTipoDevolucaoEmissao,
} from "@/util/cfop-devolucao-emissao-nfe.js";
import { extrairDadosEmissaoNfeSalvos } from "@/util/dados-emissao-nfe-nota.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import {
	MENSAGEM_NFCE_NO_FLUXO_NFE,
	notaEhModeloNfe55,
} from "@/util/modelo-documento-fiscal-fluxo.js";
import { STATUS_RASCUNHO_IMPORTACAO } from "@/util/nota-fiscal-constants.js";
import { NFE_STATUS, statusEhCancelada } from "@/util/nfe-status.js";
import { normalizarPagamentoEmissaoNfe } from "@/util/normalizar-pagamento-emissao-nfe.js";

type TransmitirNfeVendaParametros = {
	idusuario: string;
	idnotafiscal: string;
	confirmarProducao?: boolean;
};

function localEntregaCompleto(
	local?: Partial<LocalEntregaPayloadNfe>,
): local is LocalEntregaPayloadNfe {
	return !!(
		local?.nomeEvento &&
		local.dataInicioEvento &&
		local.dataFimEvento &&
		local.fundamentoLegal &&
		local.logradouro &&
		local.numero &&
		local.bairro &&
		local.codigoMunicipio &&
		local.municipio &&
		local.uf &&
		local.cep
	);
}

export async function transmitirNfeVendaService({
	idusuario,
	idnotafiscal,
	confirmarProducao = false,
}: TransmitirNfeVendaParametros): Promise<
	HttpResponse<ResultadoEmissaoNfeVenda>
> {
	const nota = await buscarNotaFiscalPorId(idnotafiscal);

	if (!nota) {
		return httpNaoEncontrado();
	}

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		nota.idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	if (nota.tipoorigem !== 1) {
		return httpBadRequest("Somente NF-e de venda podem ser transmitidas");
	}

	if (!notaEhModeloNfe55(nota.modelo)) {
		return httpBadRequest(MENSAGEM_NFCE_NO_FLUXO_NFE);
	}

	if (nota.status === NFE_STATUS.AUTORIZADA) {
		return httpBadRequest(
			"NF-e já autorizada não pode ser transmitida novamente",
		);
	}

	if (statusEhCancelada(nota.status)) {
		return httpBadRequest("NF-e cancelada não pode ser transmitida");
	}

	if (nota.codigostatusprotocolonfe === 206) {
		return httpBadRequest(
			"NF-e com numeração inutilizada ou encerrada na SEFAZ (cStat 206) não pode ser transmitida",
		);
	}

	if (
		nota.status === NFE_STATUS.INUTILIZADA ||
		nota.status === NFE_STATUS.DENEGADA ||
		nota.status === NFE_STATUS.CONFLITO
	) {
		return httpBadRequest(
			"NF-e inutilizada, denegada ou em conflito não pode ser transmitida",
		);
	}

	const deveConsultarSefazAntes =
		nota.status === NFE_STATUS.TRANSMITINDO ||
		nota.status === NFE_STATUS.PENDENTE_CONSULTA ||
		nota.status === NFE_STATUS.RECUPERANDO ||
		(nota.status === NFE_STATUS.REJEITADA &&
			(nota.codigostatusprotocolonfe === 204 ||
				nota.codigostatusprotocolonfe === 539));

	if (deveConsultarSefazAntes) {
		const consulta = await consultarSituacaoNfeVendaService({
			idusuario,
			idnotafiscal,
		});

		if (!consulta.success || !consulta.body) {
			return {
				success: false,
				status: consulta.status,
				error:
					consulta.success === false
						? consulta.error
						: "Não foi possível consultar a situação da NF-e na SEFAZ",
				code: consulta.success === false ? consulta.code : "CONSULTA_SEFAZ",
			};
		}

		if (
			consulta.body.status === NFE_STATUS.AUTORIZADA ||
			statusEhCancelada(consulta.body.status) ||
			consulta.body.status === NFE_STATUS.DENEGADA ||
			consulta.body.status === NFE_STATUS.CONFLITO
		) {
			return httpOk({
				idnotafiscal,
				ambiente: nota.tipoambientenfe ?? undefined,
				reemissao: true,
				...(consulta.body.chave || nota.chavenfe
					? { chave: consulta.body.chave ?? nota.chavenfe ?? undefined }
					: {}),
				...(consulta.body.protocolo || nota.protocolonfe
					? {
							protocolo:
								consulta.body.protocolo ?? nota.protocolonfe ?? undefined,
						}
					: {}),
				...(consulta.body.cStat ? { cStat: consulta.body.cStat } : {}),
				...(consulta.body.xMotivo ? { xMotivo: consulta.body.xMotivo } : {}),
			});
		}
	} else if (
		nota.status !== NFE_STATUS.PENDENTE &&
		nota.status !== NFE_STATUS.REJEITADA &&
		nota.status !== STATUS_RASCUNHO_IMPORTACAO
	) {
		return httpBadRequest(
			"Somente NF-e em rascunho, pendentes ou rejeitadas podem ser transmitidas",
		);
	}

	const itensDb = await listarItensPorNotaFiscal(idnotafiscal);

	if (itensDb.length === 0) {
		return httpBadRequest("NF-e sem itens para transmissão");
	}

	const itens = await mapearItensNotaParaEmissao(itensDb);
	const valorTotal = Number(nota.valortotalnota ?? 0);
	const emissaoSalva = extrairDadosEmissaoNfeSalvos(nota.dadosimportacao);
	const formaPagamento = emissaoSalva?.formaPagamento ?? "01";
	const tipoDevolucao = await resolverTipoDevolucaoEmissao(
		nota.idempresa,
		itens.map((item) => item.cfop),
	);
	const documentoSalvo = emissaoSalva?.documentoReferenciado;

	const finNFe =
		nota.finalidadeemissaonfe === FIN_NFE_DEVOLUCAO ||
		documentoSalvo?.chaveNfe ||
		documentoSalvo?.idnotafiscalReferenciada ||
		nota.chavedocumentoreferenciado
			? FIN_NFE_DEVOLUCAO
			: undefined;

	const pagamentoSalvo =
		emissaoSalva?.pagamento?.formas && emissaoSalva.pagamento.formas.length > 0
			? emissaoSalva.pagamento
			: {
					formas: [
						{
							tPag: formaPagamento,
							vPag: valorTotal > 0 ? valorTotal : 0.01,
						},
					],
				};
	const pagamentoBase = normalizarPagamentoEmissaoNfe(pagamentoSalvo, {
		finNFe,
		valorNota: valorTotal,
	});
	const pagamentoParaEmissao =
		finNFe !== FIN_NFE_DEVOLUCAO && pagamentoSalvo.vTroco !== undefined
			? { ...pagamentoBase, vTroco: pagamentoSalvo.vTroco }
			: pagamentoBase;

	return emitirNfeVendaService({
		idusuario,
		idempresa: nota.idempresa,
		idnotafiscal,
		iddestinatario: nota.identidade ?? undefined,
		idserienfe: emissaoSalva?.idserienfe,
		idplanocontas: nota.idplanocontas ?? undefined,
		idcondicaopagto: nota.idcondicaopagto ?? undefined,
		idlocalestoque: nota.idlocalestoque ?? undefined,
		idtipodocumento: nota.idtipodocumento ?? undefined,
		iddav: emissaoSalva?.iddav,
		iddavs: emissaoSalva?.iddavs,
		idordemservico: emissaoSalva?.idordemservico,
		codigoOS: emissaoSalva?.codigoOS,
		codigosPedidos: emissaoSalva?.codigosPedidos,
		formasPagamento: emissaoSalva?.formasPagamento,
		gerarFinanceiro: emissaoSalva?.gerarFinanceiro,
		gerarEstoque: emissaoSalva?.gerarEstoque,
		confirmarProducao,
		natOp: emissaoSalva?.natOp,
		indPres: emissaoSalva?.indPres,
		itens,
		totais: {
			frete: Number(nota.frete ?? emissaoSalva?.totais?.frete ?? 0),
			seguro: Number(nota.seguro ?? emissaoSalva?.totais?.seguro ?? 0),
			desconto: Number(
				emissaoSalva?.totais?.desconto ?? nota.descontosubtotal ?? 0,
			),
			outrasDespesas: Number(
				nota.outrasdespesas ?? emissaoSalva?.totais?.outrasDespesas ?? 0,
			),
		},
		transporte: {
			modFrete: nota.tipofrete ?? emissaoSalva?.transporte?.modFrete ?? 9,
		},
		informarEnderecoEntregaManual:
			emissaoSalva?.informarEnderecoEntregaManual,
		enderecoEntrega: emissaoSalva?.enderecoEntrega as
			| EnderecoEntregaPayloadNfe
			| undefined,
		enderecoEntregaPersistido: emissaoSalva?.enderecoEntregaResolvido,
		localEntrega: localEntregaCompleto(emissaoSalva?.localEntrega)
			? emissaoSalva.localEntrega
			: undefined,
		pagamento: pagamentoParaEmissao,
		informacoesAdicionais: nota.observacao ?? undefined,
		documentoReferenciado:
			documentoSalvo?.chaveNfe ||
			documentoSalvo?.idnotafiscalReferenciada ||
			nota.chavedocumentoreferenciado
				? {
						tipoDevolucao:
							documentoSalvo?.tipoDevolucao ?? tipoDevolucao ?? undefined,
						idnotafiscalReferenciada: documentoSalvo?.idnotafiscalReferenciada,
						chaveNfe:
							documentoSalvo?.chaveNfe ??
							nota.chavedocumentoreferenciado ??
							undefined,
					}
				: undefined,
	});
}
