import { describe, expect, it } from "vitest";
import { aliquotasEfetivasParaEmissao } from "./simular-valor-reforma-tributaria.js";

describe("alíquotas efetivas da reforma no cadastro", () => {
	it("mantém alíquotas efetivas da emissão a partir das nominais", () => {
		expect(
			aliquotasEfetivasParaEmissao({
				aliquotaCbs: 0.9,
				aliquotaIbsUf: 0.1,
				aliquotaIbsMun: 0,
				percentualReducaoCbs: 60,
				percentualReducaoIbs: 60,
			}),
		).toEqual({ aliquotacbs: "0.3600", aliquotaiibs: "0.0400" });
	});
});
