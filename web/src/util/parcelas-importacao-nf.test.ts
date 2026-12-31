import { describe, expect, it } from "vitest";
import {
	calcularTotalNotaParaFaturamento,
	diferencaParcelasNota,
	parcelasConferemComTotal,
	somarParcelasImportacao,
} from "./parcelas-importacao-nf";

describe("parcelas da importação", () => {
	it("soma as duplicatas do XML", () => {
		expect(
			somarParcelasImportacao([
				{ valor: "100.00" },
				{ valor: "50.50" },
				{ valor: "49.50" },
			]),
		).toBe(200);
	});

	it("acusa diferença de um centavo entre parcelas e total", () => {
		const parcelas = [{ valor: "100.00" }, { valor: "50.00" }];
		expect(diferencaParcelasNota(parcelas, "150.01")).toBe(-0.01);
		expect(parcelasConferemComTotal(parcelas, "150.01")).toBe(false);
		expect(parcelasConferemComTotal(parcelas, "150.00")).toBe(true);
	});

	it("desconsidera itens com CFOP de bonificação no total para faturamento", () => {
		const itens = [
			{ cfop: "1403", total: "2456.40" },
			{ cfop: "1910", total: "126.00" },
			{ cfop: "1910", total: "47.25" },
			{ cfop: "1403", total: "987.00" },
		];
		const parcelas = [{ valor: "3443.40" }];

		expect(calcularTotalNotaParaFaturamento("3616.65", itens)).toBe(3443.4);
		expect(diferencaParcelasNota(parcelas, "3616.65", itens)).toBe(0);
		expect(parcelasConferemComTotal(parcelas, "3616.65", itens)).toBe(true);
	});
});
