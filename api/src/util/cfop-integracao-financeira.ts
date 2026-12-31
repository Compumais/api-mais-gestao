import { buscarCfopPorId } from "@/repositories/cfop-repositories.js";

/**
 * Retorna true quando a natureza de operação (CFOP) está configurada
 * explicitamente como "Sem integração" financeira (`integracao === 0`).
 */
export async function naturezaDesabilitaFinanceiro(
	idcfop: string | null | undefined,
): Promise<boolean> {
	if (!idcfop) return false;
	const cfop = await buscarCfopPorId(idcfop);
	return cfop?.integracao === 0;
}
