import { describe, expect, it } from "vitest";
import {
	candidatosEanEquivalentes,
	eansEquivalentes,
	extrairTermosBuscaProduto,
	nomesClaramenteDiferentes,
} from "./coerencia-vinculo-produto-importacao.js";

describe("coerenciaVinculoProdutoImportacao", () => {
	it("extrai termo útil de nome completo da nota", () => {
		expect(extrairTermosBuscaProduto("BATATA MAIS BATATA 2KG")).toContain(
			"batata",
		);
	});

	it("reconhece batata e tônica como nomes claramente diferentes", () => {
		expect(
			nomesClaramenteDiferentes(
				"BATATA MAIS BATATA 2KG",
				"TONICA ANTARCTICA LATA 350ML",
			),
		).toBe(true);
	});

	it("aceita equivalência DUN-14 com EAN-13", () => {
		expect(eansEquivalentes("07891000100103", "7891000100103")).toBe(true);
		expect(candidatosEanEquivalentes("07891000100103")).toEqual(
			expect.arrayContaining(["07891000100103", "7891000100103"]),
		);
	});
});
