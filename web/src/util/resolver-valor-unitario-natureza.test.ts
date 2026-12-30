import { describe, expect, it } from "vitest";
import {
	precisaInformarPrecoInsercaoNatureza,
	precoInsercaoInformadoValido,
	resolverValorUnitarioProdutoNatureza,
	tipoValorPrecoPorCodigoCfop,
} from "./resolver-valor-unitario-natureza";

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

describe("tipoValorPrecoPorCodigoCfop", () => {
	it("lê tipovalorpreco da natureza selecionada", () => {
		expect(
			tipoValorPrecoPorCodigoCfop("5102", [
				{ codigo: "5102", tipovalorpreco: 1 },
			]),
		).toBe(1);
	});

	it("sem natureza retorna null", () => {
		expect(tipoValorPrecoPorCodigoCfop("5102", [])).toBeNull();
		expect(tipoValorPrecoPorCodigoCfop(undefined, [])).toBeNull();
	});
});

describe("precisaInformarPrecoInsercaoNatureza", () => {
	it("pede preço quando a natureza é de custo e o custo está vazio ou zero", () => {
		expect(precisaInformarPrecoInsercaoNatureza(1, 0)).toBe(true);
		expect(precisaInformarPrecoInsercaoNatureza(2, 0)).toBe(true);
		expect(precisaInformarPrecoInsercaoNatureza(3, 0)).toBe(true);
	});

	it("não pede preço quando o custo está preenchido", () => {
		expect(precisaInformarPrecoInsercaoNatureza(1, 8.5)).toBe(false);
	});

	it("não pede preço na natureza de venda nem sem natureza", () => {
		expect(precisaInformarPrecoInsercaoNatureza(0, 0)).toBe(false);
		expect(precisaInformarPrecoInsercaoNatureza(null, 0)).toBe(false);
	});
});

describe("precoInsercaoInformadoValido", () => {
	it("aceita somente valor maior que zero", () => {
		expect(precoInsercaoInformadoValido(0.01)).toBe(true);
		expect(precoInsercaoInformadoValido(0)).toBe(false);
		expect(precoInsercaoInformadoValido(-1)).toBe(false);
	});
});
