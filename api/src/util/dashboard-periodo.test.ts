import { describe, expect, it } from "vitest";
import { calcularResultadoLiquido } from "./dashboard-periodo.js";

describe("calcularResultadoLiquido", () => {
	it("subtrai despesas positivas", () => {
		expect(calcularResultadoLiquido(1000, 300)).toBe(700);
	});

	it("trata despesas negativas como valor a subtrair", () => {
		expect(calcularResultadoLiquido(1000, -300)).toBe(700);
	});

	it("retorna prejuízo quando despesas superam receitas", () => {
		expect(calcularResultadoLiquido(200, -500)).toBe(-300);
	});
});
