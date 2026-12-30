import { describe, expect, it } from "vitest";
import {
	aplicarGRedIbsCbsNoPayload,
	aplicarIbsCbsPorRegimeCrt,
	crtOmiteIbsCbs,
	montarIbsCbsItemPayload,
	validarIbsCbsItensEmissao,
} from "./ibs-cbs-emissao-nfe.js";

describe("ibs-cbs-emissao-nfe", () => {
	it("identifica CRT do Simples que omite IBSCBS", () => {
		expect(crtOmiteIbsCbs(1)).toBe(true);
		expect(crtOmiteIbsCbs(2)).toBe(true);
		expect(crtOmiteIbsCbs(4)).toBe(true);
		expect(crtOmiteIbsCbs(3)).toBe(false);
	});

	it("monta payload quando CST e classificação estão preenchidos", () => {
		const ibs = montarIbsCbsItemPayload({
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbs: 0.1,
			aliquotaCbs: 0.9,
		});
		expect(ibs).toEqual({
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbs: 0.1,
			aliquotaCbs: 0.9,
		});
	});

	it("mantém ibsCbs do Simples quando o cálculo oficial já preencheu os valores", () => {
		const itens = [
			{
				descricao: "Produto",
				ibsCbs: {
					cst: "000",
					cClassTrib: "000001",
					valoresOficiais: {
						vBC: 10,
						pIBSUF: 1,
						pIBSMun: 0,
						pCBS: 2,
						vIBSUF: 0.1,
						vIBSMun: 0,
						vIBS: 0.1,
						vCBS: 0.2,
					},
				},
			},
		];
		const resultado = aplicarIbsCbsPorRegimeCrt(itens, 1);
		expect(resultado[0].ibsCbs?.valoresOficiais?.vCBS).toBe(0.2);
	});

	it("omite ibsCbs do payload no Simples Nacional", () => {
		const itens = [
			{
				descricao: "Produto",
				ibsCbs: { cst: "000", cClassTrib: "000001" },
			},
		];
		const resultado = aplicarIbsCbsPorRegimeCrt(itens, 1);
		expect(resultado[0].ibsCbs).toBeUndefined();
	});

	it("mantém ibsCbs no Lucro Presumido", () => {
		const itens = [
			{
				descricao: "Produto",
				ibsCbs: { cst: "000", cClassTrib: "000001" },
			},
		];
		const resultado = aplicarIbsCbsPorRegimeCrt(itens, 3);
		expect(resultado[0].ibsCbs?.cst).toBe("000");
	});

	it("não valida IBSCBS quando CRT é SN", () => {
		const pendencias = validarIbsCbsItensEmissao(
			[{ ibsCbs: { cst: "000", cClassTrib: "999999" }, descricao: "X" }],
			"nfe",
			1,
		);
		expect(pendencias).toEqual([]);
	});

	it("exige IBS/CBS no Lucro Real/Presumido quando o item não tem", () => {
		const pendencias = validarIbsCbsItensEmissao(
			[{ descricao: "Água" }],
			"nfce",
			3,
		);
		expect(pendencias.length).toBe(1);
		expect(pendencias[0]).toContain("Água:");
		expect(pendencias[0]).toContain("IBS/CBS");
	});

	it("valida classificação inválida no LP", () => {
		const pendencias = validarIbsCbsItensEmissao(
			[{ ibsCbs: { cst: "000", cClassTrib: "999999" }, descricao: "X" }],
			"nfe",
			3,
		);
		expect(pendencias.length).toBe(1);
		expect(pendencias[0]).toContain("X:");
	});

	it("CST 200 / 200047 deriva gRed 40% do catálogo com alíquotas nominais", () => {
		const ibs = aplicarGRedIbsCbsNoPayload(
			{
				cst: "200",
				cClassTrib: "200047",
				aliquotaIbs: 0.06,
				aliquotaCbs: 0.54,
			},
			{
				percentualreducaoibs: null,
				percentualreducaocbs: null,
				aliquotaiibs: "0.0600",
				aliquotacbs: "0.5400",
			},
		);

		expect(ibs.gRed).toEqual({
			pRedAliqIbsUf: 40,
			pRedAliqIbsMun: 40,
			pRedAliqCbs: 40,
		});
		expect(ibs.aliquotaIbsUf).toBe(0.1);
		expect(ibs.aliquotaIbsMun).toBe(0);
		expect(ibs.aliquotaCbs).toBe(0.9);
	});

	it("usa % redução IBS/CBS do cadastro quando preenchido", () => {
		const ibs = aplicarGRedIbsCbsNoPayload(
			{ cst: "200", cClassTrib: "200047" },
			{
				percentualreducaoibs: "40",
				percentualreducaocbs: "40",
				aliquotibsuf: "0.1000",
				aliquotibsmun: "0.0000",
				aliquotacbsnominal: "0.9000",
			},
		);

		expect(ibs.gRed?.pRedAliqIbsUf).toBe(40);
		expect(ibs.gRed?.pRedAliqCbs).toBe(40);
		expect(ibs.aliquotaIbsUf).toBe(0.1);
		expect(ibs.aliquotaCbs).toBe(0.9);
	});

	it("não monta gRed quando CST não exige redução", () => {
		const ibs = aplicarGRedIbsCbsNoPayload({
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbs: 0.1,
			aliquotaCbs: 0.9,
		});

		expect(ibs.gRed).toBeUndefined();
		expect(ibs.aliquotaIbs).toBe(0.1);
		expect(ibs.aliquotaCbs).toBe(0.9);
	});
});
