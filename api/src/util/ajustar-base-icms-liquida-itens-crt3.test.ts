import { describe, expect, it } from "vitest";
import { ajustarBaseIcmsLiquidaItensCrt3 } from "@/util/ajustar-base-icms-liquida-itens-crt3.js";

const linha = (bruto: number, baseLiquida: number) => ({
	bruto,
	descontoEfetivo: bruto - baseLiquida,
	frete: 0,
	seguro: 0,
	outrasDespesas: 0,
	baseLiquida,
});

describe("ajustarBaseIcmsLiquidaItensCrt3", () => {
	it("não altera itens fora do CRT 3", () => {
		const itens = [{ cst: "00", baseIcms: 100, aliquotaIcms: 18 }];
		expect(ajustarBaseIcmsLiquidaItensCrt3(1, itens, [linha(100, 90)])).toBe(
			itens,
		);
	});

	it("recalcula a base bruta sobre a base líquida", () => {
		const [item] = ajustarBaseIcmsLiquidaItensCrt3(
			3,
			[{ cst: "00", baseIcms: 100, aliquotaIcms: 18 }],
			[linha(100, 90)],
		);
		expect(item?.baseIcms).toBe(90);
		expect(item?.valorIcms).toBe(16.2);
	});

	it("preserva pRedBC ao ajustar a base líquida (CST 20, 20% sobre 90 = 72)", () => {
		const [item] = ajustarBaseIcmsLiquidaItensCrt3(
			3,
			[{ cst: "20", baseIcms: 100, aliquotaIcms: 18, pRedBC: 20 }],
			[linha(100, 90)],
		);
		expect(item?.baseIcms).toBe(72);
		expect(item?.valorIcms).toBe(12.96);
	});

	it("reconhece base já reduzida sobre o bruto (80) e a reajusta para a líquida", () => {
		const [item] = ajustarBaseIcmsLiquidaItensCrt3(
			3,
			[{ cst: "20", baseIcms: 80, aliquotaIcms: 18, pRedBC: 20 }],
			[linha(100, 90)],
		);
		expect(item?.baseIcms).toBe(72);
	});

	it("não mexe em CST sem ICMS próprio nem quando a base não mudou", () => {
		const cst60 = { cst: "60", baseIcms: 100 };
		const semMudanca = { cst: "00", baseIcms: 100, aliquotaIcms: 18 };
		expect(ajustarBaseIcmsLiquidaItensCrt3(3, [cst60], [linha(100, 90)])[0]).toBe(
			cst60,
		);
		expect(
			ajustarBaseIcmsLiquidaItensCrt3(3, [semMudanca], [linha(100, 100)])[0],
		).toBe(semMudanca);
	});
});
