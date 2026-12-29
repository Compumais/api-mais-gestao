"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
	type ConfiguracaoNotaEntrada,
	configuracaoNotaEntradaService,
} from "@/services/configuracao-nota-entrada.service";

export function useConfiguracaoNotaEntrada(
	idempresa: string | null | undefined,
) {
	return useQuery({
		queryKey: ["configuracao-nota-entrada", idempresa],
		queryFn: () => configuracaoNotaEntradaService.buscar(idempresa!),
		enabled: !!idempresa,
		staleTime: 30_000,
	});
}

export function useSugestoesVinculoProdutoImportacao(
	idempresa: string | null | undefined,
) {
	const { data } = useConfiguracaoNotaEntrada(idempresa);
	return data?.sugestoes_vinculo_produto !== "0";
}

export function usePrecoVendaObrigatorio(
	idempresa: string | null | undefined,
) {
	const { data } = useConfiguracaoNotaEntrada(idempresa);
	return data?.obrigatoriedade_preco_venda !== "0";
}

export function useExigirLoteNotaEntrada(
	idempresa: string | null | undefined,
) {
	const { data } = useConfiguracaoNotaEntrada(idempresa);
	return data?.exigir_lote_entrada !== "0";
}

export function useLayoutAlternativoEntrada(
	idempresa: string | null | undefined,
) {
	const { data, isLoading } = useConfiguracaoNotaEntrada(idempresa);
	return {
		ativo: data?.layout_alternativo_entrada === "1",
		carregando: isLoading,
	};
}

export function useSalvarConfiguracaoNotaEntrada() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			idempresa,
			dados,
		}: {
			idempresa: string;
			dados: Partial<ConfiguracaoNotaEntrada>;
		}) => configuracaoNotaEntradaService.salvar(idempresa, dados),
		onSuccess: (data, variables) => {
			queryClient.setQueryData(
				["configuracao-nota-entrada", variables.idempresa],
				data,
			);
			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf"],
			});
			toast.success("Configuração de nota de entrada atualizada");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao salvar a configuração");
		},
	});
}
