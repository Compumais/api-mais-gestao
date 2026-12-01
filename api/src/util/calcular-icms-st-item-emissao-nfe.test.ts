import { describe, expect, it } from "vitest";
import {
	calcularBaseIcmsSt,
	calcularIcmsStItemEmissao,
	calcularValorIcmsSt,
	distribuirValoresComerciaisEmissaoNfe,
	recalcularIcmsStItemEmissao,
	recalcularIcmsStItensEmissao,
} from "@/util/calcular-icms-st-item-emissao-nfe.js";

describe("calcular-icms-st-item-emissao-nfe", () => {
	it("calcula ST da NF 54 com dedução do ICMS próprio (0,88)", () => {
		const vProd = 8;
		const mva = 61.05;
		const base = calcularBaseIcmsSt(vProd, mva);
		const valor = calcularValorIcmsSt({
			vProd,
			baseIcmsSt: base,
			aliquotaIcmsSt: 18,
			aliquotaIcmsProprio: 18,
		});

		expect(base).toBe(12.88);
		expect(valor).toBe(0.88);
	});

	it("mantém ST cheio quando alíquota interna não informada", () => {
		const valor = calcularValorIcmsSt({
			vProd: 8,
			baseIcmsSt: 12.88,
			aliquotaIcmsSt: 18,
			aliquotaIcmsProprio: null,
		});

		expect(valor).toBe(2.32);
	});

	it("não retorna ST negativo quando ICMS próprio supera ST bruto", () => {
		const valor = calcularValorIcmsSt({
			vProd: 8,
			baseIcmsSt: 8,
			aliquotaIcmsSt: 7,
			aliquotaIcmsProprio: 18,
		});

		expect(valor).toBe(0);
	});

	it("recalcula item CSOSN 202 antes da emissão", () => {
		const item = recalcularIcmsStItemEmissao({
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5401",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 8,
			csosn: "202",
			percentualMvaSt: 61.05,
			aliquotaIcmsSt: 18,
			aliquotaIcms: 18,
			baseIcmsSt: 12.88,
			valorIcmsSt: 2.32,
		});

		expect(item.baseIcmsSt).toBe(12.88);
		expect(item.valorIcmsSt).toBe(0.88);
	});

	it("sem alíquota interna preserva vST do cliente (evita painel×DANFE divergente)", () => {
		const item = recalcularIcmsStItemEmissao({
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5401",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 8,
			csosn: "202",
			percentualMvaSt: 61.05,
			aliquotaIcmsSt: 18,
			baseIcmsSt: 12.88,
			valorIcmsSt: 0.88,
		});

		expect(item.baseIcmsSt).toBe(12.88);
		expect(item.valorIcmsSt).toBe(0.88);
	});

	it("cenário NF cachaça: ST com dedução 47,25 sobre vProd 430", () => {
		const itens = [
			{ quantidade: 3, valorUnitario: 25 },
			{ quantidade: 2, valorUnitario: 45 },
			{ quantidade: 3, valorUnitario: 45 },
			{ quantidade: 1, valorUnitario: 60 },
			{ quantidade: 1, valorUnitario: 70 },
		].map((parcial) =>
			recalcularIcmsStItemEmissao({
				descricao: "Cachaça",
				ncm: "22084000",
				cfop: "5401",
				unidade: "UN",
				csosn: "202",
				percentualMvaSt: 61.05,
				aliquotaIcmsSt: 18,
				aliquotaIcms: 18,
				...parcial,
			}),
		);

		const baseTotal = itens.reduce((acc, i) => acc + (i.baseIcmsSt ?? 0), 0);
		const stTotal = itens.reduce((acc, i) => acc + (i.valorIcmsSt ?? 0), 0);

		expect(Number(baseTotal.toFixed(2))).toBe(692.53);
		expect(Number(stTotal.toFixed(2))).toBe(47.25);
	});

	it("calcularIcmsStItemEmissao retorna vazio para item sem ST", () => {
		expect(
			calcularIcmsStItemEmissao({
				quantidade: 1,
				valorUnitario: 10,
				csosn: "102",
			}),
		).toEqual({});
	});

	it("não exige cálculo de ST com MVA e alíquota ST zerados", () => {
		expect(
			calcularIcmsStItemEmissao({
				quantidade: 1,
				valorUnitario: 50,
				csosn: "400",
				percentualMvaSt: 0,
				aliquotaIcmsSt: 0,
				aliquotaIcmsProprioSt: 0,
			}),
		).toEqual({});
	});

	it("trata baseManual igual a 0 como não preenchida e aplica pRedBCST", () => {
		expect(calcularBaseIcmsSt(100, 40, 0)).toBe(140);
		expect(calcularBaseIcmsSt(100, 40, null, 20)).toBe(112);
		expect(calcularBaseIcmsSt(100, 40, 150, 20)).toBe(150);
	});

	it("calcula ICMS-ST sobre base líquida (pós-desconto + frete/seguro/outros) + IPI e pRedBCST", () => {
		const resultado = calcularIcmsStItemEmissao({
			quantidade: 2,
			valorUnitario: 100,
			desconto: 20,
			frete: 10,
			seguro: 5,
			outrasDespesas: 5,
			valorIpi: 20,
			cst: "10",
			percentualMvaSt: 50,
			pRedBCST: 10,
			aliquotaIcmsSt: 18,
			aliquotaIcms: 12,
			aliquotaFcpSt: 2,
		});

		// BaseLiquida = 200 - 20 + 10 + 5 + 5 = 200
		// BaseST = (200 + 20) * (1 - 0.10) * 1.50 = 220 * 0.9 * 1.5 = 297.00
		// ICMS próprio = 200 * 12% = 24.00
		// ST = 297 * 18% - 24 = 53.46 - 24.00 = 29.46
		// FCP-ST = 297 * 2% = 5.94
		expect(resultado.baseIcmsSt).toBe(297);
		expect(resultado.valorIcmsSt).toBe(29.46);
		expect(resultado.valorFcpSt).toBe(5.94);
	});

	it("aplica redução de BC própria (pRedBC) na dedução do ICMS próprio da ST", () => {
		const resultado = calcularIcmsStItemEmissao({
			quantidade: 1,
			valorUnitario: 100,
			cst: "70",
			percentualMvaSt: 40,
			aliquotaIcmsSt: 18,
			aliquotaIcms: 18,
			pRedBC: 30,
		});

		// BaseST = 140; ST bruto = 25.20
		// ICMS próprio = (100 * 0.70) * 18% = 12.60
		// vICMSST = 25.20 - 12.60 = 12.60
		expect(resultado.baseIcmsSt).toBe(140);
		expect(resultado.valorIcmsSt).toBe(12.6);
	});

	it("rateia frete/seguro/outrasDespesas/desconto com fechamento no último item e recalcula ST em lote", () => {
		const itens = [
			{
				descricao: "Item 1",
				ncm: "22084000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 33.33,
				csosn: "202",
				percentualMvaSt: 40,
				aliquotaIcmsSt: 18,
				aliquotaIcmsProprioSt: 18,
			},
			{
				descricao: "Item 2",
				ncm: "22084000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 33.33,
				csosn: "202",
				percentualMvaSt: 40,
				aliquotaIcmsSt: 18,
				aliquotaIcmsProprioSt: 18,
			},
			{
				descricao: "Item 3",
				ncm: "22084000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 33.34,
				csosn: "202",
				percentualMvaSt: 40,
				aliquotaIcmsSt: 18,
				aliquotaIcmsProprioSt: 18,
			},
		];

		const dist = distribuirValoresComerciaisEmissaoNfe(itens, {
			frete: 10,
			seguro: 5,
			outrasDespesas: 2,
			desconto: 10,
		});
		expect(dist.freteTotal).toBe(10);
		expect(dist.seguroTotal).toBe(5);
		expect(dist.outrasDespesasTotal).toBe(2);
		expect(dist.descontoTotal).toBe(10);

		const recalculados = recalcularIcmsStItensEmissao(itens, {
			frete: 10,
			seguro: 5,
			outrasDespesas: 2,
			desconto: 10,
		});

		// Base líquida total = 100 - 10 + 10 + 5 + 2 = 107.00
		const somaBasesSt = recalculados.reduce(
			(acc, item) => acc + (item.baseIcmsSt ?? 0),
			0,
		);
		expect(Number(somaBasesSt.toFixed(2))).toBe(149.8);
		expect(recalculados[0]?.valorIcmsSt).toBeGreaterThan(0);
	});

	it("recalcularIcmsStItensEmissao sem totais mantém compatibilidade retroativa", () => {
		const itens = recalcularIcmsStItensEmissao([
			{
				descricao: "Produto",
				ncm: "22084000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 8,
				csosn: "202",
				percentualMvaSt: 61.05,
				aliquotaIcmsSt: 18,
				aliquotaIcmsProprioSt: 18,
			},
		]);

		expect(itens[0]?.baseIcmsSt).toBe(12.88);
		expect(itens[0]?.valorIcmsSt).toBe(0.88);
	});
});
