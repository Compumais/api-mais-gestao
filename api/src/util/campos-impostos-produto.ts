import { z } from "zod";
import {
	buscarCstIbsCbs,
	normalizarClassTribIbsCbs,
	normalizarCstIbsCbs,
	validarCstEClassificacaoIbsCbs,
} from "@/util/catalogo-ibs-cbs.js";
import { normalizarCstPisCofins } from "@/util/montar-grupo-pis-cofins-item-nfe.js";
import { aliquotasEfetivasParaEmissao } from "@/util/simular-valor-reforma-tributaria.js";

/**
 * Campos omitidos no JSON devem permanecer `undefined` (não gravar).
 * Só `null`/string vazia limpam o valor no banco.
 */
const campoCstIcmsOpcional = z
	.string()
	.max(3)
	.optional()
	.nullable()
	.transform((valor) => {
		if (valor === undefined) return undefined;
		const texto = valor?.trim();
		return texto ? texto : null;
	});

const campoTributacaoEcfOpcional = z
	.string()
	.max(7)
	.optional()
	.nullable()
	.transform((valor) => {
		if (valor === undefined) return undefined;
		const texto = valor?.trim();
		return texto ? texto : null;
	});

const campoCstPisCofinsOpcional = z
	.union([z.string(), z.number()])
	.optional()
	.nullable()
	.transform((valor) => {
		if (valor === undefined) return undefined;
		if (valor === null || valor === "") {
			return null;
		}
		return normalizarCstPisCofins(valor) ?? null;
	});

export function parseNumeroDecimal(
	valor: string | number | null | undefined,
): number | null {
	if (valor === null || valor === undefined || valor === "") {
		return null;
	}

	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : null;
	}

	const texto = String(valor).trim();
	if (!texto) {
		return null;
	}

	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number.parseFloat(normalizado);

	return Number.isFinite(numero) ? numero : null;
}

function campoPercentualOpcional(casas = 2, max = 999.99) {
	return z
		.union([z.string(), z.number()])
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			if (valor === null || valor === "") {
				return null;
			}

			const numero = parseNumeroDecimal(valor);

			if (numero === null || numero < 0 || numero > max) {
				return "__invalido__";
			}

			return numero.toFixed(casas);
		})
		.refine(
			(valor) => valor !== "__invalido__",
			"Percentual deve ser um número entre 0 e 999,99",
		)
		.transform((valor) => (valor === "__invalido__" ? null : valor));
}

export const camposAliquotaProdutoSchema = {
	aliquotaicmsinterna: campoPercentualOpcional(),
	aliquotaicmsdiferencialentrada: campoPercentualOpcional(),
	aliquotareducaoicmsnfcesat: campoPercentualOpcional(),
	aliquotafcpnf: campoPercentualOpcional(),
	ultimaaliquotaicmsst: campoPercentualOpcional(),
	ultimaaliquotafcpst: campoPercentualOpcional(),
	aliquotapis: campoPercentualOpcional(),
	aliquotacofins: campoPercentualOpcional(),
	aliquotapisentrada: campoPercentualOpcional(),
	aliquotaconfinsentrada: campoPercentualOpcional(),
	aliquotapisconfinsentradapreco: campoPercentualOpcional(),
	aliquotapisconfinssaidapreco: campoPercentualOpcional(),
	aliquotaiibs: campoPercentualOpcional(4),
	aliquotacbs: campoPercentualOpcional(4),
	percentualreducaoicms: campoPercentualOpcional(4),
	aliquotaibsuf: campoPercentualOpcional(4),
	percentualreducaoibsuf: campoPercentualOpcional(4),
	aliquotaefetivaibsuf: campoPercentualOpcional(4),
	aliquotaibsmun: campoPercentualOpcional(4),
	percentualreducaoibsmun: campoPercentualOpcional(4),
	aliquotaefetivaibsmun: campoPercentualOpcional(4),
	aliquotaefetivacbs: campoPercentualOpcional(4),
	aliquotais: campoPercentualOpcional(4),
	aliquotacbsnominal: campoPercentualOpcional(4),
	aliquotibsuf: campoPercentualOpcional(4),
	aliquotibsmun: campoPercentualOpcional(4),
	percentualreducaoibs: campoPercentualOpcional(4, 100),
	percentualreducaocbs: campoPercentualOpcional(4, 100),
	percentualdiferimentoibs: campoPercentualOpcional(4, 100),
	percentualdiferimentocbs: campoPercentualOpcional(4, 100),
	percentualcreditopresumidoibs: campoPercentualOpcional(4, 100),
	percentualcreditopresumidocbs: campoPercentualOpcional(4, 100),
};

const idOpcional = z
	.string()
	.optional()
	.nullable()
	.transform((valor) => {
		if (valor === undefined) return undefined;
		const texto = valor?.trim();
		return texto ? texto : null;
	});

