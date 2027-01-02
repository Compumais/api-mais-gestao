import { api } from "@/lib/axios";
import type { CarrinhoLocalItem } from "@/lib/gourmet-utils";
import type { FecharContaFormData } from "@/schemas/fechar-conta.schema";
import type { Paginacao } from "@/services/conta-mesa.service";

export interface NfceListagem {
	idnotafiscal: string;
	idvenda: string | null;
	numeronotafiscal: string | null;
	serie: string | null;
	chavenfe: string | null;
	protocolonfe: string | null;
	status: number | null;
	valortotalnota: string | null;
	emissao: string | null;
	datahoraemissao: string | null;
	datahoraautorizacao: string | null;
	datainclusao: string | null;
	tipoambientenfe: number | null;
	mensagemtransmissaonfe: string | null;
	codigostatusprotocolonfe: number | null;
}

/** @deprecated use NfceListagem */
export type NfcePendente = NfceListagem;

export interface ResultadoReemissaoNfce {
	emitida: boolean;
	idnotafiscal?: string;
	chave?: string;
	protocolo?: string;
	qrCode?: string;
	urlChave?: string;
	ibsCbs?: { base: number; valorIbs: number; valorCbs: number };
	vTotTrib?: number;
	destacarIbsCbs?: boolean;
	xml?: string;
	cStat?: string;
	xMotivo?: string;
	erro?: string;
	situacao?: string;
	mensagemOperacional?: string;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
}

export interface ItemTransmitirPendentesLote {
	idnotafiscal: string;
	idvenda: string | null;
	numeronotafiscal: string | null;
	serie: string | null;
	sucesso: boolean;
	mensagem: string;
}

export interface ResultadoTransmitirPendentesLote {
	total: number;
	autorizadas: number;
	falhas: number;
	itens: ItemTransmitirPendentesLote[];
}

export interface ResultadoEmitirNfceVendaNaoFiscal {
	emitida: boolean;
	jaEmitida?: boolean;
	idnotafiscal?: string;
	chave?: string;
	protocolo?: string;
	serie?: string;
	numero?: number;
	cStat?: string;
	xMotivo?: string;
	erro?: string;
	situacao?: string;
	mensagemOperacional?: string;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
	avisosEstoque?: string[];
}

export interface ItemEmitirNfceVendasNaoFiscaisLote {
	idvenda: string;
	idnotafiscal: string | null;
	numeronotafiscal: string | null;
	serie: string | null;
	sucesso: boolean;
	ignorada: boolean;
	cStat: string | null;
	mensagem: string;
}

export interface ResultadoEmitirNfceVendasNaoFiscaisLote {
	total: number;
	autorizadas: number;
	falhas: number;
	ignoradas: number;
	itens: ItemEmitirNfceVendasNaoFiscaisLote[];
}

export interface DadosCupomNfceApi {
	vendaId?: string;
	empresaNome: string;
	dataHora: string;
	itens: Array<{
		codigo?: number | null;
		nome: string;
		quantidade: string;
		precounitario: string;
	}>;
	subtotal: number;
	desconto: number;
	taxaServico: number;
	couvert: number;
	total: number;
	pagamentos: Array<{
		meio: string;
		label: string;
		valor: number;
	}>;
	troco: number;
	nfce: {
		idnotafiscal: string;
		chave: string;
		protocolo?: string;
		ambiente?: number;
		qrCode?: string;
		urlChave?: string;
		ibsCbs?: {
			base: number;
			valorIbs: number;
			valorCbs: number;
		};
		vTotTrib?: number;
		destacarIbsCbs?: boolean;
		xml?: string;
	};
}

