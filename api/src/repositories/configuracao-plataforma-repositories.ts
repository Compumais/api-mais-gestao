import { eq } from "drizzle-orm";
import * as schema from "../../drizzle/schema.js";
import { db } from "./connection.js";

export type ConfiguracaoPlataforma =
	typeof schema.configuracaoplataforma.$inferSelect;

export const ID_CONFIGURACAO_PLATAFORMA = "plataforma";

export async function buscarConfiguracaoPlataforma() {
	const [configuracao] = await db
		.select()
		.from(schema.configuracaoplataforma)
		.where(eq(schema.configuracaoplataforma.id, ID_CONFIGURACAO_PLATAFORMA))
		.limit(1);

	return configuracao;
}

export async function salvarChaveGoogleMaps(chave: string | null) {
	const agora = new Date().toISOString();
	const existente = await buscarConfiguracaoPlataforma();

	if (!existente) {
		const [criada] = await db
			.insert(schema.configuracaoplataforma)
			.values({
				id: ID_CONFIGURACAO_PLATAFORMA,
				chavegooglemaps: chave,
				atualizadoem: agora,
			})
			.returning();

		return criada;
	}

	const [atualizada] = await db
		.update(schema.configuracaoplataforma)
		.set({
			chavegooglemaps: chave,
			atualizadoem: agora,
		})
		.where(eq(schema.configuracaoplataforma.id, ID_CONFIGURACAO_PLATAFORMA))
		.returning();

	return atualizada;
}
