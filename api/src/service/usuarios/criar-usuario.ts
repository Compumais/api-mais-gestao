import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth.js";
import type { HttpResponse } from "@/model/http-model.js";
import type { Usuario } from "@/model/usuario-model.js";
import { db } from "@/repositories/connection.js";
import { executarComControleAcessoPrivilegiado } from "@/repositories/controle-acesso-contexto.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	buscarUsuarioPorId,
	listarUsuariosPorEmpresa,
} from "@/repositories/usuarios-repositories.js";
import {
	httpBadRequest,
	httpCriacao,
	httpErroInterno,
	httpProibido,
	httpRecursoExistente,
} from "@/util/http-util.js";
import {
	perfilEhContabilidade,
	perfisPersistidosIguais,
	toPerfilArray,
} from "@/util/usuario-perfil.js";
import { verificarPodeGerenciarUsuarios } from "@/util/verificar-gestao-usuarios.js";
import * as schema from "../../../drizzle/schema.js";
import { buscarEntitlementService } from "../planos/buscar-plano-efetivo.js";

type CriarUsuarioParametros = {
	idusuario: string;
	idempresa: string;
	nome: string;
	email: string;
	password: string;
	perfil: string | string[];
	empresasIds?: string[];
};

function respostaErroAuth(error: unknown): HttpResponse<Usuario | null> | null {
	if (!error || typeof error !== "object" || !("body" in error)) return null;
	const body = (error as { body?: { code?: unknown } }).body;
	const code = typeof body?.code === "string" ? body.code : "";
	if (code === "PASSWORD_TOO_SHORT") {
		return {
			success: false,
			status: 400,
			error: "A senha deve ter no mínimo 8 caracteres",
			code: "PASSWORD_TOO_SHORT",
		};
	}
	if (
		code === "USER_ALREADY_EXISTS" ||
		code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
	) {
		return httpRecursoExistente("Já existe um usuário com este e-mail");
	}
	return null;
}

async function rollbackCriacaoUsuario(novoUsuarioId: string) {
	try {
		await executarComControleAcessoPrivilegiado(async (tx) => {
			await tx
				.delete(schema.usuarioEmpresa)
				.where(eq(schema.usuarioEmpresa.idusuario, novoUsuarioId));
		});
	} catch (error) {
		console.error(
			"Erro ao remover vinculos usuario_empresa no rollback:",
			error,
		);
	}

	try {
		await db
			.delete(schema.usuarios)
			.where(eq(schema.usuarios.id, novoUsuarioId));
	} catch (error) {
		console.error("Erro ao remover usuario no rollback:", error);
	}
}

export async function criarUsuarioService({
	idusuario,
	idempresa,
	nome,
	email,
	password,
	perfil,
	empresasIds = [],
}: CriarUsuarioParametros): Promise<HttpResponse<Usuario | null>> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const autor = await buscarUsuarioPorId(idusuario);
	if (!autor || !verificarPodeGerenciarUsuarios(autor.perfil)) {
		return httpProibido();
	}

	const empresa = await buscarEmpresaPorId(idempresa);
	if (!empresa) {
		return httpProibido();
	}
	const entitlement = await buscarEntitlementService({
		idusuario,
		idempresa,
		modo: "operacional",
	});
	const usuariosEmpresa = await listarUsuariosPorEmpresa({
		idempresa,
		page: 1,
		limit: 1000,
	});
	if (usuariosEmpresa.total >= entitlement.limites.maxusuarios) {
		return {
			success: false,
			status: 403,
			error: `Limite de usuários do plano atingido (${entitlement.limites.maxusuarios})`,
			code: "PLAN_LIMIT_REACHED",
		};
	}

	let novoUsuarioId: string | null = null;
	const perfilArray = toPerfilArray(perfil);
	if (perfilEhContabilidade(perfilArray)) {
		return httpBadRequest(
			"O perfil contabilidade só pode ser definido pelo super usuário",
			{ code: "PERFIL_RESERVADO" },
		);
	}

	try {
		const resultado = await auth.api.signUpEmail({
			body: {
				name: nome,
				email,
				password,
			},
		});

		if (!resultado.user?.id) {
			return httpErroInterno();
		}

		novoUsuarioId = resultado.user.id;

		const empresasParaAssociar = [...new Set([idempresa, ...empresasIds])];

		await executarComControleAcessoPrivilegiado(async (tx) => {
			const [usuarioAtualizado] = await tx
				.update(schema.usuarios)
				.set({
					perfil: perfilArray,
				})
				.where(eq(schema.usuarios.id, novoUsuarioId as string))
				.returning({ perfil: schema.usuarios.perfil });

			if (
				!usuarioAtualizado ||
				!perfisPersistidosIguais(usuarioAtualizado.perfil, perfilArray)
			) {
				throw new Error("Falha ao persistir perfil do usuário");
			}

			for (const empresaId of empresasParaAssociar) {
				const [existe] = await tx
					.select()
					.from(schema.usuarioEmpresa)
					.where(
						and(
							eq(schema.usuarioEmpresa.idusuario, novoUsuarioId as string),
							eq(schema.usuarioEmpresa.idempresa, empresaId),
						),
					)
					.limit(1);

				if (!existe) {
					await tx.insert(schema.usuarioEmpresa).values({
						id: crypto.randomUUID(),
						idusuario: novoUsuarioId as string,
						idempresa: empresaId,
						criadoem: new Date().toISOString(),
						atualizadoem: new Date().toISOString(),
					});
				}
			}
		});

		const usuario = await buscarUsuarioPorId(novoUsuarioId);

		if (!usuario || !perfisPersistidosIguais(usuario.perfil, perfilArray)) {
			await rollbackCriacaoUsuario(novoUsuarioId);
			return httpErroInterno();
		}

		return httpCriacao<Usuario>(usuario);
	} catch (error) {
		console.error("Erro ao criar usuário:", error);
		if (novoUsuarioId) {
			await rollbackCriacaoUsuario(novoUsuarioId);
		}
		return respostaErroAuth(error) ?? httpErroInterno();
	}
}
