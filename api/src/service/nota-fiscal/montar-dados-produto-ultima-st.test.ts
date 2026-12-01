import { describe, expect, it } from "vitest";
import type { DadosImportacaoItem } from "@/model/nota-fiscal-importacao-model.js";
import { montarDadosProdutoNfImportacao } from "@/service/nota-fiscal/montar-dados-produto-nf-importacao.js";
import { montarAtualizacaoProdutoNf } from "@/service/nota-fiscal/vincular-ou-criar-produto.js";

describe("Auto-aprendizado UltimaST na importação de XML de compra", () => {
	it("calcula valores unitários de ST/FCP-ST divididos pela quantidade em estoque", () => {
		const itemCompra: DadosImportacaoItem = {
			descricaoFornecedor: "Bebida com ST",
			statusVinculo: "vinculado",
			confirmarCadastro: true,
			fatorConversao: "1",
			quantidadeXml: "10",
			quantidadeEstoque: "10",
			precounitarioXml: "20.00",
			precounitarioEstoque: "20.00",
			tributacao: {
				situacaotributaria: "60",
				baseicmsst: "250.00",
				aliquotaicmsst: "18.00",
				icmsst: "45.00",
				valoricmssubstituto: "20.00",
				basefcpst: "250.00",
				aliquotafcpst: "2.00",
				fcpst: "5.00",
			},
		};

		const dados = montarDadosProdutoNfImportacao(itemCompra, "emp-1");
		expect(dados.ultimaaliquotaicmsst).toBe("18.00");
		expect(dados.ultimovaloricmsst).toBe("4.50");
		expect(dados.ultimovaloricmssubstituto).toBe("2.00");
		expect(dados.ultimabasefcpst).toBe("25.00");
		expect(dados.ultimaaliquotafcpst).toBe("2.00");
		expect(dados.ultimovalorfcpst).toBe("0.50");

		const patch = montarAtualizacaoProdutoNf(dados);
		expect(patch.ultimaaliquotaicmsst).toBe("18.00");
		expect(patch.ultimovaloricmsst).toBe("4.50");
		expect(patch.ultimovaloricmssubstituto).toBe("2.00");
		expect(patch.ultimabasefcpst).toBe("25.00");
		expect(patch.ultimaaliquotafcpst).toBe("2.00");
		expect(patch.ultimovalorfcpst).toBe("0.50");
	});

	it("não sobrescreve UltimaST com zero quando a compra não teve ST", () => {
		const itemSemSt: DadosImportacaoItem = {
			descricaoFornecedor: "Produto Tributado Normal",
			statusVinculo: "vinculado",
			confirmarCadastro: true,
			fatorConversao: "1",
			quantidadeXml: "5",
			quantidadeEstoque: "5",
			precounitarioXml: "10.00",
			precounitarioEstoque: "10.00",
			tributacao: {
				situacaotributaria: "00",
				baseicms: "50.00",
				icms: "9.00",
			},
		};

		const dados = montarDadosProdutoNfImportacao(itemSemSt, "emp-1");
		expect(dados.ultimaaliquotaicmsst).toBeUndefined();
		expect(dados.ultimovaloricmsst).toBeUndefined();
		expect(dados.ultimovaloricmssubstituto).toBeUndefined();
	});
});
