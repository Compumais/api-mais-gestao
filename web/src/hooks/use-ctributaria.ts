"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	type CtributariaEnvioTipo,
	type CtributariaLoteStatus,
	type CtributariaStatusRevisaoItem,
	ctributariaService,
	type SalvarConfiguracaoCtributariaPayload,
} from "@/services/ctributaria.service";

export function useCtributariaConfiguracao(
	idempresa: string | null | undefined,
) {
	const queryClient = useQueryClient();

	const configuracaoQuery = useQuery({
		queryKey: ["ctributaria-configuracao", idempresa],
		queryFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.buscarConfiguracao(idempresa);
		},
		enabled: !!idempresa,
	});

	const diagnosticoQuery = useQuery({
		queryKey: ["ctributaria-diagnostico", idempresa],
		queryFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.obterDiagnostico(idempresa);
		},
		enabled: !!idempresa,
	});

	const invalidarConfig = () => {
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-configuracao", idempresa],
		});
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-diagnostico", idempresa],
		});
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-envios", idempresa],
		});
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-lotes", idempresa],
		});
	};

	const salvarMutation = useMutation({
		mutationFn: (payload: SalvarConfiguracaoCtributariaPayload) =>
			ctributariaService.salvarConfiguracao(payload),
		onSuccess: invalidarConfig,
	});

	const testarMutation = useMutation({
		mutationFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.testarConexao(idempresa);
		},
		onSuccess: invalidarConfig,
	});

	const dispararEnvioMutation = useMutation({
		mutationFn: (tipo: CtributariaEnvioTipo) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.dispararEnvio({ idempresa, tipo });
		},
		onSuccess: invalidarConfig,
	});

	const sincronizarLotesMutation = useMutation({
		mutationFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.sincronizarLotes(idempresa);
		},
		onSuccess: () => {
			invalidarConfig();
			void queryClient.invalidateQueries({
				queryKey: ["ctributaria-lote-itens", idempresa],
			});
		},
	});

	return {
		configuracao: configuracaoQuery.data ?? null,
		carregandoConfiguracao: configuracaoQuery.isLoading,
		erroConfiguracao: configuracaoQuery.error,
		diagnostico: diagnosticoQuery.data ?? null,
		carregandoDiagnostico: diagnosticoQuery.isLoading,
		recarregarDiagnostico: diagnosticoQuery.refetch,
		salvar: salvarMutation.mutateAsync,
		salvando: salvarMutation.isPending,
		testarConexao: testarMutation.mutateAsync,
		testandoConexao: testarMutation.isPending,
		dispararEnvio: dispararEnvioMutation.mutateAsync,
		enviando: dispararEnvioMutation.isPending,
		sincronizarLotes: sincronizarLotesMutation.mutateAsync,
		sincronizandoLotes: sincronizarLotesMutation.isPending,
	};
}

export function useCtributariaEnvios(
	idempresa: string | null | undefined,
	limite = 20,
	offset = 0,
) {
	return useQuery({
		queryKey: ["ctributaria-envios", idempresa, limite, offset],
		queryFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.listarEnvios({ idempresa, limite, offset });
		},
		enabled: !!idempresa,
	});
}

export function useCtributariaLotes(
	idempresa: string | null | undefined,
	status?: CtributariaLoteStatus,
) {
	return useQuery({
		queryKey: ["ctributaria-lotes", idempresa, status ?? "todos"],
		queryFn: () => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.listarLotes({ idempresa, status, limite: 100 });
		},
		enabled: !!idempresa,
	});
}

export function useCtributariaLoteItens(params: {
	idempresa: string | null | undefined;
	idLote: string | null | undefined;
	statusrevisao?: CtributariaStatusRevisaoItem;
	categoria?: string;
	busca?: string;
	limite?: number;
	offset?: number;
}) {
	const { idempresa, idLote, statusrevisao, categoria, busca, limite, offset } =
		params;

	return useQuery({
		queryKey: [
			"ctributaria-lote-itens",
			idempresa,
			idLote,
			statusrevisao ?? "todos",
			categoria ?? "todas",
			busca ?? "",
			limite ?? 200,
			offset ?? 0,
		],
		queryFn: () => {
			if (!idempresa || !idLote) {
				throw new Error("Empresa ou lote não selecionado");
			}
			return ctributariaService.listarItensLote({
				idempresa,
				idLote,
				statusrevisao,
				categoria: categoria || undefined,
				busca: busca?.trim() || undefined,
				limite: limite ?? 200,
				offset: offset ?? 0,
			});
		},
		enabled: !!idempresa && !!idLote,
	});
}

export function useCtributariaAcoesRevisao(
	idempresa: string | null | undefined,
) {
	const queryClient = useQueryClient();

	const invalidarAposRevisao = () => {
		void queryClient.invalidateQueries({ queryKey: ["produtos"] });
		void queryClient.invalidateQueries({ queryKey: ["produto"] });
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-lotes", idempresa],
		});
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-lote-itens", idempresa],
		});
		void queryClient.invalidateQueries({
			queryKey: ["ctributaria-diagnostico", idempresa],
		});
	};

	const aprovarMutation = useMutation({
		mutationFn: (idsItens: string[]) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.aprovarItens({ idempresa, idsItens });
		},
		onSuccess: invalidarAposRevisao,
	});

	const recusarMutation = useMutation({
		mutationFn: ({
			idsItens,
			motivo,
		}: {
			idsItens: string[];
			motivo?: string | null;
		}) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.recusarItens({ idempresa, idsItens, motivo });
		},
		onSuccess: invalidarAposRevisao,
	});

	const reverterMutation = useMutation({
		mutationFn: (id: string) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.reverterItem({ id, idempresa });
		},
		onSuccess: invalidarAposRevisao,
	});

	const desbloquearProdutoMutation = useMutation({
		mutationFn: ({ id, motivo }: { id: string; motivo: string }) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.desbloquearTributacaoProduto({
				id,
				idempresa,
				motivo,
			});
		},
		onSuccess: invalidarAposRevisao,
	});

	const consultarProdutoMutation = useMutation({
		mutationFn: (payload: {
			idproduto?: string;
			codigo?: string;
			ean?: string;
		}) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.consultarProduto({ idempresa, ...payload });
		},
	});

	const consultarClassificacaoMutation = useMutation({
		mutationFn: (payload: {
			idproduto?: string;
			codigo?: string;
			ean?: string;
			salvar?: boolean;
		}) => {
			if (!idempresa) throw new Error("Empresa não selecionada");
			return ctributariaService.consultarClassificacaoMercadologica({
				idempresa,
				...payload,
			});
		},
	});

	return {
		aprovarItens: aprovarMutation.mutateAsync,
		aprovandoItens: aprovarMutation.isPending,
		recusarItens: recusarMutation.mutateAsync,
		recusandoItens: recusarMutation.isPending,
		reverterItem: reverterMutation.mutateAsync,
		revertendoItem: reverterMutation.isPending,
		desbloquearProduto: desbloquearProdutoMutation.mutateAsync,
		desbloqueandoProduto: desbloquearProdutoMutation.isPending,
		consultarProduto: consultarProdutoMutation.mutateAsync,
		consultandoProduto: consultarProdutoMutation.isPending,
		consultarClassificacao: consultarClassificacaoMutation.mutateAsync,
		consultandoClassificacao: consultarClassificacaoMutation.isPending,
	};
}
