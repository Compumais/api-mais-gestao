import { v4 as uuidv4 } from "uuid";
import {
	emitirNfeGateway,
	formatarErroConexaoGateway,
} from "@/lib/nfe-gateway-client.js";
import type { HttpResponse } from "@/model/http-model.js";
import type { NovoNotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NovaNotaFiscal } from "@/model/nota-fiscal-model.js";
import { atualizarDav, buscarDavPorId } from "@/repositories/dav-repositories.js";
import {
	atualizarNotaFiscal,
	buscarNotaFiscalPorChaveNfe,
	criarNotaFiscalComItens,
	substituirItensNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { vincularAuditoriaFiscalNfeNota } from "@/repositories/regra-fiscal-repositories.js";
import { enfileirarEnvioDominioSilencioso } from "@/service/dominio/enfileirar-envio-dominio.js";
import { persistirLotesItensNotaEmissao } from "@/service/lote/persistir-lotes-itens-nota-emissao.js";
import { salvarUltimaPreferenciaEmissaoNfe } from "@/service/nfe-configuracao/salvar-ultima-preferencia-emissao-nfe.js";
import { consultarSituacaoNfeVendaService } from "@/service/nfe-emissao/consultar-situacao-nfe-venda.js";
import type {
	DestinatarioPayloadNfe,
	DocumentoReferenciadoPayloadNfe,
	EnderecoEntregaPayloadNfe,
	ItemPayloadNfe,
	LocalEntregaPayloadNfe,
	PagamentoPayloadNfe,
	TotaisPayloadNfe,
	TransportePayloadNfe,
} from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import {
	type PayloadEmissaoNfeVendaPreparado,
	type PrepararPayloadEmissaoNfeVendaParams,
	prepararPayloadEmissaoNfeVenda,
} from "@/service/nfe-emissao/preparar-payload-emissao-nfe-venda.js";
import { arquivarXmlNotaFiscal } from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import type { FormaPagamentoNfVenda } from "@/service/nota-fiscal/gerar-contas-receber-nf.js";
import { integrarNotaFiscalVendaAutorizadaService } from "@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js";
import type { calcularTotaisFiscaisEmissaoNfe } from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import { camposTributariosItemEmissao } from "@/util/campos-tributarios-item-emissao.js";
import {
	FIN_NFE_NORMAL,
	type TipoDevolucaoNfe,
} from "@/util/cfop-devolucao-emissao-nfe.js";
import {
	type DadosEmissaoNfeSalvos,
	montarDadosImportacaoItemEmissaoNfe,
	montarSnapshotEmissaoNfe,
} from "@/util/dados-emissao-nfe-nota.js";
import {
	agoraBrasiliaIsoOffset,
	hojeBrasiliaIsoDate,
} from "@/util/data-hora-brasilia.js";
import { resolverDataHoraAutorizacao } from "@/util/extrair-dh-recbto-xml.js";
import { httpBadRequest, httpOk } from "@/util/http-util.js";
import {
	classificarResultadoEmissaoNfe55,
	type ConciliacaoPersistidaNfe,
	mesclarConciliacaoNfe,
} from "@/util/identidade-emissao-nfe.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import {
	normalizarCodigoStatusNfe,
	normalizarCStatGateway,
} from "@/util/resolver-status-emissao-nfe.js";
import {
	classificarRejeicaoSefazNfe,
	type DiagnosticoRejeicaoSefazNfe,
} from "@/util/classificar-rejeicao-sefaz-nfe.js";

export type EmitirNfeVendaParametros = PrepararPayloadEmissaoNfeVendaParams;

export type ResultadoEmissaoNfeVenda = {
	idnotafiscal: string;
	chave?: string;
	protocolo?: string;
	cStat?: string;
	xMotivo?: string;
	ambiente?: number;
	reemissao?: boolean;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
	diagnosticoRejeicao?: DiagnosticoRejeicaoSefazNfe;
	integracao?: {
		parcelasGeradas: number;
		lancamentosCaixa: number;
		movimentosGerados: number;
		avisos: string[];
	};
};

