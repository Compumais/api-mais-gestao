import type { HttpResponse } from "../model/http-model.js";
import type { RelatorioAuditoriaFiscal } from "../model/regra-fiscal-model.js";

export function httpCriacao<T>(body: T): HttpResponse<T> {
	return {
		success: true as const,
		status: 201,
		body,
	};
}

export function httpNaoAutorizado() {
	return {
		success: false,
		status: 401,
		error: "Não autorizado",
		code: "UNAUTHORIZED_ERROR",
	};
}

export function httpNaoEncontrado(
	error?: string,
): HttpResponse<never> {
	return {
		success: false as const,
		status: 404,
		error: error || "Recurso não encontrado",
		code: "NOT_FOUND_ERROR",
	};
}
export function httpBadGateway(error?: string): HttpResponse<never> {
	return {
		success: false as const,
		status: 502,
		error: error || "Erro no serviço externo",
		code: "BAD_GATEWAY_ERROR",
	};
}

export function httpErroInterno() {
	return {
		success: false,
		status: 500,
		error: "Erro interno",
		code: "INTERNAL_SERVER_ERROR",
	};
}

export function httpRecursoExistente(error = "Recurso já existe") {
	return {
		success: false,
		status: 409,
		error,
		code: "RESOURCE_ALREADY_EXISTS",
	};
}

export function httpConflito(
	error: string,
	meta?: {
		code?: string;
		detalhes?: Record<string, unknown>;
	},
): HttpResponse<never> {
	return {
		success: false as const,
		status: 409,
		error,
		code: meta?.code ?? "CONFLICT_ERROR",
		...(meta?.detalhes !== undefined && { detalhes: meta.detalhes }),
	};
}

export function httpLimiteExcedido() {
	return {
		success: false,
		status: 429,
		error: "Limite excedido",
		code: "LIMIT_EXCEEDED",
	};
}

export function httpOk<T>(body: T): HttpResponse<T> {
	return {
		success: true as const,
		status: 200,
		body,
	};
}

export function httpSemConteudo(): HttpResponse<null> {
	return {
		success: true as const,
		status: 204,
		body: null,
	};
}

export function httpProibido(): HttpResponse<never> {
	return {
		success: false as const,
		status: 403,
		error: "Acesso proibido",
		code: "FORBIDDEN_ERROR",
	};
}

export function httpErro() {
	return {
		success: false,
		status: 400,
		error: "Erro ao processar a requisição",
		code: "BAD_REQUEST_ERROR",
	};
}

export function httpBadRequest(
	error?: string | { error?: string },
	meta?: {
		cStat?: string;
		codigoErro?: string;
		consultaSituacao?: { cStat?: string; xMotivo?: string } | null;
		code?: string;
		notaExistente?: { id: string; status: number | null; url: string };
		relatorioFiscal?: RelatorioAuditoriaFiscal;
	},
): HttpResponse<never> {
	const errorMessage =
		typeof error === "string"
			? error
			: error?.error || "Requisição inválida";

	return {
		success: false as const,
		status: 400,
		error: errorMessage,
		code: meta?.code ?? "BAD_REQUEST_ERROR",
		...(meta?.cStat !== undefined && { cStat: meta.cStat }),
		...(meta?.codigoErro !== undefined && { codigoErro: meta.codigoErro }),
		...(meta?.consultaSituacao !== undefined && {
			consultaSituacao: meta.consultaSituacao,
		}),
		...(meta?.notaExistente !== undefined && {
			notaExistente: meta.notaExistente,
		}),
		...(meta?.relatorioFiscal !== undefined && {
			relatorioFiscal: meta.relatorioFiscal,
		}),
	};
}
