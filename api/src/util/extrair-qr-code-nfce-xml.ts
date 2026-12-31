export type QrCodeNfceXml = {
	qrCode: string | null;
	urlChave: string | null;
};

function extrairConteudoTag(xml: string, tag: string): string | null {
	const regex = new RegExp(
		`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`,
		"i",
	);
	const match = xml.match(regex);
	if (!match?.[1]) return null;

	return match[1].trim() || null;
}

export type TotaisIbsCbsCupomNfce = {
	base: number;
	valorIbs: number;
	valorCbs: number;
};

function parseNumeroTagXml(valor: string | null): number {
	if (!valor) return 0;
	const numero = Number.parseFloat(valor.replace(",", "."));
	return Number.isFinite(numero) ? numero : 0;
}

export function extrairTotaisIbsCbsNfceXml(
	xml: string | null | undefined,
): TotaisIbsCbsCupomNfce | undefined {
	if (!xml?.trim()) return undefined;

	const blocoTot = extrairConteudoTag(xml, "IBSCBSTot");
	if (!blocoTot) return undefined;

	const base = parseNumeroTagXml(extrairConteudoTag(blocoTot, "vBCIBSCBS"));
	const blocoIbs = extrairConteudoTag(blocoTot, "gIBS");
	const blocoCbs = extrairConteudoTag(blocoTot, "gCBS");

	const valorIbs = blocoIbs
		? parseNumeroTagXml(extrairConteudoTag(blocoIbs, "vIBS"))
		: 0;
	const valorCbs = blocoCbs
		? parseNumeroTagXml(extrairConteudoTag(blocoCbs, "vCBS"))
		: 0;

	if (base <= 0 && valorIbs <= 0 && valorCbs <= 0) {
		return undefined;
	}

	return { base, valorIbs, valorCbs };
}

export function extrairQrCodeNfceXml(xml: string | null | undefined): QrCodeNfceXml {
	if (!xml?.trim()) {
		return { qrCode: null, urlChave: null };
	}

	const qrCode = extrairConteudoTag(xml, "qrCode");
	const urlChave = extrairConteudoTag(xml, "urlChave");

	return {
		qrCode,
		urlChave: urlChave ?? (qrCode ? qrCode.split("?")[0] ?? null : null),
	};
}
