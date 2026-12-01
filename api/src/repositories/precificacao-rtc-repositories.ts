import { desc, eq } from "drizzle-orm";
import { precificacaortc } from "@/repositories/schema.js";
import { db } from "./connection.js";

export async function criarPrecificacaoRtc(
	dados: typeof precificacaortc.$inferInsert,
) {
	const [registro] = await db.insert(precificacaortc).values(dados).returning();
	return registro;
}

export async function listarPrecificacaoRtcPorProduto(idproduto: string) {
	return db
		.select()
		.from(precificacaortc)
		.where(eq(precificacaortc.idproduto, idproduto))
		.orderBy(desc(precificacaortc.criadoem))
		.limit(20);
}
