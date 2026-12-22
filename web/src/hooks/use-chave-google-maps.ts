"use client";

import { useQuery } from "@tanstack/react-query";
import { configuracaoPlataformaService } from "@/services/configuracao-plataforma.service";

export const CHAVE_GOOGLE_MAPS_QUERY = ["chave-google-maps"] as const;

const CHAVE_AMBIENTE =
	process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY?.trim() ?? "";

export function useChaveGoogleMaps() {
	const query = useQuery({
		queryKey: CHAVE_GOOGLE_MAPS_QUERY,
		queryFn: () => configuracaoPlataformaService.obterChaveGoogleMaps(),
		staleTime: 5 * 60 * 1000,
	});
	const remota = query.data?.chave?.trim() ?? "";
	const chave = remota || CHAVE_AMBIENTE;

	return {
		chave,
		disponivel: Boolean(chave),
		carregando: query.isPending && !CHAVE_AMBIENTE,
		atualizadoem: query.data?.atualizadoem ?? null,
	};
}