export const camposImpostosProdutoSchema = {
	idcfopentrada: idOpcional,
	idcfopsaida: idOpcional,
	idcfopsaidanfce: idOpcional,
	idcest: idOpcional,
	idtaxauf: idOpcional,
	situacaotributariasnentrada: campoCstIcmsOpcional,
	situacaotributaria: campoCstIcmsOpcional,
	situacaotributariasn: campoCstIcmsOpcional,
	tributacaoespecial: campoTributacaoEcfOpcional,
	tributacaosn: campoCstIcmsOpcional,
	cstpisentrada: campoCstPisCofinsOpcional,
	cstcofinsentrada: campoCstPisCofinsOpcional,
	cstpis: campoCstPisCofinsOpcional,
	cstcofins: campoCstPisCofinsOpcional,
	cstipientrada: z
		.string()
		.max(3)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	cstipisaida: z
		.string()
		.max(3)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	cstibs: z
		.string()
		.max(3)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			if (valor === null || valor.trim() === "") return null;
			return normalizarCstIbsCbs(valor);
		}),
	classtributariaibs: z
		.string()
		.max(6)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			if (valor === null || valor.trim() === "") return null;
			return normalizarClassTribIbsCbs(valor);
		}),
	motivodesoneracaoicms: z
		.union([z.number().int(), z.string()])
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			if (valor === null || valor === "") return null;
			const num = typeof valor === "number" ? valor : Number.parseInt(valor.trim(), 10);
			return Number.isFinite(num) ? num : null;
		}),
	codigobeneficiofiscal: z
		.string()
		.max(12)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	codigobeneficiofiscalentrada: z
		.string()
		.max(12)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	naturezareceitapiscofins: z
		.string()
		.max(10)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	cstis: z
		.string()
		.max(3)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	classtributariais: z
		.string()
		.max(6)
		.optional()
		.nullable()
		.transform((valor) => {
			if (valor === undefined) return undefined;
			const texto = valor?.trim();
			return texto ? texto : null;
		}),
	percentualmva: campoPercentualOpcional(),
	...camposAliquotaProdutoSchema,
};

/** Valida consistência CST × cClassTrib no cadastro do produto. */
export function refinirCamposIbsCbsProduto(
	dados: {
		cstibs?: string | null | undefined;
		classtributariaibs?: string | null | undefined;
	},
	ctx: z.RefinementCtx,
): void {
	const cst = dados.cstibs;
	const classificacao = dados.classtributariaibs;

	if (
		(cst === undefined || cst === null) &&
		(classificacao === undefined || classificacao === null)
	) {
		return;
	}

	if (cst && !classificacao) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ["classtributariaibs"],
			message: "Informe a classificação tributária IBS/CBS para o CST escolhido",
		});
		return;
	}

	if (classificacao && !cst) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ["cstibs"],
			message: "Informe o CST IBS/CBS junto com a classificação tributária",
		});
		return;
	}

	if (cst && !buscarCstIbsCbs(cst)) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ["cstibs"],
			message: `CST IBS/CBS inválido: ${cst}`,
		});
		return;
	}

	if (cst && classificacao) {
		const validacao = validarCstEClassificacaoIbsCbs(cst, classificacao, "todos");
		if (!validacao.ok) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ["classtributariaibs"],
				message: validacao.message,
			});
		}
	}
}

const CHAVES_NUMERICAS_IMPOSTOS = new Set<string>([
	"percentualmva",
	...Object.keys(camposAliquotaProdutoSchema),
]);

/** Evita `invalid input syntax for type numeric: ""` no insert/update. */
export function normalizarValorNumericoGravacao(
	valor: unknown,
): string | number | null | undefined {
	if (valor === undefined) return undefined;
	if (valor === null) return null;
	if (typeof valor === "string" && valor.trim() === "") return null;
	return valor as string | number;
}

export type CamposImpostosProduto = {
	idcfopentrada?: string | null | undefined;
	idcfopsaida?: string | null | undefined;
	idcfopsaidanfce?: string | null | undefined;
	idcest?: string | null | undefined;
	idtaxauf?: string | null | undefined;
	situacaotributariasnentrada?: string | null | undefined;
	situacaotributaria?: string | null | undefined;
	situacaotributariasn?: string | null | undefined;
	tributacaoespecial?: string | null | undefined;
	tributacaosn?: string | null | undefined;
	cstpisentrada?: string | null | undefined;
	cstcofinsentrada?: string | null | undefined;
	cstpis?: string | null | undefined;
	cstcofins?: string | null | undefined;
	cstipientrada?: string | null | undefined;
	cstipisaida?: string | null | undefined;
	cstibs?: string | null | undefined;
	classtributariaibs?: string | null | undefined;
	cfopvendaecf?: number | null | undefined;
	percentualmva?: string | null | undefined;
	aliquotaicmsinterna?: string | null | undefined;
	aliquotaicmsdiferencialentrada?: string | null | undefined;
	aliquotareducaoicmsnfcesat?: string | null | undefined;
	aliquotafcpnf?: string | null | undefined;
	ultimaaliquotaicmsst?: string | null | undefined;
	ultimaaliquotafcpst?: string | null | undefined;
	aliquotapis?: string | null | undefined;
	aliquotacofins?: string | null | undefined;
	aliquotapisentrada?: string | null | undefined;
	aliquotaconfinsentrada?: string | null | undefined;
	aliquotapisconfinsentradapreco?: string | null | undefined;
	aliquotapisconfinssaidapreco?: string | null | undefined;
	aliquotaiibs?: string | null | undefined;
	aliquotacbs?: string | null | undefined;
	percentualreducaoicms?: string | null | undefined;
	motivodesoneracaoicms?: number | null | undefined;
	codigobeneficiofiscal?: string | null | undefined;
	codigobeneficiofiscalentrada?: string | null | undefined;
	naturezareceitapiscofins?: string | null | undefined;
	aliquotaibsuf?: string | null | undefined;
	percentualreducaoibsuf?: string | null | undefined;
	aliquotaefetivaibsuf?: string | null | undefined;
	aliquotaibsmun?: string | null | undefined;
	percentualreducaoibsmun?: string | null | undefined;
	aliquotaefetivaibsmun?: string | null | undefined;
	aliquotaefetivacbs?: string | null | undefined;
	cstis?: string | null | undefined;
	classtributariais?: string | null | undefined;
	aliquotais?: string | null | undefined;
	aliquotacbsnominal?: string | null | undefined;
	aliquotibsuf?: string | null | undefined;
	aliquotibsmun?: string | null | undefined;
	percentualreducaoibs?: string | null | undefined;
	percentualreducaocbs?: string | null | undefined;
	percentualdiferimentoibs?: string | null | undefined;
	percentualdiferimentocbs?: string | null | undefined;
	percentualcreditopresumidoibs?: string | null | undefined;
	percentualcreditopresumidocbs?: string | null | undefined;
};

