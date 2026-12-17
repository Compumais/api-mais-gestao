import { api } from "@/lib/axios";

export type ChaveGoogleMaps = {
	chave: string | null;
	configurada: boolean;
	atualizadoem: string | null;
};

export const configuracaoPlataformaService = {
	async obterChaveGoogleMaps() {
		const { data } = await api.get<ChaveGoogleMaps>(
			"/configuracao-plataforma/google-maps",
		);
		return data;
	},

	async salvarChaveGoogleMaps(chave: string) {
		const { data } = await api.put<ChaveGoogleMaps>(
			"/admin/configuracao-plataforma/google-maps",
			{ chave },
		);
		return data;
	},
};
