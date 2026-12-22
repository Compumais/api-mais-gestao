import { api } from "@/lib/axios";

export interface Financeiro {
	id: string;
	idempresa: string;
	identidade: string | null;
	tipo: string | null; // P ou R
	tipoorigem: number | null;
	idorigem: number | null;
	parcela: number | null;
	documento: string | null;
	idtipodocumentofinanceiro: string | null;
	tipodocumentodescricao?: string | null;
	tipocobrancadescricao?: string | null;
	entidadenome?: string | null;
	planocontasnome?: string | null;
	planocontascodigo?: string | null;
	banconome?: string | null;
	centrocustonome?: string | null;
	ultimopagamento?: string | null;
	nomecliente?: string | null;
	status: string | null;
	emissao: string | null;
	vencimento: string | null;
	vencimentooriginal: string | null;
	pagamento: string | null;
	baixa: string | null;
	valor: string;
	saldo: string;
	historico: string | null;
	idbanco: string | null;
	agencia: string | null;
	numerocontacorrente: string | null;
	cnpjcpfemitente: string | null;
	emitente: string | null;
	identidadedestino: number | null;
	idcodigocontabil: number | null;
	juros: number;
	multa: number;
	taxafinanciamento: number;
	evento: number | null;
	devolucaocodigo: number | null;
	devolucaodescricao: string | null;
	devolucaodata: string | null;
	protestodate: string | null;
	nossonumero: string | null;
	idcontageraboleto: number | null;
	numerocheque: string | null;
	remessagerada: number | null;
	boletoimpresso: number | null;
	idtipocobranca: string | null;
	idrepresentante: number | null;
	percentualcomissaofaturamento: string | null;
	percentualcomissaoquitacao: string | null;
	currenttimemillis: number | null;
	vencimentocalculoencargos: string | null;
	valorbasecomissao: string | null;
	valorpagorecebido: string | null;
	codigobarras: string | null;
	codigodigitado: string | null;
	nomebandeira: string | null;
	valororiginalcomissao: string | null;
	saldocomissao: string | null;
	entrada: string | null;
	registro: string | null;
	baixa2: string | null;
	idportador: string | null;
	idcarteirageradauboleto: number | null;
	tiporateiocentrocusto: number | null;
	nomeadministradora: string | null;
	iddependente: string | null;
	dvnossonumero: string | null;
	idadministradora: string | null;
	idbandeira: string | null;
	idplanocontas?: string | null;
	ultimaocorrenciabancaria: string | null;
	idusuariosupervisor: string | null;
	dataliberacaousuariosupervisor: string | null;
	acaoprocessamentoretorno: string | null;
	instrucaocobrancaboleto: number | null;
	diasinstrucaocobrancaboleto: number | null;
	observacaoboleto: string | null;
	idrepresentante2: number | null;
	percentualcomissaoquitacao2: string | null;
	valororiginalcomissao2: string | null;
	saldocomissao2: string | null;
	statusjob: number | null;
	extra1: string | null;
	extra2: string | null;
	extra3: string | null;
	extra4: string | null;
	extra5: string | null;
	extra6: string | null;
	datareferencia: string | null;
	urlqrcode: string | null;
	tipointegracao: number | null;
	referenciaparceiro: string | null;
	jsonretornodocumento: string | null;
	totalparcelas: number | null;
	urldocumento: string | null;
	codigoecommerce: string | null;
	codigopedidoecommerce: string | null;
	idconfiguracaoecommerce: number | null;
	idpagamentoapi: string | null;
	autenticacaopagamentoapi: string | null;
	statuscobrancaonline: number | null;
	extra7: string | null;
	extra8: string | null;
	extra9: string | null;
	extra10: string | null;
	extra11: string | null;
	extra12: string | null;
	extra13: string | null;
	extra14: string | null;
	extra15: string | null;
	extra16: string | null;
}

export interface ListarFinanceirosResponse {
	data: Financeiro[];
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
	totais?: {
		valor: number;
		saldo: number;
	};
}

export interface ListarFinanceirosParams {
	idempresa?: string | null;
	page?: number;
	limit?: number;
	saldo?: string | null;
	emissao?: string | null;
	documento?: string | null;
	tipodocumentodescricao?: string | null;
	emitente?: string | null;
	planocontasnome?: string | null;
	nossonumero?: string | null;
	q?: string | null;
	historico?: string | null;
	emissaoInicio?: string | null;
	emissaoFim?: string | null;
	vencimentoInicio?: string | null;
	vencimentoFim?: string | null;
	vencimentooriginalInicio?: string | null;
	vencimentooriginalFim?: string | null;
	pagamentoInicio?: string | null;
	pagamentoFim?: string | null;
	baixaInicio?: string | null;
	baixaFim?: string | null;
	datareferenciaInicio?: string | null;
	datareferenciaFim?: string | null;
	entradaInicio?: string | null;
	entradaFim?: string | null;
	status?: string | null;
	tipo?: string | null; // P ou R
	identidade?: string | null;
	idtipocobranca?: string | null;
	ordenarPor?: string;
	ordem?: "asc" | "desc";
}

