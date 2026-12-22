import { describe, expect, it } from "vitest";
import {
	montarJanelaEstoqueDashboard,
	montarLinhaTempoEstoque,
} from "./linha-tempo-estoque.js";

describe("montarJanelaEstoqueDashboard", () => {
	it("monta os dias do mês corrente até hoje", () => {
		const janela = montarJanelaEstoqueDashboard("2026-12-17", "dia");

		expect(janela.inicioMesAtual).toBe("2026-12-01");
		expect(janela.fimMesPassado).toBe("2026-11-30");
		expect(janela.inicioJanela).toBe("2026-12-01");
		expect(janela.referencias).toHaveLength(17);
		expect(janela.referencias[0]).toBe("2026-12-01");
		expect(janela.referencias.at(-1)).toBe("2026-12-17");
	});

	it("usa o último dia de fevereiro em ano bissexto", () => {
		const janela = montarJanelaEstoqueDashboard("2024-03-01", "dia");

		expect(janela.fimMesPassado).toBe("2024-02-29");
		expect(janela.referencias).toEqual(["2024-03-01"]);
	});

	it("monta os doze meses encerrando no mês corrente", () => {
		const janela = montarJanelaEstoqueDashboard("2026-01-15", "mes");

		expect(janela.referencias).toHaveLength(12);
		expect(janela.referencias[0]).toBe("2025-02");
		expect(janela.referencias.at(-1)).toBe("2026-01");
		expect(janela.inicioJanela).toBe("2025-02-01");
		expect(janela.fimMesPassado).toBe("2025-12-31");
	});
});

describe("montarLinhaTempoEstoque", () => {
	it("acumula o saldo a partir da abertura e ignora deltas fora da janela", () => {
		const linha = montarLinhaTempoEstoque({
			referencias: ["2026-12-01", "2026-12-02", "2026-12-03"],
			aberturaQuantidade: 10,
			aberturaValor: 100,
			deltas: [
				{
					referencia: "2026-12-02",
					deltaQuantidade: 5,
					deltaValor: 40,
				},
				{
					referencia: "2026-11-30",
					deltaQuantidade: 99,
					deltaValor: 99,
				},
			],
		});

		expect(linha).toEqual([
			{ referencia: "2026-12-01", quantidade: 10, valor: 100 },
			{ referencia: "2026-12-02", quantidade: 15, valor: 140 },
			{ referencia: "2026-12-03", quantidade: 15, valor: 140 },
		]);
	});

	it("arredonda o valor acumulado só na saída de cada ponto", () => {
		const linha = montarLinhaTempoEstoque({
			referencias: ["2026-12-01", "2026-12-02"],
			aberturaQuantidade: 0,
			aberturaValor: 0,
			deltas: [
				{
					referencia: "2026-12-01",
					deltaQuantidade: 1.23456,
					deltaValor: 10.126,
				},
				{
					referencia: "2026-12-02",
					deltaQuantidade: 1,
					deltaValor: 0.005,
				},
			],
		});

		expect(linha[0]).toEqual({
			referencia: "2026-12-01",
			quantidade: 1.2346,
			valor: 10.13,
		});
		expect(linha[1]?.quantidade).toBe(2.2346);
		expect(linha[1]?.valor).toBe(10.13);
	});
});
