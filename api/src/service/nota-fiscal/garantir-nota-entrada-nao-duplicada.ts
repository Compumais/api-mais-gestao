import type { HttpResponse } from "@/model/http-model.js";
import { buscarNotaFiscalEntradaDuplicada } from "@/repositories/nota-fiscal-repositories.js";
import { decodificarChaveNfe } from "@/util/decodificar-chave-nfe.js";
import { httpBadRequest } from "@/util/http-util.js";
import { STATUS_RASCUNHO_IMPORTACAO } from "@/util/nota-fiscal-constants.js";

export type NotaEntradaDuplicadaResumo = {
	id: string;
	status: number | null;
	url: string;
};

export function urlNotaEntradaExistente(
	id: string,
	status: number | null | undefined,
): string {
	if (status === STATUS_RASCUNHO_IMPORTACAO) {
		return `/nota-fiscal-compra/rascunho/${id}`;
	}
	return `/nota-fiscal-compra/${id}/editar`;
}

export type NotaEntradaConfirmadaResumo = NotaEntradaDuplicadaResumo & {
	numero: string | null;
	serie: string | null;
	mensagem: string;
};

export async function localizarNotaEntradaDuplicada({
	idempresa,
	chavenfe,
	numero,
	serie,
	cnpjemissor,
	excluirId,
	apenasConfirmadas,
}: {
	idempresa: string;
	chavenfe?: string | null | undefined;
	numero?: string | null | undefined;
	serie?: string | null | undefined;
	cnpjemissor?: string | null | undefined;
	excluirId?: string | undefined;
	apenasConfirmadas?: boolean | undefined;
}) {
	const chave = chavenfe?.replace(/\D/g, "") ?? "";
	const decodificada = chave.length === 44 ? decodificarChaveNfe(chave) : null;

	return buscarNotaFiscalEntradaDuplicada({
		idempresa,
		chavenfe: chave || chavenfe,
		numero: numero ?? decodificada?.numero,
		serie: serie ?? decodificada?.serie,
		cnpjemissor: cnpjemissor ?? decodificada?.cnpjEmitente,
		excluirId,
		apenasConfirmadas,
	});
}

export function montarAvisoNotaEntradaConfirmada(existente: {
	id: string;
	status: number | null;
	numeronotafiscal?: string | null;
	numero?: string | null;
	serie?: string | null;
	chavenfe?: string | null;
}): NotaEntradaConfirmadaResumo {
	const identificacao = [
		existente.numeronotafiscal ?? existente.numero,
		existente.serie ? `série ${existente.serie}` : null,
	]
		.filter(Boolean)
		.join(", ");

	return {
		id: existente.id,
		status: existente.status ?? null,
		url: urlNotaEntradaExistente(existente.id, existente.status),
		numero: existente.numeronotafiscal ?? existente.numero ?? null,
		serie: existente.serie ?? null,
		mensagem: `Esta nota já está no sistema${identificacao ? ` (${identificacao})` : ""}. A finalização deste rascunho está bloqueada para evitar duplicidade.`,
	};
}

export async function localizarNotaEntradaConfirmadaDuplicada({
	idempresa,
	chavenfe,
	numero,
	serie,
	cnpjemissor,
	excluirId,
}: {
	idempresa: string;
	chavenfe?: string | null | undefined;
	numero?: string | null | undefined;
	serie?: string | null | undefined;
	cnpjemissor?: string | null | undefined;
	excluirId?: string | undefined;
}) {
	const existente = await localizarNotaEntradaDuplicada({
		idempresa,
		chavenfe,
		numero,
		serie,
		cnpjemissor,
		excluirId,
		apenasConfirmadas: true,
	});

	if (!existente) {
		return null;
	}

	return montarAvisoNotaEntradaConfirmada(existente);
}

export async function garantirNotaEntradaNaoDuplicada({
	idempresa,
	chavenfe,
	numero,
	serie,
	cnpjemissor,
}: {
	idempresa: string;
	chavenfe?: string | null | undefined;
	numero?: string | null | undefined;
	serie?: string | null | undefined;
	cnpjemissor?: string | null | undefined;
}): Promise<HttpResponse<never> | null> {
	const existente = await localizarNotaEntradaDuplicada({
		idempresa,
		chavenfe,
		numero,
		serie,
		cnpjemissor,
	});

	if (!existente) {
		return null;
	}

	const chaveXml = chavenfe?.replace(/\D/g, "") ?? "";
	const mesmaChave = chaveXml.length === 44 && existente.chavenfe === chaveXml;
	const identificacao = [
		existente.numeronotafiscal ?? existente.numero,
		existente.serie ? `série ${existente.serie}` : null,
	]
		.filter(Boolean)
		.join(", ");
	const notaExistente: NotaEntradaDuplicadaResumo = {
		id: existente.id,
		status: existente.status ?? null,
		url: urlNotaEntradaExistente(existente.id, existente.status),
	};

	if (existente.status === STATUS_RASCUNHO_IMPORTACAO) {
		return httpBadRequest(
			mesmaChave
				? `Já existe um rascunho de importação desta NF-e${identificacao ? ` (${identificacao})` : ""}. Abra o rascunho existente em vez de importar de novo.`
				: `Já existe um rascunho de importação com o mesmo número, série e emitente${identificacao ? ` (${identificacao})` : ""}. Abra o rascunho existente em vez de importar de novo.`,
			{ notaExistente, codigoErro: "NOTA_DUPLICADA" },
		);
	}

	if (mesmaChave) {
		return httpBadRequest(
			`Esta NF-e já foi lançada nesta empresa${identificacao ? ` (${identificacao})` : ""}. A importação foi bloqueada para evitar duplicidade.`,
			{ notaExistente, codigoErro: "NOTA_DUPLICADA" },
		);
	}

	return httpBadRequest(
		`Já existe uma nota de entrada nesta empresa com o mesmo número, série e emitente${identificacao ? ` (${identificacao})` : ""}. A importação foi bloqueada para evitar duplicidade.`,
		{ notaExistente, codigoErro: "NOTA_DUPLICADA" },
	);
}
