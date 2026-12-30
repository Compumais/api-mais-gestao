import type { Produto } from "@/services/produtos.service";

export type CampoVisualizacaoReformaTributaria = {
	id: string;
	rotulo: string;
	valor: string;
};

export type ProdutoReformaTributariaVisualizacao = Pick<
	Produto,
	| "cstibs"
	| "classtributariaibs"
	| "aliquotacbs"
	| "aliquotacbsnominal"
	| "aliquotibsuf"
	| "aliquotibsmun"
	| "aliquotaiibs"
	| "percentualreducaoibs"
	| "percentualreducaocbs"
	| "percentualdiferimentoibs"
	| "percentualdiferimentocbs"
	| "percentualcreditopresumidoibs"
	| "percentualcreditopresumidocbs"
>;

function textoCampo(valor?: string | null): string {
	const texto = valor?.trim();
	return texto ? texto : "-";
}

function aliquotaCbsCadastro(
	produto: ProdutoReformaTributariaVisualizacao,
): string | null {
	return produto.aliquotacbsnominal ?? produto.aliquotacbs ?? null;
}

function aliquotaIbsUfCadastro(
	produto: ProdutoReformaTributariaVisualizacao,
): string | null {
	return produto.aliquotibsuf ?? produto.aliquotaiibs ?? null;
}

export function montarCamposVisualizacaoReformaTributaria(
	produto: ProdutoReformaTributariaVisualizacao,
): CampoVisualizacaoReformaTributaria[] {
	return [
		{ id: "cstibs", rotulo: "CST IBS/CBS", valor: textoCampo(produto.cstibs) },
		{
			id: "classtributariaibs",
			rotulo: "Classificação tributária",
			valor: textoCampo(produto.classtributariaibs),
		},
		{
			id: "aliquotacbs",
			rotulo: "Alíquota CBS (%)",
			valor: textoCampo(aliquotaCbsCadastro(produto)),
		},
		{
			id: "percentualreducaocbs",
			rotulo: "% redução alíquota CBS",
			valor: textoCampo(produto.percentualreducaocbs),
		},
		{
			id: "aliquotibsuf",
			rotulo: "Alíquota IBS UF (%)",
			valor: textoCampo(aliquotaIbsUfCadastro(produto)),
		},
		{
			id: "aliquotibsmun",
			rotulo: "Alíquota IBS Municipal (%)",
			valor: textoCampo(produto.aliquotibsmun),
		},
		{
			id: "percentualreducaoibs",
			rotulo: "% redução alíquota IBS",
			valor: textoCampo(produto.percentualreducaoibs),
		},
		{
			id: "percentualdiferimentocbs",
			rotulo: "% diferimento CBS",
			valor: textoCampo(produto.percentualdiferimentocbs),
		},
		{
			id: "percentualdiferimentoibs",
			rotulo: "% diferimento IBS",
			valor: textoCampo(produto.percentualdiferimentoibs),
		},
		{
			id: "percentualcreditopresumidocbs",
			rotulo: "% crédito presumido CBS",
			valor: textoCampo(produto.percentualcreditopresumidocbs),
		},
		{
			id: "percentualcreditopresumidoibs",
			rotulo: "% crédito presumido IBS",
			valor: textoCampo(produto.percentualcreditopresumidoibs),
		},
	];
}
