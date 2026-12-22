import { describe, expect, it } from "vitest";
import { calcularTotaisFiscaisEmissaoNfe as calcularTotaisShared } from "../../../packages/nfe-emissao-shared/src/calcular-totais-fiscais-emissao-nfe.js";
import { calcularTotaisFiscaisEmissaoNfe } from "./calcular-totais-fiscais-emissao-nfe.js";

describe("calcularTotaisFiscaisEmissaoNfe", () => {
	it("soma ICMS, PIS, COFINS e total da nota com IPI e ST", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 2,
					valorUnitario: 100,
					cst: "00",
					cstPis: "01",
					cstCofins: "01",
					aliquotaPis: 1.65,
					aliquotaCofins: 7.6,
					baseIcms: 200,
					aliquotaIcms: 18,
					valorIpi: 10,
					valorIcmsSt: 5,
					valorFcpSt: 2,
				},
			],
			{ frete: 10, desconto: 5 },
		);

		expect(totais.baseIcms).toBe(200);
		expect(totais.valorIcms).toBe(36);
		expect(totais.valorPis).toBe(3.38);
		expect(totais.valorCofins).toBe(15.58);
		expect(totais.valorIpi).toBe(10);
		expect(totais.valorIcmsSt).toBe(5);
		expect(totais.valorFcpSt).toBe(2);
		expect(totais.totalNota).toBe(222);
	});

	it("soma IPI devolvido no total da nota", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[{ quantidade: 1, valorUnitario: 100, valorIpiDevol: 15 }],
			{},
		);

		expect(totais.valorIpiDevol).toBe(15);
		expect(totais.totalNota).toBe(115);
	});

	it("usa valor ICMS informado manualmente quando diverge do cálculo por alíquota", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
					baseIcms: 100,
					aliquotaIcms: 18,
					valorIcms: 12.5,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(100);
		expect(totais.valorIcms).toBe(12.5);
	});

	it("não destaca ICMS próprio no Simples Nacional mesmo com valores informados", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			1,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					csosn: "102",
					baseIcms: 100,
					aliquotaIcms: 18,
					valorIcms: 18,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.totalProdutos).toBe(100);
	});

	it("mantém ST no Simples Nacional sem destacar ICMS próprio", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			1,
			[
				{
					quantidade: 1,
					valorUnitario: 50,
					csosn: "202",
					baseIcms: 50,
					valorIcms: 9,
					baseIcmsSt: 60,
					valorIcmsSt: 12,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.baseIcmsSt).toBe(60);
		expect(totais.valorIcmsSt).toBe(12);
		expect(totais.totalProdutos).toBe(50);
		expect(totais.totalNota).toBe(62);
	});

	it("NFC-e (mesmo totalizador) no Simples não destaca ICMS próprio", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			1,
			[
				{
					quantidade: 2,
					valorUnitario: 25.5,
					csosn: "102",
					baseIcms: 51,
					aliquotaIcms: 18,
					valorIcms: 9.18,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.totalProdutos).toBe(51);
		expect(totais.totalNota).toBe(51);
	});

	it("normaliza CST PIS 1 dígito como 01 e calcula o valor", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					cstPis: "1",
					cstCofins: "1",
					aliquotaPis: 1.65,
					aliquotaCofins: 7.6,
				},
			],
			{},
		);

		expect(totais.valorPis).toBe(1.65);
		expect(totais.valorCofins).toBe(7.6);
	});

	it("CST PIS vazio não destaca PIS (fallback NT)", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					aliquotaPis: 1.65,
					aliquotaCofins: 7.6,
				},
			],
			{},
		);

		expect(totais.valorPis).toBe(0);
		expect(totais.valorCofins).toBe(0);
	});

	it("usa base automática líquida quando há desconto e preserva base informada", () => {
		const automatica = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					desconto: 10,
					cst: "00",
					aliquotaIcms: 18,
				},
			],
			{},
		);
		expect(automatica.baseIcms).toBe(90);
		expect(automatica.valorIcms).toBe(16.2);
		expect(automatica.desconto).toBe(10);
		expect(automatica.totalNota).toBe(90);

		const explicita = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					desconto: 10,
					baseIcms: 100,
					aliquotaIcms: 18,
				},
			],
			{},
		);
		expect(explicita.baseIcms).toBe(100);
		expect(explicita.valorIcms).toBe(18);
	});

	it("soma desconto do item com o desconto global no total da nota", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{ quantidade: 1, valorUnitario: 50, desconto: 5 },
				{ quantidade: 2, valorUnitario: 25, desconto: 0 },
			],
			{ desconto: 10 },
		);

		expect(totais.desconto).toBe(15);
		expect(totais.totalProdutos).toBe(100);
		expect(totais.totalNota).toBe(85);
	});

	it("CST 40 (grupo ICMS40) zera base e valor de ICMS próprio", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					cst: "40",
					baseIcms: 100,
					aliquotaIcms: 18,
					valorIcms: 18,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.totalProdutos).toBe(100);
		expect(totais.totalNota).toBe(100);
	});

	it("CST 040 (com origem) também zera ICMS próprio", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 2,
					valorUnitario: 50,
					cst: "040",
					baseIcms: 100,
					aliquotaIcms: 12,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.totalProdutos).toBe(100);
	});

	it("mistura CST 40 e CST 00: totais de ICMS só do item tributado", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 100,
					cst: "40",
					baseIcms: 100,
					aliquotaIcms: 18,
				},
				{
					quantidade: 1,
					valorUnitario: 50,
					cst: "00",
					baseIcms: 50,
					aliquotaIcms: 18,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(50);
		expect(totais.valorIcms).toBe(9);
		expect(totais.totalProdutos).toBe(150);
		expect(totais.totalNota).toBe(150);
	});

	it("CST 60 (ICMS ST cobrado ant.) zera BC própria — evita rejeição 531", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 1,
					valorUnitario: 4,
					cst: "60",
					baseIcms: 4,
					aliquotaIcms: 18,
				},
			],
			{},
		);

		expect(totais.baseIcms).toBe(0);
		expect(totais.valorIcms).toBe(0);
		expect(totais.totalProdutos).toBe(4);
		expect(totais.totalNota).toBe(4);
	});

	it("inclui frete/seguro/outrasDespesas rateados na base líquida de ICMS e PIS/COFINS", () => {
		const itens = [
			{
				quantidade: 1,
				valorUnitario: 100,
				cst: "00",
				aliquotaIcms: 18,
				cstPis: "01",
				cstCofins: "01",
				aliquotaPis: 1.65,
				aliquotaCofins: 7.6,
			},
			{
				quantidade: 1,
				valorUnitario: 100,
				cst: "00",
				aliquotaIcms: 18,
				cstPis: "01",
				cstCofins: "01",
				aliquotaPis: 1.65,
				aliquotaCofins: 7.6,
			},
		];
		const totaisComerciais = {
			frete: 10,
			seguro: 4,
			outrasDespesas: 6,
			desconto: 20,
		};

		const apiTotais = calcularTotaisFiscaisEmissaoNfe(3, itens, totaisComerciais);
		const sharedTotais = calcularTotaisShared(3, itens, totaisComerciais);

		// BaseLiquida total = 200 - 20 + 10 + 4 + 6 = 200
		expect(apiTotais.baseIcms).toBe(200);
		expect(apiTotais.valorIcms).toBe(36);
		expect(apiTotais.valorPis).toBe(3.3);
		expect(apiTotais.valorCofins).toBe(15.2);
		expect(apiTotais.totalNota).toBe(200);
		expect(sharedTotais).toEqual(apiTotais);
	});

	it("abate ICMS da base de PIS/COFINS no CRT 3 via flag do item ou mapa de CFOP (paridade api vs shared)", () => {
		const itens = [
			{
				quantidade: 1,
				valorUnitario: 100,
				cfop: "5102",
				cst: "00",
				aliquotaIcms: 18,
				cstPis: "01",
				cstCofins: "01",
				aliquotaPis: 1.65,
				aliquotaCofins: 7.6,
			},
		];
		const cfopsAbate = new Map([["5102", true]]);

		const apiTotais = calcularTotaisFiscaisEmissaoNfe(
			3,
			itens,
			{ frete: 10, desconto: 10 },
			{ abaterIcmsBasePorCfop: cfopsAbate },
		);
		const sharedTotais = calcularTotaisShared(
			3,
			itens,
			{ frete: 10, desconto: 10 },
			{ abaterIcmsBasePorCfop: cfopsAbate },
		);

		// BaseLiquida = 100; vICMS = 18; Base PIS/COFINS = 82
		expect(apiTotais.valorIcms).toBe(18);
		expect(apiTotais.valorPis).toBe(1.35);
		expect(apiTotais.valorCofins).toBe(6.23);
		expect(sharedTotais).toEqual(apiTotais);
	});

	it("alinha shared com api para CST PIS/COFINS 03 (qtde) e 49 (outr)", () => {
		const itens = [
			{
				quantidade: 5,
				valorUnitario: 20,
				cst: "00",
				cstPis: "03",
				cstCofins: "49",
				aliquotaPis: 0.5,
				aliquotaCofins: 3,
			},
		];

		const apiTotais = calcularTotaisFiscaisEmissaoNfe(3, itens, {});
		const sharedTotais = calcularTotaisShared(3, itens, {});

		// PIS CST 03: 5 * 0.5 = 2.50; COFINS CST 49: 100 * 3% = 3.00
		expect(apiTotais.valorPis).toBe(2.5);
		expect(apiTotais.valorCofins).toBe(3);
		expect(sharedTotais).toEqual(apiTotais);
	});

	it("arredonda meio centavo (7.5 x 174.67 = 1310.025) para 1310.03 em API e shared, fechando 1310.01 com desconto 0.02", () => {
		const itens = [
			{
				quantidade: 7.5,
				valorUnitario: 174.67,
				desconto: 0.02,
				csosn: "102",
			},
		];

		const apiTotais = calcularTotaisFiscaisEmissaoNfe(1, itens, {});
		const sharedTotais = calcularTotaisShared(1, itens, {});

		expect(apiTotais.totalProdutos).toBe(1310.03);
		expect(apiTotais.desconto).toBe(0.02);
		expect(apiTotais.totalNota).toBe(1310.01);
		expect(sharedTotais).toEqual(apiTotais);
	});
});
