import type { ClassificacaoIbsCbs } from "@/services/ibscbs.service";

export const CAMPOS_REFORMA_TRIBUTARIA = [
	"aliquotacbs",
	"aliquotibsuf",
	"aliquotibsmun",
	"percentualreducaoibs",
	"percentualreducaocbs",
	"percentualdiferimentoibs",
	"percentualdiferimentocbs",
	"percentualcreditopresumidoibs",
	"percentualcreditopresumidocbs",
] as const;

export type CampoReformaTributaria = (typeof CAMPOS_REFORMA_TRIBUTARIA)[number];

export function camposReformaVazios(): Record<CampoReformaTributaria, null> {
	return {
		aliquotacbs: null,
		aliquotibsuf: null,
		aliquotibsmun: null,
		percentualreducaoibs: null,
		percentualreducaocbs: null,
		percentualdiferimentoibs: null,
		percentualdiferimentocbs: null,
		percentualcreditopresumidoibs: null,
		percentualcreditopresumidocbs: null,
	};
}

export function preencherReformaDaClassificacao(
	classificacao: ClassificacaoIbsCbs,
): Record<CampoReformaTributaria, string> {
	return {
		aliquotacbs: classificacao.aliquotacbsnominal,
		aliquotibsuf: classificacao.aliquotibsufnominal,
		aliquotibsmun: classificacao.aliquotibsmunnominal,
		percentualreducaoibs: String(classificacao.percentualreducaoibs ?? 0),
		percentualreducaocbs: String(classificacao.percentualreducaocbs ?? 0),
		percentualdiferimentoibs: "0",
		percentualdiferimentocbs: "0",
		percentualcreditopresumidoibs: "0",
		percentualcreditopresumidocbs: "0",
	};
}

export function mapearAliquotaCbsFormulario(produto: {
	aliquotacbsnominal?: string | null;
	aliquotacbs?: string | null;
}): string | null {
	return produto.aliquotacbsnominal ?? produto.aliquotacbs ?? null;
}

export function mapearAliquotaIbsUfFormulario(produto: {
	aliquotibsuf?: string | null;
	aliquotaiibs?: string | null;
}): string | null {
	return produto.aliquotibsuf ?? produto.aliquotaiibs ?? null;
}
