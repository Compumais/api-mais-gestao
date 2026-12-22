import { api } from "@/lib/axios";

export type ContextoExclusaoMovimentacao = (
	| { operacao: "excluir"; idmovimento: string }
	| {
			operacao: "estornar";
			idbaixa: string;
			titulo: {
				id: string;
				documento: string | null;
				tipo: string | null;
				valorReabertura: string;
			};
			movimentacoes: {
				id: string;
				idcontacorrente: string;
				conta: string;
				valor: string | null;
				tipo: string | null;
			}[];
	  }
) & { versao: string };
export interface ContaCorrenteLancamento {
	id: string;
	idcontacorrente: string;
	datahora?: string | null;
	tipo?: string | null;
	valor?: string | null;
	saldoanterior?: string | null;
	saldoatual?: string | null;
	historico?: string | null;
	idusuario?: string | null;
	idplanocontas?: string | null;
	evento?: number | null;
	debito?: string | null;
	documento?: string | null;
	dataconciliacao?: string | null;
	// Relacionamentos
	planocontasnome?: string | null;
	planocontascodigo?: string | null;
	contacorrentedescricao?: string | null;
	contacorrenteagencia?: string | null;
	entidadenome?: string | null;
}

export interface ListarContaCorrenteLancamentosResponse {
	data: ContaCorrenteLancamento[];
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

export interface CriarContaCorrenteLancamentoData {
	idcontacorrente: string;
	datahora?: string;
	tipo?: "E" | "S" | "C" | "D";
	valor: string;
	historico?: string;
	idplanocontas?: string;
	evento?: number;
	debito?: string;
	documento?: string;
	dataconciliacao?: string;
}

export interface AtualizarContaCorrenteLancamentoData {
	datahora?: string;
	tipo?: "E" | "S" | "C" | "D";
	valor?: string;
	historico?: string;
	idplanocontas?: string;
	evento?: number;
	debito?: string;
	documento?: string;
	dataconciliacao?: string;
}

export interface LinhaPreviewImportacaoOfx {
	idTemporario: string;
	data: string;
	valor: string;
	tipo: "C" | "D";
	historico: string;
	documento: string | null;
	status: "pendente" | "existente";
	idLancamentoExistente?: string;
	idplanocontasExistente?: string | null;
}

export const contaCorrenteLancamentoService = {
	async listar(params?: {
		idcontacorrente: string;
		page?: number;
		limit?: number;
		historico?: string;
		documento?: string;
		planocontasnome?: string;
		clienteFornecedor?: string;
		datahora?: string;
		dataInicio?: string;
		dataFim?: string;
		valorMin?: string;
		valorMax?: string;
		sentido?: "entrada" | "saida";
		ordenarPor?: string;
		ordem?: "asc" | "desc";
	}): Promise<ListarContaCorrenteLancamentosResponse> {
		const { data } = await api.get<ListarContaCorrenteLancamentosResponse>(
			"/conta-corrente-lancamentos",
			{
				params,
			},
		);
		return data;
	},

	async buscar(id: string): Promise<ContaCorrenteLancamento> {
		const { data } = await api.get<ContaCorrenteLancamento>(
			`/conta-corrente-lancamentos/${id}`,
		);
		return data;
	},

	async criar(
		dados: CriarContaCorrenteLancamentoData,
	): Promise<ContaCorrenteLancamento> {
		const { data } = await api.post<ContaCorrenteLancamento>(
			"/conta-corrente-lancamentos",
			dados,
		);
		return data;
	},

	async atualizar(
		id: string,
		dados: AtualizarContaCorrenteLancamentoData,
	): Promise<ContaCorrenteLancamento> {
		const { data } = await api.put<ContaCorrenteLancamento>(
			`/conta-corrente-lancamentos/${id}`,
			dados,
		);
		return data;
	},

	async contextoExclusao(id: string): Promise<ContextoExclusaoMovimentacao> {
		const { data } = await api.get<ContextoExclusaoMovimentacao>(
			`/conta-corrente-lancamentos/${id}/contexto-exclusao`,
		);
		return data;
	},
	async deletar(id: string, versao?: string): Promise<void> {
		await api.delete(`/conta-corrente-lancamentos/${id}`, {
			params: { versao },
		});
	},

	async previewImportacaoOfx(dados: {
		idcontacorrente: string;
		conteudoOfx: string;
	}): Promise<LinhaPreviewImportacaoOfx[]> {
		const { data } = await api.post<LinhaPreviewImportacaoOfx[]>(
			"/conta-corrente-lancamentos/importar-ofx/preview",
			dados,
		);
		return data;
	},
};
