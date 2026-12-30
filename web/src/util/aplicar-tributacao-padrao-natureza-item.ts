import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import { formatarCstProduto } from "@/util/cst-produto-util";
import { ehCsosn } from "@/util/mapear-produto-item-nfe";

export type CamposIbsCbsTributacao = {
	cstibs?: string | null;
	classtributariaibs?: string | null;
	aliquotaiibs?: string | number | null;
	aliquotacbs?: string | number | null;
	aliquotacbsnominal?: string | number | null;
	aliquotibsuf?: string | number | null;
	aliquotibsmun?: string | number | null;
	percentualreducaoibs?: string | number | null;
	percentualreducaocbs?: string | number | null;
	percentualdiferimentoibs?: string | number | null;
	percentualdiferimentocbs?: string | number | null;
	percentualcreditopresumidoibs?: string | number | null;
	percentualcreditopresumidocbs?: string | number | null;
};

export type NaturezaTributacaoPadraoItem = {
	id?: string;
	codigo?: string | null;
	situacaotributaria?: string | number | null;
	situacaotributariasn?: string | number | null;
	cstpis?: string | number | null;
	cstcofins?: string | number | null;
	cstipisaida?: string | number | null;
} & CamposIbsCbsTributacao;

function paraNumeroOpcional(
	valor: string | number | null | undefined,
): number | undefined {
	if (valor == null || valor === "") return undefined;
	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : undefined;
	}
	const texto = String(valor).trim();
	if (!texto) return undefined;
	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : undefined;
}

export function mapearIbsCbsParaItem(
	fonte: CamposIbsCbsTributacao,
	opcoes?: { priorizarNominal?: boolean },
): ItemNfe["ibsCbs"] | undefined {
	const cstDigitos = fonte.cstibs?.replace(/\D/g, "") ?? "";
	const classDigitos = fonte.classtributariaibs?.replace(/\D/g, "") ?? "";
	const cst = cstDigitos ? cstDigitos.padStart(3, "0").slice(-3) : "";
	const cClassTrib = classDigitos
		? classDigitos.padStart(6, "0").slice(-6)
		: "";

	if (!cst || !cClassTrib) {
		return undefined;
	}

	const priorizarNominal = opcoes?.priorizarNominal ?? true;
	const aliquotaIbsUf =
		paraNumeroOpcional(fonte.aliquotibsuf) ??
		paraNumeroOpcional(fonte.aliquotaiibs);
	const aliquotaIbsMun = paraNumeroOpcional(fonte.aliquotibsmun);
	const aliquotaIbs =
		aliquotaIbsUf != null
			? priorizarNominal
				? aliquotaIbsUf
				: Math.round((aliquotaIbsUf + (aliquotaIbsMun ?? 0)) * 10_000) / 10_000
			: paraNumeroOpcional(fonte.aliquotaiibs);
	const aliquotaCbs = priorizarNominal
		? (paraNumeroOpcional(fonte.aliquotacbsnominal) ??
			paraNumeroOpcional(fonte.aliquotacbs))
		: (paraNumeroOpcional(fonte.aliquotacbs) ??
			paraNumeroOpcional(fonte.aliquotacbsnominal));
	const pRedAliqIbs = paraNumeroOpcional(fonte.percentualreducaoibs);
	const pRedAliqCbs = paraNumeroOpcional(fonte.percentualreducaocbs);
	const pDifIbs = paraNumeroOpcional(fonte.percentualdiferimentoibs);
	const pDifCbs = paraNumeroOpcional(fonte.percentualdiferimentocbs);
	const pCredPresIbs = paraNumeroOpcional(fonte.percentualcreditopresumidoibs);
	const pCredPresCbs = paraNumeroOpcional(fonte.percentualcreditopresumidocbs);

	return {
		cst,
		cClassTrib,
		...(aliquotaIbs != null ? { aliquotaIbs } : {}),
		...(aliquotaCbs != null ? { aliquotaCbs } : {}),
		...(aliquotaIbsUf != null ? { aliquotaIbsUf } : {}),
		...(aliquotaIbsMun != null ? { aliquotaIbsMun } : {}),
		...(pRedAliqIbs != null || pRedAliqCbs != null
			? {
					gRed: {
						...(pRedAliqIbs != null
							? { pRedAliqIbsUf: pRedAliqIbs, pRedAliqIbsMun: pRedAliqIbs }
							: {}),
						...(pRedAliqCbs != null ? { pRedAliqCbs } : {}),
					},
				}
			: {}),
		...(pDifIbs != null || pDifCbs != null
			? {
					gDif: {
						...(pDifIbs != null
							? { pDifIbsUf: pDifIbs, pDifIbsMun: pDifIbs }
							: {}),
						...(pDifCbs != null ? { pDifCbs } : {}),
					},
				}
			: {}),
		...(pCredPresIbs != null || pCredPresCbs != null
			? {
					gCredPres: {
						...(pCredPresIbs != null ? { pCredPresIbs } : {}),
						...(pCredPresCbs != null ? { pCredPresCbs } : {}),
					},
				}
			: {}),
	};
}

