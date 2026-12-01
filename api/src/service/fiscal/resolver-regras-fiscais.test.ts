import { describe, expect, it } from "vitest";
import { REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO } from "./garantir-regras-fiscais-seed.js";
import { regraVigenteNaData } from "./regra-vigente.js";
import { resolverRegrasFiscais } from "./resolver-regras-fiscais.js";

describe("regraVigenteNaData", () => {
	it("aceita data dentro da vigência aberta", () => {
		expect(
			regraVigenteNaData({
				vigenciaInicio: "2020-01-01",
				vigenciaFim: null,
				dataOperacao: "2026-08-19T18:17:06-03:00",
			}),
		).toBe(true);
	});

	it("rejeita data após vigencia_fim", () => {
		expect(
			regraVigenteNaData({
				vigenciaInicio: "2010-01-01",
				vigenciaFim: "2020-12-31",
				dataOperacao: "2026-08-19",
			}),
		).toBe(false);
	});
});

describe("resolverRegrasFiscais", () => {
	it("ignora regra fora da vigência e ordena por prioridade", () => {
		const vigentes = resolverRegrasFiscais({
			contexto: {
				dataOperacao: "2026-08-19",
				ufEmitente: "MG",
				ncm: "22084000",
			},
			regras: [
				{
					ruleId: "A",
					prioridade: 10,
					vigenciaInicio: "2000-01-01",
					status: "validado",
					condicoes: { escopo: "operacao", ncm: "22084000" },
					resultado: {},
				},
				{
					ruleId: "B",
					prioridade: 90,
					vigenciaInicio: "2000-01-01",
					vigenciaFim: "2010-01-01",
					status: "validado",
					condicoes: { escopo: "operacao", ncm: "22084000" },
					resultado: {},
				},
				{
					ruleId: "C",
					prioridade: 50,
					vigenciaInicio: "2000-01-01",
					status: "validado",
					condicoes: { escopo: "operacao", ncm: "22084000" },
					resultado: {},
				},
			],
		});

		expect(vigentes.map((regra) => regra.ruleId)).toEqual(["C", "A"]);
	});

	it("avalia condições de regras estruturais em vez de dar curto-circuito cego", () => {
		const crt3Interestadual = resolverRegrasFiscais({
			regras: REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO,
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 3,
				idDest: 2,
				cfop: "6102",
				cst: "00",
				consumidorFinal: true,
				contribuinteIcms: false,
			},
		});
		expect(crt3Interestadual.map((r) => r.ruleId)).toEqual([
			"NAC-DIFAL-EC87-NAO-CONTRIB-CRT3",
		]);

		const simplesInterestadual = resolverRegrasFiscais({
			regras: REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO,
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 1,
				idDest: 2,
				cfop: "6102",
				csosn: "102",
				consumidorFinal: true,
				contribuinteIcms: false,
			},
		});
		expect(simplesInterestadual.map((r) => r.ruleId)).toEqual([
			"NAC-DIFAL-EC87-SN-STF-ADI5469",
		]);

		const internaContribuinte = resolverRegrasFiscais({
			regras: REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO,
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 3,
				idDest: 1,
				cfop: "5102",
				cst: "00",
				consumidorFinal: false,
				contribuinteIcms: true,
			},
		});
		expect(internaContribuinte).toEqual([]);
	});

	it("casa cfop_lista, csosn, cst e mantém regras estruturais legadas sem filtros", () => {
		const legadoSemFiltros = {
			ruleId: "NAC-CFOP-IDDEST-001",
			prioridade: 10,
			vigenciaInicio: "2006-01-01",
			status: "validado",
			condicoes: { escopo: "estrutural" as const, tipo: "cfop_vs_id_dest" },
			resultado: {},
		};

		const casou5405 = resolverRegrasFiscais({
			regras: [...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO, legadoSemFiltros],
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 1,
				idDest: 1,
				cfop: "5405",
				csosn: "500",
			},
		});
		expect(casou5405.map((r) => r.ruleId)).toEqual([
			"NAC-ST-ANTERIOR-5405-6404",
			"NAC-ST-ANTERIOR-CSOSN-500",
			"NAC-CFOP-IDDEST-001",
		]);

		const casouCst60 = resolverRegrasFiscais({
			regras: [...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO, legadoSemFiltros],
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 3,
				idDest: 2,
				cfop: "6404",
				cst: "60",
			},
		});
		expect(casouCst60.map((r) => r.ruleId)).toEqual([
			"NAC-ST-ANTERIOR-5405-6404",
			"NAC-ST-ANTERIOR-CST-60",
			"NAC-CFOP-IDDEST-001",
		]);

		const naoCasou5401 = resolverRegrasFiscais({
			regras: [...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO, legadoSemFiltros],
			contexto: {
				dataOperacao: "2026-08-19",
				crt: 1,
				idDest: 1,
				cfop: "5401",
				csosn: "102",
			},
		});
		expect(naoCasou5401.map((r) => r.ruleId)).toEqual(["NAC-CFOP-IDDEST-001"]);
	});
});
