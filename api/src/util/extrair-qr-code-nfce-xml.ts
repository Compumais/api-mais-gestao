export type QrCodeNfceXml = {
	qrCode: string | null;
	urlChave: string | null;
};

function extrairConteudoTag(xml: string, tag: string): string | null {
	const regex = new RegExp(
		`<(?:[\\w.]+:)?${tag}(?:\\s[^>]*)?>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</(?:[\\w.]+:)?${tag}>`,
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

export type ItemIbsCbsXmlNfce = {
	nItem: number;
	cstibs?: string;
	classtributariaibs?: string;
	baseibscbs?: string;
	valoribsuf?: string;
	valoribsmun?: string;
	valoribs?: string;
	valorcbs?: string;
	vTotTrib?: string;
};

export type TributosNfceXml = {
	vTotTrib: number | null;
	ibsCbs?: TotaisIbsCbsCupomNfce;
	itens: ItemIbsCbsXmlNfce[];
};

function formatarDecimalXml(valor: number): string {
	return valor.toFixed(2);
}

export function extrairVTotTribNfceXml(
	xml: string | null | undefined,
): number | null {
	if (!xml?.trim()) return null;
	const icmsTot = extrairConteudoTag(xml, "ICMSTot");
	if (!icmsTot) return null;
	const bruto = extrairConteudoTag(icmsTot, "vTotTrib");
	if (bruto == null) return null;
	return parseNumeroTagXml(bruto);
}

export function extrairItensIbsCbsNfceXml(
	xml: string | null | undefined,
): ItemIbsCbsXmlNfce[] {
	if (!xml?.trim()) return [];
	const itens: ItemIbsCbsXmlNfce[] = [];
	const re = /<det\b([^>]*)>([\s\S]*?)<\/det>/gi;
	let indice = 0;
	for (const match of xml.matchAll(re)) {
		indice += 1;
		const attrs = match[1] ?? "";
		const det = match[2] ?? "";
		const nItemAttr = attrs.match(/nItem\s*=\s*["']?(\d+)/i)?.[1];
		const imposto = extrairConteudoTag(det, "imposto") ?? det;
		const ibsCbs = extrairConteudoTag(imposto, "IBSCBS");
		const grupo = ibsCbs ? extrairConteudoTag(ibsCbs, "gIBSCBS") : null;
		const grupoUf = grupo ? extrairConteudoTag(grupo, "gIBSUF") : null;
		const grupoMun = grupo ? extrairConteudoTag(grupo, "gIBSMun") : null;
		const grupoCbs = grupo ? extrairConteudoTag(grupo, "gCBS") : null;
		const vTotTrib = extrairConteudoTag(imposto, "vTotTrib");
		itens.push({
			nItem: nItemAttr ? Number(nItemAttr) : indice,
			...(ibsCbs
				? {
						...(extrairConteudoTag(ibsCbs, "CST")
							? { cstibs: extrairConteudoTag(ibsCbs, "CST") ?? undefined }
							: {}),
						...(extrairConteudoTag(ibsCbs, "cClassTrib")
							? {
									classtributariaibs:
										extrairConteudoTag(ibsCbs, "cClassTrib") ?? undefined,
								}
							: {}),
					}
				: {}),
			...(grupo && extrairConteudoTag(grupo, "vBC")
				? { baseibscbs: extrairConteudoTag(grupo, "vBC") ?? undefined }
				: {}),
			...(grupoUf && extrairConteudoTag(grupoUf, "vIBSUF")
				? { valoribsuf: extrairConteudoTag(grupoUf, "vIBSUF") ?? undefined }
				: {}),
			...(grupoMun && extrairConteudoTag(grupoMun, "vIBSMun")
				? { valoribsmun: extrairConteudoTag(grupoMun, "vIBSMun") ?? undefined }
				: {}),
			...(grupo && extrairConteudoTag(grupo, "vIBS")
				? { valoribs: extrairConteudoTag(grupo, "vIBS") ?? undefined }
				: {}),
			...(grupoCbs && extrairConteudoTag(grupoCbs, "vCBS")
				? { valorcbs: extrairConteudoTag(grupoCbs, "vCBS") ?? undefined }
				: {}),
			...(vTotTrib ? { vTotTrib } : {}),
		});
	}
	return itens;
}

export function extrairTributosNfceXml(
	xml: string | null | undefined,
): TributosNfceXml {
	const ibsCbs = extrairTotaisIbsCbsNfceXml(xml);
	const vTotTribXml = extrairVTotTribNfceXml(xml);
	const ibsCbsTotal = ibsCbs
		? Number((ibsCbs.valorIbs + ibsCbs.valorCbs).toFixed(2))
		: 0;
	return {
		vTotTrib:
			vTotTribXml != null && vTotTribXml > 0
				? vTotTribXml
				: ibsCbsTotal > 0
					? ibsCbsTotal
					: vTotTribXml,
		...(ibsCbs ? { ibsCbs } : {}),
		itens: extrairItensIbsCbsNfceXml(xml),
	};
}

export function formatarTotaisIbsCbsParaBanco(
	totais: TotaisIbsCbsCupomNfce | undefined,
): {
	baseibscbs: string | null;
	valoribs: string | null;
	valorcbs: string | null;
} {
	if (!totais) {
		return { baseibscbs: null, valoribs: null, valorcbs: null };
	}
	return {
		baseibscbs: formatarDecimalXml(totais.base),
		valoribs: formatarDecimalXml(totais.valorIbs),
		valorcbs: formatarDecimalXml(totais.valorCbs),
	};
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
