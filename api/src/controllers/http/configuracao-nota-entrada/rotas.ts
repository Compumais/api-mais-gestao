import type { FastifyInstance } from "fastify";
import { verifyJwt } from "../../middleware/verify-jwt.js";
import { buscarConfiguracaoNotaEntrada } from "./buscar.js";
import * as schema from "./doc-schema/schema.js";
import { salvarConfiguracaoNotaEntrada } from "./salvar.js";

export async function configuracaoNotaEntradaRotas(app: FastifyInstance) {
	app.addHook("onRequest", verifyJwt);

	app.get("/configuracao-nota-entrada", {
		schema: schema.buscarConfiguracaoNotaEntradaSchema,
		handler: buscarConfiguracaoNotaEntrada,
	});
	app.put("/configuracao-nota-entrada", {
		schema: schema.salvarConfiguracaoNotaEntradaSchema,
		handler: salvarConfiguracaoNotaEntrada,
	});
}