export interface NfceParaEditar {
	nota: {
		idnotafiscal: string;
		numeronotafiscal: string | null;
		serie: string | null;
		chavenfe: string | null;
		status: number | null;
		mensagemtransmissaonfe: string | null;
		tipoambientenfe: number | null;
		valortotalnota: string | null;
	};
	venda: {
		id: string;
		valordinheiro: string | null;
		valorcartao: string | null;
		valorcartaocredito: string | null;
		valorcartaodebito: string | null;
		valorpix: string | null;
		valorprepago: string | null;
		valortroco: string | null;
		valortotal: string | null;
	};
	itens: Array<{
		idproduto: string;
		nomeproduto: string;
		codigo: number | null;
		quantidade: string;
		precounitario: string;
		unidademedida: string | null;
	}>;
}

export interface ResultadoAtualizacaoVendaNfce {
	idvenda: string;
	idnotafiscal: string;
	movimentosRegistrados: number;
	avisos: string[];
	emissaoNfce?: ResultadoReemissaoNfce;
}

export interface ItemDetalheNfce {
	nome: string;
	codigo: number | null;
	quantidade: string;
	precounitario: string;
	valortotal: string;
	unidade: string | null;
	ncm: string | null;
	cfop: string | null;
	cst: string | null;
	csosn: string | null;
}

export interface PagamentoDetalheNfce {
	meio: string;
	label: string;
	valor: number;
}

export interface RejeicaoDetalheNfce {
	cStat: string | null;
	xMotivo: string | null;
}

export interface DetalhesNfce {
	nota: {
		idnotafiscal: string;
		idvenda: string | null;
		numeronotafiscal: string | null;
		serie: string | null;
		chavenfe: string | null;
		protocolonfe: string | null;
		status: number | null;
		tipoambientenfe: number | null;
		valortotalnota: string | null;
		emissao: string | null;
		datahoraemissao: string | null;
		datahoraautorizacao: string | null;
	};
	itens: ItemDetalheNfce[];
	pagamentos: PagamentoDetalheNfce[];
	troco: number;
	rejeicao: RejeicaoDetalheNfce | null;
	contextoFiscal: {
		crt: number | null;
		uf: string | null;
	};
	iaDisponivel: boolean;
}

export type MotivoNaoInterpretadoRejeicao =
	| "sem_chave"
	| "sem_rejeicao"
	| "erro_ia";

export interface InterpretacaoRejeicaoNfce {
	interpretado: boolean;
	motivoNaoInterpretado: MotivoNaoInterpretadoRejeicao | null;
	mensagem: string | null;
	provedor: string | null;
	classificacao: "PROVAVEL" | "INDETERMINADA" | null;
	explicacao: string | null;
	comoCorrigir: string | null;
}

