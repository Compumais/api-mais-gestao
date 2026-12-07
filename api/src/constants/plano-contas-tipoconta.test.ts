import { describe, expect, it } from "vitest";
import {
	classificarMovimentoDre,
	tipocontaPorCodigoRaiz,
	TIPO_CONTA,
} from "./plano-contas-tipoconta.js";

describe("classificarMovimentoDre", () => {
	it("classifica entradas como receita", () => {
		expect(classificarMovimentoDre("C", TIPO_CONTA.RECEITA)).toBe("receita");
		expect(classificarMovimentoDre("E", null)).toBe("receita");
	});

	it("classifica saídas por tipoconta", () => {
		expect(classificarMovimentoDre("D", TIPO_CONTA.CUSTO_FIXO)).toBe(
			"custo_fixo",
		);
		expect(classificarMovimentoDre("S", TIPO_CONTA.CUSTO_VARIAVEL)).toBe(
			"custo_variavel",
		);
		expect(classificarMovimentoDre("D", TIPO_CONTA.INVESTIMENTO)).toBe(
			"investimento",
		);
	});

	it("trata tipoconta null ou legado 1 em saída como não classificado", () => {
		expect(classificarMovimentoDre("D", null)).toBe("custo_nao_classificado");
		expect(classificarMovimentoDre("D", TIPO_CONTA.RECEITA)).toBe(
			"custo_nao_classificado",
		);
		expect(classificarMovimentoDre("S", 99)).toBe("custo_nao_classificado");
	});

	it("ignora transferências", () => {
		expect(classificarMovimentoDre("D", TIPO_CONTA.TRANSFERENCIA)).toBe(
			"ignorar",
		);
	});
});

describe("tipocontaPorCodigoRaiz", () => {
	it("mapeia a árvore padrão", () => {
		expect(tipocontaPorCodigoRaiz("1 1 1")).toBe(TIPO_CONTA.RECEITA);
		expect(tipocontaPorCodigoRaiz("2 1")).toBe(TIPO_CONTA.CUSTO_FIXO);
		expect(tipocontaPorCodigoRaiz("3 1 1")).toBe(TIPO_CONTA.CUSTO_VARIAVEL);
		expect(tipocontaPorCodigoRaiz("4 2")).toBe(TIPO_CONTA.CUSTO_VARIAVEL);
		expect(tipocontaPorCodigoRaiz("5 1")).toBe(TIPO_CONTA.INVESTIMENTO);
	});
});
