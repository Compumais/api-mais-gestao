import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
	camposAliquotaProdutoSchema,
	camposImpostosProdutoSchema,
	montarCamposImpostosProduto,
	refinirCamposIbsCbsProduto,
} from "./campos-impostos-produto.js";

describe("alíquotas IBS/CBS do produto", () => {
	const schema = z.object(camposAliquotaProdutoSchema);

	it("grava alíquotas com até 4 casas decimais", () => {
		const resultado = schema.parse({
			aliquotaiibs: "0,1000",
			aliquotacbs: "0.9",
		});

		expect(resultado.aliquotaiibs).toBe("0.1000");
		expect(resultado.aliquotacbs).toBe("0.9000");
	});

	it("aceita vazio para limpar o cadastro", () => {
		const resultado = schema.parse({
			aliquotaiibs: "",
			aliquotacbs: null,
		});

		expect(resultado.aliquotaiibs).toBeNull();
		expect(resultado.aliquotacbs).toBeNull();
	});
});

describe("montarCamposImpostosProduto", () => {
	it("converte string vazia em null nos campos numéricos", () => {
		const resultado = montarCamposImpostosProduto({
			percentualmva: "",
			aliquotaicmsinterna: "",
			aliquotacbs: "1.5",
		});

		expect(resultado.percentualmva).toBeNull();
		expect(resultado.aliquotaicmsinterna).toBeNull();
		expect(resultado.aliquotacbs).toBe("1.5");
	});

	it("persiste nominais da reforma e grava alíquotas efetivas da emissão", () => {
		const schema = z.object(camposImpostosProdutoSchema);
		const dados = schema.parse({
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotacbs: "0,90",
			aliquotibsuf: "0,10",
			aliquotibsmun: "0",
			percentualreducaoibs: "60",
			percentualreducaocbs: "60",
			percentualdiferimentoibs: "10",
			percentualdiferimentocbs: "5",
			percentualcreditopresumidoibs: "2",
			percentualcreditopresumidocbs: "3",
		});
		const resultado = montarCamposImpostosProduto(dados);

		expect(resultado.aliquotacbsnominal).toBe("0.9000");
		expect(resultado.aliquotibsuf).toBe("0.1000");
		expect(resultado.aliquotibsmun).toBe("0.0000");
		expect(resultado.percentualreducaoibs).toBe("60.0000");
		expect(resultado.percentualreducaocbs).toBe("60.0000");
		expect(resultado.percentualdiferimentoibs).toBe("10.0000");
		expect(resultado.percentualdiferimentocbs).toBe("5.0000");
		expect(resultado.percentualcreditopresumidoibs).toBe("2.0000");
		expect(resultado.percentualcreditopresumidocbs).toBe("3.0000");
		expect(resultado.aliquotacbs).toBe("0.3600");
		expect(resultado.aliquotaiibs).toBe("0.0400");
	});
});

describe("CST e classificação IBS/CBS do produto", () => {
	const schema = z
		.object(camposImpostosProdutoSchema)
		.superRefine((dados, ctx) => refinirCamposIbsCbsProduto(dados, ctx));

	it("aceita CST e classificação compatíveis", () => {
		const resultado = schema.parse({
			cstibs: "000",
			classtributariaibs: "000001",
		});
		expect(resultado.cstibs).toBe("000");
		expect(resultado.classtributariaibs).toBe("000001");
	});

	it("rejeita classificação de outro CST", () => {
		expect(() =>
			schema.parse({
				cstibs: "000",
				classtributariaibs: "200001",
			}),
		).toThrow();
	});

	it("exige classificação quando CST é informado", () => {
		expect(() =>
			schema.parse({
				cstibs: "000",
				classtributariaibs: null,
			}),
		).toThrow();
	});
});
