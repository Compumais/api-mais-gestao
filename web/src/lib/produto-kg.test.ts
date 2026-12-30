import { describe, expect, it } from "vitest";
import {
	adicionarProdutoPesadoNoCarrinho,
	adicionarProdutoUnitarioNoCarrinho,
	atualizarQuantidadeCarrinho,
	calcularTotalVendaCarrinho,
	montarItemCarrinhoPdv,
} from "./pdv-carrinho";
import {
	devePedirPeso,
	formatarKg,
	parsePesoKg,
	produtoEhKg,
} from "./produto-kg";

describe("produto pesável no PDV web", () => {
	it("adicionar pesável pede peso e produto UN não pede", () => {
		expect(devePedirPeso({ unidademedida: "KG" })).toBe(true);
		expect(devePedirPeso({ pesavel: 1, unidademedida: "UN" })).toBe(true);
		expect(devePedirPeso({ unidademedida: "UN" })).toBe(false);
		expect(produtoEhKg({ unidademedida: "UN" })).toBe(false);
	});

	it("aceita 0,350 kg e recusa zero ou texto inválido", () => {
		expect(parsePesoKg("0,350")).toBe(0.35);
		expect(parsePesoKg("0.350")).toBe(0.35);
		expect(parsePesoKg("0")).toBe(0);
		expect(parsePesoKg("0,000")).toBe(0);
		expect(parsePesoKg("abc")).toBe(0);
		expect(parsePesoKg("-1")).toBe(0);
	});

	it("calcula 0,350 kg vezes o preço por kg", () => {
		const item = montarItemCarrinhoPdv({
			produto: {
				id: "p-kg",
				nome: "Queijo",
				preco: "40.00",
				unidademedida: "KG",
			},
			quantidade: parsePesoKg("0,350"),
			precounitario: "40.00",
		});
		expect(item.quantidade).toBe("0.350");
		expect(item.pesado).toBe(true);
		expect(calcularTotalVendaCarrinho([item])).toBe(14);
	});

	it("editar peso recalcula o total", () => {
		const item = montarItemCarrinhoPdv({
			produto: {
				id: "p-kg",
				nome: "Queijo",
				preco: "40.00",
				unidademedida: "KG",
			},
			quantidade: 0.35,
			precounitario: "40.00",
		});
		const atualizado = atualizarQuantidadeCarrinho([item], 0, 0.5);
		expect(atualizado[0]?.quantidade).toBe("0.500");
		expect(calcularTotalVendaCarrinho(atualizado)).toBe(20);
	});

	it("soma item kg com item UN no total da venda", () => {
		const kg = montarItemCarrinhoPdv({
			produto: {
				id: "p-kg",
				nome: "Queijo",
				preco: "40.00",
				unidademedida: "KG",
			},
			quantidade: 0.35,
			precounitario: "40.00",
		});
		const un = montarItemCarrinhoPdv({
			produto: {
				id: "p-un",
				nome: "Refrigerante",
				preco: "6.00",
				unidademedida: "UN",
			},
			quantidade: 2,
			precounitario: "6.00",
		});
		expect(calcularTotalVendaCarrinho([kg, un])).toBe(26);
	});

	it("produto UN continua somando quantidade inteira", () => {
		const primeiro = montarItemCarrinhoPdv({
			produto: {
				id: "p-un",
				nome: "Refrigerante",
				preco: "6.00",
				unidademedida: "UN",
			},
			quantidade: 1,
			precounitario: "6.00",
		});
		const carrinho = adicionarProdutoUnitarioNoCarrinho(
			adicionarProdutoUnitarioNoCarrinho([], primeiro),
			primeiro,
		);
		expect(carrinho).toHaveLength(1);
		expect(carrinho[0]?.quantidade).toBe("2.000");
		expect(carrinho[0]?.pesado).toBe(false);
	});

	it("cada pesagem entra como linha própria", () => {
		const item = montarItemCarrinhoPdv({
			produto: {
				id: "p-kg",
				nome: "Queijo",
				preco: "40.00",
				unidademedida: "KG",
			},
			quantidade: 0.35,
			precounitario: "40.00",
		});
		const carrinho = adicionarProdutoPesadoNoCarrinho(
			adicionarProdutoPesadoNoCarrinho([], item),
			{ ...item, quantidade: "0.200" },
		);
		expect(carrinho).toHaveLength(2);
	});

	it("formata kg com três casas", () => {
		expect(formatarKg(0.35)).toBe("0,350");
	});
});
