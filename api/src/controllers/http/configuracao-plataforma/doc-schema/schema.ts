import type { FastifySchema } from "fastify";

const chaveGoogleMapsResposta = {
	type: "object",
	properties: {
		chave: { type: "string", nullable: true },
		configurada: { type: "boolean" },
		atualizadoem: { type: "string", nullable: true },
	},
} as const;

const erroResposta = {
	type: "object",
	properties: {
		error: { type: "string" },
		code: { type: "string" },
		details: { type: "array" },
	},
} as const;

export const buscarChaveGoogleMapsSchema: FastifySchema = {
	tags: ["configuracao-plataforma"],
	summary: "Obter a chave do Google Maps da plataforma",
	description:
		"Devolve a chave configurada pelo super administrador para mapas, Places e geocodificação no navegador dos usuários autenticados.",
	security: [{ bearerAuth: [] }],
	response: {
		200: chaveGoogleMapsResposta,
		401: erroResposta,
		500: erroResposta,
	},
};

export const salvarChaveGoogleMapsSchema: FastifySchema = {
	tags: ["configuracao-plataforma"],
	summary: "Salvar a chave do Google Maps da plataforma",
	description:
		"Grava a chave da API do Google Maps usada pelos usuários. Envie uma string vazia para remover a chave.",
	security: [{ bearerAuth: [] }],
	body: {
		type: "object",
		properties: {
			chave: {
				type: "string",
				maxLength: 200,
				description: "Chave da API do Google Maps. Vazia remove a configuração.",
			},
		},
		required: ["chave"],
	},
	response: {
		200: chaveGoogleMapsResposta,
		400: erroResposta,
		401: erroResposta,
		403: erroResposta,
		500: erroResposta,
	},
};
