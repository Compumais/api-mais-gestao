import type {
	ConfiguracaoNotaEntrada,
	ConfiguracaoNotaEntradaResposta,
} from "@/model/configuracao-nota-entrada-model.js";

export function paraResposta(
	configuracao: ConfiguracaoNotaEntrada | undefined,
): ConfiguracaoNotaEntradaResposta {
	return {
		sugestoes_vinculo_produto:
			configuracao?.sugestoesvinculoproduto === 0 ? "0" : "1",
		obrigatoriedade_preco_venda:
			configuracao?.obrigatoriedadeprecovenda === 0 ? "0" : "1",
		layout_alternativo_entrada:
			configuracao?.layoutalternativoentrada === 1 ? "1" : "0",
		exigir_lote_entrada: configuracao?.exigirloteentrada === 0 ? "0" : "1",
	};
}

export function sugestoesVinculoProdutoHabilitadas(
	configuracao: ConfiguracaoNotaEntrada | undefined,
): boolean {
	return configuracao?.sugestoesvinculoproduto !== 0;
}

export function obrigatoriedadePrecoVendaHabilitada(
	configuracao: ConfiguracaoNotaEntrada | undefined,
): boolean {
	return configuracao?.obrigatoriedadeprecovenda !== 0;
}

export function layoutAlternativoEntradaHabilitado(
	configuracao: ConfiguracaoNotaEntrada | undefined,
): boolean {
	return configuracao?.layoutalternativoentrada === 1;
}

export function exigenciaLoteEntradaHabilitada(
	configuracao: ConfiguracaoNotaEntrada | undefined,
): boolean {
	return configuracao?.exigirloteentrada !== 0;
}

export function precoVendaProdutoInformado(
	preco?: string | number | null,
): boolean {
	if (preco === null || preco === undefined) {
		return false;
	}

	const texto = String(preco).trim();
	if (!texto) {
		return false;
	}

	const numero = Number.parseFloat(texto.replace(",", "."));
	return !Number.isNaN(numero) && numero > 0;
}
