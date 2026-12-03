import { eq } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import * as schema from "../../../../drizzle/schema.js";
import { db } from "../../../repositories/connection.js";
import { normalizarPerfilArray } from "../../../util/usuario-perfil.js";
import { verificarUsuarioPodeAcessarPlataforma } from "../../../util/verificar-acesso-plataforma.js";

export async function obterPerfil(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	const userId = request.user?.id;

	if (!userId) {
		return reply.status(401).send({
			error: "Não autorizado",
			code: "UNAUTHORIZED",
		});
	}

	const [usuario] = await db
		.select({
			id: schema.usuarios.id,
			nome: schema.usuarios.nome,
			email: schema.usuarios.email,
			perfil: schema.usuarios.perfil,
			plano: schema.usuarios.plano,
		})
		.from(schema.usuarios)
		.where(eq(schema.usuarios.id, userId))
		.limit(1);

	if (!usuario) {
		return reply.status(404).send({
			error: "Usuário não encontrado",
			code: "NOT_FOUND",
		});
	}

	const perfil = normalizarPerfilArray(usuario.perfil);
	const perfilFinal = perfil.length > 0 ? perfil : ["usuario"];

	const acesso = await verificarUsuarioPodeAcessarPlataforma(
		usuario.id,
		perfilFinal,
	);
	if (!acesso.permitido) {
		return reply.status(403).send({
			error: acesso.motivo ?? "Acesso bloqueado",
			code: acesso.code ?? "ACCESS_DENIED",
		});
	}

	return reply.send({
		id: usuario.id,
		nome: usuario.nome,
		email: usuario.email,
		perfil: perfilFinal,
		plano: usuario.plano ?? null,
	});
}
