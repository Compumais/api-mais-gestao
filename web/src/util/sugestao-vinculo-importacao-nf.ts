import type { DadosImportacaoItem } from "@/services/nota-fiscal.service";

export function itemTemSugestaoVinculo(
	dados: DadosImportacaoItem | null | undefined,
	sugestoesHabilitadas: boolean,
): boolean {
	return Boolean(
		sugestoesHabilitadas &&
			dados?.produtoSugerido &&
			dados.statusVinculo === "pendente",
	);
}
