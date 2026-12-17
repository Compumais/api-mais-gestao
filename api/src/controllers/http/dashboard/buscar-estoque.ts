import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod/v4";
import { buscarEstoqueDashboardService } from "@/service/dashboard/buscar-estoque-dashboard.js";
import { httpNaoAutorizado } from "@/util/http-util.js";

const querySchema = z.object({
	idempresa: z.string().uuid().optional(),
	agrupamento: z.enum(["dia", "mes"]).optional(),
});

export async function buscarEstoqueDashboard(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const query = querySchema.parse(request.query);

		const resultado = await buscarEstoqueDashboardService({
			idusuario: request.user.id,
			...(query.idempresa && { idempresa: query.idempresa }),
			...(query.agrupamento && { agrupamento: query.agrupamento }),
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
		return reply.status(500).send({
			error: "Erro ao buscar estoque do dashboard",
			code: "DASHBOARD_ESTOQUE_ERROR",
		});
	}
}
