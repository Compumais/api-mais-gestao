import { describe, expect, it } from "vitest";
import { resolverValorUnitarioProdutoNatureza } from "./resolver-valor-unitario-natureza.js";

const produto = {
	preco: "20.00",
	custoaquisicao: "8.50",
	customedioinicial: "9.10",
	precoultimacompra: "8.00",
};

describe("resolverValorUnitarioProdutoNatureza", () => {
	it("natureza custo pega o custo do produto", () => {
		expect(resolverValorUnitarioProdutoNatureza(produto, 1)).toBe(8.5);
	});

	it("natureza custo médio pega o custo médio", () => {
		expect(resolverValorUnitarioProdutoNatureza(produto, 2)).toBe(9.1);
	});

	it("natureza custo de aquisição pega o custo de aquisição", () => {
		expect(resolverValorUnitarioProdutoNatureza(produto, 3)).toBe(8.5);
	});

	it("natureza venda pega o preço de venda", () => {
		expect(resolverValorUnitarioProdutoNatureza(produto, 0)).toBe(20);
	});

	it("sem natureza mantém o preço de venda", () => {
		expect(resolverValorUnitarioProdutoNatureza(produto, null)).toBe(20);
		expect(resolverValorUnitarioProdutoNatureza(produto)).toBe(20);
	});
});
