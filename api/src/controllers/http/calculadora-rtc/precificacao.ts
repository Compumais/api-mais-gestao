import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import {
	listarPrecificacaoRtcService,
	registrarPrecificacaoRtcService,
	simularPrecificacaoRtcService,
} from "@/service/fiscal/simular-precificacao-rtc.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

const simularSchema = z.object({
	idproduto: z.string().uuid(),
	preco: z.coerce.number().positive(),
});

const aceiteSchema = simularSchema.extend({
	baseCalculo: z.coerce.number().nonnegative(),
	aliquotaIbsUf: z.coerce.number(),
	aliquotaIbsMun: z.coerce.number(),
	aliquotaCbs: z.coerce.number(),
	valorIbsUf: z.coerce.number().nonnegative(),
	valorIbsMun: z.coerce.number().nonnegative(),
	valorIbs: z.coerce.number().nonnegative(),
	valorCbs: z.coerce.number().nonnegative(),
	total: z.coerce.number().positive(),
	simulado: z.boolean(),
	dataFatoGerador: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
	uf: z.string().length(2),
	municipioIbge: z.string().min(1).max(7),
});

function responder(
	reply: FastifyReply,
	resultado: { success: boolean; status: number; body?: unknown },
) {
	if (!resultado.success) {
		return reply.status(resultado.status).send(resultado);
	}
	return reply.status(resultado.status).send(resultado.body);
}

export async function simularPrecificacaoRtc(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}
		const body = simularSchema.parse(request.body);
		const resultado = await simularPrecificacaoRtcService({
			idusuario: request.user.id,
			idproduto: body.idproduto,
			preco: body.preco,
		});
		return responder(reply, resultado);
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

export async function registrarPrecificacaoRtc(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}
		const body = aceiteSchema.parse(request.body);
		const resultado = await registrarPrecificacaoRtcService({
			idusuario: request.user.id,
			simulacao: {
				idproduto: body.idproduto,
				precoMercadoria: body.preco,
				baseCalculo: body.baseCalculo,
				aliquotaIbsUf: body.aliquotaIbsUf,
				aliquotaIbsMun: body.aliquotaIbsMun,
				aliquotaCbs: body.aliquotaCbs,
				valorIbsUf: body.valorIbsUf,
				valorIbsMun: body.valorIbsMun,
				valorIbs: body.valorIbs,
				valorCbs: body.valorCbs,
				total: body.total,
				simulado: body.simulado,
				dataFatoGerador: body.dataFatoGerador,
				uf: body.uf,
				municipioIbge: body.municipioIbge,
			},
		});
		return responder(reply, resultado);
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

export async function listarPrecificacaoRtc(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}
		const query = z
			.object({ idproduto: z.string().uuid() })
			.parse(request.query);
		const resultado = await listarPrecificacaoRtcService({
			idusuario: request.user.id,
			idproduto: query.idproduto,
		});
		return responder(reply, resultado);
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
