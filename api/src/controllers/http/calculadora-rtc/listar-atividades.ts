import type { FastifyReply, FastifyRequest } from "fastify";
import {
	ErroCalculadoraRtc,
	listarAtividadesSimplesRtc,
} from "@/lib/calculadora-rtc-client.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

export async function listarAtividadesSimples(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const query = request.query as { data?: string };
		const data =
			typeof query.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.data)
				? query.data
				: new Date().toISOString().slice(0, 10);
		const atividades = await listarAtividadesSimplesRtc(data);
		return reply.status(200).send({ data: atividades });
	} catch (error) {
		console.error(error);
		if (error instanceof ErroCalculadoraRtc) {
			return reply.status(503).send({
				error: error.message,
				code: "RTC_INDISPONIVEL",
			});
		}
		return reply.status(httpErroInterno().status).send(httpErroInterno());
	}
}
