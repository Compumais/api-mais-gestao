import { afterAll, describe, expect, it } from "vitest";
import { fecharConexoesBanco } from "./connection.js";
import {
	type MovimentoDiarioFluxoCaixa,
	montarDiasFluxoCaixa,
} from "./dashboard-analytics-repositories.js";
import { movimentoSaldo } from "./saldos-conta-corrente.js";

// O import do repository cria os pools (sem conectar); fecha para o vitest sair.
afterAll(async () => {
	await fecharConexoesBanco();
});

/**
 * Agrega lançamentos crus do mesmo jeito que a query do histórico faz em SQL
 * (UPPER/BTRIM no tipo, ABS no valor), usando a regra compartilhada
 * movimentoSaldo. A query em si só roda com banco; aqui fica coberta a
 * lógica pura de acumulação e a regra de sinal que ela espelha.
 */
function agregarPorDia(
	lancamentos: { date: string; tipo: string; valor: number }[],
): MovimentoDiarioFluxoCaixa[] {
	const mapa = new Map<string, MovimentoDiarioFluxoCaixa>();
	for (const lancamento of lancamentos) {
		const { movimento } = movimentoSaldo(lancamento.tipo, lancamento.valor);
		const dia = mapa.get(lancamento.date) ?? {
			date: lancamento.date,
			entradas: 0,
			saidas: 0,
		};
		if (movimento >= 0) dia.entradas += movimento;
		else dia.saidas += -movimento;
		mapa.set(lancamento.date, dia);
	}
	return [...mapa.values()];
}

describe("montarDiasFluxoCaixa (fluxo realizado)", () => {
	it("período passado: saldo inicial é o anterior ao período e o final fecha com o líquido", () => {
		// Saldo antes do período: 7.000. Líquido do período: +3.000.
		// Antes da correção o inicial era o saldo atual (10.000) e o gráfico
		// terminava em 13.000, contando o período em dobro.
		const dias = montarDiasFluxoCaixa(
			7000,
			agregarPorDia([
				{ date: "2026-11-02", tipo: "E", valor: 5000 },
				{ date: "2026-11-03", tipo: "S", valor: 2000 },
			]),
			"2026-11-01",
			"2026-11-30",
		);

		expect(dias).toHaveLength(30);
		expect(dias[0]).toEqual({
			date: "2026-11-01",
			entradas: 0,
			saidas: 0,
			saldo: 7000,
		});
		expect(dias[1]?.saldo).toBe(12000);
		expect(dias[2]?.saldo).toBe(10000);
		expect(dias.at(-1)?.saldo).toBe(10000);
	});

	it("virada de mês: movimento fica no dia dele, sem deslocamento de fuso", () => {
		const dias = montarDiasFluxoCaixa(
			1000,
			agregarPorDia([
				{ date: "2026-01-31", tipo: "E", valor: 100 },
				{ date: "2026-02-01", tipo: "S", valor: 40 },
			]),
			"2026-01-30",
			"2026-02-02",
		);

		expect(dias.map((d) => d.date)).toEqual([
			"2026-01-30",
			"2026-01-31",
			"2026-02-01",
			"2026-02-02",
		]);
		expect(dias.map((d) => d.saldo)).toEqual([1000, 1100, 1060, 1060]);
	});

	it("saída com valor negativo subtrai e tipo minúsculo entra", () => {
		const dias = montarDiasFluxoCaixa(
			500,
			agregarPorDia([
				{ date: "2026-03-10", tipo: "s", valor: -200 },
				{ date: "2026-03-10", tipo: " c ", valor: 50 },
				{ date: "2026-03-11", tipo: "d", valor: -30 },
			]),
			"2026-03-10",
			"2026-03-11",
		);

		expect(dias[0]).toEqual({
			date: "2026-03-10",
			entradas: 50,
			saidas: 200,
			saldo: 350,
		});
		expect(dias[1]?.saldo).toBe(320);
	});

	it("conta sem saldo anterior (inicial zero) acumula a partir do zero", () => {
		const dias = montarDiasFluxoCaixa(
			0,
			agregarPorDia([{ date: "2026-04-01", tipo: "E", valor: 250 }]),
			"2026-04-01",
			"2026-04-01",
		);

		expect(dias).toEqual([
			{ date: "2026-04-01", entradas: 250, saidas: 0, saldo: 250 },
		]);
	});
});
