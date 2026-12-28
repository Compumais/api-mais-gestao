import type { FastifyInstance } from "fastify";
import { FEATURES_SAAS } from "@/constants/saas-catalog.js";
import { verifyJwt } from "../../middleware/verify-jwt.js";
import { requireFeature } from "../../middleware/verify-plano.js";
import {
	aprovarItensLoteCtributariaHandler,
	buscarConfiguracaoCtributariaHandler,
	consultarClassificacaoMercadologicaCtributariaHandler,
	consultarProdutoCtributariaHandler,
	desbloquearTributacaoProdutoCtributariaHandler,
	dispararEnvioCtributariaHandler,
	listarEnviosCtributariaHandler,
	listarItensLoteCtributariaHandler,
	listarLotesCtributariaHandler,
	obterDiagnosticoEnvioCtributariaHandler,
	recusarItensLoteCtributariaHandler,
	reverterItemLoteCtributariaHandler,
	salvarConfiguracaoCtributariaHandler,
	sincronizarLotesCtributariaHandler,
	testarConexaoCtributariaHandler,
} from "./handlers.js";

export async function ctributariaRotas(app: FastifyInstance) {
	app.addHook("onRequest", verifyJwt);
	app.addHook("onRequest", requireFeature(FEATURES_SAAS.API_INTEGRACOES));
	app.addHook("onRequest", requireFeature(FEATURES_SAAS.NOTAS_FISCAIS));

	app.get("/ctributaria/configuracao", {
		schema: { tags: ["CTributária"], summary: "Buscar configuração CTributária" },
		handler: buscarConfiguracaoCtributariaHandler,
	});
	app.put("/ctributaria/configuracao", {
		schema: { tags: ["CTributária"], summary: "Salvar configuração CTributária" },
		handler: salvarConfiguracaoCtributariaHandler,
	});
	app.post("/ctributaria/configuracao/testar", {
		schema: { tags: ["CTributária"], summary: "Testar conexão CTributária" },
		handler: testarConexaoCtributariaHandler,
	});

	app.get("/ctributaria/diagnostico-envio", {
		schema: {
			tags: ["CTributária"],
			summary: "Obter diagnóstico pré-envio CTributária",
		},
		handler: obterDiagnosticoEnvioCtributariaHandler,
	});

	app.get("/ctributaria/envios", {
		schema: { tags: ["CTributária"], summary: "Listar envios CTributária" },
		handler: listarEnviosCtributariaHandler,
	});
	app.post("/ctributaria/envios", {
		schema: { tags: ["CTributária"], summary: "Disparar envio CTributária" },
		handler: dispararEnvioCtributariaHandler,
	});

	app.post("/ctributaria/lotes/sincronizar", {
		schema: {
			tags: ["CTributária"],
			summary: "Sincronizar lotes disponíveis na CTributária",
		},
		handler: sincronizarLotesCtributariaHandler,
	});
	app.get("/ctributaria/lotes", {
		schema: { tags: ["CTributária"], summary: "Listar lotes CTributária" },
		handler: listarLotesCtributariaHandler,
	});
	app.get("/ctributaria/lotes/:id/itens", {
		schema: {
			tags: ["CTributária"],
			summary: "Listar itens de um lote CTributária",
		},
		handler: listarItensLoteCtributariaHandler,
	});

	app.post("/ctributaria/lotes/itens/aprovar", {
		schema: {
			tags: ["CTributária"],
			summary: "Aprovar itens de lote CTributária",
		},
		handler: aprovarItensLoteCtributariaHandler,
	});
	app.post("/ctributaria/lotes/itens/recusar", {
		schema: {
			tags: ["CTributária"],
			summary: "Recusar itens de lote CTributária",
		},
		handler: recusarItensLoteCtributariaHandler,
	});
	app.post("/ctributaria/lotes/itens/:id/reverter", {
		schema: {
			tags: ["CTributária"],
			summary: "Reverter item aprovado de lote CTributária",
		},
		handler: reverterItemLoteCtributariaHandler,
	});

	app.post("/ctributaria/produtos/consultar", {
		schema: {
			tags: ["CTributária"],
			summary: "Consultar produto na CTributária sem alterar cadastro",
		},
		handler: consultarProdutoCtributariaHandler,
	});
	app.post("/ctributaria/produtos/classificacao-mercadologica", {
		schema: {
			tags: ["CTributária"],
			summary: "Consultar classificação mercadológica na CTributária",
		},
		handler: consultarClassificacaoMercadologicaCtributariaHandler,
	});
	app.patch("/ctributaria/produtos/:id/desbloquear", {
		schema: {
			tags: ["CTributária"],
			summary: "Desbloquear edição manual da tributação do produto",
		},
		handler: desbloquearTributacaoProdutoCtributariaHandler,
	});
}
