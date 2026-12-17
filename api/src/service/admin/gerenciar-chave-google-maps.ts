import type { HttpResponse } from "@/model/http-model.js";
import {
	buscarConfiguracaoPlataforma,
	type ConfiguracaoPlataforma,
	salvarChaveGoogleMaps,
} from "@/repositories/configuracao-plataforma-repositories.js";
import { httpErroInterno, httpOk } from "@/util/http-util.js";

export type ChaveGoogleMapsResposta = {
	chave: string | null;
	configurada: boolean;
	atualizadoem: string | null;
};

function montarResposta(
	configuracao: ConfiguracaoPlataforma | undefined,
): ChaveGoogleMapsResposta {
	const chave = configuracao?.chavegooglemaps?.trim() || null;
	return {
		chave,
		configurada: Boolean(chave),
		atualizadoem: configuracao?.atualizadoem ?? null,
	};
}

export async function buscarChaveGoogleMapsService(): Promise<
	HttpResponse<ChaveGoogleMapsResposta>
> {
	const configuracao = await buscarConfiguracaoPlataforma();
	return httpOk(montarResposta(configuracao));
}

export async function salvarChaveGoogleMapsService(
	chave: string,
): Promise<HttpResponse<ChaveGoogleMapsResposta>> {
	const normalizada = chave.trim() || null;
	const configuracao = await salvarChaveGoogleMaps(normalizada);
	if (!configuracao) {
		return httpErroInterno();
	}
	return httpOk(montarResposta(configuracao));
}
