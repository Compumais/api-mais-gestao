import { normalizarCodigoBarras } from "@/util/texto-util.js";

const PALAVRAS_IGNORADAS = new Set([
	"mais",
	"de",
	"da",
	"do",
	"das",
	"dos",
	"com",
	"para",
	"sem",
	"por",
	"kg",
	"un",
	"und",
	"pct",
	"cx",
	"lt",
	"ml",
]);

export function extrairTermosBuscaProduto(texto: string): string[] {
	const tokens = texto
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((token) => token.length >= 3 && !PALAVRAS_IGNORADAS.has(token));

	return [...new Set(tokens)];
}

export function nomesClaramenteDiferentes(
	nomeXml?: string | null,
	nomeProduto?: string | null,
): boolean {
	const termosXml = extrairTermosBuscaProduto(nomeXml ?? "");
	const termosProduto = extrairTermosBuscaProduto(nomeProduto ?? "");

	if (termosXml.length === 0 || termosProduto.length === 0) {
		return false;
	}

	const produto = new Set(termosProduto);
	return termosXml.every((termo) => !produto.has(termo));
}

export function ncmDivergente(
	ncmXml?: string | null,
	ncmProduto?: string | null,
): boolean {
	const xml = (ncmXml ?? "").replace(/\D/g, "");
	const produto = (ncmProduto ?? "").replace(/\D/g, "");
	if (xml.length < 4 || produto.length < 4) {
		return false;
	}
	return xml !== produto;
}

export function eansEquivalentes(
	eanA?: string | number | null,
	eanB?: string | number | null,
): boolean {
	const a = normalizarCodigoBarras(eanA);
	const b = normalizarCodigoBarras(eanB);
	if (!a || !b) {
		return false;
	}
	if (a === b) {
		return true;
	}

	const canonicoA = a.replace(/^0+/, "") || "0";
	const canonicoB = b.replace(/^0+/, "") || "0";
	if (canonicoA === canonicoB) {
		return true;
	}

	const [menor, maior] = a.length <= b.length ? [a, b] : [b, a];
	if (menor.length === 13 && maior.length === 14) {
		return maior.endsWith(menor) || maior.slice(1) === menor;
	}

	return false;
}

export function candidatosEanEquivalentes(ean?: string | null): string[] {
	const normalizado = normalizarCodigoBarras(ean);
	if (!normalizado) {
		return [];
	}

	const candidatos = new Set<string>([normalizado]);
	const semZeros = normalizado.replace(/^0+/, "") || "0";
	candidatos.add(semZeros);

	if (normalizado.length === 13) {
		candidatos.add(`0${normalizado}`);
	}

	if (normalizado.length === 14) {
		candidatos.add(normalizado.slice(1));
		if (normalizado.startsWith("0")) {
			candidatos.add(normalizado.slice(1));
		}
	}

	if (semZeros.length === 13) {
		candidatos.add(`0${semZeros}`);
	}

	return [...candidatos];
}

export function eanDivergente(
	eanXml?: string | null,
	eanProduto?: string | number | null,
): boolean {
	const xml = normalizarCodigoBarras(eanXml);
	const produto = normalizarCodigoBarras(eanProduto);
	if (!xml || !produto) {
		return false;
	}
	return !eansEquivalentes(xml, produto);
}

export function vinculoAutomaticoIncoerente({
	nomeXml,
	nomeProduto,
	eanXml,
	eanProduto,
	ncmXml,
	ncmProduto,
}: {
	nomeXml?: string | null;
	nomeProduto?: string | null;
	eanXml?: string | null;
	eanProduto?: string | number | null;
	ncmXml?: string | null;
	ncmProduto?: string | null;
}): boolean {
	return (
		nomesClaramenteDiferentes(nomeXml, nomeProduto) ||
		eanDivergente(eanXml, eanProduto) ||
		ncmDivergente(ncmXml, ncmProduto)
	);
}
