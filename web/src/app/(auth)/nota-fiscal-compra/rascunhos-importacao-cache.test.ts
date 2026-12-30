import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { ListarNotasFiscaisResponse } from "@/services/nota-fiscal.service";
import {
	atualizarCacheAposDescartarRascunhoImportacao,
	QUERY_RASCUNHOS_IMPORTACAO_NF,
	removerRascunhoDaLista,
} from "./rascunhos-importacao-cache";

function listaCom(ids: string[]): ListarNotasFiscaisResponse {
	return {
		data: ids.map(
			(id) => ({ id }) as ListarNotasFiscaisResponse["data"][number],
		),
		paginacao: {
			page: 1,
			limit: 5,
			total: ids.length,
			totalPages: 1,
		},
	};
}

describe("rascunhos de importação após descartar", () => {
	it("remove o rascunho da lista em cache", () => {
		const atualizado = removerRascunhoDaLista(
			listaCom(["rascunho-a", "rascunho-b"]),
			"rascunho-a",
		);
		expect(atualizado?.data.map((nota) => nota.id)).toEqual(["rascunho-b"]);
		expect(atualizado?.paginacao.total).toBe(1);
	});

	it("a lista em cache perde o rascunho descartado sem reload", async () => {
		const queryClient = new QueryClient({
			defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
		});
		const chave = [QUERY_RASCUNHOS_IMPORTACAO_NF, "empresa-1"] as const;
		queryClient.setQueryData(chave, listaCom(["rascunho-a", "rascunho-b"]));
		queryClient.setQueryData(
			["rascunho-importacao-nf", "rascunho-a", "empresa-1"],
			{ id: "rascunho-a" },
		);

		await atualizarCacheAposDescartarRascunhoImportacao(queryClient, {
			idRascunho: "rascunho-a",
			idempresa: "empresa-1",
		});

		const lista = queryClient.getQueryData<ListarNotasFiscaisResponse>(chave);
		expect(lista?.data.map((nota) => nota.id)).toEqual(["rascunho-b"]);
		expect(
			queryClient.getQueryData([
				"rascunho-importacao-nf",
				"rascunho-a",
				"empresa-1",
			]),
		).toBeUndefined();
	});
});
