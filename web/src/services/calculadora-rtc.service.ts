import { api } from "@/lib/axios";

export interface SimulacaoPrecoRtc {
	idproduto: string;
	precoMercadoria: number;
	baseCalculo: number;
	aliquotaIbsUf: number;
	aliquotaIbsMun: number;
	aliquotaCbs: number;
	valorIbsUf: number;
	valorIbsMun: number;
	valorIbs: number;
	valorCbs: number;
	total: number;
	simulado: boolean;
	dataFatoGerador: string;
	uf: string;
	municipioIbge: string;
}

export interface PrecificacaoRtcAceita {
	id: string;
	idproduto: string;
	precovenda: string;
	basecalculo: string;
	valoriibs: string;
	valorcbs: string;
	total: string;
	datafatogerador: string;
	simulado: number;
	criadoem: string;
}

export const calculadoraRtcService = {
	async simularPreco(idproduto: string, preco: number): Promise<SimulacaoPrecoRtc> {
		const { data } = await api.post<SimulacaoPrecoRtc>(
			"/calculadora-rtc/precificacao",
			{ idproduto, preco },
		);
		return data;
	},

	async aceitarPreco(simulacao: SimulacaoPrecoRtc): Promise<SimulacaoPrecoRtc> {
		const { data } = await api.post<SimulacaoPrecoRtc>(
			"/calculadora-rtc/precificacao/aceite",
			{
				idproduto: simulacao.idproduto,
				preco: simulacao.precoMercadoria,
				baseCalculo: simulacao.baseCalculo,
				aliquotaIbsUf: simulacao.aliquotaIbsUf,
				aliquotaIbsMun: simulacao.aliquotaIbsMun,
				aliquotaCbs: simulacao.aliquotaCbs,
				valorIbsUf: simulacao.valorIbsUf,
				valorIbsMun: simulacao.valorIbsMun,
				valorIbs: simulacao.valorIbs,
				valorCbs: simulacao.valorCbs,
				total: simulacao.total,
				simulado: simulacao.simulado,
				dataFatoGerador: simulacao.dataFatoGerador,
				uf: simulacao.uf,
				municipioIbge: simulacao.municipioIbge,
			},
		);
		return data;
	},

	async listarAceites(idproduto: string): Promise<PrecificacaoRtcAceita[]> {
		const { data } = await api.get<{ data: PrecificacaoRtcAceita[] }>(
			"/calculadora-rtc/precificacao",
			{ params: { idproduto } },
		);
		return data.data;
	},
};
