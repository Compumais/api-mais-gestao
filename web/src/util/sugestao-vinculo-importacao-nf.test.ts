import { describe, expect, it } from "vitest";
import type { DadosImportacaoItem } from "@/services/nota-fiscal.service";
import { itemTemSugestaoVinculo } from "./sugestao-vinculo-importacao-nf";

const pendenteComSugestao = {
	descricaoFornecedor: "BATATA",
	statusVinculo: "pendente",
	produtoSugerido: { id: "prod-1", nome: "Batata" },
	confirmarCadastro: false,
	fatorConversao: "1",
	quantidadeXml: "1",
	quantidadeEstoque: "1",
	precounitarioXml: "1",
	precounitarioEstoque: "1",
	tributacao: {},
} as DadosImportacaoItem;

describe("itemTemSugestaoVinculo", () => {
	it("mostra a sugestão quando a flag está ligada", () => {
		expect(itemTemSugestaoVinculo(pendenteComSugestao, true)).toBe(true);
	});

	it("esconde a sugestão quando a flag está desligada", () => {
		expect(itemTemSugestaoVinculo(pendenteComSugestao, false)).toBe(false);
	});
});
