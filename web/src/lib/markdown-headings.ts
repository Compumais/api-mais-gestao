export type MarkdownHeading = {
	id: string;
	text: string;
	level: 1 | 2 | 3 | 4;
};

/**
 * Converte o texto de um título Markdown em um slug seguro para atributo `id`.
 */
export function slugifyHeading(texto: string): string {
	const base = texto
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, "")
		.trim()
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-");

	return base || "secao";
}

/**
 * Remove marcações inline comuns do Markdown para exibir texto limpo no sumário.
 */
function limparTextoHeading(texto: string): string {
	return texto
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/`([^`]+)`/g, "$1")
		.replace(/(\*\*|__)(.*?)\1/g, "$2")
		.replace(/(\*|_)(.*?)\1/g, "$2")
		.replace(/<\/?[^>]+>/g, "")
		.replace(/\s+#+\s*$/, "")
		.trim();
}

export function criarGeradorIdHeading() {
	const contagem = new Map<string, number>();

	return (texto: string): string => {
		const base = slugifyHeading(texto);
		const atual = contagem.get(base) ?? 0;
		contagem.set(base, atual + 1);
		return atual === 0 ? base : `${base}-${atual + 1}`;
	};
}

/**
 * Extrai todos os headings ATX (`#`, `##`, `###`, `####`) de um documento Markdown,
 * ignorando blocos cercados por ``` ou ~~~.
 */
export function extrairHeadingsMarkdown(markdown: string): MarkdownHeading[] {
	if (!markdown) return [];

	const linhas = markdown.split(/\r?\n/);
	const headings: MarkdownHeading[] = [];
	const gerarId = criarGeradorIdHeading();
	let emBlocoCodigo = false;
	let cercaAtual = "";

	for (const linha of linhas) {
		const matchCerca = linha.match(/^\s*(`{3,}|~{3,})/);
		if (matchCerca) {
			const marcador = matchCerca[1][0];
			if (!emBlocoCodigo) {
				emBlocoCodigo = true;
				cercaAtual = marcador;
			} else if (marcador === cercaAtual) {
				emBlocoCodigo = false;
				cercaAtual = "";
			}
			continue;
		}

		if (emBlocoCodigo) continue;

		const matchHeading = linha.match(/^\s{0,3}(#{1,4})\s+(.+?)\s*$/);
		if (!matchHeading) continue;

		const level = matchHeading[1].length as 1 | 2 | 3 | 4;
		const text = limparTextoHeading(matchHeading[2]);
		if (!text) continue;

		headings.push({
			id: gerarId(text),
			text,
			level,
		});
	}

	return headings;
}
