import {
	simularPrecoMercadoriaRtc,
	type SimulacaoPrecoRtc,
} from "@/service/fiscal/aplicar-calculo-rtc.js";

export function numeroOuNuloRtc(
	valor: string | number | null | undefined,
): number | null {
	if (valor == null || valor === "") return null;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : null;
}

export type ProdutoParaSimulacaoPrecoRtc = {
	ncm?: string | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
	aliquotaiibs?: string | number | null;
	aliquotacbs?: string | number | null;
	nome?: string | null;
};

export type FiscalParaSimulacaoPrecoRtc = {
	crt?: number | null;
	codigomunicipioibge?: string | null;
	uf?: string | null;
	cativsn?: string | null;
	anexossimples?: string | null;
	fatorrsimples?: string | null;
	pibssn?: string | null;
	pcbssn?: string | null;
};

/** Mesmos parâmetros da precificação RTC já usada na composição de preço. */
export async function simularPrecoDoProdutoRtc(params: {
	produto: ProdutoParaSimulacaoPrecoRtc;
	fiscal: FiscalParaSimulacaoPrecoRtc;
	preco: number;
}): Promise<SimulacaoPrecoRtc> {
	return simularPrecoMercadoriaRtc({
		crt: params.fiscal.crt,
		municipioIbge: params.fiscal.codigomunicipioibge,
		uf: params.fiscal.uf,
		simples: params.fiscal,
		preco: params.preco,
		ncm: params.produto.ncm,
		cst: params.produto.cstibs,
		cClassTrib: params.produto.classtributariaibs,
		aliquotaIbs: numeroOuNuloRtc(params.produto.aliquotaiibs),
		aliquotaCbs: numeroOuNuloRtc(params.produto.aliquotacbs),
		descricao: params.produto.nome,
	});
}