export function montarCamposImpostosProduto(
	dados: CamposImpostosProduto,
): CamposImpostosProduto {
	const chaves = Object.keys(
		camposImpostosProdutoSchema,
	) as (keyof CamposImpostosProduto)[];

	const resultado: CamposImpostosProduto = {};

	for (const chave of chaves) {
		if (!(chave in dados) || dados[chave] === undefined) {
			continue;
		}
		let valor: unknown = dados[chave] ?? null;
		if (CHAVES_NUMERICAS_IMPOSTOS.has(chave)) {
			valor = normalizarValorNumericoGravacao(valor);
		}
		(resultado as Record<string, unknown>)[chave] = valor;
	}

	if ("cfopvendaecf" in dados && dados.cfopvendaecf !== undefined) {
		resultado.cfopvendaecf = dados.cfopvendaecf ?? null;
	}

	return aplicarAliquotasEfetivasReforma(resultado);
}

const CHAVES_REFORMA_NOMINAL = [
	"aliquotacbsnominal",
	"aliquotibsuf",
	"aliquotibsmun",
	"percentualreducaoibs",
	"percentualreducaocbs",
] as const;

function numeroCampoReforma(valor: string | null | undefined): number {
	return parseNumeroDecimal(valor) ?? 0;
}

function campoReformaInformado(
	campos: CamposImpostosProduto,
): boolean {
	return CHAVES_REFORMA_NOMINAL.some(
		(chave) => campos[chave] !== undefined,
	);
}

/**
 * A emissão continua lendo `aliquotaiibs`/`aliquotacbs` como alíquotas efetivas.
 * Quando o cadastro informa as nominais da reforma, grava o efetivo nesses campos.
 */
export function aplicarAliquotasEfetivasReforma(
	campos: CamposImpostosProduto,
): CamposImpostosProduto {
	if (!campoReformaInformado(campos)) {
		return campos;
	}

	const nominalCbsInformado =
		campos.aliquotacbsnominal !== undefined
			? campos.aliquotacbsnominal
			: campos.aliquotacbs;
	const ibsUfInformado = campos.aliquotibsuf;
	const ibsMunInformado = campos.aliquotibsmun;
	const todosVazios =
		(nominalCbsInformado == null || nominalCbsInformado === "") &&
		(ibsUfInformado == null || ibsUfInformado === "") &&
		(ibsMunInformado == null || ibsMunInformado === "");

	if (todosVazios) {
		return {
			...campos,
			aliquotacbsnominal: campos.aliquotacbsnominal ?? null,
			aliquotacbs:
				campos.aliquotacbs !== undefined ? campos.aliquotacbs : null,
			aliquotaiibs:
				campos.aliquotaiibs !== undefined ? campos.aliquotaiibs : null,
		};
	}

	const efetivas = aliquotasEfetivasParaEmissao({
		aliquotaCbs: numeroCampoReforma(nominalCbsInformado),
		aliquotaIbsUf: numeroCampoReforma(ibsUfInformado),
		aliquotaIbsMun: numeroCampoReforma(ibsMunInformado),
		percentualReducaoCbs: numeroCampoReforma(campos.percentualreducaocbs),
		percentualReducaoIbs: numeroCampoReforma(campos.percentualreducaoibs),
	});

	return {
		...campos,
		aliquotacbsnominal:
			nominalCbsInformado == null || nominalCbsInformado === ""
				? null
				: numeroCampoReforma(nominalCbsInformado).toFixed(4),
		aliquotacbs: efetivas.aliquotacbs,
		aliquotaiibs: efetivas.aliquotaiibs,
	};
}
