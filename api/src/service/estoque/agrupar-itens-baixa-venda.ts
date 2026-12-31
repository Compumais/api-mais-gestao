export type ItemBaixaAgrupavel = {
	idproduto: string;
	quantidade: string;
	precounitario: string;
	nomeproduto?: string;
};

export type ItemBaixaAgrupado = {
	idproduto: string;
	quantidade: number;
	valorTotal: number;
	nomeproduto?: string;
};

function parseDecimal(valor: string | null | undefined): number {
	if (!valor) return 0;
	const n = Number.parseFloat(String(valor).replace(",", "."));
	return Number.isFinite(n) ? n : 0;
}

/**
 * Agrupa itens repetidos do mesmo produto somando quantidades e valores
 * para evitar conflito de idempotência/produção na baixa de estoque da venda.
 */
export function agruparItensBaixaPorProduto(
	itens: ItemBaixaAgrupavel[],
): ItemBaixaAgrupado[] {
	const mapa = new Map<string, ItemBaixaAgrupado>();

	for (const item of itens) {
		const qty = parseDecimal(item.quantidade);
		if (qty <= 0) continue;

		const preco = parseDecimal(item.precounitario);
		const total = qty * preco;
		const existente = mapa.get(item.idproduto);

		if (existente) {
			existente.quantidade += qty;
			existente.valorTotal += total;
		} else {
			mapa.set(item.idproduto, {
				idproduto: item.idproduto,
				quantidade: qty,
				valorTotal: total,
				...(item.nomeproduto ? { nomeproduto: item.nomeproduto } : {}),
			});
		}
	}

	return Array.from(mapa.values());
}
