import { api } from "@/lib/axios";
import type { Paginacao } from "@/services/conta-mesa.service";

export interface SaldoEstoqueGestao {
	id: number | null;
	idproduto: string;
	idempresa: string;
	codigoproduto: string | null;
	nomeproduto: string | null;
	quantidade: string;
	quantidadefiscal: string;
	divergencia: string;
	ncm: string | null;
	unidademedida: string | null;
	possuiSaldo: boolean;
}

export interface MovimentoEstoqueGestao {
	id: number;
	idempresa: string;
	idproduto: string | null;
	tipodocumento: number | null;
	tipoestoque: number | null;
	quantidadeentrada: string | null;
	quantidadesaida: string | null;
	data: string | null;
	datahora: string | null;
	observacao: string | null;
	idoriginal: string | null;
	valortotal: string | null;
	cancelado: number | null;
	documentoNumero: string | null;
	documentoSerie: string | null;
	documentoModelo: string | null;
	cfop: string | null;
	numeropdv: number | null;
	idvendalocal: string | null;
}

export interface ResultadoBaixaEstoqueVenda {
	movimentosRegistrados: number;
	deveEmitirNfce: boolean;
	meiosUtilizados: string[];
	avisos: string[];
	emissaoNfce?: {
		emitida: boolean;
		idnotafiscal?: string;
		chave?: string;
		protocolo?: string;
		qrCode?: string;
		urlChave?: string;
		cStat?: string;
		xMotivo?: string;
		erro?: string;
		pendencias?: Array<{ codigo: string; mensagem: string }>;
		ibsCbs?: { base: number; valorIbs: number; valorCbs: number };
		vTotTrib?: number;
		destacarIbsCbs?: boolean;
		xml?: string;
	};
	emissaoNfe?: {
		emitida: boolean;
		modelo?: "55";
		idnotafiscal?: string;
		chave?: string;
		protocolo?: string;
		cStat?: string;
		xMotivo?: string;
		erro?: string;
		pendencias?: Array<{ codigo: string; mensagem: string }>;
	};
	modelo?: "55" | "65";
	idnotafiscal?: string;
	chave?: string;
	erro?: string;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
}

export interface ResultadoAjusteEstoqueEmMassa {
	idajuste: string;
	movimentosRegistrados: number;
	itensProcessados: number;
	itensIgnorados: number;
	resultados: Array<{
		idproduto: string;
		nomeproduto?: string;
		sucesso: boolean;
		movimentos: number;
		mensagem?: string;
	}>;
}

export interface PendenciaNfceBalizamento {
	idnotafiscal: string;
	numero: string | null;
	serie: string | null;
	idproduto: string;
	nomeproduto: string | null;
	quantidadeNfce: number;
	quantidadeBaixadaFiscal: number;
	quantidadeFaltante: number;
}

export interface DivergenciaSaldoBalizamento {
	idproduto: string;
	codigo: number | null;
	nome: string | null;
	saldoAtualOperacional: number;
	saldoHistoricoOperacional: number;
	saldoAtualFiscal: number;
	saldoHistoricoFiscal: number;
	ajustado: boolean;
}

export interface ResultadoBalizarSaldoEstoque {
	aplicado: boolean;
	nfcesVerificadas: number;
	nfcesComPendenciaFiscal: number;
	movimentosFiscaisComplementados: number;
	produtosVerificados: number;
	produtosComDivergencia: number;
	produtosAjustados: number;
	pendenciasNfce: PendenciaNfceBalizamento[];
	divergenciasSaldo: DivergenciaSaldoBalizamento[];
	avisos: string[];
}

export const estoqueGestaoService = {
	async listarSaldos(params: {
		idempresa: string;
		busca?: string;
		codigoproduto?: string;
		nomeproduto?: string;
		ncm?: string;
		unidademedida?: string;
		somenteDivergencia?: boolean;
		ordenarPor?: string;
		ordem?: "asc" | "desc";
		page?: number;
		limit?: number;
	}): Promise<{ data: SaldoEstoqueGestao[]; paginacao: Paginacao }> {
		const { data } = await api.get<{
			data: SaldoEstoqueGestao[];
			paginacao: Paginacao;
		}>("/estoque/saldos", { params });
		return data;
	},

	async listarMovimentos(params: {
		idempresa: string;
		idproduto?: string;
		codigoproduto?: string;
		tipoestoque?: number;
		page?: number;
		limit?: number;
	}): Promise<{ data: MovimentoEstoqueGestao[]; paginacao: Paginacao }> {
		const { data } = await api.get<{
			data: MovimentoEstoqueGestao[];
			paginacao: Paginacao;
		}>("/estoque/movimentos", { params });
		return data;
	},

	async baixaVenda(dados: {
		idempresa: string;
		idvenda: string;
		itens: Array<{
			idproduto: string;
			quantidade: string;
			precounitario: string;
			nomeproduto?: string;
		}>;
		pagamentos: {
			valordinheiro?: string | null;
			valorcartao?: string | null;
			valorcartaocredito?: string | null;
			valorcartaodebito?: string | null;
			valorpix?: string | null;
			valorprepago?: string | null;
			valortroco?: string | null;
			valortotal?: string | null;
		};
	}): Promise<ResultadoBaixaEstoqueVenda> {
		const { data } = await api.post<ResultadoBaixaEstoqueVenda>(
			"/estoque/baixa-venda",
			dados,
		);
		return data;
	},

	async ajustarEmMassa(dados: {
		idempresa: string;
		tipooperacao: "entrada" | "saida" | "contagem";
		tipoestoque: 0 | 1 | 2;
		observacao?: string | null;
		itens: Array<{
			idproduto: string;
			quantidade: string;
			nomeproduto?: string;
		}>;
	}): Promise<ResultadoAjusteEstoqueEmMassa> {
		const { data } = await api.post<ResultadoAjusteEstoqueEmMassa>(
			"/estoque/ajustes",
			dados,
		);
		return data;
	},

	async balizarSaldo(dados: {
		idempresa: string;
		idsProdutos?: string[];
		aplicar?: boolean;
	}): Promise<ResultadoBalizarSaldoEstoque> {
		const { data } = await api.post<ResultadoBalizarSaldoEstoque>(
			"/estoque/balizar-saldo",
			dados,
		);
		return data;
	},
};
