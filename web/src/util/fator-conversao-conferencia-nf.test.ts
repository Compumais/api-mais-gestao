import { describe, expect, it } from "vitest";
import {
	preverConversaoEstoque,
	rotuloUnidadeConversao,
} from "./fator-conversao-conferencia-nf";

describe("preverConversaoEstoque", () => {
	it("converte quantidade da NF para entrada de estoque e custo", () => {
		expect(
			preverConversaoEstoque({
				quantidadeXml: "610",
				precounitarioXml: "12.20",
				fatorConversao: "305",
			}),
		).toEqual({
			quantidadeEstoque: "186050",
			custoEstoque: "0.04",
		});
	});

	it("simula 2 caixas com fator 305 como 610 unidades de estoque", () => {
		expect(
			preverConversaoEstoque({
				quantidadeXml: "2",
				precounitarioXml: "0",
				fatorConversao: "305",
			}),
		).toEqual({
			quantidadeEstoque: "610",
			custoEstoque: "0",
		});
	});

	it("monta o rótulo da unidade de conversão como no fluxo de conferência", () => {
		expect(
			rotuloUnidadeConversao({
				unidadeXml: "CX",
				unidadeEstoque: "MT",
				fatorConversao: "305",
			}),
		).toBe("MT 305,0000");
	});

	it("mantém quantidade e custo quando o fator é 1", () => {
		expect(
			preverConversaoEstoque({
				quantidadeXml: "10",
				precounitarioXml: "5.5",
				fatorConversao: "1",
			}),
		).toEqual({
			quantidadeEstoque: "10",
			custoEstoque: "5.5",
		});
	});
});
