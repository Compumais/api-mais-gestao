import type { FastifySchema } from "fastify";

const respostasPadrao = {
	400: {
		type: "object",
		properties: {
			error: { type: "string" },
			code: { type: "string" },
		},
	},
	401: {
		type: "object",
		properties: {
			error: { type: "string" },
			code: { type: "string" },
		},
	},
	403: {
		type: "object",
		properties: {
			error: { type: "string" },
			code: { type: "string" },
		},
	},
	500: {
		type: "object",
		properties: {
			error: { type: "string" },
			code: { type: "string" },
		},
	},
};

const corpoConfiguracao = {
	type: "object",
	properties: {
		sugestoes_vinculo_produto: { type: "string", enum: ["0", "1"] },
		obrigatoriedade_preco_venda: { type: "string", enum: ["0", "1"] },
		layout_alternativo_entrada: { type: "string", enum: ["0", "1"] },
		exigir_lote_entrada: { type: "string", enum: ["0", "1"] },
	},
};

export const buscarConfiguracaoNotaEntradaSchema: FastifySchema = {
	tags: ["configuracao-nota-entrada"],
	summary: "Buscar configurações de nota de entrada da empresa",
	description:
		"Devolve as flags da importação de nota de entrada. Sem registro, as sugestões de vínculo, a obrigatoriedade de preço de venda e a exigência de lote vêm ligadas. O layout alternativo de conferência vem desligado.",
	security: [{ bearerAuth: [] }],
	querystring: {
		type: "object",
		properties: {
			idempresa: { type: "string" },
		},
		required: ["idempresa"],
	},
	response: {
		200: { additionalProperties: true, ...corpoConfiguracao },
		...respostasPadrao,
	},
};

export const salvarConfiguracaoNotaEntradaSchema: FastifySchema = {
	tags: ["configuracao-nota-entrada"],
	summary: "Salvar configurações de nota de entrada da empresa",
	security: [{ bearerAuth: [] }],
	body: {
		type: "object",
		properties: {
			idempresa: { type: "string" },
			...(corpoConfiguracao.properties),
		},
		required: ["idempresa"],
	},
	response: {
		200: { type: "object", additionalProperties: true },
		...respostasPadrao,
	},
};
