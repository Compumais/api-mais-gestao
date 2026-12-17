import type { HttpResponse } from "@/model/http-model.js";
import {
	buscarDashboardEstoque,
	type DashboardEstoqueResposta,
} from "@/repositories/dashboard-estoque-repositories.js";
import { buscarEmpresasDoUsuario } from "@/repositories/entidade-repositories.js";
import { httpNaoAutorizado, httpOk } from "@/util/http-util.js";
import type { AgrupamentoEstoqueDashboard } from "@/util/linha-tempo-estoque.js";

type BuscarEstoqueDashboardParametros = {
	idusuario: string;
	idempresa?: string;
	agrupamento?: AgrupamentoEstoqueDashboard;
};

async function resolverEmpresaId(
	idusuario: string,
	idempresa?: string,
): Promise<string | null> {
	const idempresas = await buscarEmpresasDoUsuario(idusuario);
	if (idempresas.length === 0) return null;

	const empresaId = idempresa || idempresas[0];
	if (!empresaId || !idempresas.includes(empresaId)) return null;

	return empresaId;
}

export async function buscarEstoqueDashboardService(
	params: BuscarEstoqueDashboardParametros,
): Promise<HttpResponse<DashboardEstoqueResposta>> {
	const empresaId = await resolverEmpresaId(params.idusuario, params.idempresa);
	if (!empresaId) return httpNaoAutorizado();

	const dados = await buscarDashboardEstoque({
		idempresa: empresaId,
		agrupamento: params.agrupamento ?? "dia",
	});

	return httpOk(dados);
}