function resumoLotePrincipal(item: ItemPayloadNfe): {
	lote: string | null;
	datalote: string | null;
	datavalidade: string | null;
	idlote: string | null;
} {
	const primeiro = item.rastros?.[0];
	if (!primeiro) {
		return {
			lote: null,
			datalote: null,
			datavalidade: null,
			idlote: null,
		};
	}

	return {
		lote: primeiro.nLote.slice(0, 30),
		datalote: primeiro.dFab ?? null,
		datavalidade: primeiro.dVal ?? null,
		idlote: primeiro.idlote ?? null,
	};
}

function montarItensPersistencia(
	idnotafiscal: string,
	itens: ItemPayloadNfe[],
): NovoNotaFiscalItem[] {
	return itens.map((item, index) => ({
		id: uuidv4(),
		idnotafiscal,
		idproduto: item.idproduto ?? null,
		produto: item.codigoProduto?.trim().slice(0, 20) || null,
		descricao: item.descricao,
		quantidade: String(item.quantidade),
		precounitario: String(item.valorUnitario),
		total: String(item.quantidade * item.valorUnitario),
		desconto:
			item.desconto != null && item.desconto > 0
				? item.desconto.toFixed(2)
				: null,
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
		...camposTributariosItemEmissao(item),
		dadosimportacao: montarDadosImportacaoItemEmissaoNfe(item) ?? null,
		...resumoLotePrincipal(item),
	}));
}