export interface CriarFinanceiroData {
	idempresa: string;
	identidade?: string | null;
	tipo?: "P" | "R" | null;
	tipoorigem?: number | null;
	idorigem?: number | null;
	parcela?: number | null;
	documento?: string | null;
	idtipodocumentofinanceiro?: string | null;
	status?: string | null;
	emissao?: string | null;
	vencimento?: string | null;
	vencimentooriginal?: string | null;
	pagamento?: string | null;
	baixa?: string | null;
	valor?: string;
	saldo?: string;
	historico?: string | null;
	idbanco?: string | null;
	agencia?: string | null;
	numerocontacorrente?: string | null;
	cnpjcpfemitente?: string | null;
	emitente?: string | null;
	identidadedestino?: number | null;
	idcodigocontabil?: number | null;
	juros?: number;
	multa?: number;
	taxafinanciamento?: number;
	evento?: number | null;
	devolucaocodigo?: number | null;
	devolucaodescricao?: string | null;
	devolucaodata?: string | null;
	protestodate?: string | null;
	nossonumero?: string | null;
	idcontageraboleto?: number | null;
	numerocheque?: string | null;
	remessagerada?: number | null;
	boletoimpresso?: number | null;
	currenttimemillis?: number | null;
	idtipocobranca?: string | null;
	entrada?: string | null;
	datareferencia?: string | null;
	idportador?: string | null;
	iddependente?: string | null;
	nomeadministradora?: string | null;
	idadministradora?: string | null;
	nomebandeira?: string | null;
	idbandeira?: string | null;
	idplanocontas?: string | null;
	apropriacoesCentroCusto?: Array<{
		idcentrocusto: string;
		valor?: number;
		percentual?: number | null;
	}>;
	idcriteriorateio?: string | null;
}

export interface AtualizarFinanceiroData {
	identidade?: string | null;
	tipo?: "P" | "R" | null;
	tipoorigem?: number | null;
	idorigem?: number | null;
	parcela?: number | null;
	documento?: string | null;
	idtipodocumentofinanceiro?: string | null;
	status?: string | null;
	emissao?: string | null;
	vencimento?: string | null;
	vencimentooriginal?: string | null;
	pagamento?: string | null;
	baixa?: string | null;
	valor?: string;
	saldo?: string;
	historico?: string | null;
	idbanco?: string | null;
	agencia?: string | null;
	numerocontacorrente?: string | null;
	cnpjcpfemitente?: string | null;
	emitente?: string | null;
	identidadedestino?: number | null;
	idcodigocontabil?: number | null;
	juros?: number;
	multa?: number;
	taxafinanciamento?: number;
	evento?: number | null;
	devolucaocodigo?: number | null;
	devolucaodescricao?: string | null;
	devolucaodata?: string | null;
	protestodate?: string | null;
	nossonumero?: string | null;
	idcontageraboleto?: number | null;
	numerocheque?: string | null;
	remessagerada?: number | null;
	boletoimpresso?: number | null;
	currenttimemillis?: number | null;
	idtipocobranca?: string | null;
	entrada?: string | null;
	datareferencia?: string | null;
	idportador?: string | null;
	iddependente?: string | null;
	nomeadministradora?: string | null;
	idadministradora?: string | null;
	nomebandeira?: string | null;
	idbandeira?: string | null;
	idplanocontas?: string | null;
	apropriacoesCentroCusto?: Array<{
		idcentrocusto: string;
		valor?: number;
		percentual?: number | null;
	}>;
	idcriteriorateio?: string | null;
}

export const financeiroService = {
	async listar(
		params?: ListarFinanceirosParams,
	): Promise<ListarFinanceirosResponse> {
		const { data } = await api.get<ListarFinanceirosResponse>("/financeiro", {
			params,
		});
		return data;
	},

	async buscar(id: string): Promise<Financeiro> {
		const { data } = await api.get<Financeiro>(`/financeiro/${id}`);
		return data;
	},

	async criar(dados: CriarFinanceiroData): Promise<Financeiro> {
		const { data } = await api.post<Financeiro>("/financeiro", dados);
		return data;
	},

	async atualizar(
		id: string,
		dados: AtualizarFinanceiroData,
	): Promise<Financeiro> {
		const { data } = await api.put<Financeiro>(`/financeiro/${id}`, dados);
		return data;
	},

	async deletar(id: string): Promise<void> {
		await api.delete(`/financeiro/${id}`);
	},

	async buscarProximoDocumento(params: {
		idempresa: string;
		tipo: "P" | "R";
	}): Promise<{ codigo: string }> {
		const { data } = await api.get<{ codigo: string }>(
			"/financeiro/proximo-documento",
			{ params },
		);
		return data;
	},
};

/** Título marcado como pago pelo atalho antigo, sem lançamento de baixa. */
export function ehTituloPagoSemRastreio(financeiro: Financeiro): boolean {
	if (financeiro.status !== "P" && financeiro.status !== "B") {
		return false;
	}
	const valor = Number.parseFloat(financeiro.valor || "0") || 0;
	const saldo = Number.parseFloat(financeiro.saldo || "0") || 0;
	const pago = Number.parseFloat(financeiro.valorpagorecebido || "0") || 0;
	return saldo >= valor - 0.009 && pago <= 0.009;
}

export function ehTituloParcial(financeiro: Financeiro): boolean {
	if (financeiro.status !== "A") return false;
	const saldo = Number.parseFloat(financeiro.saldo || "0") || 0;
	const valor = Number.parseFloat(financeiro.valor || "0") || 0;
	const pago = Number.parseFloat(financeiro.valorpagorecebido || "0") || 0;
	return saldo > 0.009 && (pago > 0.009 || saldo < valor - 0.009);
}

