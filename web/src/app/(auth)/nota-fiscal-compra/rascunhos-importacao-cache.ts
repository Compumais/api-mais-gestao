import type { QueryClient } from "@tanstack/react-query";
import type { ListarNotasFiscaisResponse } from "@/services/nota-fiscal.service";

export const QUERY_RASCUNHOS_IMPORTACAO_NF = "rascunhos-importacao-nf";

export function removerRascunhoDaLista(
	atual: ListarNotasFiscaisResponse | undefined,
	idRascunho: string,
): ListarNotasFiscaisResponse | undefined {
	if (!atual) return atual;
	const data = atual.data.filter((nota) => nota.id !== idRascunho);
	if (data.length === atual.data.length) return atual;
	const total = Math.max(0, atual.paginacao.total - 1);
	return {
		...atual,
		data,
		paginacao: {
			...atual.paginacao,
			total,
		},
	};
}

/** Tira o rascunho da lista em cache e invalida para o refetch, sem reload. */
export async function atualizarCacheAposDescartarRascunhoImportacao(
	queryClient: QueryClient,
	params: { idRascunho: string; idempresa: string },
): Promise<void> {
	queryClient.setQueriesData<ListarNotasFiscaisResponse>(
		{ queryKey: [QUERY_RASCUNHOS_IMPORTACAO_NF, params.idempresa] },
		(atual) => removerRascunhoDaLista(atual, params.idRascunho),
	);
	queryClient.removeQueries({
		queryKey: ["rascunho-importacao-nf", params.idRascunho],
	});
	await queryClient.invalidateQueries({
		queryKey: [QUERY_RASCUNHOS_IMPORTACAO_NF],
	});
}
