import type { FastifyInstance } from "fastify";

import { verifyJwt } from "../../middleware/verify-jwt.js";
import { aplicarGrupoPadraoRascunhoImportacao } from "./aplicar-grupo-padrao-rascunho.js";
import {
	aplicarRevalidacaoProdutosNota,
	auditarEntradaNf,
	revalidarProdutosNota,
} from "./auditar-entrada.js";
import { atualizarNotaFiscal } from "./atualizar.js";
import { atualizarNotaFiscalCompra } from "./atualizar-compra.js";
import {

	atualizarItemRascunhoImportacao,

	atualizarRascunhoImportacao,

} from "./atualizar-rascunho.js";
import { baixarXmlNotaFiscal } from "./baixar-xml.js";
import { buscarNotaFiscal } from "./buscar.js";
import { buscarProdutoParaNF } from "./buscar-produto.js";
import { buscarRascunhoImportacao } from "./buscar-rascunho.js";
import { cadastrarItensEmMassaRascunhoImportacao } from "./cadastrar-itens-em-massa-rascunho.js";
import { cancelarNotaFiscalCompra } from "./cancelar-compra.js";
import { criarNotaFiscal } from "./criar.js";
import { consultarDuplicidadeImportacao } from "./consultar-duplicidade-importacao.js";
import { criarRascunhoImportacaoXml } from "./criar-rascunho-xml.js";
import * as schema from "./doc-schema/schema.js";
import { enviarEmailNotaFiscal } from "./enviar-email.js";
import { excluirNotaFiscal } from "./excluir.js";
import {
	excluirRascunhoImportacao,
	finalizarRascunhoImportacao,
} from "./finalizar-rascunho.js";
import { gerarDanfeNotaFiscal } from "./gerar-danfe.js";
import { importarNotaFiscalPorChave } from "./importar-por-chave.js";
import { importarXmlNF } from "./importar-xml.js";
import { listarNotasFiscais } from "./listar.js";
import { listarRascunhosImportacao } from "./listar-rascunhos.js";

export async function notasFiscaisRotas(app: FastifyInstance) {
	app.addHook("onRequest", verifyJwt);

	app.post("/notas-fiscais", {
		schema: schema.criarNotaFiscalSchema,
		handler: criarNotaFiscal,
	});

	app.get("/notas-fiscais/importar-xml/duplicidade", {
		handler: consultarDuplicidadeImportacao,
	});

	app.post("/notas-fiscais/importar-xml/duplicidade", {
		handler: consultarDuplicidadeImportacao,
	});

	app.post("/notas-fiscais/importar-xml/rascunho", {
		schema: schema.criarRascunhoImportacaoXmlSchema,
		handler: criarRascunhoImportacaoXml,
	});

	app.post("/notas-fiscais/importar-xml/chave", {
		schema: schema.importarNotaFiscalPorChaveSchema,
		handler: importarNotaFiscalPorChave,
	});

	app.post("/notas-fiscais/importar-xml", {
		schema: schema.importarXmlNFSchema,
		handler: importarXmlNF,
	});

	app.get("/notas-fiscais/rascunhos", {
		schema: schema.listarRascunhosImportacaoSchema,
		handler: listarRascunhosImportacao,
	});

	app.get("/notas-fiscais/rascunhos/:id", {
		schema: schema.buscarRascunhoImportacaoSchema,
		handler: buscarRascunhoImportacao,
	});

	app.patch("/notas-fiscais/rascunhos/:id", {
		schema: schema.atualizarRascunhoImportacaoSchema,
		handler: atualizarRascunhoImportacao,
	});

	app.patch("/notas-fiscais/rascunhos/:id/itens/:idItem", {
		schema: schema.atualizarItemRascunhoImportacaoSchema,
		handler: atualizarItemRascunhoImportacao,
	});

	app.post("/notas-fiscais/rascunhos/:id/grupo-padrao", {
		schema: schema.aplicarGrupoPadraoRascunhoImportacaoSchema,
		handler: aplicarGrupoPadraoRascunhoImportacao,
	});

	app.post("/notas-fiscais/rascunhos/:id/cadastrar-em-massa", {
		schema: schema.cadastrarItensEmMassaRascunhoImportacaoSchema,
		handler: cadastrarItensEmMassaRascunhoImportacao,
	});

	app.post("/notas-fiscais/rascunhos/:id/finalizar", {
		schema: schema.finalizarRascunhoImportacaoSchema,
		handler: finalizarRascunhoImportacao,
	});

	app.delete("/notas-fiscais/rascunhos/:id", {
		schema: schema.excluirRascunhoImportacaoSchema,
		handler: excluirRascunhoImportacao,
	});

	app.get("/notas-fiscais", {
		schema: schema.listarNotasFiscaisSchema,
		handler: listarNotasFiscais,
	});

	app.get("/notas-fiscais/produtos/buscar", {
		schema: schema.buscarProdutoNFSchema,
		handler: buscarProdutoParaNF,
	});

	app.get("/notas-fiscais/auditoria-entrada", {
		schema: schema.auditarEntradaNfSchema,
		handler: auditarEntradaNf,
	});

	app.get("/notas-fiscais/:id/revalidar-produtos", {
		schema: schema.revalidarProdutosNotaSchema,
		handler: revalidarProdutosNota,
	});

	app.post("/notas-fiscais/:id/revalidar-produtos", {
		schema: schema.aplicarRevalidacaoProdutosNotaSchema,
		handler: aplicarRevalidacaoProdutosNota,
	});

	app.get("/notas-fiscais/:id", {
		schema: schema.buscarNotaFiscalSchema,
		handler: buscarNotaFiscal,
	});

	app.get("/notas-fiscais/:id/danfe", {
		handler: gerarDanfeNotaFiscal,
	});

	app.get("/notas-fiscais/:id/xml", {
		handler: baixarXmlNotaFiscal,
	});

	app.post("/notas-fiscais/:id/enviar-email", {
		handler: enviarEmailNotaFiscal,
	});

	app.put("/notas-fiscais/:id/compra", {
		schema: schema.atualizarNotaFiscalCompraSchema,
		handler: atualizarNotaFiscalCompra,
	});

	app.post("/notas-fiscais/:id/cancelar", {
		schema: schema.cancelarNotaFiscalCompraSchema,
		handler: cancelarNotaFiscalCompra,
	});

	app.put("/notas-fiscais/:id", {
		schema: schema.atualizarNotaFiscalSchema,
		handler: atualizarNotaFiscal,
	});

	app.delete("/notas-fiscais/:id", {
		schema: schema.excluirNotaFiscalSchema,
		handler: excluirNotaFiscal,
	});
}


