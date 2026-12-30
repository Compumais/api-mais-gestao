import { buscarConfiguracaoNotaEntradaPorEmpresa } from "@/repositories/configuracao-nota-entrada-repositories.js";
import { sugestoesVinculoProdutoHabilitadas } from "./mapear-configuracao-nota-entrada.js";

export async function empresaUsaSugestoesVinculoProdutoImportacao(
	idempresa: string,
): Promise<boolean> {
	const configuracao = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	return sugestoesVinculoProdutoHabilitadas(configuracao);
}
