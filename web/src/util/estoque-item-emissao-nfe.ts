/**
 * Saldo exibido no modal de item da NF-e de saída.
 * A fonte é o mesmo `estoque`/`quantidade` de `saldoestoque` usado no
 * cadastro de produtos e no GET `/produtos/:id`. Sem registro de saldo,
 * a listagem de produtos já trata a quantidade como 0.
 */
export function quantidadeEstoqueParaExibicao(produto: {
	estoque?: number | null;
	quantidade?: string | number | null;
}): number {
	if (typeof produto.estoque === "number" && Number.isFinite(produto.estoque)) {
		return produto.estoque;
	}

	if (produto.quantidade != null && produto.quantidade !== "") {
		const quantidade = Number.parseFloat(
			String(produto.quantidade).replace(",", "."),
		);
		if (Number.isFinite(quantidade)) {
			return quantidade;
		}
	}

	return 0;
}

export function formatarQuantidadeEstoqueItemEmissao(
	quantidade: number,
): string {
	const valor = Number.isFinite(quantidade) ? quantidade : 0;
	return valor.toLocaleString("pt-BR", { maximumFractionDigits: 6 });
}

export function formatarTextoEstoqueItemEmissao(quantidade: number): string {
	return `(em estoque ${formatarQuantidadeEstoqueItemEmissao(quantidade)})`;
}
