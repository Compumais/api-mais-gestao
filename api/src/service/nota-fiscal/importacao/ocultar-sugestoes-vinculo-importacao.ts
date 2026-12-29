import type { DadosImportacaoItem } from "@/model/nota-fiscal-importacao-model.js";

export function ocultarSugestoesVinculoImportacao(
	dados: DadosImportacaoItem | null,
): DadosImportacaoItem | null {
	if (!dados || dados.statusVinculo !== "pendente" || !dados.produtoSugerido) {
		return dados;
	}

	return {
		...dados,
		produtoSugerido: undefined,
		motivoVinculo: undefined,
		motivoVinculoTexto: undefined,
		confiancaVinculo: undefined,
	};
}
