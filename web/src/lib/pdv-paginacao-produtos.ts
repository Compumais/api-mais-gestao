export const PDV_PRODUTOS_POR_PAGINA = 24;

export type PaginacaoProdutosPdv = {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

export function paginaProdutosPdvValida(
	page: number,
	totalPages: number,
): number {
	const paginas = Math.max(1, totalPages);
	if (!Number.isFinite(page) || page < 1) return 1;
	return Math.min(Math.trunc(page), paginas);
}

export function podeIrPaginaAnterior(page: number): boolean {
	return page > 1;
}

export function podeIrProximaPagina(page: number, totalPages: number): boolean {
	return totalPages > 0 && page < totalPages;
}

export function rotuloPaginacaoProdutosPdv(
	paginacao: PaginacaoProdutosPdv,
): string {
	const pagina = paginaProdutosPdvValida(paginacao.page, paginacao.totalPages);
	const totalPaginas = Math.max(paginacao.totalPages, paginacao.total > 0 ? 1 : 0);
	return `Página ${pagina} de ${totalPaginas} (${paginacao.total} registros)`;
}
