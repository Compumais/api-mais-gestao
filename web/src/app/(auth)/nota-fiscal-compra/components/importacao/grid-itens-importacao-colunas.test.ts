import { describe, expect, it } from "vitest";
import type { NotaFiscalItemImportacao } from "@/services/nota-fiscal.service";
import {
	colunaItemImportacaoVisivel,
	IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO,
	IDS_COLUNAS_PADRAO_ITENS_IMPORTACAO,
	restaurarVisibilidadePadraoColunasItensImportacao,
	textoColunaExtraItemImportacao,
	visibilidadePadraoColunasItensImportacao,
} from "./grid-itens-importacao-colunas";

describe("colunas da grade de itens da nota de entrada", () => {
	it("usa as colunas atuais como padrão e deixa os campos extras ocultos", () => {
		const padrao = visibilidadePadraoColunasItensImportacao();

		expect(padrao.local).toBe(true);
		expect(padrao.cfop).toBe(true);
		expect(padrao.ncm).toBe(true);
		expect(padrao.classtrib).toBe(true);
		expect(padrao.ibs).toBe(true);
		expect(padrao.cbs).toBe(true);
		expect(padrao.status).toBe(true);
		expect(IDS_COLUNAS_PADRAO_ITENS_IMPORTACAO).toContain("ncm");
		expect(padrao.cest).toBe(false);
		expect(padrao.cst).toBe(false);
		expect(padrao.desconto).toBe(false);
		expect(padrao.frete).toBe(false);
		expect(IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO).toEqual(
			expect.arrayContaining(["cest", "cst", "cstibs", "desconto", "frete"]),
		);
		expect(colunaItemImportacaoVisivel(padrao, "acoes")).toBe(true);
		expect(colunaItemImportacaoVisivel(padrao, "cest")).toBe(false);
	});

	it("ao retornar ao padrão recoloca as colunas atuais e esconde as extras", () => {
		const padrao = visibilidadePadraoColunasItensImportacao();
		const personalizada = {
			...padrao,
			ncm: false,
			cest: true,
			cst: true,
			colunaAvulsa: true,
		};

		const restaurada = restaurarVisibilidadePadraoColunasItensImportacao(
			personalizada,
			padrao,
		);

		expect(restaurada.ncm).toBe(true);
		expect(restaurada.cfop).toBe(true);
		expect(restaurada.cest).toBe(false);
		expect(restaurada.cst).toBe(false);
		expect(restaurada.colunaAvulsa).toBe(false);
	});

	it("lê CEST, CST e desconto dos dados já gravados no item", () => {
		const item = {
			id: "item-1",
			desconto: "3.50",
			dadosimportacao: {
				descricaoFornecedor: "OLEO",
				statusVinculo: "vinculado",
				confirmarCadastro: false,
				fatorConversao: "1",
				quantidadeXml: "1",
				quantidadeEstoque: "1",
				precounitarioXml: "10",
				precounitarioEstoque: "10",
				cestXml: "1708700",
				tributacao: { situacaotributaria: "102" },
			},
		} as NotaFiscalItemImportacao;

		expect(textoColunaExtraItemImportacao(item, "cest")).toBe("1708700");
		expect(textoColunaExtraItemImportacao(item, "cst")).toBe("102");
		expect(textoColunaExtraItemImportacao(item, "desconto")).toContain("3,50");
	});
});
