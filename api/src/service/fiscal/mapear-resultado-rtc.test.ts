import { describe, expect, it } from "vitest";
import {
	mapearIbsCbsRegimeRegular,
	mapearIbsCbsSimples,
	mensagemInconsistenciaRtc,
} from "./mapear-resultado-rtc.js";

describe("mapear-resultado-rtc", () => {
	it("traduz inconsistência oficial", () => {
		expect(
			mensagemInconsistenciaRtc({
				estadoItem: "INCONSISTENCIA_ENTRADA",
				erros: [{ code: "REG-011", detail: "NCM não vinculada" }],
			}),
		).toBe("REG-011: NCM não vinculada");
	});

	it("aceita cálculo simulado", () => {
		expect(
			mensagemInconsistenciaRtc({ estadoItem: "CALCULO_SIMULADO" }),
		).toBeNull();
	});

	it("copia valores oficiais do regime regular", () => {
		const ibs = mapearIbsCbsRegimeRegular({
			IBSCBS: {
				CST: "200",
				cClassTrib: "200028",
				gIBSCBS: {
					vBC: "1200.00",
					vIBS: "0.48",
					gIBSUF: {
						pIBSUF: "0.05",
						gRed: { pRedAliq: "60.00", pAliqEfet: "0.02" },
						vIBSUF: "0.24",
					},
					gIBSMun: {
						pIBSMun: "0.05",
						gRed: { pRedAliq: "60.00", pAliqEfet: "0.02" },
						vIBSMun: "0.24",
					},
					gCBS: {
						pCBS: "8.80",
						gRed: { pRedAliq: "60.00", pAliqEfet: "3.52" },
						vCBS: "42.24",
					},
				},
			},
		});

		expect(ibs?.valoresOficiais?.vCBS).toBe(42.24);
		expect(ibs?.valoresOficiais?.pAliqEfetCbs).toBe(3.52);
		expect(ibs?.gRed?.pRedAliqCbs).toBe(60);
	});

	it("copia IBS e CBS do Simples em um único valor de IBS", () => {
		const ibs = mapearIbsCbsSimples(
			{ pIBSSN: "1.525", vIBSSN: "15.25", pCBSSN: "2.475", vCBSSN: "24.75" },
			{ cst: "000", cClassTrib: "000001" },
			1000,
		);
		expect(ibs?.valoresOficiais?.vIBSUF).toBe(15.25);
		expect(ibs?.valoresOficiais?.vIBSMun).toBe(0);
		expect(ibs?.valoresOficiais?.vCBS).toBe(24.75);
	});
});
