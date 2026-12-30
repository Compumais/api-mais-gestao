import { buscarConfiguracaoNotaEntradaPorEmpresa } from "@/repositories/configuracao-nota-entrada-repositories.js";
import { obrigatoriedadePrecoVendaHabilitada } from "./mapear-configuracao-nota-entrada.js";

export async function empresaExigePrecoVendaProduto(
	idempresa: string,
): Promise<boolean> {
	const configuracao = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	return obrigatoriedadePrecoVendaHabilitada(configuracao);
}
