import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	adicionarProdutoPesadoNoCarrinho,
	adicionarProdutoUnitarioNoCarrinho,
	atualizarPesoItemCarrinho,
	calcularTotalCarrinho,
	produtoPedePeso,
	quantidadeParaVenda,
} from "./pdv-carrinho-local";
import { devePedirPeso, parsePesoKg } from "./produto-kg";

const queijo = {
	id: "p-kg",
	descricao: "Queijo",
	preco: 40,
	unidademedida: "KG",
};

const refrigerante = {
	id: "p-un",
	descricao: "Refrigerante",
	preco: 6,
	unidademedida: "UN",
};

describe("produto pesável no PDV local", () => {
	it("KG e pesavel=1 pedem peso; UN segue sem modal", () => {
		assert.equal(devePedirPeso({ unidademedida: "KG" }), true);
		assert.equal(devePedirPeso({ pesavel: 1, unidademedida: "UN" }), true);
		assert.equal(devePedirPeso({ unidademedida: "UN" }), false);
		assert.equal(produtoPedePeso(refrigerante), false);
		assert.equal(produtoPedePeso(queijo), true);
	});

	it("aceita 0,350 kg e recusa zero ou texto inválido", () => {
		assert.equal(parsePesoKg("0,350"), 0.35);
		assert.equal(parsePesoKg("0.350"), 0.35);
		assert.equal(parsePesoKg("0"), 0);
		assert.equal(parsePesoKg("0,000"), 0);
		assert.equal(parsePesoKg("abc"), 0);
		assert.equal(parsePesoKg("-1"), 0);
	});

	it("calcula 0,350 kg vezes o preço por kg", () => {
		const carrinho = adicionarProdutoPesadoNoCarrinho(
			[],
			queijo,
			parsePesoKg("0,350"),
			() => "linha-kg",
		);
		assert.equal(carrinho[0]?.quantidade, 0.35);
		assert.equal(carrinho[0]?.pesado, true);
		assert.equal(carrinho[0]?.precototal, 14);
		assert.equal(calcularTotalCarrinho(carrinho), 14);
	});

	it("editar peso recalcula o total", () => {
		const inicial = adicionarProdutoPesadoNoCarrinho(
			[],
			queijo,
			0.35,
			() => "linha-kg",
		);
		const atualizado = atualizarPesoItemCarrinho(inicial, "linha-kg", 0.5);
		assert.equal(atualizado[0]?.quantidade, 0.5);
		assert.equal(calcularTotalCarrinho(atualizado), 20);
	});

	it("produto UN continua somando quantidade inteira sem modal", () => {
		const primeiro = adicionarProdutoUnitarioNoCarrinho(
			[],
			refrigerante,
			() => "linha-un",
		);
		const carrinho = adicionarProdutoUnitarioNoCarrinho(
			primeiro,
			refrigerante,
			() => "linha-un-2",
		);
		assert.equal(carrinho.length, 1);
		assert.equal(carrinho[0]?.quantidade, 2);
		assert.equal(carrinho[0]?.pesado, undefined);
	});

	it("cada pesagem entra como linha própria", () => {
		const primeira = adicionarProdutoPesadoNoCarrinho(
			[],
			queijo,
			0.35,
			() => "linha-1",
		);
		const carrinho = adicionarProdutoPesadoNoCarrinho(
			primeira,
			queijo,
			0.2,
			() => "linha-2",
		);
		assert.equal(carrinho.length, 2);
	});

	it("a venda local envia quantidade fracionada", () => {
		assert.equal(quantidadeParaVenda(parsePesoKg("0,350")), 0.35);
		const itemVenda = {
			idproduto: queijo.id,
			quantidade: quantidadeParaVenda(0.35),
			precounitario: queijo.preco,
			precototal: 14,
		};
		assert.equal(itemVenda.quantidade, 0.35);
		assert.equal(Number.isInteger(itemVenda.quantidade), false);
	});
});
