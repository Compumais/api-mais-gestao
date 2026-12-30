import { describe, expect, it } from "vitest";
import type { NotaFiscalItemImportacao } from "@/services/nota-fiscal.service";
import {
	contarStatusConferencia,
	statusConferenciaItem,
} from "./status-conferencia-importacao-nf";

function item(
	parcial: Partial<NonNullable<NotaFiscalItemImportacao["dadosimportacao"]>>,
): NotaFiscalItemImportacao {
	return {
		id: "item-1",
		idnotafiscal: "nf-1",
		descricao: "Produto",
		quantidade: "1",
		precounitario: "10",
		total: "10",
		contador: 1,
		dadosimportacao: {
			descricaoFornecedor: "Produto",
			statusVinculo: "pendente",
			confirmarCadastro: false,
			fatorConversao: "1",
			quantidadeXml: "1",
			quantidadeEstoque: "1",
			precounitarioXml: "10",
			precounitarioEstoque: "10",
			tributacao: {},
			...parcial,
		},
	} as NotaFiscalItemImportacao;
}

describe("statusConferenciaItem", () => {
	it("marca rosa quando o item ainda não foi vinculado", () => {
		expect(statusConferenciaItem(item({}), true)).toBe("localizar");
	});

	it("marca laranja quando há produto auto-localizado pendente de conferência", () => {
		expect(
			statusConferenciaItem(
				item({
					produtoSugerido: { id: "p1", nome: "Estoque" },
					motivoVinculo: "ean",
				}),
				true,
			),
		).toBe("conferir");
	});

	it("marca verde ao vincular ou cadastrar", () => {
		expect(
			statusConferenciaItem(item({ statusVinculo: "vinculado", idproduto: "p1" }), true),
		).toBe("conferido");
		expect(statusConferenciaItem(item({ statusVinculo: "novo" }), true)).toBe(
			"conferido",
		);
	});

	it("conta os itens por status", () => {
		const contagem = contarStatusConferencia(
			[
				item({}),
				item({ produtoSugerido: { id: "p1", nome: "A" } }),
				item({ statusVinculo: "vinculado", idproduto: "p2" }),
			],
			true,
		);
		expect(contagem).toEqual({ localizar: 1, conferir: 1, conferido: 1 });
	});
});
