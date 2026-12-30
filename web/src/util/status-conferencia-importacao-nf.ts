import type { NotaFiscalItemImportacao } from "@/services/nota-fiscal.service";
import { itemTemSugestaoVinculo } from "@/util/sugestao-vinculo-importacao-nf";

export type StatusConferenciaImportacao = "localizar" | "conferir" | "conferido";

export function statusConferenciaItem(
	item: NotaFiscalItemImportacao,
	sugestoesHabilitadas: boolean,
): StatusConferenciaImportacao {
	const dados = item.dadosimportacao;
	if (!dados) return "localizar";

	if (dados.statusVinculo === "vinculado" || dados.statusVinculo === "novo") {
		return "conferido";
	}

	if (
		dados.produtoSugerido ||
		itemTemSugestaoVinculo(dados, sugestoesHabilitadas)
	) {
		return "conferir";
	}

	return "localizar";
}

export function contarStatusConferencia(
	itens: NotaFiscalItemImportacao[],
	sugestoesHabilitadas: boolean,
): Record<StatusConferenciaImportacao, number> {
	const contagem: Record<StatusConferenciaImportacao, number> = {
		localizar: 0,
		conferir: 0,
		conferido: 0,
	};

	for (const item of itens) {
		contagem[statusConferenciaItem(item, sugestoesHabilitadas)] += 1;
	}

	return contagem;
}

export const CLASSES_LINHA_CONFERENCIA: Record<
	StatusConferenciaImportacao,
	string
> = {
	localizar: "bg-fuchsia-50 text-fuchsia-950 dark:bg-fuchsia-950/30 dark:text-fuchsia-50",
	conferir: "bg-orange-50 text-orange-950 dark:bg-orange-950/30 dark:text-orange-50",
	conferido: "bg-green-50 text-green-950 dark:bg-green-950/30 dark:text-green-50",
};

export const CLASSES_LINHA_CONFERENCIA_STICKY: Record<
	StatusConferenciaImportacao,
	string
> = {
	localizar:
		"bg-fuchsia-50 dark:bg-fuchsia-950 group-hover:bg-fuchsia-100 dark:group-hover:bg-fuchsia-900",
	conferir:
		"bg-orange-50 dark:bg-orange-950 group-hover:bg-orange-100 dark:group-hover:bg-orange-900",
	conferido:
		"bg-green-50 dark:bg-green-950 group-hover:bg-green-100 dark:group-hover:bg-green-900",
};