function montarDadosNotaPersistencia(params: {
	idnotafiscal: string;
	idempresa: string;
	idusuario: string;
	identidade?: string;
	destinatario?: DestinatarioPayloadNfe;
	numeroNf: number;
	serie: string;
	ambiente: number;
	valortotalnota: string;
	vProd: number;
	vFrete: number;
	vDesc: number;
	statusPersistido: number;
	resposta: {
		chave?: string;
		protocolo?: string;
		xmlEnviado?: string;
		xmlRetorno?: string;
		xMotivo?: string;
	};
	cStatProtocolo: number | null;
	cStatTransmissao: number | null;
	mensagemTransmissao: string | null;
	informacoesAdicionais?: string;
	documentoReferenciado?: DocumentoReferenciadoPayloadNfe;
	finNFe?: number;
	agora: string;
	dataEmissao: string;
	totaisFiscais?: ReturnType<typeof calcularTotaisFiscaisEmissaoNfe>;
	natOp?: string;
	pagamento?: PagamentoPayloadNfe;
	transporte?: TransportePayloadNfe;
	informarEnderecoEntregaManual?: boolean;
	enderecoEntrega?: EnderecoEntregaPayloadNfe;
	enderecoEntregaResolvido?: EnderecoEntregaPayloadNfe;
	localEntrega?: LocalEntregaPayloadNfe;
	totaisComerciais?: TotaisPayloadNfe;
	tipoDevolucao?: TipoDevolucaoNfe;
	indPres?: number;
	idDest?: number;
	idserie?: string;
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
	dataFaturamento?: string;
	diasPagamento?: number;
	conciliacao?: ConciliacaoPersistidaNfe;
	integracaoSalva?: DadosEmissaoNfeSalvos["integracao"];
}): NovaNotaFiscal {
	const {
		idnotafiscal,
		idempresa,
		idusuario,
		identidade,
		destinatario,
		numeroNf,
		serie,
		idserie,
		ambiente,
		valortotalnota,
		vProd,
		vFrete,
		vDesc,
		statusPersistido,
		resposta,
		cStatProtocolo,
		cStatTransmissao,
		mensagemTransmissao,
		informacoesAdicionais,
		documentoReferenciado,
		finNFe,
		agora,
		dataEmissao,
		totaisFiscais,
		natOp,
		pagamento,
		transporte,
		informarEnderecoEntregaManual,
		enderecoEntrega,
		enderecoEntregaResolvido,
		localEntrega,
		totaisComerciais,
		tipoDevolucao,
		indPres,
		idDest,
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
		dataFaturamento,
		diasPagamento,
		conciliacao,
		integracaoSalva,
	} = params;

	const totais = totaisFiscais;

	return {
		id: idnotafiscal,
		idempresa,
		identidade: identidade ?? null,
		idplanocontas: idplanocontas ?? null,
		idcondicaopagto: idcondicaopagto ?? null,
		idlocalestoque: idlocalestoque ?? null,
		idtipodocumento: idtipodocumento ?? null,
		idusuarioinclusao: idusuario,
		datainclusao: agora,
		emissao: dataEmissao,
		datahoraemissao: agora,
		currenttimemillis: Date.now(),
		modelo: "55",
		serie,
		idserie: idserie ?? null,
		numeronotafiscal: String(numeroNf),
		chavenfe: resposta.chave ?? null,
		protocolonfe: resposta.protocolo ?? null,
		tipoambientenfe: ambiente,
		tipoorigem: 1,
		status: statusPersistido,
		razaosocial: destinatario?.razaosocial ?? null,
		cnpjcpf: destinatario?.cnpjcpf ?? null,
		inscricaoestadual: destinatario?.ie ?? null,
		endereco: destinatario?.logradouro ?? null,
		numeroendereco: destinatario?.numero ?? null,
		bairro: destinatario?.bairro ?? null,
		cep: destinatario?.cep ?? null,
		cidade: destinatario?.cidade ?? null,
		estado: destinatario?.estado ?? null,
		valortotalnota: totais ? totais.totalNota.toFixed(2) : valortotalnota,
		totalproduto: totais ? totais.totalProdutos.toFixed(2) : vProd.toFixed(2),
		frete:
			totais && totais.frete > 0
				? totais.frete.toFixed(2)
				: vFrete > 0
					? vFrete.toFixed(2)
					: null,
		seguro: totais && totais.seguro > 0 ? totais.seguro.toFixed(2) : null,
		descontosubtotal:
			totais && totais.desconto > 0
				? totais.desconto.toFixed(2)
				: vDesc > 0
					? vDesc.toFixed(2)
					: null,
		outrasdespesas:
			totais && totais.outrasDespesas > 0
				? totais.outrasDespesas.toFixed(2)
				: totaisComerciais && (totaisComerciais.outrasDespesas ?? 0) > 0
					? Number(totaisComerciais.outrasDespesas).toFixed(2)
					: null,
		tipofrete: transporte?.modFrete ?? 9,
		baseicms: totais ? totais.baseIcms.toFixed(2) : null,
		icms: totais ? totais.valorIcms.toFixed(2) : null,
		ipi: totais && totais.valorIpi > 0 ? totais.valorIpi.toFixed(2) : null,
		pis: totais ? totais.valorPis.toFixed(2) : null,
		cofins: totais ? totais.valorCofins.toFixed(2) : null,
		baseicmssubstituicao:
			totais && totais.baseIcmsSt > 0 ? totais.baseIcmsSt.toFixed(2) : null,
		icmssubstituicao:
			totais && totais.valorIcmsSt > 0 ? totais.valorIcmsSt.toFixed(2) : null,
		arquivoxmlassinado: resposta.xmlEnviado ?? null,
		arquivoxmlautorizada:
			statusPersistido === NFE_STATUS.AUTORIZADA
				? (resposta.xmlRetorno ?? null)
				: null,
		datahoraautorizacao:
			statusPersistido === NFE_STATUS.AUTORIZADA
				? resolverDataHoraAutorizacao({
						xmlAutorizado: resposta.xmlRetorno,
						fallbackIso: agora,
					})
				: null,
		mensagemtransmissaonfe: mensagemTransmissao,
		codigostatusprotocolonfe: cStatProtocolo,
		codigostatustransmissaonfe: cStatTransmissao,
		observacao: informacoesAdicionais ?? null,
		finalidadeemissaonfe: finNFe ?? FIN_NFE_NORMAL,
		chavedocumentoreferenciado: documentoReferenciado?.chave ?? null,
		modelodocumentoreferenciado: documentoReferenciado ? "55" : null,
		seriedocumentoreferenciado: documentoReferenciado?.serie ?? null,
		numerodocumentoreferenciado: documentoReferenciado?.numero ?? null,
		datadocumentoreferenciado: documentoReferenciado?.dataEmissao ?? null,
		tiponotadocumentoreferenciado: documentoReferenciado ? "NFE" : null,
		dadosimportacao: montarSnapshotEmissaoNfe({
			natOp,
			indPres,
			idDest,
			idserienfe: idserie,
			iddav,
			iddavs,
			codigosPedidos,
			formasPagamento: formasPagamento?.map((forma) => ({
				idtipodocumentofinanceiro: forma.idtipodocumentofinanceiro,
				valor: forma.valor,
				...(forma.indPag !== undefined ? { indPag: forma.indPag } : {}),
			})),
			gerarFinanceiro,
			gerarEstoque,
			pagamento,
			integracao: integracaoSalva,
			conciliacao,
			dataFaturamento,
			diasPagamento,
			transporte,
			informarEnderecoEntregaManual,
			enderecoEntrega,
			enderecoEntregaResolvido,
			localEntrega,
			totais: totaisComerciais ?? {
				frete: totais?.frete ?? vFrete,
				seguro: totais?.seguro,
				desconto: totais?.desconto ?? vDesc,
				outrasDespesas: totais?.outrasDespesas,
			},
			documentoReferenciado: documentoReferenciado
				? {
						...(tipoDevolucao ? { tipoDevolucao } : {}),
						...(documentoReferenciado.idnotafiscalReferenciada
							? {
									idnotafiscalReferenciada:
										documentoReferenciado.idnotafiscalReferenciada,
								}
							: {}),
						chave: documentoReferenciado.chave,
					}
				: undefined,
		}),
	};
}

