import { NFE_STATUS } from "@/util/nfe-status.js";

export const PRAZO_CANCELAMENTO_NFE_MS = 24 * 60 * 60 * 1000;
export const TAMANHO_MINIMO_JUSTIFICATIVA_NFE = 15;

export type NotaFiscalEventoNfe = {
	tipoorigem?: number | null;
	status?: number | null;
	chavenfe?: string | null;
	protocolonfe?: string | null;
	serie?: string | null;
	numeronotafiscal?: string | null;
	datahoraemissao?: string | null;
	emissao?: string | null;
};

export function numeracaoInutilizacaoDaNota(
	nota: Pick<NotaFiscalEventoNfe, "serie" | "numeronotafiscal" | "chavenfe">,
): { serie: number; numero: number } | null {
	let serie = Number(nota.serie);
	let numero = Number(nota.numeronotafiscal);
	const chave = nota.chavenfe?.replace(/\D/g, "") ?? "";
	if (chave.length === 44) {
		if (!Number.isFinite(serie) || serie <= 0) {
			serie = Number(chave.slice(22, 25));
		}
		if (!Number.isFinite(numero) || numero <= 0) {
			numero = Number(chave.slice(25, 34));
		}
	}
	if (
		!Number.isFinite(serie) ||
		serie <= 0 ||
		!Number.isFinite(numero) ||
		numero <= 0
	) {
		return null;
	}
	return { serie, numero };
}

export function obterAnoInutilizacaoNfe(
	nota: Pick<NotaFiscalEventoNfe, "datahoraemissao" | "emissao">,
): number {
	const referencia = nota.datahoraemissao ?? nota.emissao;
	const data = referencia ? new Date(referencia) : new Date();
	const ano = Number.isNaN(data.getTime())
		? new Date().getFullYear()
		: data.getFullYear();
	return ano % 100;
}

export function normalizarJustificativaNfe(justificativa: string): string {
	return justificativa.trim().replace(/\s+/g, " ");
}

export function validarJustificativaNfe(justificativa: string): string | null {
	const normalizada = normalizarJustificativaNfe(justificativa);
	if (normalizada.length < TAMANHO_MINIMO_JUSTIFICATIVA_NFE) {
		return `A justificativa deve ter no mínimo ${TAMANHO_MINIMO_JUSTIFICATIVA_NFE} caracteres`;
	}
	if (normalizada.length > 255) {
		return "A justificativa deve ter no máximo 255 caracteres";
	}
	return null;
}

export function obterDataReferenciaAutorizacaoNfe(
	nota: Pick<NotaFiscalEventoNfe, "datahoraemissao" | "emissao">,
): Date | null {
	const referencia = nota.datahoraemissao ?? nota.emissao;
	if (!referencia) return null;

	const data = new Date(referencia);
	return Number.isNaN(data.getTime()) ? null : data;
}

export function notaEstaDentroPrazoCancelamentoNfe(
	nota: Pick<NotaFiscalEventoNfe, "datahoraemissao" | "emissao">,
	agora = new Date(),
): boolean {
	const dataAutorizacao = obterDataReferenciaAutorizacaoNfe(nota);
	if (!dataAutorizacao) return false;
	return agora.getTime() - dataAutorizacao.getTime() <= PRAZO_CANCELAMENTO_NFE_MS;
}

export function validarCancelamentoNfe(
	nota: NotaFiscalEventoNfe,
	justificativa: string,
	agora = new Date(),
	opcoes?: { permitirForaDoPrazo?: boolean },
): { ok: true } | { ok: false; mensagem: string } {
	if (nota.tipoorigem !== 1) {
		return { ok: false, mensagem: "Somente NF-e de saída podem ser canceladas" };
	}

	if (nota.status !== NFE_STATUS.AUTORIZADA) {
		return {
			ok: false,
			mensagem: "Somente NF-e autorizadas podem ser canceladas",
		};
	}

	const chave = nota.chavenfe?.replace(/\D/g, "") ?? "";
	if (chave.length !== 44) {
		return { ok: false, mensagem: "NF-e sem chave de acesso válida" };
	}

	if (!nota.protocolonfe?.trim()) {
		return {
			ok: false,
			mensagem: "NF-e sem protocolo de autorização para cancelamento",
		};
	}

	if (
		!opcoes?.permitirForaDoPrazo &&
		!notaEstaDentroPrazoCancelamentoNfe(nota, agora)
	) {
		return {
			ok: false,
			mensagem:
				"Prazo de cancelamento expirado. NF-e autorizada há mais de 24 horas",
		};
	}

	const erroJustificativa = validarJustificativaNfe(justificativa);
	if (erroJustificativa) {
		return { ok: false, mensagem: erroJustificativa };
	}

	return { ok: true };
}

const CSTAT_INUTILIZACAO_HOMOLOGADA = new Set(["102", "563", "241"]);

export function inutilizacaoJaEncerradaNaSefaz(
	cStat?: string | null,
	xMotivo?: string | null,
): boolean {
	const codigo = String(cStat ?? "")
		.trim()
		.replace(/^0+/, "");
	if (CSTAT_INUTILIZACAO_HOMOLOGADA.has(codigo)) {
		return true;
	}
	const motivo = String(xMotivo ?? "")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
	return (
		motivo.includes("ja existe pedido de inutilizacao") ||
		motivo.includes("um numero da faixa ja foi utilizado")
	);
}

