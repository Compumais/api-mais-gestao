import { describe, expect, it } from "vitest";
import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import {
	aplicarTributacaoPadraoNaturezaNoItem,
	naturezaPorCodigoCfop,
} from "./aplicar-tributacao-padrao-natureza-item";

const itemProduto: ItemNfe = {
	descricao: "Produto",
	ncm: "22021000",
	cfop: "5102",
	unidade: "UN",
	quantidade: 1,
	valorUnitario: 10,
	cst: "00",
	csosn: "102",
	cstPis: "07",
	cstCofins: "07",
};

const naturezaPadrao = {
	id: "cfop-1",
	codigo: "5102",
	situacaotributaria: "40",
	situacaotributariasn: "400",
	cstpis: "01",
	cstcofins: "01",
	cstipisaida: "50",
};

describe("aplicarTributacaoPadraoNaturezaNoItem", () => {
	it("natureza com CST padrão sobrescreve o produto no regime normal", () => {
		const resultado = aplicarTributacaoPadraoNaturezaNoItem(
			itemProduto,
			naturezaPadrao,
			false,
		);

		expect(resultado.cst).toBe("40");
		expect(resultado.csosn).toBeUndefined();
		expect(resultado.cstPis).toBe("01");
		expect(resultado.cstCofins).toBe("01");
		expect(resultado.cstIpi).toBe("50");
		expect(resultado.idcfop).toBe("cfop-1");
	});

	it("natureza com CSOSN padrão sobrescreve o produto no Simples", () => {
		const resultado = aplicarTributacaoPadraoNaturezaNoItem(
			itemProduto,
			naturezaPadrao,
			true,
		);

		expect(resultado.csosn).toBe("400");
		expect(resultado.cst).toBeUndefined();
	});

	it("não mistura CST de regime normal quando a empresa é Simples", () => {
		const resultado = aplicarTributacaoPadraoNaturezaNoItem(
			itemProduto,
			{
				id: "cfop-1",
				codigo: "5102",
				situacaotributaria: "40",
				situacaotributariasn: null,
			},
			true,
		);

		expect(resultado.csosn).toBe("102");
		expect(resultado.cst).toBe("00");
	});

	it("natureza sem padrão mantém o CST do produto", () => {
		const resultado = aplicarTributacaoPadraoNaturezaNoItem(
			itemProduto,
			{
				id: "cfop-1",
				codigo: "5102",
				situacaotributaria: null,
				cstpis: "",
			},
			false,
		);

		expect(resultado.cst).toBe("00");
		expect(resultado.cstPis).toBe("07");
		expect(resultado.idcfop).toBe("cfop-1");
	});

	it("natureza com reforma tributária prevalece sobre o ibsCbs do produto", () => {
		const resultado = aplicarTributacaoPadraoNaturezaNoItem(
			{
				...itemProduto,
				ibsCbs: {
					cst: "000",
					cClassTrib: "000001",
					aliquotaIbs: 0.1,
					aliquotaCbs: 0.9,
				},
			},
			{
				id: "cfop-1",
				codigo: "5102",
				cstibs: "200",
				classtributariaibs: "200047",
				aliquotibsuf: "0,1000",
				aliquotibsmun: "0,0200",
				aliquotacbs: "0,9000",
				percentualreducaoibs: "40",
				percentualreducaocbs: "40",
				aliquotacbsnominal: "0,5400",
			},
			false,
		);

		expect(resultado.ibsCbs).toMatchObject({
			cst: "200",
			cClassTrib: "200047",
			aliquotaIbsUf: 0.1,
			aliquotaIbsMun: 0.02,
			aliquotaIbs: 0.12,
			aliquotaCbs: 0.9,
			gRed: {
				pRedAliqIbsUf: 40,
				pRedAliqIbsMun: 40,
				pRedAliqCbs: 40,
			},
		});
	});
});

describe("naturezaPorCodigoCfop", () => {
	it("encontra a natureza pelo código do item", () => {
		expect(
			naturezaPorCodigoCfop("5102", [
				{ id: "a", codigo: "5405" },
				naturezaPadrao,
			])?.id,
		).toBe("cfop-1");
	});
});