export const nfceService = {
	async listar(params: {
		idempresa: string;
		status?: number;
		numero?: string;
		chavenfe?: string;
		idvenda?: string;
		dataInicio?: string;
		dataFim?: string;
		ordenarPor?: string;
		ordem?: "asc" | "desc";
		page?: number;
		limit?: number;
	}): Promise<{ data: NfceListagem[]; paginacao: Paginacao }> {
		const { data } = await api.get<{
			data: NfceListagem[];
			paginacao: Paginacao;
		}>("/nfce/pendentes", { params });
		return data;
	},

	async listarPendentes(params: {
		idempresa: string;
		page?: number;
		limit?: number;
	}): Promise<{ data: NfceListagem[]; paginacao: Paginacao }> {
		return nfceService.listar(params);
	},

	async buscarParaEditar(params: {
		idempresa: string;
		idnotafiscal: string;
	}): Promise<NfceParaEditar> {
		const { data } = await api.get<NfceParaEditar>(
			`/nfce/${params.idnotafiscal}/editar`,
			{ params: { idempresa: params.idempresa } },
		);
		return data;
	},

	async atualizarVenda(params: {
		idempresa: string;
		idnotafiscal: string;
		itens: CarrinhoLocalItem[];
		pagamento: FecharContaFormData;
	}): Promise<ResultadoAtualizacaoVendaNfce> {
		const { data } = await api.put<ResultadoAtualizacaoVendaNfce>(
			`/nfce/${params.idnotafiscal}/venda`,
			{
				idempresa: params.idempresa,
				itens: params.itens.map((item) => ({
					idproduto: item.idproduto,
					quantidade: item.quantidade,
					precounitario: item.precounitario,
					nomeproduto: item.nomeproduto,
				})),
				pagamentos: params.pagamento,
			},
		);
		return data;
	},

	async consultarSituacao(params: {
		idempresa: string;
		idnotafiscal: string;
	}): Promise<ResultadoReemissaoNfce> {
		const { data } = await api.post<ResultadoReemissaoNfce>(
			`/nfce/${params.idnotafiscal}/consultar-situacao`,
			{ idempresa: params.idempresa },
		);
		return data;
	},

	async reemitir(params: {
		idempresa: string;
		idnotafiscal: string;
	}): Promise<ResultadoReemissaoNfce> {
		const { data } = await api.post<ResultadoReemissaoNfce>(
			`/nfce/${params.idnotafiscal}/reemitir`,
			{ idempresa: params.idempresa },
		);
		return data;
	},

	async transmitirPendentes(params: {
		idempresa: string;
		limite?: number;
	}): Promise<ResultadoTransmitirPendentesLote> {
		const { data } = await api.post<ResultadoTransmitirPendentesLote>(
			"/nfce/pendentes/transmitir",
			{
				idempresa: params.idempresa,
				...(params.limite !== undefined ? { limite: params.limite } : {}),
			},
		);
		return data;
	},

	async emitirDeVendaNaoFiscal(params: {
		idempresa: string;
		idvenda: string;
	}): Promise<ResultadoEmitirNfceVendaNaoFiscal> {
		const { data } = await api.post<ResultadoEmitirNfceVendaNaoFiscal>(
			`/nfce/venda/${params.idvenda}/emitir`,
			{ idempresa: params.idempresa },
		);
		return data;
	},

	async emitirLoteVendasNaoFiscais(params: {
		idempresa: string;
		idsVendas: string[];
	}): Promise<ResultadoEmitirNfceVendasNaoFiscaisLote> {
		const { data } = await api.post<ResultadoEmitirNfceVendasNaoFiscaisLote>(
			"/nfce/vendas-nao-fiscais/emitir-lote",
			{
				idempresa: params.idempresa,
				idsVendas: params.idsVendas,
			},
		);
		return data;
	},

	async buscarDetalhes(params: {
		idempresa: string;
		idnotafiscal: string;
	}): Promise<DetalhesNfce> {
		const { data } = await api.get<DetalhesNfce>(
			`/nfce/${params.idnotafiscal}/detalhes`,
			{ params: { idempresa: params.idempresa } },
		);
		return data;
	},

	async interpretarRejeicao(params: {
		idempresa: string;
		idnotafiscal: string;
	}): Promise<InterpretacaoRejeicaoNfce> {
		const { data } = await api.post<InterpretacaoRejeicaoNfce>(
			`/nfce/${params.idnotafiscal}/interpretar-rejeicao`,
			{ idempresa: params.idempresa },
		);
		return data;
	},

	async buscarCupom(idnotafiscal: string): Promise<DadosCupomNfceApi> {
		const { data } = await api.get<DadosCupomNfceApi>(
			`/nfce/${idnotafiscal}/cupom`,
		);
		return data;
	},

	async cancelar(params: {
		idnotafiscal: string;
		justificativa: string;
	}): Promise<{ idnotafiscal: string; status: number }> {
		const { data } = await api.post<{ idnotafiscal: string; status: number }>(
			`/nfce/${params.idnotafiscal}/cancelar`,
			{ justificativa: params.justificativa },
		);
		return data;
	},

	async inutilizar(params: {
		idempresa: string;
		idnotafiscal: string;
		justificativa: string;
	}): Promise<{ idnotafiscal: string; status: number }> {
		const { data } = await api.post<{ idnotafiscal: string; status: number }>(
			`/nfce/${params.idnotafiscal}/inutilizar`,
			{
				idempresa: params.idempresa,
				justificativa: params.justificativa,
			},
		);
		return data;
	},
};
