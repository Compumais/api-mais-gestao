export const PDV_PRODUTOS_POR_PAGINA = 24;

export type PaginacaoProdutosPdv = {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

export type PaginaProdutosPdv<T> = {
	produtos: T[];
	paginacao: PaginacaoProdutosPdv;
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
	const totalPaginas = Math.max(
		paginacao.totalPages,
		paginacao.total > 0 ? 1 : 0,
	);
	return `Página ${pagina} de ${totalPaginas} (${paginacao.total} registros)`;
}

export function paginarListaLocal<T>(
	itens: T[],
	page: number,
	limit = PDV_PRODUTOS_POR_PAGINA,
): PaginaProdutosPdv<T> {
	const tamanho = Math.max(1, Math.trunc(limit) || PDV_PRODUTOS_POR_PAGINA);
	const total = itens.length;
	const totalPages = total > 0 ? Math.ceil(total / tamanho) : 0;
	const pagina = paginaProdutosPdvValida(page, totalPages || 1);
	const inicio = (pagina - 1) * tamanho;
	return {
		produtos: itens.slice(inicio, inicio + tamanho),
		paginacao: {
			page: pagina,
			limit: tamanho,
			total,
			totalPages,
		},
	};
}

export function paginaAposBuscaOuFiltro(): number {
	return 1;
}
