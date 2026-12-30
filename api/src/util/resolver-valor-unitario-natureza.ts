export type ProdutoPrecosNatureza = {
	preco?: string | number | null;
	custoaquisicao?: string | number | null;
	customedioinicial?: string | number | null;
	precoultimacompra?: string | number | null;
};

function paraNumero(valor?: string | number | null): number | undefined {
	if (valor == null || valor === "") return undefined;
	const numero =
		typeof valor === "number"
			? valor
			: Number(String(valor).trim().replace(",", "."));
	return Number.isFinite(numero) ? numero : undefined;
}

function primeiroPreenchido(...valores: Array<number | undefined>): number {
	for (const valor of valores) {
		if (valor != null) return valor;
	}
	return 0;
}

/**
 * tipovalorpreco da natureza/CFOP:
 * - 0 ou vazio: preço de venda (comportamento atual)
 * - 1 Custo: custoaquisicao ("Preço de custo" do cadastro)
 * - 2 Custo médio: customedioinicial
 * - 3 Custo de aquisição: custoaquisicao
 *
 * A emissão NF-e/NFC-e persiste o valorUnitario enviado pelo cliente.
 * PDV/DAV continuam com preço de venda. A resolução no insert da NF web
 * usa esta mesma regra.
 */
export function resolverValorUnitarioProdutoNatureza(
	produto: ProdutoPrecosNatureza,
	tipovalorpreco?: number | null,
): number {
	const venda = paraNumero(produto.preco) ?? 0;
	if (tipovalorpreco == null || tipovalorpreco === 0) {
		return venda;
	}
	if (tipovalorpreco === 1) {
		return primeiroPreenchido(
			paraNumero(produto.custoaquisicao),
			paraNumero(produto.precoultimacompra),
			paraNumero(produto.customedioinicial),
		);
	}
	if (tipovalorpreco === 2) {
		return primeiroPreenchido(
			paraNumero(produto.customedioinicial),
			paraNumero(produto.custoaquisicao),
		);
	}
	if (tipovalorpreco === 3) {
		return primeiroPreenchido(paraNumero(produto.custoaquisicao));
	}
	return venda;
}
