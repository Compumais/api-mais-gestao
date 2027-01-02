export type CupomIbsCbs = {
	base: number;
	valorIbs: number;
	valorCbs: number;
};

function extrairTag(xml: string, tag: string): string | null {
	const regex = new RegExp(
		`<(?:[\\w.]+:)?${tag}(?:\\s[^>]*)?>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</(?:[\\w.]+:)?${tag}>`,
		"i",
	);
	const valor = xml.match(regex)?.[1]?.trim();
	return valor || null;
}

function numero(valor: string | null): number {
	if (!valor) return 0;
	const n = Number.parseFloat(valor.replace(",", "."));
	return Number.isFinite(n) ? n : 0;
}

/** Lê IBSCBSTot do XML autorizado. Sem o grupo, não inventa zero. */
export function extrairIbsCbsXmlNfce(
	xml: string | null | undefined,
): CupomIbsCbs | undefined {
	if (!xml?.trim()) return undefined;
	const bloco = extrairTag(xml, "IBSCBSTot");
	if (!bloco) return undefined;
	const base = numero(extrairTag(bloco, "vBCIBSCBS"));
	const blocoIbs = extrairTag(bloco, "gIBS");
	const blocoCbs = extrairTag(bloco, "gCBS");
	const valorIbs = blocoIbs ? numero(extrairTag(blocoIbs, "vIBS")) : 0;
	const valorCbs = blocoCbs ? numero(extrairTag(blocoCbs, "vCBS")) : 0;
	if (base <= 0 && valorIbs <= 0 && valorCbs <= 0) return undefined;
	return { base, valorIbs, valorCbs };
}

export function resolverTributosCupomNfce(nfce: {
	ibsCbs?: CupomIbsCbs;
	vTotTrib?: number;
	xml?: string;
	destacarIbsCbs?: boolean;
} | undefined): {
	ibsCbs?: CupomIbsCbs;
	vTotTrib?: number;
} {
	if (!nfce || nfce.destacarIbsCbs === false) return {};
	const ibsCbs = nfce.ibsCbs ?? extrairIbsCbsXmlNfce(nfce.xml);
	const soma =
		ibsCbs != null
			? Number((ibsCbs.valorIbs + ibsCbs.valorCbs).toFixed(2))
			: undefined;
	const vTotTrib =
		nfce.vTotTrib != null && Number.isFinite(nfce.vTotTrib) && nfce.vTotTrib > 0
			? nfce.vTotTrib
			: soma && soma > 0
				? soma
				: nfce.vTotTrib;
	return {
		...(ibsCbs ? { ibsCbs } : {}),
		...(vTotTrib != null && Number.isFinite(vTotTrib) ? { vTotTrib } : {}),
	};
}
