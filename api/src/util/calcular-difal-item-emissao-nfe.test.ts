import { describe, expect, it } from "vitest";
import {
	calcularDifalItemEmissaoNfe,
	resolverAliquotaInterestadualIcms,
} from "@/util/calcular-difal-item-emissao-nfe.js";

describe("calcularDifalItemEmissaoNfe (EC 87/2015 + ADI 5469)", () => {
	it("calcula DIFAL + FCP em venda interestadual CRT=3 para consumidor final não contribuinte (SP -> BA)", () => {
		const difal = calcularDifalItemEmissaoNfe({
			crt: 3,
			ufEmitente: "SP",
			ufDestinatario: "BA",
			idDest: 2,
			indFinal: 1,
			indIEDest: 9,
			cst: "00",
			orig: 0,
			baseCalculo: 1000,
			aliquotaFcpUfDest: 2,
		});

		// SP -> BA: inter = 7%, interna BA = 20.5%, dif = 13.5% => vICMSUFDest = 135.00; FCP 2% = 20.00
		expect(difal).toEqual({
			vBCUFDest: 1000,
			vBCFCPUFDest: 1000,
			pFCPUFDest: 2,
			pICMSUFDest: 20.5,
			pICMSInter: 7,
			pICMSInterPart: 100,
			vFCPUFDest: 20,
			vICMSUFDest: 135,
			vICMSUFRemet: 0,
		});
	});

	it("usa alíquota interestadual de 4% para mercadoria importada (orig=1/2/3/8)", () => {
		expect(
			resolverAliquotaInterestadualIcms({
				ufEmitente: "SP",
				ufDestinatario: "RJ",
				orig: 1,
			}),
		).toBe(4);

		const difal = calcularDifalItemEmissaoNfe({
			crt: 3,
			ufEmitente: "SP",
			ufDestinatario: "RJ",
			idDest: 2,
			indFinal: 1,
			indIEDest: 9,
			cst: "00",
			orig: 2,
			baseCalculo: 500,
		});

		// RJ interna 20% - 4% = 16% de 500 = 80.00
		expect(difal?.pICMSInter).toBe(4);
		expect(difal?.vICMSUFDest).toBe(80);
	});

	it("dispensa DIFAL para Simples Nacional (CRT 1/2/4 — ADI 5469)", () => {
		for (const crt of [1, 2, 4]) {
			const difal = calcularDifalItemEmissaoNfe({
				crt,
				ufEmitente: "SP",
				ufDestinatario: "BA",
				idDest: 2,
				indFinal: 1,
				indIEDest: 9,
				baseCalculo: 1000,
			});
			expect(difal).toBeUndefined();
		}
	});

	it("não gera DIFAL em operação interna, para contribuinte (indIEDest=1) ou CST 40/60", () => {
		expect(
			calcularDifalItemEmissaoNfe({
				crt: 3,
				ufEmitente: "SP",
				ufDestinatario: "SP",
				idDest: 1,
				indFinal: 1,
				indIEDest: 9,
				baseCalculo: 100,
			}),
		).toBeUndefined();

		expect(
			calcularDifalItemEmissaoNfe({
				crt: 3,
				ufEmitente: "SP",
				ufDestinatario: "RJ",
				idDest: 2,
				indFinal: 1,
				indIEDest: 1,
				baseCalculo: 100,
			}),
		).toBeUndefined();

		expect(
			calcularDifalItemEmissaoNfe({
				crt: 3,
				ufEmitente: "SP",
				ufDestinatario: "RJ",
				idDest: 2,
				indFinal: 1,
				indIEDest: 9,
				cst: "60",
				baseCalculo: 100,
			}),
		).toBeUndefined();
	});
});
