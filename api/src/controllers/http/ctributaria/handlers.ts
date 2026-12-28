import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
	listarItensLoteCtributariaService,
	listarLotesCtributariaService,
	sincronizarLotesCtributariaService,
} from "@/service/ctributaria/buscar-lotes-ctributaria.js";
import {
	buscarConfiguracaoCtributariaService,
	salvarConfiguracaoCtributariaService,
	testarConexaoCtributariaService,
} from "@/service/ctributaria/configuracao-ctributaria.js";
import {
	consultarClassificacaoMercadologicaCtributariaService,
	consultarProdutoCtributariaService,
} from "@/service/ctributaria/consultar-produto-ctributaria.js";
import {
	enviarProdutosCtributariaService,
	listarEnviosCtributariaService,
	obterDiagnosticoEnvioCtributariaService,
} from "@/service/ctributaria/enviar-produtos-ctributaria.js";
import {
	aprovarItensLoteCtributariaService,
	recusarItensLoteCtributariaService,
	reverterItemLoteCtributariaService,
} from "@/service/ctributaria/revisar-itens-lote-ctributaria.js";
import { desbloquearTributacaoProdutoCtributariaService } from "@/service/ctributaria/validar-bloqueio-tributario.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

const empresaQuerySchema = z.object({
	idempresa: z.string().uuid(),
});

