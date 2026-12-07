const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

/**
 * Resolve caminhos relativos de imagens do CMS (`/ajuda-posts/imagens/...`)
 * para a URL completa da API, preservando URLs absolutas e data URLs legadas.
 */
export function resolverUrlImagemAjuda(src: string): string {
	if (!src) return src;
	if (src.startsWith("/ajuda-posts/imagens/") && apiUrl) {
		return `${apiUrl}${src}`;
	}
	return src;
}
