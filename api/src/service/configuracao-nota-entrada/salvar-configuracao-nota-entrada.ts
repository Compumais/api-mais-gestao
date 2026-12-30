import { v4 as uuidv4 } from "uuid";
import type { ConfiguracaoNotaEntradaResposta } from "@/model/configuracao-nota-entrada-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	buscarConfiguracaoNotaEntradaPorEmpresa,
	salvarConfiguracaoNotaEntrada,
} from "@/repositories/configuracao-nota-entrada-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { httpOk, httpProibido } from "@/util/http-util.js";
import { paraResposta } from "./mapear-configuracao-nota-entrada.js";

type SalvarConfiguracaoNotaEntradaParametros = {
	idusuario: string;
	idempresa: string;
	dados: Partial<ConfiguracaoNotaEntradaResposta>;
};

export async function salvarConfiguracaoNotaEntradaService({
	idusuario,
	idempresa,
	dados,
}: SalvarConfiguracaoNotaEntradaParametros): Promise<
	HttpResponse<ConfiguracaoNotaEntradaResposta>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const existente = await buscarConfiguracaoNotaEntradaPorEmpresa(idempresa);
	const mesclado: ConfiguracaoNotaEntradaResposta = {
		...paraResposta(existente),
		...dados,
	};

	const salva = await salvarConfiguracaoNotaEntrada({
		id: existente?.id ?? uuidv4(),
		idempresa,
		sugestoesvinculoproduto: mesclado.sugestoes_vinculo_produto === "0" ? 0 : 1,
		obrigatoriedadeprecovenda:
			mesclado.obrigatoriedade_preco_venda === "0" ? 0 : 1,
		layoutalternativoentrada:
			mesclado.layout_alternativo_entrada === "1" ? 1 : 0,
		exigirloteentrada: mesclado.exigir_lote_entrada === "0" ? 0 : 1,
		atualizadoem: new Date().toISOString(),
	});

	return httpOk(paraResposta(salva));
}
