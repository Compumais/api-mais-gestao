import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import { operarExclusaoMovimentacao } from "@/service/contacorrentelancamento/operacao-exclusao-movimentacao.js";
export async function contextoExclusaoMovimentacao(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	if (!request.user) return reply.status(401).send({ error: "Não autorizado" });
	const parametros = z
		.object({ id: z.string().min(1) })
		.safeParse(request.params);
	if (!parametros.success)
		return reply.status(400).send({ error: "ID inválido" });
	const resultado = await operarExclusaoMovimentacao({
		alvo: { idmovimento: parametros.data.id },
		idusuario: request.user.id,
		consultar: true,
	});
	return reply
		.status(resultado.status)
		.send(resultado.success ? resultado.body : resultado);
}
