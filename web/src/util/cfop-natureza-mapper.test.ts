import { describe, expect, it } from "vitest";
import { cfopFormDefaultValues, cfopFormSchema } from "@/schemas/cfop.schema";
import {
	mapearNaturezaFormParaApi,
	mapearTipoConsignacaoParaCampos,
	parseNaoConsiderarValorItem,
	resolverTipoConsignacao,
	serializarNaoConsiderarValorItem,
	valoresIniciaisNaturezaForm,
} from "@/util/cfop-natureza-mapper";

describe("cfop-natureza-mapper", () => {
	it("converte ativo ↔ inativa e consignação", () => {
		const iniciais = valoresIniciaisNaturezaForm({
			codigo: "5914",
			descricao: "Remessa",
			inativa: 0,
			consignacao: 1,
			consignacaoentrada: 0,
			naoconsiderarvlnotafiscalitem: "1",
			consideravenda: 1,
		});

		expect(iniciais.ativo).toBe(true);
		expect(iniciais.tipoConsignacao).toBe("saida");
		expect(iniciais.naoconsiderarvlnotafiscalitem).toBe(true);
		expect(iniciais.consideravenda).toBe(true);

		const payload = mapearNaturezaFormParaApi(iniciais);
		expect(payload.inativa).toBe(0);
		expect(payload.consignacao).toBe(1);
		expect(payload.consignacaoentrada).toBe(0);
		expect(payload.naoconsiderarvlnotafiscalitem).toBe("1");
	});

	it("mapeia consignação de entrada", () => {
		expect(resolverTipoConsignacao({ consignacaoentrada: 1 })).toBe("entrada");
		expect(mapearTipoConsignacaoParaCampos("entrada")).toEqual({
			consignacao: 0,
			consignacaoentrada: 1,
		});
	});

	it("serializa flag textual legada", () => {
		expect(serializarNaoConsiderarValorItem(true)).toBe("1");
		expect(parseNaoConsiderarValorItem("0")).toBe(false);
	});

	it("valida schema do formulário com defaults", () => {
		const parsed = cfopFormSchema.parse({
			...cfopFormDefaultValues,
			codigo: "5102",
			descricao: "Venda de mercadoria",
		});

		expect(parsed.ativo).toBe(true);
		expect(parsed.tipoConsignacao).toBe("nenhuma");
		expect(parsed.consideravenda).toBe(false);
	});

	it("salva e recarrega CST padrão e campos das demais abas", () => {
		const iniciais = valoresIniciaisNaturezaForm({
			codigo: "5102",
			descricao: "Venda",
			situacaotributaria: "40",
			situacaotributariasn: "400",
			cstpis: "01",
			cstcofins: "01",
			cstipisaida: "50",
			cstmg: "00",
			consideraipi: 1,
			observacaonotafiscal: "Obs natureza",
		});

		expect(iniciais.situacaotributaria).toBe("40");
		expect(iniciais.situacaotributariasn).toBe("400");
		expect(iniciais.cstpis).toBe("01");
		expect(iniciais.consideraipi).toBe(true);
		expect(iniciais.observacaonotafiscal).toBe("Obs natureza");

		const payload = mapearNaturezaFormParaApi({
			...iniciais,
			situacaotributaria: "40",
			cstmg: "20",
			consideraipi: true,
		});

		expect(payload.situacaotributaria).toBe("40");
		expect(payload.situacaotributariasn).toBe("400");
		expect(payload.cstpis).toBe("01");
		expect(payload.cstcofins).toBe("01");
		expect(payload.cstipisaida).toBe("50");
		expect(payload.cstmg).toBe("20");
		expect(payload.consideraipi).toBe(1);
		expect(payload.observacaonotafiscal).toBe("Obs natureza");
	});

	it("salva e recarrega o tipo de preço da natureza", () => {
		const parsed = cfopFormSchema.parse({
			...cfopFormDefaultValues,
			codigo: "5102",
			descricao: "Venda",
			tipovalorpreco: 1,
		});
		expect(parsed.tipovalorpreco).toBe(1);

		const payload = mapearNaturezaFormParaApi(parsed);
		expect(payload.tipovalorpreco).toBe(1);
		expect(Object.keys(payload).length).toBeGreaterThan(20);
		expect(
			valoresIniciaisNaturezaForm({
				codigo: "5102",
				descricao: "Venda",
				tipovalorpreco: 1,
			}).tipovalorpreco,
		).toBe(1);
		expect(
			valoresIniciaisNaturezaForm({
				codigo: "5102",
				descricao: "Venda",
				tipovalorpreco: "1" as unknown as number,
			}).tipovalorpreco,
		).toBe(1);
	});

	it("formata CST padrão numérico para o select", () => {
		const iniciais = valoresIniciaisNaturezaForm({
			codigo: "5102",
			descricao: "Venda",
			situacaotributaria: 40,
			situacaotributariasn: 400,
			cstpis: 1,
			cstcofins: 1,
			cstipisaida: 50,
		});

		expect(iniciais.situacaotributaria).toBe("40");
		expect(iniciais.situacaotributariasn).toBe("400");
		expect(iniciais.cstpis).toBe("01");
		expect(iniciais.cstcofins).toBe("01");
		expect(iniciais.cstipisaida).toBe("50");
	});

	it("converte CST padrão vazio em null no payload", () => {
		const payload = mapearNaturezaFormParaApi({
			...valoresIniciaisNaturezaForm({
				codigo: "5102",
				descricao: "Venda",
			}),
			situacaotributaria: "",
			cstpis: "  ",
		});

		expect(payload.situacaotributaria).toBeNull();
		expect(payload.cstpis).toBeNull();
	});

	it("reabre a natureza após o primeiro save com tipo de preço e CST", () => {
		const primeiro = cfopFormSchema.parse({
			...cfopFormDefaultValues,
			codigo: "5102",
			descricao: "Venda",
			tipovalorpreco: 1,
			situacaotributaria: "40",
			situacaotributariasn: "400",
			cstpis: "01",
			cstcofins: "01",
			cstipisaida: "50",
		});
		const payload = mapearNaturezaFormParaApi(primeiro);
		const recarregado = valoresIniciaisNaturezaForm({
			...payload,
			tipovalorpreco: "1" as unknown as number,
			presencaconsumidor: payload.presencaconsumidor,
		});

		expect(recarregado.tipovalorpreco).toBe(1);
		expect(recarregado.situacaotributaria).toBe("40");
		expect(recarregado.situacaotributariasn).toBe("400");
		expect(recarregado.cstpis).toBe("01");
		expect(recarregado.cstcofins).toBe("01");
		expect(recarregado.cstipisaida).toBe("50");

		const segundo = cfopFormSchema.parse(recarregado);
		expect(mapearNaturezaFormParaApi(segundo).tipovalorpreco).toBe(1);
		expect(mapearNaturezaFormParaApi(segundo).situacaotributaria).toBe("40");
	});

	it("salva, valida e recarrega os campos da reforma tributária", () => {
		const iniciais = valoresIniciaisNaturezaForm({
			codigo: "5102",
			descricao: "Venda",
			cstibs: "200",
			classtributariaibs: "200047",
			aliquotacbs: "0.9000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			percentualreducaoibs: "40",
			percentualreducaocbs: "40",
		});

		expect(iniciais.cstibs).toBe("200");
		expect(iniciais.classtributariaibs).toBe("200047");
		expect(iniciais.aliquotacbs).toBe("0.9000");

		const parsed = cfopFormSchema.parse(iniciais);
		const payload = mapearNaturezaFormParaApi(parsed);

		expect(payload.cstibs).toBe("200");
		expect(payload.classtributariaibs).toBe("200047");
		expect(payload.aliquotacbs).toBe("0.9000");
		expect(payload.aliquotibsuf).toBe("0.1000");
		expect(payload.percentualreducaoibs).toBe("40");
		expect(payload.percentualreducaocbs).toBe("40");

		expect(() =>
			cfopFormSchema.parse({
				...cfopFormDefaultValues,
				codigo: "5102",
				descricao: "Venda",
				cstibs: "20",
			}),
		).toThrow();
		expect(() =>
			cfopFormSchema.parse({
				...cfopFormDefaultValues,
				codigo: "5102",
				descricao: "Venda",
				classtributariaibs: "2000",
			}),
		).toThrow();
	});

	it("normaliza tipoproduto vazio ou inválido ao carregar natureza para edição", () => {
		const vazio = valoresIniciaisNaturezaForm({
			codigo: "5102",
			descricao: "Venda",
			tipoproduto: "",
		});
		expect(vazio.tipoproduto).toBeNull();
		expect(cfopFormSchema.parse(vazio).tipoproduto).toBeNull();

		const legadoInvalido = valoresIniciaisNaturezaForm({
			codigo: "5102",
			descricao: "Venda",
			tipoproduto: "P",
		});
		expect(legadoInvalido.tipoproduto).toBeNull();
		expect(cfopFormSchema.parse(legadoInvalido).tipoproduto).toBeNull();

		const ativoImobilizado = valoresIniciaisNaturezaForm({
			codigo: "1551",
			descricao: "Compra ativo imobilizado",
			tipoproduto: "08",
		});
		expect(ativoImobilizado.tipoproduto).toBe("08");
		expect(cfopFormSchema.parse(ativoImobilizado).tipoproduto).toBe("08");
	});
});
