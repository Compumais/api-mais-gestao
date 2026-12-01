import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/calculadora-rtc-client.js", () => ({
	calculoRtcHabilitado: () => false,
	ErroCalculadoraRtc: class ErroCalculadoraRtc extends Error {},
	obterUrlsCalculadoraRtc: () => ({
		regimeRegular: "http://calculadora",
		simplesNacional: "http://simples",
		danfse: "http://danfse",
	}),
	postJsonCalculadora: vi.fn(),
}));

import { postJsonCalculadora } from "@/lib/calculadora-rtc-client.js";
import { simularPrecoMercadoriaRtc } from "./aplicar-calculo-rtc.js";

describe("simularPrecoMercadoriaRtc", () => {
	beforeEach(() => {
		vi.mocked(postJsonCalculadora).mockReset();
	});

	it("devolve o imposto por fora sem exigir a flag da emissão", async () => {
		vi.mocked(postJsonCalculadora).mockImplementation(async (_base, caminho) => {
			if (String(caminho).includes("base-calculo")) {
				return { baseRG: 100 };
			}
			return {
				objetos: [
					{
						estadoItem: "CALCULADO",
						tribCalc: {
							IBSCBS: {
								CST: "000",
								cClassTrib: "000001",
								gIBSCBS: {
									vBC: "100.00",
									vIBS: "1.00",
									gIBSUF: { pIBSUF: "0.10", vIBSUF: "0.10" },
									gIBSMun: { pIBSMun: "0.90", vIBSMun: "0.90" },
									gCBS: { pCBS: "0.90", vCBS: "0.90" },
								},
							},
						},
					},
				],
			};
		});

		const resultado = await simularPrecoMercadoriaRtc({
			crt: 3,
			municipioIbge: "3550308",
			uf: "SP",
			preco: 100,
			ncm: "22030000",
			cst: "000",
			cClassTrib: "000001",
		});

		expect(resultado.precoMercadoria).toBe(100);
		expect(resultado.valorIbs).toBe(1);
		expect(resultado.valorCbs).toBe(0.9);
		expect(resultado.total).toBe(101.9);
		expect(resultado.simulado).toBe(false);
	});
});