export async function emitirNfeVendaService(
	params: EmitirNfeVendaParametros,
): Promise<HttpResponse<ResultadoEmissaoNfeVenda>> {
	const preparado = await prepararPayloadEmissaoNfeVenda(params, {
		modo: "emitir",
	});

	if (!preparado.success) {
		return {
			success: false,
			status: preparado.status,
			error: preparado.error,
			code: preparado.code,
		};
	}

	if (!preparado.body) {
		return {
			success: false,
			status: preparado.status,
			error: "Falha ao preparar emissão",
			code: "PREPARACAO_EMISSAO",
		};
	}

	if ("idnotafiscal" in preparado.body && preparado.body.idnotafiscal === "") {
		return httpOk({
			idnotafiscal: "",
			pendencias: preparado.body.pendencias,
		});
	}

	const prep = preparado.body as PayloadEmissaoNfeVendaPreparado;

	const { idusuario, idempresa, itens } = params;

	const {
		numeracao,
		ambiente,
		destinatario,
		identidade,
		identidadeNfe,
		emissaoSalvaReemissao,
		conciliacaoAnterior,
		itensNormalizados,
		transporteAjustado,
		localEntrega,
		informarEnderecoEntregaManual,
		enderecoEntrega,
		enderecoEntregaResolvido,
		natOpResolvida,
		pagamentoNormalizado,
		documentoReferenciado,
		finNFe,
		ideEmissao,
		totaisFiscais,
		vProd,
		vFrete,
		vDesc,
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
		informacoesAdicionais,
		totais,
		tipoDevolucao,
		idAuditoriaFiscal,
		dataFaturamentoResolvida,
		diasPagamentoResolvido,
	} = prep;

	const { numeroNf, serie, idserie, idnotafiscal, reemissao } = numeracao;

	const agora = agoraBrasiliaIsoOffset();
	const dataEmissao = hojeBrasiliaIsoDate();
	const valortotalnota = totaisFiscais.totalNota.toFixed(2);
	const conciliacaoPre: ConciliacaoPersistidaNfe = {
		...conciliacaoAnterior,
		cNF: identidadeNfe.cNF,
		tpEmis: identidadeNfe.tpEmis,
		dhEmi: identidadeNfe.dhEmi,
		chavePrevista: identidadeNfe.chavePrevista,
		tentativas: (conciliacaoAnterior?.tentativas ?? 0) + 1,
	};

	const dadosNotaPre = montarDadosNotaPersistencia({
		idnotafiscal,
		idempresa,
		idusuario,
		identidade,
		destinatario,
		numeroNf,
		serie,
		ambiente,
		valortotalnota,
		vProd,
		vFrete,
		vDesc,
		statusPersistido: NFE_STATUS.TRANSMITINDO,
		resposta: {
			chave: identidadeNfe.chavePrevista,
		},
		cStatProtocolo: null,
		cStatTransmissao: null,
		mensagemTransmissao: "Transmitindo NF-e para a SEFAZ.",
		informacoesAdicionais,
		documentoReferenciado,
		finNFe,
		agora,
		dataEmissao,
		totaisFiscais,
		natOp: natOpResolvida,
		indPres: ideEmissao.indPres,
		idDest: ideEmissao.idDest,
		pagamento: pagamentoNormalizado,
		transporte: transporteAjustado,
		informarEnderecoEntregaManual,
		enderecoEntrega,
		enderecoEntregaResolvido,
		localEntrega,
		totaisComerciais: totais,
		tipoDevolucao: tipoDevolucao ?? undefined,
		idserie,
		idplanocontas: idplanocontasResolvido,
		idcondicaopagto: idcondicaopagtoResolvido,
		idlocalestoque: idlocalestoqueResolvido,
		idtipodocumento: idtipodocumentoResolvido,
		iddav: iddavResolvido,
		iddavs: iddavsResolvidos,
		codigosPedidos: codigosPedidosResolvidos,
		formasPagamento: formasPagamentoResolvidas,
		gerarFinanceiro: gerarFinanceiroResolvido,
		gerarEstoque: gerarEstoqueResolvido,
		dataFaturamento: dataFaturamentoResolvida,
		diasPagamento: diasPagamentoResolvido,
		conciliacao: conciliacaoPre,
		integracaoSalva: emissaoSalvaReemissao?.integracao,
	});

	const itensPersistencia = montarItensPersistencia(
		idnotafiscal,
		itensNormalizados,
	);

	try {
		if (reemissao) {
			const { id, datainclusao, idusuarioinclusao, ...dadosAtualizacao } =
				dadosNotaPre;
			void id;
			void datainclusao;
			void idusuarioinclusao;

			await atualizarNotaFiscal(idnotafiscal, dadosAtualizacao);
			await substituirItensNotaFiscal(idnotafiscal, itensPersistencia);
		} else {
			await criarNotaFiscalComItens(dadosNotaPre, itensPersistencia);
		}
	} catch (erro) {
		const rec = erro as { code?: string; cause?: { code?: string }; message?: string };
		const codigoPg = rec?.code ?? rec?.cause?.code;
		const msg = rec?.message ?? "";
		if (codigoPg === "23505" || msg.includes("Chave fiscal ativa")) {
			return httpBadRequest(
				"Já existe outra NF-e ativa com a mesma chave de acesso prevista nesta empresa",
				{ code: "CHAVE_DUPLICADA" },
			);
		}
		console.error("Erro ao persistir NF-e antes da transmissão:", erro);
		return httpBadRequest(
			"Não foi possível gravar a NF-e antes da transmissão à SEFAZ",
		);
	}

	if (idAuditoriaFiscal) {
		await vincularAuditoriaFiscalNfeNota(idAuditoriaFiscal, idnotafiscal).catch(
			console.error,
		);
	}

	await persistirLotesItensNotaEmissao({
		idempresa,
		itens: itensPersistencia.map((item, index) => ({
			iditem: item.id,
			idproduto: item.idproduto,
			rastros: itensNormalizados[index]?.rastros,
		})),
	});

	await salvarUltimaPreferenciaEmissaoNfe({
		idempresa,
		cfop: itens[0]?.cfop,
		natOp: natOpResolvida,
		idserie,
		indPres: ideEmissao.indPres,
	}).catch(console.error);

	let respostaGateway: Awaited<ReturnType<typeof emitirNfeGateway>>;
	try {
		respostaGateway = await emitirNfeGateway(payloadGateway);
	} catch (erro) {
		const mensagemErro = formatarErroConexaoGateway("", erro);
		await atualizarNotaFiscal(idnotafiscal, {
			mensagemtransmissaonfe: mensagemErro,
		}).catch(console.error);

		return httpOk({
			idnotafiscal,
			ambiente,
			reemissao,
			chave: identidadeNfe.chavePrevista,
			xMotivo: mensagemErro,
		});
	}

	const cStat = normalizarCStatGateway(respostaGateway.cStat);
	const cStatLote = normalizarCStatGateway(respostaGateway.cStatLote);
	const xMotivo =
		respostaGateway.xMotivo?.trim() ||
		(!respostaGateway.sucesso ? respostaGateway.erro?.trim() : undefined) ||
		null;

	const classe = classificarResultadoEmissaoNfe55({
		cStat,
		protocolo: respostaGateway.protocolo,
		erro: respostaGateway.erro,
		xMotivo: respostaGateway.xMotivo,
		sucesso: respostaGateway.sucesso,
	});

	const cStatProtocolo = normalizarCodigoStatusNfe(cStat);
	const cStatTransmissao = normalizarCodigoStatusNfe(cStatLote ?? cStat);
	const chaveResposta = respostaGateway.chave?.replace(/\D/g, "") || "";
	const chavePersistida =
		chaveResposta.length === 44 ? chaveResposta : identidadeNfe.chavePrevista;

	if (respostaGateway.xmlEnviado && chavePersistida) {
		await arquivarXmlNotaFiscal({
			idnotafiscal,
			idempresa,
			xml: respostaGateway.xmlEnviado,
			chavenfe: chavePersistida,
			tipo: "assinado",
		}).catch(console.error);
	}

	if (classe === "duplicidade") {
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.RECUPERANDO,
			codigostatusprotocolonfe: cStatProtocolo,
			codigostatustransmissaonfe: cStatTransmissao,
			mensagemprotocolonfe: xMotivo,
			mensagemtransmissaonfe: xMotivo,
			arquivoxmlassinado: respostaGateway.xmlEnviado ?? null,
		});

		const consulta = await consultarSituacaoNfeVendaService({
			idusuario,
			idnotafiscal,
		});

		if (consulta.success && consulta.body) {
			return httpOk({
				idnotafiscal,
				ambiente,
				reemissao,
				chave: consulta.body.chave ?? chavePersistida,
				...(consulta.body.protocolo
					? { protocolo: consulta.body.protocolo }
					: {}),
				...(consulta.body.cStat
					? { cStat: consulta.body.cStat }
					: cStat
						? { cStat }
						: {}),
				...(consulta.body.xMotivo
					? { xMotivo: consulta.body.xMotivo }
					: xMotivo
						? { xMotivo }
						: {}),
			});
		}

		return httpOk({
			idnotafiscal,
			ambiente,
			reemissao,
			chave: chavePersistida,
			...(cStat ? { cStat } : {}),
			...(!consulta.success && consulta.error
				? { xMotivo: consulta.error }
				: xMotivo
					? { xMotivo }
					: {}),
		});
	}

	if (classe === "autorizada") {
		if (chavePersistida !== identidadeNfe.chavePrevista) {
			const outraNota = await buscarNotaFiscalPorChaveNfe(
				idempresa,
				chavePersistida,
				idnotafiscal,
			);
			if (outraNota) {
				const motivoConflito =
					"Chave fiscal retornada pelo gateway já pertence a outra NF-e no sistema";
				await atualizarNotaFiscal(idnotafiscal, {
					status: NFE_STATUS.CONFLITO,
					mensagemtransmissaonfe: motivoConflito,
					dadosimportacao: mesclarConciliacaoNfe(dadosNotaPre.dadosimportacao, {
						...conciliacaoPre,
						conflito: {
							motivo: motivoConflito,
							chaveDivergente: chavePersistida,
							idnotafiscalConflitante: outraNota.id,
						},
					}),
				});
				return httpBadRequest(motivoConflito, {
					code: "CONFLITO_CHAVE_NFE",
				});
			}
		}

		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.AUTORIZADA,
			chavenfe: chavePersistida,
			protocolonfe: respostaGateway.protocolo ?? null,
			codigostatusprotocolonfe: cStatProtocolo,
			codigostatustransmissaonfe: cStatTransmissao,
			mensagemprotocolonfe: xMotivo,
			mensagemtransmissaonfe: xMotivo,
			arquivoxmlassinado: respostaGateway.xmlEnviado ?? null,
			arquivoxmlautorizada: respostaGateway.xmlRetorno ?? null,
			datahoraautorizacao: resolverDataHoraAutorizacao({
				xmlAutorizado: respostaGateway.xmlRetorno,
				fallbackIso: agora,
			}),
			dadosimportacao: mesclarConciliacaoNfe(dadosNotaPre.dadosimportacao, {
				...conciliacaoPre,
				chaveSefaz: chavePersistida,
			}),
		});

		if (respostaGateway.xmlRetorno && chavePersistida) {
			await arquivarXmlNotaFiscal({
				idnotafiscal,
				idempresa,
				xml: respostaGateway.xmlRetorno,
				chavenfe: chavePersistida,
				protocolonfe: respostaGateway.protocolo,
				tipo: "autorizado",
			}).catch(console.error);
		}

		const corpo: ResultadoEmissaoNfeVenda = {
			idnotafiscal,
			ambiente,
			reemissao,
			chave: chavePersistida,
		};
		if (respostaGateway.protocolo) corpo.protocolo = respostaGateway.protocolo;
		if (cStat) corpo.cStat = cStat;
		if (xMotivo) corpo.xMotivo = xMotivo;

		const idsDavParaAtualizar =
			iddavsResolvidos && iddavsResolvidos.length > 0
				? iddavsResolvidos
				: iddavResolvido
					? [iddavResolvido]
					: [];

		for (const idDav of idsDavParaAtualizar) {
			const davAtual = await buscarDavPorId(idDav).catch(() => undefined);
			if (
				davAtual &&
				((davAtual.idnotafiscal && davAtual.idnotafiscal !== idnotafiscal) ||
					davAtual.status === 4)
			) {
				continue;
			}
			await atualizarDav(idDav, {
				idnotafiscal,
				datahorafaturamento: agora,
				idusuariofaturamento: idusuario,
				status: 4,
			}).catch(console.error);
		}

		const integracaoJaExecutada = Boolean(
			emissaoSalvaReemissao?.integracao?.financeiroGeradoEm ||
				emissaoSalvaReemissao?.integracao?.estoqueGeradoEm ||
				emissaoSalvaReemissao?.integracao?.vendaDashboardGeradaEm,
		);

		if (!integracaoJaExecutada) {
			const integracao = await integrarNotaFiscalVendaAutorizadaService({
				idusuario,
				idnotafiscal,
				gerarFinanceiro: gerarFinanceiroResolvido,
				gerarEstoque: gerarEstoqueResolvido,
			}).catch((erro) => {
				console.error("Erro na integração operacional da NF venda:", erro);
				return null;
			});

			if (integracao?.success && integracao.body) {
				corpo.integracao = integracao.body;
			}
		}

		void enfileirarEnvioDominioSilencioso({
			idempresa,
			idnotafiscal,
			tipo: "autorizada",
		});

		return httpOk(corpo);
	}

	if (classe === "denegada") {
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.DENEGADA,
			codigostatusprotocolonfe: cStatProtocolo,
			codigostatustransmissaonfe: cStatTransmissao,
			mensagemprotocolonfe: xMotivo,
			mensagemtransmissaonfe: xMotivo,
			arquivoxmlassinado: respostaGateway.xmlEnviado ?? null,
			arquivoxmldenegada: respostaGateway.xmlRetorno ?? null,
		});
	} else if (classe === "desconhecida") {
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.TRANSMITINDO,
			codigostatusprotocolonfe: cStatProtocolo,
			codigostatustransmissaonfe: cStatTransmissao,
			mensagemprotocolonfe: xMotivo,
			mensagemtransmissaonfe: xMotivo ?? "Aguardando retorno da SEFAZ.",
			arquivoxmlassinado: respostaGateway.xmlEnviado ?? null,
		});
	} else {
		await atualizarNotaFiscal(idnotafiscal, {
			status: NFE_STATUS.REJEITADA,
			codigostatusprotocolonfe: cStatProtocolo,
			codigostatustransmissaonfe: cStatTransmissao,
			mensagemprotocolonfe: xMotivo,
			mensagemtransmissaonfe: xMotivo,
			arquivoxmlassinado: respostaGateway.xmlEnviado ?? null,
		});
	}

	const corpo: ResultadoEmissaoNfeVenda = {
		idnotafiscal,
		ambiente,
		reemissao,
		chave: chavePersistida,
	};
	if (respostaGateway.protocolo) corpo.protocolo = respostaGateway.protocolo;
	if (cStat) corpo.cStat = cStat;
	if (xMotivo) corpo.xMotivo = xMotivo;
	if (classe === "rejeitada" || classe === "denegada") {
		corpo.diagnosticoRejeicao = classificarRejeicaoSefazNfe(cStat, xMotivo);
	}

	return httpOk(corpo);
}
