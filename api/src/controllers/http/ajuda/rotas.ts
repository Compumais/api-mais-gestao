import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { lerImagemAjuda } from "@/service/ajuda/armazenamento-imagem-ajuda.js";
import {
	buscarAjudaPostPublicoPorSlugService,
	listarAjudaPostsPublicosService,
	registrarReacaoAjudaPostService,
} from "@/service/ajuda/listar-ajuda-posts.js";
import { verifyJwt } from "../../middleware/verify-jwt.js";

const reacaoBodySchema = z.object({
	tipo: z.enum(["like", "dislike"]),
});

export async function ajudaRotas(app: FastifyInstance) {
	app.get("/ajuda-posts/imagens/:arquivo", async (request, reply) => {
		const params = z
			.object({ arquivo: z.string().min(1) })
			.parse(request.params);
		const imagem = await lerImagemAjuda(params.arquivo);
		if (!imagem) {
			return reply.status(404).send({
				error: "Imagem não encontrada",
				code: "NOT_FOUND",
			});
		}

		return reply
			.type(imagem.tipo)
			.header("Cache-Control", "public, max-age=31536000, immutable")
			.header("ETag", `"${imagem.etag}"`)
			.send(imagem.conteudo);
	});

	await app.register(async (rotasAutenticadas) => {
		rotasAutenticadas.addHook("onRequest", verifyJwt);

		rotasAutenticadas.get("/ajuda-posts", async (_request, reply) => {
			const resultado = await listarAjudaPostsPublicosService();
			if (!resultado.success) {
				return reply.status(resultado.status).send(resultado);
			}
			return reply.status(resultado.status).send(resultado.body);
		});

		rotasAutenticadas.get("/ajuda-posts/:slug", async (request, reply) => {
			const params = z.object({ slug: z.string().min(1) }).parse(request.params);
			const resultado = await buscarAjudaPostPublicoPorSlugService(
				params.slug,
				request.user?.id,
			);
			if (!resultado.success) {
				return reply.status(resultado.status).send(resultado);
			}
			return reply.status(resultado.status).send(resultado.body);
		});

		rotasAutenticadas.post(
			"/ajuda-posts/:slug/reacao",
			async (request, reply) => {
				if (!request.user) {
					return reply.status(401).send({
						error: "Não autorizado",
						code: "UNAUTHORIZED",
					});
				}

				const params = z
					.object({ slug: z.string().min(1) })
					.parse(request.params);
				const body = reacaoBodySchema.parse(request.body);
				const resultado = await registrarReacaoAjudaPostService(
					params.slug,
					request.user.id,
					body.tipo,
				);
				if (!resultado.success) {
					return reply.status(resultado.status).send(resultado);
				}
				return reply.status(resultado.status).send(resultado.body);
			},
		);
	});
}
