import type { ConfiguracaoNotaEntradaResposta } from "@/model/configuracao-nota-entrada-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import { buscarConfiguracaoNotaEntradaPorEmpresa } from "@/repositories/configuracao-nota-entrada-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { httpOk, httpProibido } from "@/util/http-util.js";
import { paraResposta } from "./mapear-configuracao-nota-entrada.js";

type BuscarConfiguracaoNotaEntradaParametros = {
	idusuario: string;
	idempresa: string;
};

export async function buscarConfiguracaoNotaEntradaService({
	idusuario,
	idempresa,
}: BuscarConfiguracaoNotaEntradaParametros): Promise<
	HttpResponse<ConfiguracaoNotaEntradaResposta>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const configuracao = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	return httpOk(paraResposta(configuracao));
}
