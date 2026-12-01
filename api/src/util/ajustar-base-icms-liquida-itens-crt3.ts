import {
	type LinhaDistribuicaoComercialNfe,
	round2,
} from "@/util/calcular-icms-st-item-emissao-nfe.js";

export type ItemBaseIcmsAjustavelNfe = {
	cst?: string | null;
	baseIcms?: number | null;
	valorIcms?: number | null;
	aliquotaIcms?: number | null;
	pRedBC?: number | null;
	percentualReducaoBc?: number | null;
	percentualReducaoBcIcms?: number | null;
};

function fatorReducaoBcIcms(item: ItemBaseIcmsAjustavelNfe): number {
	const reducao =
		item.pRedBC ?? item.percentualReducaoBc ?? item.percentualReducaoBcIcms;
	if (reducao == null || !Number.isFinite(reducao)) return 1;
	if (reducao <= 0 || reducao >= 100) return 1;
	return 1 - reducao / 100;
}

/**
 * CRT 3: quando o item chega com `baseIcms` calculada sobre o valor bruto
 * (vProd) e há desconto/frete/seguro/outras despesas rateados, recalcula a base
 * sobre a base líquida preservando a redução de base (pRedBC).
 */
export function ajustarBaseIcmsLiquidaItensCrt3<
	T extends ItemBaseIcmsAjustavelNfe,
>(
	crt: number,
	itens: T[],
	linhasComerciais: LinhaDistribuicaoComercialNfe[],
): T[] {
	if (Number(crt) !== 3) return itens;
	return itens.map((item, index) => {
		const linha = linhasComerciais[index];
		const cstDigitos = (item.cst ?? "").replace(/\D/g, "").slice(-2);
		const semIcmsProprio = ["40", "41", "50", "60"].includes(cstDigitos);
		if (!linha || semIcmsProprio || item.baseIcms == null) {
			return item;
		}
		const fator = fatorReducaoBcIcms(item);
		const baseBrutaEsperada = [linha.bruto, round2(linha.bruto * fator)];
		const ehBaseBruta = baseBrutaEsperada.some(
			(esperada) => Math.abs((item.baseIcms ?? 0) - esperada) <= 0.01,
		);
		const mudouBase = Math.abs(linha.baseLiquida - linha.bruto) > 0.001;
		if (!ehBaseBruta || !mudouBase) {
			return item;
		}
		const baseIcms = round2(linha.baseLiquida * fator);
		const valorIcms =
			item.valorIcms == null &&
			item.aliquotaIcms != null &&
			item.aliquotaIcms > 0
				? round2((baseIcms * item.aliquotaIcms) / 100)
				: item.valorIcms;
		return {
			...item,
			baseIcms,
			...(valorIcms != null ? { valorIcms } : {}),
		};
	});
}
