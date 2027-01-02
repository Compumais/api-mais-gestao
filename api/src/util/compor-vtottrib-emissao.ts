import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";

function arredondar2(valor: number): number {
	return Math.round(valor * 100) / 100;
}

function paraNumero(valor: number | null | undefined): number {
	if (valor == null || !Number.isFinite(valor) || valor <= 0) return 0;
	return valor;
}

/**
 * Compõe o vTotTrib da Lei 12.741/2012.
 * A tabela IBPT local só tem alíquota nacional/importado/estadual/municipal,
 * sem colunas de IBS/CBS. Por isso o total aproximado soma IBPT + IBS + CBS
 * quando o IBPT existe, e usa só IBS+CBS quando não há IBPT cadastrado.
 */
export function comporValorTributosAproximados(params: {
	valorIbpt?: number | null;
	valorIbs?: number | null;
	valorCbs?: number | null;
}): number {
	return arredondar2(
		paraNumero(params.valorIbpt) +
			paraNumero(params.valorIbs) +
			paraNumero(params.valorCbs),
	);
}

export function valoresIbsCbsDoItem(item: ItemPayloadNfe): {
	valorIbs: number;
	valorCbs: number;
} {
	const oficiais = item.ibsCbs?.valoresOficiais;
	return {
		valorIbs: paraNumero(oficiais?.vIBS),
		valorCbs: paraNumero(oficiais?.vCBS),
	};
}

export function aplicarVTotTribNosItens<T extends ItemPayloadNfe>(
	itens: T[],
): T[] {
	return itens.map((item) => {
		const { valorIbs, valorCbs } = valoresIbsCbsDoItem(item);
		const total = comporValorTributosAproximados({
			valorIbpt: item.valorTributosAproximados,
			valorIbs,
			valorCbs,
		});
		if (total <= 0) return item;
		return { ...item, valorTributosAproximados: total };
	});
}
