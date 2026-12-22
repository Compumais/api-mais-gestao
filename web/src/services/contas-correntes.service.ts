import { api } from "@/lib/axios";

export interface ContaCorrente {
	id: string;
	idempresa: string;
	descricao?: string | null;
	agencia?: string | null;
	numeroconta?: string | null;
	abertura?: string | null;
	observacao?: string | null;
	nometitular?: string | null;
	cnpjcpftitular?: string | null;
	gerente?: string | null;
	telefonegerente?: string | null;
	codigo?: number | null;
	idbanco?: string | null;
	carteira?: string | null;
	codigocedente?: string | null;
	codigocedentedv?: string | null;
	agenciadv?: string | null;
	contadv?: string | null;
	layoutarquivoremessa?: string | null;
	layoutarquivoretorno?: string | null;
	localpagamentoboleto?: string | null;
	nossonumeroseq?: number | null;
	sequenciaremessa?: number | null;
	currenttimemillis?: number | null;
}

export interface ContaCorrenteListItem {
	id: string;
	agencia?: string | null;
	descricao?: string | null;
	numeroconta?: string | null;
	codigo?: number | null;
}

export interface ListarContasCorrentesResponse {
	data: ContaCorrenteListItem[];
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

export interface CriarContaCorrenteData {
	idempresa: string;
	descricao?: string;
	agencia?: string;
	numeroconta?: string;
	abertura?: string;
	observacao?: string;
	nometitular?: string;
	cnpjcpftitular?: string;
	gerente?: string;
	telefonegerente?: string;
	codigo?: number;
	idbanco?: string;
	carteira?: string | null;
	codigocedente?: string | null;
	codigocedentedv?: string | null;
	agenciadv?: string | null;
	contadv?: string | null;
	layoutarquivoremessa?: string | null;
	layoutarquivoretorno?: string | null;
	localpagamentoboleto?: string | null;
	nossonumeroseq?: number | null;
	sequenciaremessa?: number | null;
}

export interface AtualizarContaCorrenteData {
	descricao?: string | null;
	agencia?: string | null;
	numeroconta?: string | null;
	abertura?: string | null;
	observacao?: string | null;
	nometitular?: string | null;
	cnpjcpftitular?: string | null;
	gerente?: string | null;
	telefonegerente?: string | null;
	codigo?: number | null;
	idbanco?: string | null;
	carteira?: string | null;
	codigocedente?: string | null;
	codigocedentedv?: string | null;
	agenciadv?: string | null;
	contadv?: string | null;
	layoutarquivoremessa?: string | null;
	layoutarquivoretorno?: string | null;
	localpagamentoboleto?: string | null;
	nossonumeroseq?: number | null;
	sequenciaremessa?: number | null;
}

export const contasCorrentesService = {
	async listar(params?: {
		idempresa: string;
		page?: number;
		limit?: number;
	}): Promise<ListarContasCorrentesResponse> {
		const { data } = await api.get<ListarContasCorrentesResponse>(
			"/contas-correntes",
			{
				params,
			},
		);
		return data;
	},

	async buscar(id: string): Promise<ContaCorrente> {
		const { data } = await api.get<ContaCorrente>(`/contas-correntes/${id}`);
		return data;
	},

	async criar(dados: CriarContaCorrenteData): Promise<ContaCorrente> {
		const { data } = await api.post<ContaCorrente>("/contas-correntes", dados);
		return data;
	},

	async atualizar(
		id: string,
		dados: AtualizarContaCorrenteData,
	): Promise<ContaCorrente> {
		const { data } = await api.put<ContaCorrente>(
			`/contas-correntes/${id}`,
			dados,
		);
		return data;
	},

	async deletar(id: string): Promise<void> {
		await api.delete(`/contas-correntes/${id}`);
	},

	async listarResumoSaldos(idempresa: string) {
		const { data } = await api.get<{
			contas: Array<
				ContaCorrenteListItem & {
					linhas: number;
					saldoatual: string | null;
				}
			>;
		}>("/contas-correntes/resumo-saldos", { params: { idempresa } });
		return data;
	},

	async recalcularSaldo(id: string, idempresa: string) {
		const { data } = await api.post<{
			idcontacorrente: string;
			descricao: string | null;
			idempresa: string;
			linhas: number;
			linhasIgnoradas: number;
			linhasAlteradas: number;
			saldoInicial: string;
			saldoFinal: string | null;
		}>(
			`/contas-correntes/${id}/recalcular-saldo`,
			{},
			{ params: { idempresa } },
		);
		return data;
	},

	async buscarProximoCodigo(idempresa: string): Promise<{ codigo: number }> {
		const { data } = await api.get<{ codigo: number }>(
			"/contas-correntes/proximo-codigo",
			{ params: { idempresa } },
		);
		return data;
	},
};
