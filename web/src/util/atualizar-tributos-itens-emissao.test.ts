import { describe, expect, it } from "vitest";
import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import type { Produto } from "@/services/produtos.service";
import {
	aplicarTributosAtuaisDoProdutoNoItem,
	mapearIbsCbsProdutoParaItem,
} from "./atualizar-tributos-itens-emissao";

const itemAtual: ItemNfe = {
	idproduto: "11111111-1111-4111-8111-111111111111",
	descricao: "Pepsi Zero",
	ncm: "22021000",
	cfop: "5102",
	unidade: "UN",
	quantidade: 3,
	valorUnitario: 6,
	desconto: 0.5,
	cst: "00",
	cstPis: "01",
	cstCofins: "01",
	aliquotaPis: 1.65,
	aliquotaCofins: 7.6,
	ibsCbs: {
		cst: "000",
		cClassTrib: "000001",
		aliquotaCbs: 0.9,
		aliquotaIbs: 0.1,
	},
};

const produtoAtualizado = {
	id: "11111111-1111-4111-8111-111111111111",
	nome: "Pepsi Zero",
	ncm: "22021000",
	origem: 0,
	situacaotributaria: "60",
	situacaotributariasn: "500",
	cstpis: "06",
	cstcofins: "06",
	cstipisaida: "50",
	aliquotapis: "0.00",
	aliquotacofins: "0.00",
	aliquotaicmsinterna: "18.00",
	percentualmva: "40.00",
	cstibs: "200",
	classtributariaibs: "200047",
	aliquotaiibs: "0.0600",
	aliquotacbs: "6.2400",
	aliquotacbsnominal: "10.4000",
	aliquotibsuf: "0.1000",
	aliquotibsmun: "0.0000",
	percentualreducaoibs: "40.0000",
	percentualreducaocbs: "40.0000",
} as Produto;

describe("mapearIbsCbsProdutoParaItem", () => {
	it("leva CST, classificação e alíquotas atuais da reforma", () => {
		expect(mapearIbsCbsProdutoParaItem(produtoAtualizado)).toMatchObject({
			cst: "200",
			cClassTrib: "200047",
			aliquotaIbs: 0.1,
			aliquotaCbs: 10.4,
			aliquotaIbsUf: 0.1,
			gRed: {
				pRedAliqIbsUf: 40,
				pRedAliqCbs: 40,
			},
		});
	});
});

describe("aplicarTributosAtuaisDoProdutoNoItem", () => {
	it("atualiza tributos e preserva quantidade, preço, desconto e CFOP", () => {
		const resultado = aplicarTributosAtuaisDoProdutoNoItem({
			item: itemAtual,
			produto: produtoAtualizado,
			usaCsosn: false,
		});

		expect(resultado.quantidade).toBe(3);
		expect(resultado.valorUnitario).toBe(6);
		expect(resultado.desconto).toBe(0.5);
		expect(resultado.cfop).toBe("5102");
		expect(resultado.descricao).toBe("Pepsi Zero");
		expect(resultado.cst).toBe("60");
		expect(resultado.cstPis).toBe("06");
		expect(resultado.cstCofins).toBe("06");
		expect(resultado.cstIpi).toBe("50");
		expect(resultado.aliquotaPis).toBe(0);
		expect(resultado.ibsCbs).toMatchObject({
			cst: "200",
			cClassTrib: "200047",
			aliquotaCbs: 10.4,
		});
	});

	it("natureza com CST padrão continua prevalecendo sobre o produto", () => {
		const resultado = aplicarTributosAtuaisDoProdutoNoItem({
			item: itemAtual,
			produto: produtoAtualizado,
			usaCsosn: false,
			natureza: {
				id: "cfop-1",
				codigo: "5102",
				situacaotributaria: "40",
				cstpis: "07",
				cstcofins: "07",
			},
		});

		expect(resultado.cst).toBe("40");
		expect(resultado.cstPis).toBe("07");
		expect(resultado.idcfop).toBe("cfop-1");
		expect(resultado.ibsCbs?.cClassTrib).toBe("200047");
	});
});
