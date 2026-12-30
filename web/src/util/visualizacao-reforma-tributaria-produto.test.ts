import { describe, expect, it } from "vitest";
import { montarCamposVisualizacaoReformaTributaria } from "./visualizacao-reforma-tributaria-produto";

describe("montarCamposVisualizacaoReformaTributaria", () => {
	it("mostra os campos do cadastro e prefere alíquotas nominais", () => {
		const campos = montarCamposVisualizacaoReformaTributaria({
			cstibs: "200",
			classtributariaibs: "200047",
			aliquotacbsnominal: "10.4000",
			aliquotacbs: "6.2400",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			aliquotaiibs: "0.0600",
			percentualreducaoibs: "40.0000",
			percentualreducaocbs: "40.0000",
			percentualdiferimentoibs: "0.0000",
			percentualdiferimentocbs: "0.0000",
			percentualcreditopresumidoibs: "0.0000",
			percentualcreditopresumidocbs: "0.0000",
		});

		expect(campos).toEqual([
			{ id: "cstibs", rotulo: "CST IBS/CBS", valor: "200" },
			{
				id: "classtributariaibs",
				rotulo: "Classificação tributária",
				valor: "200047",
			},
			{ id: "aliquotacbs", rotulo: "Alíquota CBS (%)", valor: "10.4000" },
			{
				id: "percentualreducaocbs",
				rotulo: "% redução alíquota CBS",
				valor: "40.0000",
			},
			{ id: "aliquotibsuf", rotulo: "Alíquota IBS UF (%)", valor: "0.1000" },
			{
				id: "aliquotibsmun",
				rotulo: "Alíquota IBS Municipal (%)",
				valor: "0.0000",
			},
			{
				id: "percentualreducaoibs",
				rotulo: "% redução alíquota IBS",
				valor: "40.0000",
			},
			{
				id: "percentualdiferimentocbs",
				rotulo: "% diferimento CBS",
				valor: "0.0000",
			},
			{
				id: "percentualdiferimentoibs",
				rotulo: "% diferimento IBS",
				valor: "0.0000",
			},
			{
				id: "percentualcreditopresumidocbs",
				rotulo: "% crédito presumido CBS",
				valor: "0.0000",
			},
			{
				id: "percentualcreditopresumidoibs",
				rotulo: "% crédito presumido IBS",
				valor: "0.0000",
			},
		]);
	});

	it("usa hífen quando o cadastro ainda não tem o campo", () => {
		const campos = montarCamposVisualizacaoReformaTributaria({
			cstibs: null,
			classtributariaibs: "  ",
		});

		expect(campos.find((campo) => campo.id === "cstibs")?.valor).toBe("-");
		expect(
			campos.find((campo) => campo.id === "classtributariaibs")?.valor,
		).toBe("-");
		expect(campos.find((campo) => campo.id === "aliquotacbs")?.valor).toBe("-");
	});
});
