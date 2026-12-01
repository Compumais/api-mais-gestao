import type { FastifyInstance } from "fastify";
import { verifyJwt } from "../../middleware/verify-jwt.js";
import { listarAtividadesSimples } from "./listar-atividades.js";
import {
	listarPrecificacaoRtc,
	registrarPrecificacaoRtc,
	simularPrecificacaoRtc,
} from "./precificacao.js";

export async function calculadoraRtcRotas(app: FastifyInstance) {
	app.addHook("onRequest", verifyJwt);
	app.get("/calculadora-rtc/simples-nacional/atividades", {
		handler: listarAtividadesSimples,
	});
	app.post("/calculadora-rtc/precificacao", {
		handler: simularPrecificacaoRtc,
	});
	app.post("/calculadora-rtc/precificacao/aceite", {
		handler: registrarPrecificacaoRtc,
	});
	app.get("/calculadora-rtc/precificacao", {
		handler: listarPrecificacaoRtc,
	});
}
