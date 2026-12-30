import { describe, expect, it } from "vitest";
import { aplicarTributacaoPadraoCfopNoItem } from "./aplicar-tributacao-padrao-cfop-item.js";

const itemBase = {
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

describe("aplicarTributacaoPadraoCfopNoItem", () => {
	it("natureza com CST padrão sobrescreve o produto no regime normal", () => {
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			itemBase,
			{
				id: "cfop-1",
				idempresa: "emp-1",
				situacaotributaria: "40",
				situacaotributariasn: "400",
				cstpis: "01",
				cstcofins: "01",
				cstipisaida: "50",
			},
			{ crt: 3 },
		);

		expect(resultado.cst).toBe("40");
		expect(resultado.csosn).toBeUndefined();
		expect(resultado.cstPis).toBe("01");
		expect(resultado.cstCofins).toBe("01");
		expect(resultado.cstIpi).toBe("50");
	});

	it("natureza com CSOSN padrão sobrescreve o produto no Simples", () => {
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			itemBase,
			{
				id: "cfop-1",
				idempresa: "emp-1",
				situacaotributaria: "40",
				situacaotributariasn: "400",
			},
			{ crt: 1 },
		);

		expect(resultado.csosn).toBe("400");
		expect(resultado.cst).toBeUndefined();
	});

	it("não mistura CST de regime normal quando a empresa é Simples", () => {
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			itemBase,
			{
				id: "cfop-1",
				idempresa: "emp-1",
				situacaotributaria: "40",
				situacaotributariasn: null,
			},
			{ crt: 1 },
		);

		expect(resultado.csosn).toBe("102");
		expect(resultado.cst).toBe("00");
	});

	it("sem padrão na natureza mantém o produto", () => {
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			itemBase,
			{
				id: "cfop-1",
				idempresa: "emp-1",
				situacaotributaria: null,
				situacaotributariasn: "  ",
				cstpis: null,
				cstcofins: "",
				cstipisaida: null,
			},
			{ crt: 3 },
		);

		expect(resultado.cst).toBe("00");
		expect(resultado.csosn).toBe("102");
		expect(resultado.cstPis).toBe("07");
		expect(resultado.cstCofins).toBe("07");
		expect(resultado.cstIpi).toBeUndefined();
	});

	it("natureza com reforma tributária sobrescreve IBS/CBS do item", () => {
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			{
				...itemBase,
				ibsCbs: {
					cst: "000",
					cClassTrib: "000001",
					aliquotaIbs: 0.1,
					aliquotaCbs: 0.9,
				},
			},
			{
				id: "cfop-ref",
				idempresa: "emp-1",
				cstibs: "200",
				classtributariaibs: "200047",
				aliquotibsuf: "0.1000",
				aliquotibsmun: "0.0200",
				aliquotacbs: "0.9000",
				percentualreducaoibs: "40",
				percentualreducaocbs: "40",
				percentualdiferimentoibs: "10",
				percentualcreditopresumidocbs: "5",
			},
			{ crt: 3 },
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
			gDif: {
				pDifIbsUf: 10,
				pDifIbsMun: 10,
			},
			gCredPres: {
				pCredPresCbs: 5,
			},
		});
	});

	it("natureza sem classificação IBS/CBS mantém o ibsCbs do item", () => {
		const ibsProduto = {
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbs: 0.1,
			aliquotaCbs: 0.9,
		};
		const resultado = aplicarTributacaoPadraoCfopNoItem(
			{ ...itemBase, ibsCbs: ibsProduto },
			{
				id: "cfop-ref",
				idempresa: "emp-1",
				cstibs: "200",
				classtributariaibs: null,
			},
			{ crt: 3 },
		);

		expect(resultado.ibsCbs).toEqual(ibsProduto);
	});
});
