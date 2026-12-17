import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import {
	buscarChaveGoogleMapsService,
	salvarChaveGoogleMapsService,
} from "@/service/admin/gerenciar-chave-google-maps.js";
import { httpErroInterno } from "@/util/http-util.js";
import { verifyJwt } from "../../middleware/verify-jwt.js";
import { verifySuper } from "../../middleware/verify-super.js";
import {
	buscarChaveGoogleMapsSchema,
	salvarChaveGoogleMapsSchema,
} from "./doc-schema/schema.js";

const chaveGoogleMapsSchema = z.object({
	chave: z
		.string()
		.trim()
		.max(200, "A chave pode ter no máximo 200 caracteres")
		.regex(/^[A-Za-z0-9_-]*$/, "Chave da API inválida")
		.refine((valor) => valor.length === 0 || valor.length >= 20, {
			message: "Informe a chave completa da API do Google Maps",
		}),
});

function enviarChave(
	reply: FastifyReply,
	resultado: Awaited<ReturnType<typeof buscarChaveGoogleMapsService>>,
) {
	if (!resultado.success) {
		return reply.status(resultado.status).send({
			error: resultado.error,
			code: resultado.code,
		});
	}

	return reply.status(resultado.status).send({
		chave: resultado.body?.chave ?? null,
		configurada: resultado.body?.configurada ?? false,
		atualizadoem: resultado.body?.atualizadoem ?? null,
	});
}

export async function configuracaoPlataformaRotas(app: FastifyInstance) {
	await app.register(async (autenticadas) => {
		autenticadas.addHook("onRequest", verifyJwt);

		autenticadas.get(
			"/configuracao-plataforma/google-maps",
			{ schema: buscarChaveGoogleMapsSchema },
			async (_request, reply) => {
				try {
					return enviarChave(reply, await buscarChaveGoogleMapsService());
				} catch (error) {
					console.error("Erro ao buscar chave do Google Maps:", error);
					const falha = httpErroInterno();
					return reply.status(falha.status).send(falha);
				}
			},
		);

		await autenticadas.register(async (somenteSuper) => {
			somenteSuper.addHook("onRequest", verifySuper);

			somenteSuper.put(
				"/admin/configuracao-plataforma/google-maps",
				{ schema: salvarChaveGoogleMapsSchema },
				async (request, reply) => {
					try {
						const body = chaveGoogleMapsSchema.parse(request.body);
						return enviarChave(
							reply,
							await salvarChaveGoogleMapsService(body.chave),
						);
					} catch (error) {
						console.error("Erro ao salvar chave do Google Maps:", error);
						if (error instanceof z.ZodError) {
							return reply.status(400).send({
								error: "Erro de validação",
								code: "VALIDATION_ERROR",
								details: error.issues,
							});
						}
						const falha = httpErroInterno();
						return reply.status(falha.status).send(falha);
					}
				},
			);
		});
	});
}
