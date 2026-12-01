import type {
	EnderecoEntregaPayloadNfe,
	ItemPayloadNfe,
	LocalEntregaPayloadNfe,
	PagamentoPayloadNfe,
} from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import type { TipoDevolucaoNfe } from "@/util/cfop-devolucao-emissao-nfe.js";
import type { ConciliacaoPersistidaNfe } from "@/util/identidade-emissao-nfe.js";

export type PagamentoSalvoEmissaoNfe = PagamentoPayloadNfe;

export type DadosTributacaoItemEmissaoNfe = {
	cest?: string;
	valorIpi?: string;
	valorIpiDevol?: string;
	baseIcmsSt?: string;
	valorIcmsSt?: string;
	percentualMvaSt?: string;
	aliquotaIcmsSt?: string;
	aliquotaFcpSt?: string;
	valorFcpSt?: string;
	valorFcpStRet?: string;
	valorIcmsDesonerado?: string;
	valorIcmsMonoRet?: string;
	valorIcmsMonoReten?: string;
	pCredSN?: string;
	vCredICMSSN?: string;
};

export type DadosImportacaoItemEmissaoNfe = {
	emissao?: DadosTributacaoItemEmissaoNfe;
};

function paraStringOpcional(valor?: number | null): string | undefined {
	if (valor == null || !Number.isFinite(valor)) return undefined;
	return String(valor);
}

export function montarDadosImportacaoItemEmissaoNfe(
	item: ItemPayloadNfe,
): DadosImportacaoItemEmissaoNfe | undefined {
	const cestDigitos = item.cest?.replace(/\D/g, "");
	const emissao: DadosTributacaoItemEmissaoNfe = {
		cest: cestDigitos || undefined,
		valorIpi: paraStringOpcional(item.valorIpi),
		valorIpiDevol: paraStringOpcional(item.valorIpiDevol),
		baseIcmsSt: paraStringOpcional(item.baseIcmsSt),
		valorIcmsSt: paraStringOpcional(item.valorIcmsSt),
		percentualMvaSt: paraStringOpcional(item.percentualMvaSt),
		aliquotaIcmsSt: paraStringOpcional(item.aliquotaIcmsSt),
		aliquotaFcpSt: paraStringOpcional(item.aliquotaFcpSt),
		valorFcpSt: paraStringOpcional(item.valorFcpSt),
		valorFcpStRet: paraStringOpcional(item.valorFcpStRet),
		valorIcmsDesonerado: paraStringOpcional(item.valorIcmsDesonerado),
		valorIcmsMonoRet: paraStringOpcional(item.valorIcmsMonoRet),
		valorIcmsMonoReten: paraStringOpcional(item.valorIcmsMonoReten),
		pCredSN: paraStringOpcional(item.pCredSN),
		vCredICMSSN: paraStringOpcional(item.vCredICMSSN),
	};

	const possuiDados = Object.values(emissao).some(
		(valor) => valor != null && valor !== "",
	);

	return possuiDados ? { emissao } : undefined;
}

export function extrairTributacaoItemEmissaoNfe(
	dadosimportacao: unknown,
): DadosTributacaoItemEmissaoNfe | undefined {
	if (!dadosimportacao || typeof dadosimportacao !== "object") {
		return undefined;
	}

	const emissao = (dadosimportacao as DadosImportacaoItemEmissaoNfe).emissao;
	if (!emissao || typeof emissao !== "object") {
		return undefined;
	}

	return emissao;
}

export type DadosEmissaoNfeSalvos = {
	natOp?: string;
	indPres?: number;
	idDest?: number;
	formaPagamento?: string;
	pagamento?: PagamentoSalvoEmissaoNfe;
	idserienfe?: string;
	iddav?: string;
	iddavs?: string[];
	idordemservico?: string;
	codigoOS?: number;
	codigosPedidos?: number[];
	formasPagamento?: Array<{
		idtipodocumentofinanceiro: string;
		valor: number;
		indPag?: number;
	}>;
	gerarFinanceiro?: boolean;
	gerarEstoque?: boolean;
	dataFaturamento?: string;
	diasPagamento?: number;
	integracao?: {
		financeiroGeradoEm?: string;
		estoqueGeradoEm?: string;
		parcelasGeradas?: number;
		lancamentosCaixa?: number;
		movimentosGerados?: number;
		idvendaDashboard?: string;
		vendaDashboardGeradaEm?: string;
		avisos?: string[];
	};
	transporte?: {
		modFrete?: number;
	};
	informarEnderecoEntregaManual?: boolean;
	enderecoEntrega?: Partial<EnderecoEntregaPayloadNfe>;
	enderecoEntregaResolvido?: EnderecoEntregaPayloadNfe;
	localEntrega?: Partial<LocalEntregaPayloadNfe>;
	totais?: {
		frete?: number;
		seguro?: number;
		desconto?: number;
		outrasDespesas?: number;
	};
	documentoReferenciado?: {
		tipoDevolucao?: TipoDevolucaoNfe;
		idnotafiscalReferenciada?: string;
		chaveNfe?: string;
	};
};

export type DadosImportacaoEmissaoNfe = {
	emissao?: DadosEmissaoNfeSalvos;
	conciliacao?: ConciliacaoPersistidaNfe;
};

