import type { FastifyInstance } from "fastify";
import { verifyJwt } from "../../middleware/verify-jwt.js";
import { listarAtividadesSimples } from "./listar-atividades.js";

export async function calculadoraRtcRotas(app: FastifyInstance) {
	app.addHook("onRequest", verifyJwt);
	app.get("/calculadora-rtc/simples-nacional/atividades", {
		handler: listarAtividadesSimples,
	});
}
