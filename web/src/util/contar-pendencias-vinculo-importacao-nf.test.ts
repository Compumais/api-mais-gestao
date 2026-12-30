import { describe, expect, it } from "vitest";
import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";
import { contarPendenciasItens } from "./contar-pendencias-vinculo-importacao-nf";

function item(
	overrides: Partial<
		NonNullable<
			BuscarRascunhoImportacaoResponse["itens"][number]["dadosimportacao"]
		>
	> & { id?: string; contador?: number },
): BuscarRascunhoImportacaoResponse["itens"][number] {
	const { id = "item-1", contador = 1, ...dados } = overrides;
	return {
		id,
		contador,
		descricao: dados.descricaoFornecedor ?? "PRODUTO",
		cfop: "1102",
		dadosimportacao: {
			descricaoFornecedor: "PRODUTO",
			statusVinculo: "pendente",
			confirmarCadastro: false,
			fatorConversao: "1",
			quantidadeXml: "1",
			quantidadeEstoque: "1",
			precounitarioXml: "10",
			precounitarioEstoque: "10",
			tributacao: {},
			...dados,
		},
	} as BuscarRascunhoImportacaoResponse["itens"][number];
}

describe("contarPendenciasItens", () => {
	it("zera o contador quando o pendente foi cadastrado, mesmo com sugestão antiga de baixa confiança", () => {
		const pendencias = contarPendenciasItens([
			item({
				statusVinculo: "novo",
				confirmarCadastro: true,
				confiancaVinculo: "baixa",
				vinculoRevisado: false,
				produtoSugerido: { id: "prod-1", nome: "Sugestão" },
			}),
		]);

		expect(pendencias).toEqual([]);
	});

	it("zera o contador quando o pendente foi vinculado e revisado", () => {
		const pendencias = contarPendenciasItens([
			item({
				statusVinculo: "vinculado",
				idproduto: "prod-1",
				confiancaVinculo: "alta",
				vinculoRevisado: true,
			}),
		]);

		expect(pendencias).toEqual([]);
	});

	it("mantém bloqueio quando o produto continua pendente de vínculo ou cadastro", () => {
		const pendencias = contarPendenciasItens([
			item({
				statusVinculo: "pendente",
				confiancaVinculo: "baixa",
				vinculoRevisado: false,
			}),
		]);

		expect(pendencias).toHaveLength(1);
		expect(pendencias[0]).toContain("produto pendente");
	});

	it("mantém bloqueio de vínculo de baixa confiança ainda não revisado", () => {
		const pendencias = contarPendenciasItens([
			item({
				statusVinculo: "vinculado",
				idproduto: "prod-1",
				confiancaVinculo: "baixa",
				vinculoRevisado: false,
			}),
		]);

		expect(pendencias).toHaveLength(1);
		expect(pendencias[0]).toContain("baixa confiança");
	});
});
