import { describe, expect, it } from "vitest";
import {
	type ItemValidacaoTotaisNfe,
	validarTotaisNfe,
} from "@/service/fiscal/validar-totais-nfe.js";

function itemVetorBase(
	parcial: Partial<ItemValidacaoTotaisNfe> = {},
): ItemValidacaoTotaisNfe {
	return {
		descricao: "Produto Vetor",
		ncm: "22084000",
		cfop: "5102",
		unidade: "UN",
		quantidade: 2,
		valorUnitario: 50,
		cst: "00",
		vBC: 100,
		pICMS: 18,
		vICMS: 18,
		cstPis: "01",
		cstCofins: "01",
		aliquotaPis: 1.65,
		aliquotaCofins: 7.6,
		vPIS: 1.65,
		vCOFINS: 7.6,
		...parcial,
	};
}

describe("validarTotaisNfe — compatibilidade retroativa + 26 invariantes vetoriais", () => {
	it("mantém compatibilidade legada com TOTAIS_OK e TOTAL_DIVERGENTE (vProd, vNF, vDesc, vFrete, vSeg, vOutro)", () => {
		const ok = validarTotaisNfe({
			crt: 3,
			itens: [itemVetorBase()],
			totais: { frete: 10, seguro: 5, desconto: 5, outrasDespesas: 2 },
			totaisInformados: {
				vProd: 100,
				vNF: 112,
				vDesc: 5,
				vFrete: 10,
				vSeg: 5,
				vOutro: 2,
			},
		});
		expect(ok).toHaveLength(1);
		expect(ok[0]).toMatchObject({ status: "VALIDO", code: "TOTAIS_OK" });

		const divergentes = validarTotaisNfe({
			crt: 3,
			itens: [itemVetorBase()],
			totais: { frete: 10, seguro: 5, desconto: 5, outrasDespesas: 2 },
			totaisInformados: {
				vProd: 99,
				vNF: 1,
				vDesc: 4,
				vFrete: 9,
				vSeg: 4,
				vOutro: 1,
			},
		});
		expect(divergentes.map((v) => v.cStat)).toEqual([
			"564",
			"610",
			"537",
			"535",
			"536",
			"604",
		]);
		expect(divergentes.every((v) => v.code === "TOTAL_DIVERGENTE")).toBe(true);
		expect(
			divergentes.every((v) => v.tipoInconsistencia === "BUG_DE_SISTEMA"),
		).toBe(true);
	});

	describe("528 — Horizontal ICMS (vBC * pICMS == vICMS)", () => {
		it("rejeita 528 no CRT 3 para CST 00/10/20/70 quando vICMS diverge além de R$ 0,01", () => {
			for (const cst of ["00", "10", "20", "70"]) {
				const res = validarTotaisNfe({
					crt: 3,
					itens: [itemVetorBase({ cst, vBC: 100, pICMS: 18, vICMS: 17.5 })],
				});
				expect(res.some((v) => v.cStat === "528")).toBe(true);
				expect(res.find((v) => v.cStat === "528")?.itemIndex).toBe(1);
			}
		});

		it("aceita tolerância <= 0,01 e isenta CRT 1/2/4, CST 40/51/60 e finNFe 3/4", () => {
			const toleranciaOk = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase({ vBC: 100, pICMS: 18, vICMS: 18.01 })],
			});
			expect(toleranciaOk[0]?.code).toBe("TOTAIS_OK");

			const simplesOk = validarTotaisNfe({
				crt: 1,
				itens: [
					itemVetorBase({
						cst: undefined,
						csosn: "102",
						vBC: 100,
						pICMS: 18,
						vICMS: 0,
					}),
				],
			});
			expect(simplesOk[0]?.code).toBe("TOTAIS_OK");

			for (const cstIsento of ["40", "51", "60"]) {
				const res = validarTotaisNfe({
					crt: 3,
					itens: [
						itemVetorBase({ cst: cstIsento, vBC: 100, pICMS: 18, vICMS: 0 }),
					],
				});
				expect(res.some((v) => v.cStat === "528")).toBe(false);
			}

			const devolucaoOk = validarTotaisNfe({
				crt: 3,
				finNFe: 4,
				itens: [itemVetorBase({ cst: "00", vBC: 100, pICMS: 18, vICMS: 10 })],
			});
			expect(devolucaoOk.some((v) => v.cStat === "528")).toBe(false);
		});
	});

	describe("Invariantes verticais ICMSTot e ISSQNtot (21 códigos)", () => {
		it("valida todos os 20 códigos verticais de ICMSTot (531..685)", () => {
			const itens: ItemValidacaoTotaisNfe[] = [
				itemVetorBase({
					vProd: 100,
					vBC: 100,
					pICMS: 18,
					vICMS: 18,
					vICMSDeson: 5,
					indDeduzDeson: 1,
					vFCP: 2,
					vBCST: 140,
					vST: 7.2,
					vFCPST: 2.8,
					vFCPSTRet: 1.5,
					vFrete: 10,
					vSeg: 4,
					vDesc: 6,
					vII: 3,
					vIPI: 8,
					vIPIDevol: 2,
					vPIS: 1.65,
					vCOFINS: 7.6,
					vOutro: 1,
					vTotTrib: 25,
				}),
			];

			// vNF = 100 - 6 - 5 + 7.2 + 2.8 + 10 + 4 + 1 + 3 + 8 + 2 = 127.00
			const passando = validarTotaisNfe({
				crt: 3,
				itens,
				icmsTotInformado: {
					vBC: 100,
					vICMS: 18,
					vICMSDeson: 5,
					vFCP: 2,
					vBCST: 140,
					vST: 7.2,
					vFCPST: 2.8,
					vFCPSTRet: 1.5,
					vProd: 100,
					vFrete: 10,
					vSeg: 4,
					vDesc: 6,
					vII: 3,
					vIPI: 8,
					vIPIDevol: 2,
					vPIS: 1.65,
					vCOFINS: 7.6,
					vOutro: 1,
					vNF: 127,
					vTotTrib: 25,
				},
			});
			expect(passando[0]?.code).toBe("TOTAIS_OK");

			const falhando = validarTotaisNfe({
				crt: 3,
				itens,
				icmsTotInformado: {
					vBC: 999,
					vICMS: 999,
					vICMSDeson: 999,
					vFCP: 999,
					vBCST: 999,
					vST: 999,
					vFCPST: 999,
					vFCPSTRet: 999,
					vProd: 999,
					vFrete: 999,
					vSeg: 999,
					vDesc: 999,
					vII: 999,
					vIPI: 999,
					vIPIDevol: 999,
					vPIS: 999,
					vCOFINS: 999,
					vOutro: 999,
					vNF: 999,
					vTotTrib: 999,
				},
			});
			const cStats = falhando.map((v) => v.cStat);
			expect(cStats).toEqual([
				"531",
				"532",
				"795",
				"533",
				"534",
				"564",
				"535",
				"536",
				"537",
				"601",
				"538",
				"602",
				"603",
				"604",
				"861",
				"862",
				"859",
				"863",
				"610",
				"685",
			]);
		});

		it("exclui item com indTot=0 do somatório 564 e separa PIS/COFINS de ISSQN (602/603 vs 608/609)", () => {
			const itens: ItemValidacaoTotaisNfe[] = [
				itemVetorBase({
					vProd: 100,
					indTot: 1,
					vPIS: 1.65,
					vCOFINS: 7.6,
				}),
				itemVetorBase({
					vProd: 40,
					indTot: 0,
					vBC: 0,
					vICMS: 0,
					vPIS: 0,
					vCOFINS: 0,
				}),
				itemVetorBase({
					vProd: 50,
					vBC: 0,
					vICMS: 0,
					cst: "40",
					issqn: { vBC: 50, vISSQN: 2.5, vPIS: 0.83, vCOFINS: 3.8 },
				}),
			];

			// ICMSTot.vProd = 100 (ignora indTot=0 e ISSQN)
			// ICMSTot.vPIS = 1.65, vCOFINS = 7.6; ISSQNtot.vPIS = 0.83, vCOFINS = 3.8
			// vNF = 100 + 50 (vServ) = 150
			const ok = validarTotaisNfe({
				crt: 3,
				itens,
				icmsTotInformado: {
					vProd: 100,
					vPIS: 1.65,
					vCOFINS: 7.6,
					vNF: 150,
				},
				issqnTotInformado: {
					vServ: 50,
					vPIS: 0.83,
					vCOFINS: 3.8,
				},
			});
			expect(ok[0]?.code).toBe("TOTAIS_OK");

			const erroIssqn = validarTotaisNfe({
				crt: 3,
				itens,
				issqnTotInformado: {
					vServ: 50,
					vPIS: 1.65,
					vCOFINS: 7.6,
				},
			});
			expect(erroIssqn.map((v) => v.cStat)).toEqual(["608", "609"]);
		});

		it("610 não deduz vICMSDeson quando indDeduzDeson=0 e ignora vFCP / vFCPSTRet", () => {
			const res = validarTotaisNfe({
				crt: 3,
				itens: [
					itemVetorBase({
						vProd: 100,
						vICMSDeson: 10,
						indDeduzDeson: 0,
						vFCP: 2,
						vFCPSTRet: 3,
					}),
				],
				icmsTotInformado: {
					vProd: 100,
					vICMSDeson: 10,
					vFCP: 2,
					vFCPSTRet: 3,
					vNF: 100,
				},
			});
			expect(res[0]?.code).toBe("TOTAIS_OK");
		});
	});

	describe("Invariantes financeiros e de pagamento (851, 767/865, 866, 869)", () => {
		it("851 rejeita soma das duplicatas divergente de fat.vLiq", () => {
			const erro = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				cobranca: {
					fat: { vOrig: 100, vDesc: 0, vLiq: 100 },
					duplicatas: [
						{ nDup: "001", dVenc: "2026-12-01", vDup: 50 },
						{ nDup: "002", dVenc: "2027-01-01", vDup: 40 },
					],
				},
			});
			expect(erro.some((v) => v.cStat === "851")).toBe(true);

			const ok = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				cobranca: {
					fat: { vOrig: 100, vDesc: 0, vLiq: 100 },
					duplicatas: [
						{ nDup: "001", dVenc: "2026-12-01", vDup: 50 },
						{ nDup: "002", dVenc: "2027-01-01", vDup: 50 },
					],
				},
			});
			expect(ok[0]?.code).toBe("TOTAIS_OK");
		});

		it("865 rejeita pagamento menor que vNF e 767 aplica para NFC-e legado 3.10", () => {
			const rej865 = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 90 }] },
			});
			expect(rej865.some((v) => v.cStat === "865")).toBe(true);

			const rej767 = validarTotaisNfe({
				crt: 3,
				modelo: "65",
				versao: "3.10",
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 90 }] },
			});
			expect(rej767.some((v) => v.cStat === "767")).toBe(true);
		});

		it("866 rejeita pagamento maior que vNF sem troco e 869 rejeita troco incorreto", () => {
			const rej866 = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 120 }] },
			});
			expect(rej866.some((v) => v.cStat === "866")).toBe(true);

			const rej869 = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 120 }], vTroco: 10 },
			});
			expect(rej869.some((v) => v.cStat === "869")).toBe(true);

			const trocoSemExcesso = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 100 }], vTroco: 5 },
			});
			expect(trocoSemExcesso.some((v) => v.cStat === "869")).toBe(true);

			const trocoOk = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "01", vPag: 120 }], vTroco: 20 },
			});
			expect(trocoOk[0]?.code).toBe("TOTAIS_OK");
		});

		it("isenta tPag=90 (Sem Pagamento) e finNFe=4 (Devolução) das rejeições de pagamento", () => {
			const semPagamento = validarTotaisNfe({
				crt: 3,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "90", vPag: 0 }] },
			});
			expect(semPagamento[0]?.code).toBe("TOTAIS_OK");

			const devolucao = validarTotaisNfe({
				crt: 3,
				finNFe: 4,
				itens: [itemVetorBase()],
				pagamento: { formas: [{ tPag: "90", vPag: 0 }] },
			});
			expect(devolucao[0]?.code).toBe("TOTAIS_OK");
		});
	});

	it("aprova vetor multi-item completo com TOTAIS_OK", () => {
		const res = validarTotaisNfe({
			crt: 3,
			modelo: "55",
			itens: [
				itemVetorBase({
					quantidade: 1,
					valorUnitario: 100,
					vProd: 100,
					vBC: 100,
					pICMS: 18,
					vICMS: 18,
					vPIS: 1.65,
					vCOFINS: 7.6,
				}),
				itemVetorBase({
					quantidade: 1,
					valorUnitario: 200,
					vProd: 200,
					vBC: 200,
					pICMS: 18,
					vICMS: 36,
					vPIS: 3.3,
					vCOFINS: 15.2,
				}),
			],
			icmsTotInformado: {
				vProd: 300,
				vBC: 300,
				vICMS: 54,
				vPIS: 4.95,
				vCOFINS: 22.8,
				vNF: 300,
			},
			cobranca: {
				fat: { vOrig: 300, vDesc: 0, vLiq: 300 },
				duplicatas: [
					{ nDup: "001", dVenc: "2026-12-01", vDup: 150 },
					{ nDup: "002", dVenc: "2027-01-01", vDup: 150 },
				],
			},
			pagamento: {
				formas: [{ tPag: "15", vPag: 300 }],
			},
		});

		expect(res).toHaveLength(1);
		expect(res[0]?.code).toBe("TOTAIS_OK");
		expect(res[0]?.status).toBe("VALIDO");
	});
});