const salvarConfiguracaoBodySchema = z.object({
	idempresa: z.string().uuid(),
	habilitado: z.boolean().optional(),
	ambiente: z.enum(["homologacao", "producao"]).optional(),
	aud: z.string().max(120).nullable().optional(),
	login: z.string().max(120).optional(),
	secret: z.string().max(255).nullable().optional(),
	jwtSecret: z.string().max(255).nullable().optional(),
	formatoauthheader: z.enum(["raw", "bearer"]).optional(),
	bloquearalteracaomanual: z.boolean().optional(),
	desvincularidtaxaufnaaprovacao: z.boolean().optional(),
	habilitarclassificacaomercadologica: z.boolean().optional(),
	frequenciareenvioperiodico: z
		.enum(["semanal", "quinzenal", "mensal"])
		.optional(),
	modoenvionovos: z.enum(["diario", "imediato"]).optional(),
	horariobuscalotes: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

const listarEnviosQuerySchema = z.object({
	idempresa: z.string().uuid(),
	limite: z.coerce.number().int().min(1).max(200).optional(),
	offset: z.coerce.number().int().min(0).optional(),
});

const dispararEnvioBodySchema = z.object({
	idempresa: z.string().uuid(),
	tipo: z.enum([
		"CARGA_INICIAL",
		"PERIODICO",
		"DIARIO",
		"IMEDIATO",
		"MANUAL",
		"HOMOLOGACAO_5_2",
	]),
});

const listarLotesQuerySchema = z.object({
	idempresa: z.string().uuid(),
	status: z
		.enum([
			"RECEBENDO",
			"AGUARDANDO_REVISAO",
			"PARCIALMENTE_REVISADO",
			"CONCLUIDO",
			"ERRO",
		])
		.optional(),
	limite: z.coerce.number().int().min(1).max(200).optional(),
	offset: z.coerce.number().int().min(0).optional(),
});

const listarItensLoteQuerySchema = z.object({
	idempresa: z.string().uuid(),
	statusrevisao: z
		.enum([
			"PENDENTE",
			"SEM_DIVERGENCIA",
			"APROVADO",
			"RECUSADO",
			"REVERTIDO",
			"PRODUTO_NAO_ENCONTRADO",
			"ERRO_APLICACAO",
		])
		.optional(),
	categoria: z.string().max(60).optional(),
	busca: z.string().max(120).optional(),
	limite: z.coerce.number().int().min(1).max(500).optional(),
	offset: z.coerce.number().int().min(0).optional(),
});

const idParamSchema = z.object({
	id: z.string().uuid(),
});

const aprovarItensBodySchema = z.object({
	idempresa: z.string().uuid(),
	idsItens: z.array(z.string().uuid()).min(1).max(500),
});

const recusarItensBodySchema = z.object({
	idempresa: z.string().uuid(),
	idsItens: z.array(z.string().uuid()).min(1).max(500),
	motivo: z.string().max(500).nullable().optional(),
});

const consultarProdutoBodySchema = z.object({
	idempresa: z.string().uuid(),
	idproduto: z.string().uuid().optional(),
	codigo: z.string().max(60).optional(),
	ean: z.string().max(30).optional(),
});

const consultarClassificacaoBodySchema = z.object({
	idempresa: z.string().uuid(),
	idproduto: z.string().uuid().optional(),
	codigo: z.string().max(60).optional(),
	ean: z.string().max(30).optional(),
	salvar: z.boolean().optional(),
});

const desbloquearProdutoBodySchema = z.object({
	idempresa: z.string().uuid(),
	motivo: z.string().min(1).max(500),
});

function tratarErroHandler(error: unknown, reply: FastifyReply) {
	if (error instanceof z.ZodError) {
		return reply.status(400).send({
			error: "Erro de validação",
			code: "VALIDATION_ERROR",
			details: error.issues,
		});
	}
	console.error("[ctributaria-controller] Erro inesperado:", error);
	return reply.status(httpErroInterno().status).send(httpErroInterno());
}

export async function buscarConfiguracaoCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa } = empresaQuerySchema.parse(request.query);
		const resultado = await buscarConfiguracaoCtributariaService(
			idempresa,
			request.user.id,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body ?? null);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function salvarConfiguracaoCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, ...dados } = salvarConfiguracaoBodySchema.parse(
			request.body,
		);
		const resultado = await salvarConfiguracaoCtributariaService(
			idempresa,
			request.user.id,
			dados,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function testarConexaoCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa } = empresaQuerySchema.parse(request.body);
		const resultado = await testarConexaoCtributariaService(
			idempresa,
			request.user.id,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function obterDiagnosticoEnvioCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa } = empresaQuerySchema.parse(request.query);
		const resultado = await obterDiagnosticoEnvioCtributariaService(
			idempresa,
			request.user.id,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function listarEnviosCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, limite, offset } = listarEnviosQuerySchema.parse(
			request.query,
		);
		const resultado = await listarEnviosCtributariaService(
			idempresa,
			request.user.id,
			{ limite, offset },
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function dispararEnvioCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, tipo } = dispararEnvioBodySchema.parse(request.body);
		const resultado = await enviarProdutosCtributariaService({
			idempresa,
			idusuario: request.user.id,
			tipo,
		});
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function sincronizarLotesCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa } = empresaQuerySchema.parse(request.body);
		const resultado = await sincronizarLotesCtributariaService({
			idempresa,
			idusuario: request.user.id,
		});
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function listarLotesCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, status, limite, offset } = listarLotesQuerySchema.parse(
			request.query,
		);
		const resultado = await listarLotesCtributariaService(
			idempresa,
			request.user.id,
			{ status, limite, offset },
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function listarItensLoteCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { id } = idParamSchema.parse(request.params);
		const { idempresa, statusrevisao, categoria, busca, limite, offset } =
			listarItensLoteQuerySchema.parse(request.query);
		const resultado = await listarItensLoteCtributariaService(
			idempresa,
			request.user.id,
			id,
			{ statusrevisao, categoria, busca, limite, offset },
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function aprovarItensLoteCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, idsItens } = aprovarItensBodySchema.parse(request.body);
		const resultado = await aprovarItensLoteCtributariaService(
			idempresa,
			request.user.id,
			idsItens,
			request.ip,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function recusarItensLoteCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, idsItens, motivo } = recusarItensBodySchema.parse(
			request.body,
		);
		const resultado = await recusarItensLoteCtributariaService(
			idempresa,
			request.user.id,
			idsItens,
			motivo,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function reverterItemLoteCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { id } = idParamSchema.parse(request.params);
		const { idempresa } = empresaQuerySchema.parse(request.body);
		const resultado = await reverterItemLoteCtributariaService(
			idempresa,
			request.user.id,
			id,
			request.ip,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function consultarProdutoCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, idproduto, codigo, ean } =
			consultarProdutoBodySchema.parse(request.body);
		const resultado = await consultarProdutoCtributariaService(
			idempresa,
			request.user.id,
			{ idproduto, codigo, ean },
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function consultarClassificacaoMercadologicaCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { idempresa, idproduto, codigo, ean, salvar } =
			consultarClassificacaoBodySchema.parse(request.body);
		const resultado =
			await consultarClassificacaoMercadologicaCtributariaService(
				idempresa,
				request.user.id,
				{ idproduto, codigo, ean, salvar },
				request.ip,
			);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}

export async function desbloquearTributacaoProdutoCtributariaHandler(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(401).send(httpNaoAutorizado());
		}
		const { id } = idParamSchema.parse(request.params);
		const { idempresa, motivo } = desbloquearProdutoBodySchema.parse(
			request.body,
		);
		const rolesUsuario = Array.isArray(request.user.roles)
			? request.user.roles
			: typeof request.user.perfil === "string"
				? [request.user.perfil]
				: [];
		const resultado = await desbloquearTributacaoProdutoCtributariaService(
			idempresa,
			request.user.id,
			rolesUsuario,
			id,
			motivo,
			request.ip,
		);
		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}
		return reply.status(resultado.status).send(resultado.body);
	} catch (error) {
		return tratarErroHandler(error, reply);
	}
}
