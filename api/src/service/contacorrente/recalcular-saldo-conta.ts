import { randomUUID } from "node:crypto";
import type { HttpResponse } from "@/model/http-model.js";
import { db } from "@/repositories/connection.js";
import {
	buscarContaCorrentePorId,
	listarContasCorrenteAdmin,
	verificarContaCorrentePertenceEmpresa,
} from "@/repositories/conta-corrente-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { recalcularSaldoDesdeInicio } from "@/repositories/saldos-conta-corrente.js";
import {
	httpErroInterno,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import { normalizarPerfilArray } from "@/util/usuario-perfil.js";
import * as schema from "../../../drizzle/schema.js";

const PERFIS_MANUTENCAO = ["proprietario", "admin"];

function podeManutencao(perfis: string | string[] | unknown) {
	return normalizarPerfilArray(perfis).some((perfil) =>
		PERFIS_MANUTENCAO.includes(perfil),
	);
}

export async function listarResumoSaldosContaEmpresaService({
	idusuario,
	perfis,
	idempresa,
}: {
	idusuario: string;
	perfis: string | string[] | unknown;
	idempresa: string;
}) {
	if (!podeManutencao(perfis)) return httpProibido();

	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) return httpNaoEncontrado("Empresa não encontrada");

	const contas = await listarContasCorrenteAdmin(idempresa);
	return httpOk({ contas });
}

export type RecalculoSaldoEmpresa = {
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

export async function recalcularSaldoContaEmpresaService({
	idusuario,
	perfis,
	idempresa,
	idcontacorrente,
}: {
	idusuario: string;
	perfis: string | string[] | unknown;
	idempresa: string;
	idcontacorrente: string;
}): Promise<HttpResponse<RecalculoSaldoEmpresa>> {
	if (!podeManutencao(perfis)) return httpProibido();

	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) return httpNaoEncontrado("Empresa não encontrada");

	const daEmpresa = await verificarContaCorrentePertenceEmpresa({
		idcontacorrente,
		idempresa,
	});
	if (!daEmpresa) return httpNaoEncontrado("Conta corrente não encontrada");

	const conta = await buscarContaCorrentePorId({ id: idcontacorrente });
	if (!conta) return httpNaoEncontrado("Conta corrente não encontrada");

	try {
		const recalculo = await db.transaction(async (tx) => {
			const resultado = await recalcularSaldoDesdeInicio(tx, idcontacorrente);
			await tx.insert(schema.auditLogs).values({
				id: randomUUID(),
				acao: "recalcular_saldo_conta_corrente",
				recurso: "conta_corrente",
				idrecurso: idcontacorrente,
				idusuario,
				idempresa,
				criadoem: new Date().toISOString(),
				metadados: resultado,
			});
			return resultado;
		});

		return httpOk({
			idcontacorrente,
			descricao: conta.descricao,
			idempresa,
			...recalculo,
		});
	} catch (erro) {
		console.error(erro);
		return httpErroInterno();
	}
}
