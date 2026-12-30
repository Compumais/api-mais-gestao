import { describe, expect, it } from "vitest";
import type { ClassificacaoIbsCbs } from "@/services/ibscbs.service";
import {
	mapearAliquotaCbsFormulario,
	mapearAliquotaIbsUfFormulario,
	preencherReformaDaClassificacao,
} from "./reforma-tributaria-form";

const classificacaoIntegral: ClassificacaoIbsCbs = {
	cst: "000",
	codigo: "000001",
	nome: "Tributação integral",
	descricao: "",
	nfe: true,
	nfce: true,
	tipoaliquota: 2,
	percentualreducaoibs: 0,
	percentualreducaocbs: 0,
	creditopresumido: false,
	aliquotaiibs: "0.1000",
	aliquotacbs: "0.9000",
	aliquotacbsnominal: "0.9000",
	aliquotibsufnominal: "0.1000",
	aliquotibsmunnominal: "0.0000",
};

describe("reforma tributária do cadastro", () => {
	it("preenche 000001 com nominais CBS 0,90 e IBS UF 0,10", () => {
		expect(preencherReformaDaClassificacao(classificacaoIntegral)).toEqual({
			aliquotacbs: "0.9000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			percentualreducaoibs: "0",
			percentualreducaocbs: "0",
			percentualdiferimentoibs: "0",
			percentualdiferimentocbs: "0",
			percentualcreditopresumidoibs: "0",
			percentualcreditopresumidocbs: "0",
		});
	});

	it("carrega nominais persistidas e cai no legado quando ainda não existem", () => {
		expect(
			mapearAliquotaCbsFormulario({
				aliquotacbsnominal: "0.9000",
				aliquotacbs: "0.3600",
			}),
		).toBe("0.9000");
		expect(
			mapearAliquotaCbsFormulario({
				aliquotacbs: "0.9000",
			}),
		).toBe("0.9000");
		expect(
			mapearAliquotaIbsUfFormulario({
				aliquotaiibs: "0.1000",
			}),
		).toBe("0.1000");
	});
});
