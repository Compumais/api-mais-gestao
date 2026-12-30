import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";

function itemResolvidoVinculoOuCadastro(
	statusVinculo: string,
	idproduto?: string,
): boolean {
	if (statusVinculo === "vinculado") {
		return Boolean(idproduto);
	}
	return statusVinculo === "novo";
}

export function contarPendenciasItens(
	itens: BuscarRascunhoImportacaoResponse["itens"],
): string[] {
	const pendencias: string[] = [];
	for (const item of itens) {
		const dados = item.dadosimportacao;
		if (!dados) {
			pendencias.push(`Item ${item.contador}: sem dados de importação`);
			continue;
		}
		if (dados.statusVinculo === "pendente") {
			pendencias.push(
				`Item ${item.contador}: ${dados.descricaoFornecedor} — produto pendente`,
			);
			continue;
		}
		if (!itemResolvidoVinculoOuCadastro(dados.statusVinculo, dados.idproduto)) {
			pendencias.push(
				`Item ${item.contador}: ${dados.descricaoFornecedor} — produto pendente`,
			);
			continue;
		}
		if (
			dados.statusVinculo === "vinculado" &&
			dados.confiancaVinculo === "baixa" &&
			dados.vinculoRevisado !== true
		) {
			pendencias.push(
				`Item ${item.contador}: ${dados.descricaoFornecedor} — sugestão de baixa confiança não revisada`,
			);
		}
	}
	return pendencias;
}
