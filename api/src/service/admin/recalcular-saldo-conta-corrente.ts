import { randomUUID } from "node:crypto";
import type { HttpResponse } from "@/model/http-model.js";
import {
	buscarContaCorrentePorId,
	listarContasCorrenteAdmin,
} from "@/repositories/conta-corrente-repositories.js";
import { executarComControleAcessoPrivilegiado } from "@/repositories/controle-acesso-contexto.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { recalcularSaldoDesdeInicio } from "@/repositories/saldos-conta-corrente.js";
import {
	httpErroInterno,
	httpNaoEncontrado,
	httpOk,
} from "@/util/http-util.js";
import * as schema from "../../../drizzle/schema.js";

export async function listarContasCorrenteAdminService(idempresa: string) {
	const empresa = await buscarEmpresaPorId(idempresa);
	if (!empresa) return httpNaoEncontrado("Empresa não encontrada");

	const contas = await listarContasCorrenteAdmin(idempresa);
	return httpOk({ contas });
}

export type RecalculoSaldoAdmin = {
	idcontacorrente: string;
	descricao: string | null;
	idempresa: string;
	linhas: number;
	linhasIgnoradas: number;
	linhasAlteradas: number;
	linhasFuturas: number;
	linhasComDebitoSemValor: number;
	saldoInicial: string;
	saldoFinal: string | null;
};

export async function recalcularSaldoContaCorrenteAdminService({
	idcontacorrente,
	idusuario,
}: {
	idcontacorrente: string;
	idusuario: string;
}): Promise<HttpResponse<RecalculoSaldoAdmin>> {
	const conta = await buscarContaCorrentePorId({ id: idcontacorrente });
	if (!conta) return httpNaoEncontrado("Conta corrente não encontrada");

	try {
		const recalculo = await executarComControleAcessoPrivilegiado(
			async (tx) => {
				const resultado = await recalcularSaldoDesdeInicio(tx, idcontacorrente);
				await tx.insert(schema.auditLogs).values({
					id: randomUUID(),
					acao: "recalcular_saldo_conta_corrente",
					recurso: "conta_corrente",
					idrecurso: idcontacorrente,
					idusuario,
					idempresa: conta.idempresa,
					criadoem: new Date().toISOString(),
					metadados: resultado,
				});
				return resultado;
			},
		);

		return httpOk({
			idcontacorrente,
			descricao: conta.descricao,
			idempresa: conta.idempresa,
			...recalculo,
		});
	} catch (erro) {
		console.error(erro);
		if (
			erro instanceof Error &&
			erro.message === "Conta corrente indisponível"
		) {
			return httpNaoEncontrado("Conta corrente não encontrada");
		}
		return httpErroInterno();
	}
}
