import { buscarConfiguracaoNotaEntradaPorEmpresa } from "@/repositories/configuracao-nota-entrada-repositories.js";
import { layoutAlternativoEntradaHabilitado } from "./mapear-configuracao-nota-entrada.js";

export async function empresaUsaLayoutAlternativoEntrada(
	idempresa: string,
): Promise<boolean> {
	const configuracao = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	return layoutAlternativoEntradaHabilitado(configuracao);
}
