import { describe, expect, it } from "vitest";
import {
	formatarTextoEstoqueItemEmissao,
	quantidadeEstoqueParaExibicao,
} from "./estoque-item-emissao-nfe";

describe("quantidadeEstoqueParaExibicao", () => {
	it("usa o saldo numérico devolvido no produto", () => {
		expect(quantidadeEstoqueParaExibicao({ estoque: 123 })).toBe(123);
	});

	it("cai para quantidade textual quando o GET não traz estoque", () => {
		expect(
			quantidadeEstoqueParaExibicao({ estoque: null, quantidade: "10,5" }),
		).toBe(10.5);
	});

	it("mostra 0 quando o produto não tem saldo controlado", () => {
		expect(quantidadeEstoqueParaExibicao({ estoque: null })).toBe(0);
		expect(quantidadeEstoqueParaExibicao({})).toBe(0);
	});
});

describe("formatarTextoEstoqueItemEmissao", () => {
	it("monta o texto pedido ao lado da quantidade", () => {
		expect(formatarTextoEstoqueItemEmissao(123)).toBe("(em estoque 123)");
	});

	it("formata decimal no padrão pt-BR e trata saldo zerado", () => {
		expect(formatarTextoEstoqueItemEmissao(1.5)).toBe("(em estoque 1,5)");
		expect(formatarTextoEstoqueItemEmissao(0)).toBe("(em estoque 0)");
	});
});
