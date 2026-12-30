import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import { formatarCstProduto } from "@/util/cst-produto-util";
import { ehCsosn } from "@/util/mapear-produto-item-nfe";

export type NaturezaTributacaoPadraoItem = {
	id?: string;
	codigo?: string | null;
	situacaotributaria?: string | number | null;
	situacaotributariasn?: string | number | null;
	cstpis?: string | number | null;
	cstcofins?: string | number | null;
	cstipisaida?: string | number | null;
};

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

	return resultado;
}