export function validarInutilizacaoNfe(
	nota: NotaFiscalEventoNfe,
	justificativa: string,
): { ok: true } | { ok: false; mensagem: string } {
	if (nota.tipoorigem !== 1) {
		return {
			ok: false,
			mensagem: "Somente NF-e de saída podem ser inutilizadas",
		};
	}

	if (
		nota.status !== NFE_STATUS.PENDENTE &&
		nota.status !== NFE_STATUS.REJEITADA
	) {
		return {
			ok: false,
			mensagem:
				"Inutilização permitida apenas para NF-e pendente ou rejeitada (não autorizada)",
		};
	}

	if (!numeracaoInutilizacaoDaNota(nota)) {
		return {
			ok: false,
			mensagem: "Série ou número inválidos para inutilização",
		};
	}

	const erroJustificativa = validarJustificativaNfe(justificativa);
	if (erroJustificativa) {
		return { ok: false, mensagem: erroJustificativa };
	}

	return { ok: true };
}

function normalizarCStatConsulta(cStat?: string | number | null): string {
	return String(cStat ?? "")
		.trim()
		.replace(/^0+/, "");
}

/**
 * Mapeia o cStat do evento ou da consulta de situação (SEFAZ) para o status interno da NF.
 * - 135: evento registrado e vinculado (cancelamento no prazo)
 * - 101: cancelamento homologado (consulta de situação)
 * - 151: cancelamento homologado fora de prazo (consulta de situação)
 * - 155: cancelamento homologado fora de prazo (retorno do evento)
 */
export function resolverStatusCancelamentoNfe(
	cStat?: string | number | null,
): number {
	const codigo = normalizarCStatConsulta(cStat);
	if (codigo === "155" || codigo === "151") {
		return NFE_STATUS.CANCELADA_FORA_PRAZO;
	}
	return NFE_STATUS.CANCELADA;
}

export type ClassificacaoConsultaSituacaoNfe =
	| { situacao: "autorizada" }
	| { situacao: "cancelada"; status: number }
	| { situacao: "inalterada" };

/**
 * Classifica o cStat de consSitNFe.
 * 100 e 150 mantêm a nota autorizada. 101 cancela no prazo.
 * 151 e 155 são cancelamento fora do prazo. Os demais não mudam o status local.
 */
export function classificarConsultaSituacaoNfe(
	cStat?: string | number | null,
): ClassificacaoConsultaSituacaoNfe {
	const codigo = normalizarCStatConsulta(cStat);
	if (codigo === "100" || codigo === "150") {
		return { situacao: "autorizada" };
	}
	if (
		codigo === "101" ||
		codigo === "135" ||
		codigo === "151" ||
		codigo === "155"
	) {
		return {
			situacao: "cancelada",
			status: resolverStatusCancelamentoNfe(codigo),
		};
	}
	return { situacao: "inalterada" };
}

export const PRAZO_CARTA_CORRECAO_NFE_MS = 30 * 24 * 60 * 60 * 1000;
export const TAMANHO_MINIMO_CORRECAO_CCE = 15;
export const TAMANHO_MAXIMO_CORRECAO_CCE = 1000;
export const SEQUENCIA_MAXIMA_CCE = 20;

export function normalizarTextoCartaCorrecao(correcao: string): string {
	return correcao.trim().replace(/\s+/g, " ");
}

export function validarCartaCorrecaoNfe(
	nota: NotaFiscalEventoNfe,
	correcao: string,
	sequencia = 1,
	agora = new Date(),
	opcoes?: { permitirForaDoPrazo?: boolean },
): { ok: true } | { ok: false; mensagem: string } {
	if (nota.tipoorigem !== 1) {
		return {
			ok: false,
			mensagem: "Somente NF-e de saída podem receber Carta de Correção",
		};
	}

	if (nota.status !== NFE_STATUS.AUTORIZADA) {
		return {
			ok: false,
			mensagem: "Somente NF-e autorizadas podem receber Carta de Correção",
		};
	}

	const chave = nota.chavenfe?.replace(/\D/g, "") ?? "";
	if (chave.length !== 44) {
		return { ok: false, mensagem: "NF-e sem chave de acesso válida" };
	}

	if (chave.slice(20, 22) !== "55") {
		return {
			ok: false,
			mensagem: "Carta de Correção (CC-e) é permitida apenas para NF-e (modelo 55)",
		};
	}

	const texto = normalizarTextoCartaCorrecao(correcao);
	if (texto.length < TAMANHO_MINIMO_CORRECAO_CCE) {
		return {
			ok: false,
			mensagem: `O texto da Carta de Correção deve ter no mínimo ${TAMANHO_MINIMO_CORRECAO_CCE} caracteres`,
		};
	}
	if (texto.length > TAMANHO_MAXIMO_CORRECAO_CCE) {
		return {
			ok: false,
			mensagem: `O texto da Carta de Correção deve ter no máximo ${TAMANHO_MAXIMO_CORRECAO_CCE} caracteres`,
		};
	}

	if (
		!Number.isInteger(sequencia) ||
		sequencia < 1 ||
		sequencia > SEQUENCIA_MAXIMA_CCE
	) {
		return {
			ok: false,
			mensagem: `A sequência da Carta de Correção deve estar entre 1 e ${SEQUENCIA_MAXIMA_CCE}`,
		};
	}

	const dataRef = obterDataReferenciaAutorizacaoNfe(nota);
	if (
		!opcoes?.permitirForaDoPrazo &&
		dataRef &&
		agora.getTime() - dataRef.getTime() > PRAZO_CARTA_CORRECAO_NFE_MS
	) {
		return {
			ok: false,
			mensagem: "Prazo legal de 30 dias (720h) para Carta de Correção expirado",
		};
	}

	return { ok: true };
}
