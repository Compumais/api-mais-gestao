import { describe, expect, it } from "vitest";
import {
	type ItemValidacaoTotaisNfe,
	validarTotaisNfe,
} from "@/service/fiscal/validar-totais-nfe.js";

function item(parcial: Partial<ItemValidacaoTotaisNfe> = {}): ItemValidacaoTotaisNfe {
	return {
		descricao: "Produto",
		ncm: "22084000",
		cfop: "5102",
		unidade: "UN",
		quantidade: 1,
		valorUnitario: 100,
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

describe("validarTotaisNfe — bordas encontradas pelo Challenger do M2", () => {
	it("rejeita 528 quando a diferença real é 0,014 (> 0,01)", () => {
		const r = validarTotaisNfe({
			crt: 3,
			itens: [item({ vICMS: 18.014 })],
		});
		expect(r.some((v) => v.cStat === "528")).toBe(true);
	});

	it("continua aceitando diferença de exatamente 0,01", () => {
		const r = validarTotaisNfe({
			crt: 3,
			itens: [item({ vICMS: 18.01 })],
		});
		expect(r.some((v) => v.cStat === "528")).toBe(false);
	});

	it("rejeita 869 para vTroco negativo mesmo com sum(vPag) === vNF", () => {
		const r = validarTotaisNfe({
			crt: 3,
			itens: [item()],
			icmsTotInformado: { vProd: 100, vBC: 100, vICMS: 18, vNF: 100 },
			pagamento: { formas: [{ tPag: "01", vPag: 100 }], vTroco: -5 },
		});
		expect(r.some((v) => v.cStat === "869")).toBe(true);
	});

	it("não gera 531/532 falsos para CSOSN 900 com ICMS próprio", () => {
		const r = validarTotaisNfe({
			crt: 1,
			itens: [
				item({
					cst: undefined,
					csosn: "900",
					vBC: 100,
					pICMS: 18,
					vICMS: 18,
				}),
			],
			icmsTotInformado: { vProd: 100, vBC: 100, vICMS: 18, vNF: 100 },
		});
		expect(r.some((v) => v.cStat === "531")).toBe(false);
		expect(r.some((v) => v.cStat === "532")).toBe(false);
	});
});
