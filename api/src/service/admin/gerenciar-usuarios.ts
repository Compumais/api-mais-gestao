import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth.js";
import type { HttpResponse } from "@/model/http-model.js";
import { executarComControleAcessoPrivilegiado } from "@/repositories/controle-acesso-contexto.js";
import {
	atualizarUsuarioAdmin,
	buscarUsuarioPorId,
	emailJaUtilizado,
	inativarSessoesUsuario,
	listarEmpresasVinculadasUsuario,
	substituirEmpresasVinculadasUsuario,
} from "@/repositories/usuarios-repositories.js";
import { alterarSenhaUsuarioService } from "@/service/usuarios/alterar-senha-usuario.js";
import {
	httpBadRequest,
	httpErroInterno,
	httpNaoEncontrado,
	httpOk,
	httpRecursoExistente,
} from "@/util/http-util.js";
import {
	perfilEhContabilidade,
	toPerfilArray,
} from "@/util/usuario-perfil.js";
import * as schema from "../../../drizzle/schema.js";

export async function atualizarUsuarioAdminService({
	id,
	nome,
	email,
	perfil,
}: {
	id: string;
	nome?: string;
	email?: string;
	perfil?: string | string[];
}): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(id);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	if (email && (await emailJaUtilizado(email, id))) {
		return httpRecursoExistente();
	}

	try {
		const atualizado = await atualizarUsuarioAdmin(id, {
			...(nome !== undefined && { nome }),
			...(email !== undefined && { email }),
			...(perfil !== undefined && { perfil: toPerfilArray(perfil) }),
		});

		return httpOk(atualizado);
	} catch (error) {
		console.error("Erro ao atualizar usuário admin:", error);
		return httpErroInterno();
	}
}

export async function alterarSenhaUsuarioAdminService({
	id,
	novaSenha,
}: {
	id: string;
	novaSenha: string;
}): Promise<HttpResponse<unknown>> {
	return alterarSenhaUsuarioService({ id, novaSenha });
}

export async function inativarUsuarioAdminService({
	id,
}: {
	id: string;
}): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(id);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	const atualizado = await atualizarUsuarioAdmin(id, { ativo: false });
	await inativarSessoesUsuario(id);

	return httpOk(atualizado);
}

export async function ativarUsuarioAdminService({
	id,
}: {
	id: string;
}): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(id);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	const atualizado = await atualizarUsuarioAdmin(id, { ativo: true });
	return httpOk(atualizado);
}

export async function criarUsuarioAdminService({
	nome,
	email,
	password,
	perfil,
	empresasIds = [],
	plano,
}: {
	nome: string;
	email: string;
	password: string;
	perfil: string | string[];
	empresasIds?: string[];
	plano?: string | null;
}): Promise<HttpResponse<unknown>> {
	if (await emailJaUtilizado(email)) {
		return httpRecursoExistente();
	}

	const perfilArray = toPerfilArray(perfil);

	const resultado = await auth.api.signUpEmail({
		body: { name: nome, email, password },
	});

	if (!resultado.user?.id) {
		throw new Error("Falha ao criar usuário");
	}

	const novoUsuarioId = resultado.user.id;

	await executarComControleAcessoPrivilegiado(async (tx) => {
		await tx
			.update(schema.usuarios)
			.set({
				perfil: perfilArray,
				...(plano !== undefined && { plano }),
			})
			.where(eq(schema.usuarios.id, novoUsuarioId));

		for (const idempresa of empresasIds) {
			const [existe] = await tx
				.select()
				.from(schema.usuarioEmpresa)
				.where(
					and(
						eq(schema.usuarioEmpresa.idusuario, novoUsuarioId),
						eq(schema.usuarioEmpresa.idempresa, idempresa),
					),
				)
				.limit(1);

			if (!existe) {
				await tx.insert(schema.usuarioEmpresa).values({
					id: crypto.randomUUID(),
					idusuario: novoUsuarioId,
					idempresa,
					criadoem: new Date().toISOString(),
					atualizadoem: new Date().toISOString(),
				});
			}
		}
	});

	const usuario = await buscarUsuarioPorId(novoUsuarioId);
	return httpOk(usuario);
}

export async function associarUsuarioEmpresaAdminService({
	idusuario,
	idempresa,
	perfilNaEmpresa,
}: {
	idusuario: string;
	idempresa: string;
	perfilNaEmpresa?: string | string[];
}): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(idusuario);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	await executarComControleAcessoPrivilegiado(async (tx) => {
		const [existe] = await tx
			.select()
			.from(schema.usuarioEmpresa)
			.where(
				and(
					eq(schema.usuarioEmpresa.idusuario, idusuario),
					eq(schema.usuarioEmpresa.idempresa, idempresa),
				),
			)
			.limit(1);

		if (!existe) {
			await tx.insert(schema.usuarioEmpresa).values({
				id: crypto.randomUUID(),
				idusuario,
				idempresa,
				criadoem: new Date().toISOString(),
				atualizadoem: new Date().toISOString(),
			});
		}

		if (perfilNaEmpresa) {
			const perfisAtuais = toPerfilArray(usuario.perfil);
			const novosPerfis = [
				...new Set([...perfisAtuais, ...toPerfilArray(perfilNaEmpresa)]),
			];
			await tx
				.update(schema.usuarios)
				.set({ perfil: novosPerfis })
				.where(eq(schema.usuarios.id, idusuario));
		}
	});

	return httpOk({ sucesso: true });
}

export async function listarEmpresasUsuarioAdminService(
	idusuario: string,
): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(idusuario);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	const empresas = await listarEmpresasVinculadasUsuario(idusuario);
	return httpOk({ empresas });
}

export async function definirEmpresasUsuarioContabilidadeService({
	idusuario,
	empresasIds,
}: {
	idusuario: string;
	empresasIds: string[];
}): Promise<HttpResponse<unknown>> {
	const usuario = await buscarUsuarioPorId(idusuario);
	if (!usuario) {
		return httpNaoEncontrado();
	}

	if (!perfilEhContabilidade(usuario.perfil)) {
		return httpBadRequest(
			"Somente usuários com perfil contabilidade recebem empresas por este vínculo",
			{ code: "PERFIL_CONTABILIDADE_OBRIGATORIO" },
		);
	}

	try {
		const resultado = await substituirEmpresasVinculadasUsuario(
			idusuario,
			empresasIds,
		);
		if (resultado === "empresa_invalida") {
			return httpBadRequest("Uma ou mais empresas informadas não existem", {
				code: "EMPRESA_INVALIDA",
			});
		}

		const empresas = await listarEmpresasVinculadasUsuario(idusuario);
		return httpOk({ empresas });
	} catch (error) {
		console.error("Erro ao definir empresas do usuário contabilidade:", error);
		return httpErroInterno();
	}
}
