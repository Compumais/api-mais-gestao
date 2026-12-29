import { buscarNcmPorCodigo } from "@/repositories/ncm-repositories.js";
import {
	garantirNcmsGlobais,
	normalizarCodigoNcm,
} from "@/util/ncm-globais.js";

export async function validarNcmCatalogoVigente(
	idempresa: string,
	ncm?: string | null,
): Promise<string | null> {
	if (ncm == null || ncm.trim() === "") {
		return null;
	}

	const codigo = normalizarCodigoNcm(ncm);
	if (codigo.length !== 8) {
		return "NCM deve ter 8 dígitos e constar na tabela oficial vigente";
	}

	await garantirNcmsGlobais();
	const registro = await buscarNcmPorCodigo(idempresa, codigo);

	if (!registro) {
		return `NCM "${codigo}" não encontrado na tabela oficial vigente`;
	}

	return null;
}
