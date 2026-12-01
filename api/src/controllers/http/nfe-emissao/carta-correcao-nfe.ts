import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import { cartaCorrecaoNfeVendaService } from "@/service/nfe-emissao/carta-correcao-nfe-venda.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

const paramsSchema = z.object({
	id: z.string().uuid(),
});

const bodySchema = z.object({
	correcao: z.string().min(15).max(1000),
	sequencia: z.coerce.number().int().min(1).max(20).optional(),
	permitirForaDoPrazo: z.boolean().optional(),
});

export async function cartaCorrecaoNfe(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const { id } = paramsSchema.parse(request.params);
		const { correcao, sequencia, permitirForaDoPrazo } = bodySchema.parse(
			request.body ?? {},
		);

		const resultado = await cartaCorrecaoNfeVendaService({
			idusuario: request.user.id,
			idnotafiscal: id,
			correcao,
			...(sequencia !== undefined ? { sequencia } : {}),
			permitirForaDoPrazo: permitirForaDoPrazo === true,
		});

		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}

		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		console.error(error);
		if (error instanceof z.ZodError) {
			return reply.status(400).send({
				error: "Erro de validação",
				code: "VALIDATION_ERROR",
				details: error.issues,
			});
		}
		return reply.status(httpErroInterno().status).send(httpErroInterno());
	}
}
