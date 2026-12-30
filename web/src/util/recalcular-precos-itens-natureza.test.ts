import { describe, expect, it } from "vitest";
import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import {
	aplicarValorUnitarioRecalculadoItemNfe,
	recalcularItemNotaPorTipoValorPreco,
} from "./recalcular-precos-itens-natureza";

const produto = {
	preco: "20.00",
	custoaquisicao: "8.50",
	customedioinicial: "9.10",
	precoultimacompra: "8.00",
};

function itemBase(parcial?: Partial<ItemNfe>): ItemNfe {
	return {
		idproduto: "prod-1",
		descricao: "Produto",
		ncm: "22021000",
		cfop: "5102",
		unidade: "UN",
		quantidade: 3,
		valorUnitario: 20,
		desconto: 5,
		...parcial,
	};
}

describe("recalcularItemNotaPorTipoValorPreco", () => {
	it("troca de venda para custo recalcula o unitário e preserva quantidade e desconto", () => {
		const resultado = recalcularItemNotaPorTipoValorPreco({
			item: itemBase(),
			produto,
			tipovalorpreco: 1,
		});

		expect(resultado.precisaPrecoInsercao).toBe(false);
		expect(resultado.item.valorUnitario).toBe(8.5);
		expect(resultado.item.quantidade).toBe(3);
		expect(resultado.item.desconto).toBe(5);
	});

	it("troca de custo para venda recalcula o unitário pelo preço de venda", () => {
		const resultado = recalcularItemNotaPorTipoValorPreco({
			item: itemBase({ valorUnitario: 8.5 }),
			produto,
			tipovalorpreco: 0,
		});

		expect(resultado.item.valorUnitario).toBe(20);
		expect(resultado.item.quantidade).toBe(3);
		expect(resultado.item.desconto).toBe(5);
	});

	it("troca entre tipos de custo usa custo médio", () => {
		const resultado = recalcularItemNotaPorTipoValorPreco({
			item: itemBase({ valorUnitario: 8.5 }),
			produto,
			tipovalorpreco: 2,
		});

		expect(resultado.item.valorUnitario).toBe(9.1);
	});

	it("pede preço de inserção quando a nova natureza é de custo e o produto não tem custo", () => {
		const resultado = recalcularItemNotaPorTipoValorPreco({
			item: itemBase(),
			produto: { preco: "20.00", custoaquisicao: null },
			tipovalorpreco: 1,
		});

		expect(resultado.precisaPrecoInsercao).toBe(true);
		expect(resultado.item.valorUnitario).toBe(20);
	});

	it("item sem produto vinculado mantém o unitário", () => {
		const resultado = recalcularItemNotaPorTipoValorPreco({
			item: itemBase({ idproduto: undefined }),
			produto,
			tipovalorpreco: 1,
		});

		expect(resultado.precisaPrecoInsercao).toBe(false);
		expect(resultado.item.valorUnitario).toBe(20);
	});
});

describe("aplicarValorUnitarioRecalculadoItemNfe", () => {
	it("limita o desconto absoluto ao novo bruto do item", () => {
		const atualizado = aplicarValorUnitarioRecalculadoItemNfe(
			itemBase({ quantidade: 1, valorUnitario: 20, desconto: 5 }),
			3,
		);

		expect(atualizado.valorUnitario).toBe(3);
		expect(atualizado.quantidade).toBe(1);
		expect(atualizado.desconto).toBe(3);
	});
});