function normalizarPagamentoSnapshot(
	pagamento?: {
		formas?: Array<{
			tPag?: string;
			vPag?: number;
			indPag?: number;
			card?: {
				tpIntegra?: number;
				CNPJ?: string;
				tBand?: string;
				cAut?: string;
			};
		}>;
		vTroco?: number;
	},
): PagamentoSalvoEmissaoNfe | undefined {
	if (!pagamento?.formas || pagamento.formas.length === 0) {
		return undefined;
	}

	const formas = pagamento.formas
		.map((forma) => {
			const tPag = forma.tPag?.trim();
			const vPag = forma.vPag;
			if (!tPag || vPag == null || !Number.isFinite(vPag)) {
				return null;
			}
			return {
				tPag,
				vPag,
				...(forma.indPag !== undefined ? { indPag: forma.indPag } : {}),
				...(forma.card ? { card: forma.card } : {}),
			};
		})
		.filter(
			(forma): forma is PagamentoSalvoEmissaoNfe["formas"][number] =>
				forma !== null,
		);

	if (formas.length === 0) {
		return undefined;
	}

	return {
		formas,
		...(pagamento.vTroco !== undefined && Number.isFinite(pagamento.vTroco)
			? { vTroco: pagamento.vTroco }
			: {}),
	};
}

export function montarSnapshotEmissaoNfe(params: {
	natOp?: string;
	indPres?: number;
	idDest?: number;
	idserienfe?: string;
	iddav?: string;
	iddavs?: string[];
	idordemservico?: string;
	codigoOS?: number;
	codigosPedidos?: number[];
	formasPagamento?: Array<{
		idtipodocumentofinanceiro: string;
		valor: number;
		indPag?: number;
	}>;
	gerarFinanceiro?: boolean;
	gerarEstoque?: boolean;
	pagamento?: {
		formas?: Array<{
			tPag?: string;
			vPag?: number;
			indPag?: number;
			card?: {
				tpIntegra?: number;
				CNPJ?: string;
				tBand?: string;
				cAut?: string;
			};
		}>;
		vTroco?: number;
	};
	integracao?: DadosEmissaoNfeSalvos["integracao"];
	conciliacao?: ConciliacaoPersistidaNfe;
	dataFaturamento?: string;
	diasPagamento?: number;
	transporte?: { modFrete?: number };
	informarEnderecoEntregaManual?: boolean;
	enderecoEntrega?: Partial<EnderecoEntregaPayloadNfe>;
	enderecoEntregaResolvido?: EnderecoEntregaPayloadNfe;
	localEntrega?: Partial<LocalEntregaPayloadNfe>;
	totais?: {
		frete?: number;
		seguro?: number;
		desconto?: number;
		outrasDespesas?: number;
	};
	documentoReferenciado?: {
		tipoDevolucao?: TipoDevolucaoNfe;
		idnotafiscalReferenciada?: string;
		chave?: string;
		chaveNfe?: string;
	};
}): DadosImportacaoEmissaoNfe {
	const chaveRef =
		params.documentoReferenciado?.chave ??
		params.documentoReferenciado?.chaveNfe;
	const pagamentoSnapshot = normalizarPagamentoSnapshot(params.pagamento);

	return {
		emissao: {
			natOp: params.natOp?.trim() || undefined,
			indPres: params.indPres,
			idDest: params.idDest,
			idserienfe: params.idserienfe,
			iddav: params.iddav,
			iddavs: params.iddavs,
			idordemservico: params.idordemservico,
			codigoOS: params.codigoOS,
			codigosPedidos: params.codigosPedidos,
			formasPagamento: params.formasPagamento,
			gerarFinanceiro: params.gerarFinanceiro,
			gerarEstoque: params.gerarEstoque,
			formaPagamento: params.pagamento?.formas?.[0]?.tPag ?? "01",
			...(pagamentoSnapshot ? { pagamento: pagamentoSnapshot } : {}),
			...(params.integracao ? { integracao: params.integracao } : {}),
			dataFaturamento: params.dataFaturamento,
			diasPagamento: params.diasPagamento,
			transporte: {
				modFrete: params.transporte?.modFrete ?? 9,
			},
			informarEnderecoEntregaManual: params.informarEnderecoEntregaManual,
			enderecoEntrega: params.enderecoEntrega,
			enderecoEntregaResolvido: params.enderecoEntregaResolvido,
			localEntrega: params.localEntrega,
			totais: {
				frete: params.totais?.frete ?? 0,
				seguro: params.totais?.seguro ?? 0,
				desconto: params.totais?.desconto ?? 0,
				outrasDespesas: params.totais?.outrasDespesas ?? 0,
			},
			documentoReferenciado: chaveRef
				? {
						tipoDevolucao: params.documentoReferenciado?.tipoDevolucao,
						idnotafiscalReferenciada:
							params.documentoReferenciado?.idnotafiscalReferenciada,
						chaveNfe: chaveRef,
					}
				: params.documentoReferenciado?.idnotafiscalReferenciada
					? {
							tipoDevolucao: params.documentoReferenciado?.tipoDevolucao,
							idnotafiscalReferenciada:
								params.documentoReferenciado.idnotafiscalReferenciada,
						}
					: undefined,
		},
		...(params.conciliacao ? { conciliacao: params.conciliacao } : {}),
	};
}

export function extrairDadosEmissaoNfeSalvos(
	dadosimportacao: unknown,
): DadosEmissaoNfeSalvos | undefined {
	if (!dadosimportacao || typeof dadosimportacao !== "object") {
		return undefined;
	}

	const emissao = (dadosimportacao as DadosImportacaoEmissaoNfe).emissao;
	if (!emissao || typeof emissao !== "object") {
		return undefined;
	}

	return emissao;
}
