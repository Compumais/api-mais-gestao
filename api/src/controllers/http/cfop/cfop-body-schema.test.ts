import { describe, expect, it } from "vitest";
import {
	atualizarCfopBodySchema,
	criarCfopBodySchema,
	serializarNaoConsiderarValorItem,
} from "@/controllers/http/cfop/cfop-body-schema.js";

describe("cfop-body-schema", () => {
	it("aceita payload mínimo de criação", () => {
		const resultado = criarCfopBodySchema.parse({
			idempresa: "11111111-1111-4111-8111-111111111111",
			codigo: "5102",
			descricao: "Venda",
		});

		expect(resultado.codigo).toBe("5102");
		expect(resultado.descricao).toBe("Venda");
	});

	it("normaliza flags e enums da aba Geral", () => {
		const resultado = atualizarCfopBodySchema.parse({
			inativa: "0",
			consideravenda: 1,
			presencaconsumidor: "2",
			finalidadeemissaonfe: 4,
			tipovalorpreco: 1,
			integracao: 2,
			naoconsiderarvlnotafiscalitem: true,
			idplanocontas: "22222222-2222-4222-8222-222222222222",
			idtipodocumentofinanceiro: null,
		});

		expect(resultado.inativa).toBe(0);
		expect(resultado.consideravenda).toBe(1);
		expect(resultado.presencaconsumidor).toBe(2);
		expect(resultado.finalidadeemissaonfe).toBe(4);
		expect(resultado.tipovalorpreco).toBe(1);
		expect(resultado.integracao).toBe(2);
		expect(resultado.naoconsiderarvlnotafiscalitem).toBe("1");
		expect(resultado.idtipodocumentofinanceiro).toBeNull();
	});

	it("rejeita finalidade inválida", () => {
		expect(() =>
			atualizarCfopBodySchema.parse({
				finalidadeemissaonfe: 99,
			}),
		).toThrow();
	});

	it("serializa flag textual legada", () => {
		expect(serializarNaoConsiderarValorItem(true)).toBe("1");
		expect(serializarNaoConsiderarValorItem(false)).toBe("0");
		expect(serializarNaoConsiderarValorItem(1)).toBe("1");
		expect(serializarNaoConsiderarValorItem(null)).toBeNull();
	});

	it("grava CST padrão da natureza e converte vazio em null", () => {
		const resultado = atualizarCfopBodySchema.parse({
			situacaotributaria: "00",
			situacaotributariasn: "102",
			cstpis: "01",
			cstcofins: "01",
			cstipisaida: "50",
		});

		expect(resultado.situacaotributaria).toBe("00");
		expect(resultado.situacaotributariasn).toBe("102");
		expect(resultado.cstpis).toBe("01");
		expect(resultado.cstcofins).toBe("01");
		expect(resultado.cstipisaida).toBe("50");

		const vazio = atualizarCfopBodySchema.parse({
			situacaotributaria: "",
			situacaotributariasn: "  ",
			cstpis: null,
		});
		expect(vazio.situacaotributaria).toBeNull();
		expect(vazio.situacaotributariasn).toBeNull();
		expect(vazio.cstpis).toBeNull();
	});

	it("rejeita CST/CSOSN com formato inválido", () => {
		expect(() =>
			atualizarCfopBodySchema.parse({ situacaotributaria: "0" }),
		).toThrow();
		expect(() =>
			atualizarCfopBodySchema.parse({ situacaotributariasn: "10" }),
		).toThrow();
		expect(() => atualizarCfopBodySchema.parse({ cstpis: "1" })).toThrow();
		expect(() => atualizarCfopBodySchema.parse({ cstipisaida: "5" })).toThrow();
	});

	it("aceita campos das demais abas da natureza", () => {
		const resultado = atualizarCfopBodySchema.parse({
			cstmg: "00",
			aliquotaipisaida: "5,00",
			consideraipi: 1,
			observacaonotafiscal: "Texto padrão",
			percentualfunrural: "2.3",
			cstipientrada: "",
		});

		expect(resultado.cstmg).toBe("00");
		expect(resultado.aliquotaipisaida).toBe("5");
		expect(resultado.consideraipi).toBe(1);
		expect(resultado.observacaonotafiscal).toBe("Texto padrão");
		expect(resultado.percentualfunrural).toBe("2.3");
		expect(resultado.cstipientrada).toBeNull();
	});

	it("valida campos da reforma tributária na natureza", () => {
		const resultado = atualizarCfopBodySchema.parse({
			cstibs: "200",
			classtributariaibs: "200047",
			aliquotacbs: "0,9000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0",
			percentualreducaoibs: "40",
			percentualreducaocbs: "40",
			percentualdiferimentoibs: "0",
			percentualdiferimentocbs: "0",
			percentualcreditopresumidoibs: "0",
			percentualcreditopresumidocbs: "0",
		});

		expect(resultado.cstibs).toBe("200");
		expect(resultado.classtributariaibs).toBe("200047");
		expect(resultado.aliquotacbs).toBe("0.9");
		expect(resultado.aliquotibsuf).toBe("0.1");
		expect(resultado.percentualreducaoibs).toBe("40");

		const vazio = atualizarCfopBodySchema.parse({
			cstibs: "",
			classtributariaibs: "   ",
		});
		expect(vazio.cstibs).toBeNull();
		expect(vazio.classtributariaibs).toBeNull();

		expect(() => atualizarCfopBodySchema.parse({ cstibs: "20" })).toThrow();
		expect(() =>
			atualizarCfopBodySchema.parse({ classtributariaibs: "2000" }),
		).toThrow();
	});
});
