import { buscarConfiguracaoNotaEntradaPorEmpresa } from "@/repositories/configuracao-nota-entrada-repositories.js";
import { exigenciaLoteEntradaHabilitada } from "./mapear-configuracao-nota-entrada.js";

export async function empresaExigeLoteNotaEntrada(
	idempresa: string,
): Promise<boolean> {
	const configuracao = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	return exigenciaLoteEntradaHabilitada(configuracao);
}
