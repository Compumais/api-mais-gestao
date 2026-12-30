import { describe, expect, it } from "vitest";
import {
	OPCOES_CSOSN,
	OPCOES_CST_ICMS,
	OPCOES_CST_IPI_SAIDA,
	OPCOES_CST_PIS_COFINS,
	opcoesCstComValorAtual,
	opcoesCstPadraoNatureza,
	tamanhoCstPadraoNatureza,
} from "./cst-produto-util";

describe("opcoesCstPadraoNatureza", () => {
	it("usa a lista oficial de cada campo da tributação padrão", () => {
		expect(opcoesCstPadraoNatureza("situacaotributaria")).toBe(OPCOES_CST_ICMS);
		expect(opcoesCstPadraoNatureza("situacaotributariasn")).toBe(OPCOES_CSOSN);
		expect(opcoesCstPadraoNatureza("cstpis")).toBe(OPCOES_CST_PIS_COFINS);
		expect(opcoesCstPadraoNatureza("cstcofins")).toBe(OPCOES_CST_PIS_COFINS);
		expect(opcoesCstPadraoNatureza("cstipisaida")).toBe(OPCOES_CST_IPI_SAIDA);
	});

	it("mantém valor legado que não está na lista", () => {
		expect(opcoesCstComValorAtual(OPCOES_CST_ICMS, "040")).toEqual([
			...OPCOES_CST_ICMS,
			{ value: "040", label: "040" },
		]);
		expect(opcoesCstComValorAtual(OPCOES_CST_ICMS, "40")).toBe(OPCOES_CST_ICMS);
	});

	it("define o tamanho de formatação de cada CST padrão", () => {
		expect(tamanhoCstPadraoNatureza("situacaotributariasn")).toBe(3);
		expect(tamanhoCstPadraoNatureza("situacaotributaria")).toBe(2);
		expect(tamanhoCstPadraoNatureza("cstpis")).toBe(2);
	});
});
