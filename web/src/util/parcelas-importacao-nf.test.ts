import { describe, expect, it } from "vitest";
import {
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
});
