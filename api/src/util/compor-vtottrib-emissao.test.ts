import { describe, expect, it } from "vitest";
import {
	aplicarVTotTribNosItens,
	comporValorTributosAproximados,
} from "./compor-vtottrib-emissao.js";

describe("comporValorTributosAproximados", () => {
	it("usa IBS+CBS quando não há IBPT (fixture nota 64: 0,01 + 0,52)", () => {
		expect(
			comporValorTributosAproximados({
				valorIbpt: 0,
				valorIbs: 0.01,
				valorCbs: 0.52,
			}),
		).toBe(0.53);
	});

	it("soma IBPT e IBS/CBS sem duplicar porque a tabela IBPT não tem essas colunas", () => {
		expect(
			comporValorTributosAproximados({
				valorIbpt: 1.2,
				valorIbs: 0.01,
				valorCbs: 0.52,
			}),
		).toBe(1.73);
	});

	it("não inventa valor quando IBPT e IBS/CBS estão zerados", () => {
		expect(comporValorTributosAproximados({})).toBe(0);
	});
});

describe("aplicarVTotTribNosItens", () => {
	it("preenche valorTributosAproximados com IBS+CBS oficiais do item", () => {
		const [item] = aplicarVTotTribNosItens([
			{
				descricao: "BALA DE GELATINA",
				ncm: "17049020",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 5,
				ibsCbs: {
					cst: "000",
					cClassTrib: "000001",
					valoresOficiais: {
						vBC: 5,
						pIBSUF: 0.1,
						pIBSMun: 0,
						pCBS: 10.4,
						vIBSUF: 0.01,
						vIBSMun: 0,
						vIBS: 0.01,
						vCBS: 0.52,
					},
				},
			},
		]);

		expect(item?.valorTributosAproximados).toBe(0.53);
	});
});