function cstIcmsNatureza(
	valor: string | number | null | undefined,
): string | undefined {
	const formatado = formatarCstProduto(valor, 2);
	if (!formatado || ehCsosn(formatado)) return undefined;
	return formatado;
}

function csosnNatureza(
	valor: string | number | null | undefined,
): string | undefined {
	const formatado = formatarCstProduto(valor, 3);
	if (!formatado || !ehCsosn(formatado)) return undefined;
	return formatado;
}

function cstPisCofinsNatureza(
	valor: string | number | null | undefined,
): string | undefined {
	const formatado = formatarCstProduto(valor, 2);
	return formatado || undefined;
}

export function naturezaPorCodigoCfop(
	codigo: string | undefined,
	naturezas: NaturezaTributacaoPadraoItem[],
): NaturezaTributacaoPadraoItem | undefined {
	if (!codigo) return undefined;
	const digitos = codigo.replace(/\D/g, "");
	return naturezas.find(
		(natureza) => (natureza.codigo ?? "").replace(/\D/g, "") === digitos,
	);
}

/**
 * Precedência na inserção do item da NF web:
 * natureza com CST padrão preenchido prevalece sobre o produto.
 * Campo vazio mantém o CST já resolvido do produto/item.
 * Simples usa só CSOSN; regime normal usa só CST ICMS.
 */
export function aplicarTributacaoPadraoNaturezaNoItem(
	item: ItemNfe,
	natureza: NaturezaTributacaoPadraoItem | undefined,
	usaCsosn: boolean,
): ItemNfe {
	if (!natureza) return item;

	const resultado: ItemNfe = { ...item };

	if (natureza.id) {
		resultado.idcfop = natureza.id;
	}

	if (usaCsosn) {
		const csosn = csosnNatureza(natureza.situacaotributariasn);
		if (csosn) {
			resultado.csosn = csosn;
			resultado.cst = undefined;
		}
	} else {
		const cst = cstIcmsNatureza(natureza.situacaotributaria);
		if (cst) {
			resultado.cst = cst;
			resultado.csosn = undefined;
		}
	}

	const cstPis = cstPisCofinsNatureza(natureza.cstpis);
	if (cstPis) {
		resultado.cstPis = cstPis;
	}

	const cstCofins = cstPisCofinsNatureza(natureza.cstcofins);
	if (cstCofins) {
		resultado.cstCofins = cstCofins;
	}

	const cstIpi = formatarCstProduto(natureza.cstipisaida, 2);
	if (cstIpi) {
		resultado.cstIpi = cstIpi;
	}

	const ibsCbsNatureza = mapearIbsCbsParaItem(natureza, {
		priorizarNominal: false,
	});
	if (ibsCbsNatureza) {
		resultado.ibsCbs = ibsCbsNatureza;
	}

	return resultado;
}
