import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import {
	listarResumoSaldosContaEmpresaService,
	recalcularSaldoContaEmpresaService,
} from "@/service/contacorrente/recalcular-saldo-conta.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

const empresaQuerySchema = z.object({
	idempresa: z.string().min(1),
});

export async function listarResumoSaldosConta(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const query = empresaQuerySchema.parse(request.query);
		const resultado = await listarResumoSaldosContaEmpresaService({
			idusuario: request.user.id,
			perfis: request.user.roles,
			idempresa: query.idempresa,
		});

		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}

		return reply.status(resultado.status).send(resultado.body);
	} catch (erro) {
		console.error(erro);
		if (erro instanceof z.ZodError) {
			return reply.status(400).send({
				error: "Erro de validação",
				code: "VALIDATION_ERROR",
				details: erro.issues,
			});
		}
		return reply.status(httpErroInterno().status).send(httpErroInterno());
	}
}

export async function recalcularSaldoConta(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const params = z.object({ id: z.string().min(1) }).parse(request.params);
		const query = empresaQuerySchema.parse(request.query);
		const resultado = await recalcularSaldoContaEmpresaService({
			idusuario: request.user.id,
			perfis: request.user.roles,
			idempresa: query.idempresa,
			idcontacorrente: params.id,
		});

		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}

		return reply.status(resultado.status).send(resultado.body);
	} catch (erro) {
		console.error(erro);
		if (erro instanceof z.ZodError) {
			return reply.status(400).send({
				error: "Erro de validação",
				code: "VALIDATION_ERROR",
				details: erro.issues,
			});
		}
		return reply.status(httpErroInterno().status).send(httpErroInterno());
	}
}
