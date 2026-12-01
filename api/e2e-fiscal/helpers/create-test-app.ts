import Fastify, { type FastifyInstance } from "fastify";
import { davsRotas } from "@/controllers/http/dav/rotas.js";
import { nfceRotas } from "@/controllers/http/nfce/rotas.js";
import { nfeEmissaoRotas } from "@/controllers/http/nfe-emissao/rotas.js";
import { notasFiscaisRotas } from "@/controllers/http/nota-fiscal/rotas.js";
import { resolveEmpresaContext } from "@/controllers/middleware/resolve-empresa-context.js";
import { registrarErroValidacaoFastify } from "@/util/registrar-erro-validacao-fastify.js";
import {
	type GatewayFetchMockController,
	installGatewayFetchMock,
} from "./gateway-fetch-mock.js";
import {
	type InMemoryFiscalStore,
	setActiveFiscalStore,
} from "./in-memory-fiscal-store.js";

export type FiscalTestAppHandle = {
	app: FastifyInstance;
	close: () => Promise<void>;
};

export async function createFiscalTestApp(
	store: InMemoryFiscalStore,
	fetchMock?: typeof globalThis.fetch | GatewayFetchMockController,
): Promise<FiscalTestAppHandle> {
	setActiveFiscalStore(store);

	const restoreFetch = fetchMock ? installGatewayFetchMock(fetchMock) : null;

	const app = Fastify({ logger: false });
	registrarErroValidacaoFastify(app);

	app.addHook("preHandler", resolveEmpresaContext);

	await app.register(nfeEmissaoRotas);
	await app.register(nfceRotas);
	await app.register(davsRotas);
	await app.register(notasFiscaisRotas);

	await app.ready();

	return {
		app,
		close: async () => {
			if (restoreFetch) {
				restoreFetch();
			}
			await app.close();
		},
	};
}
