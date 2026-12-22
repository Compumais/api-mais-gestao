import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const configuracaoplataforma = pgTable("configuracao_plataforma", {
	id: text("id").primaryKey().notNull(),
	chavegooglemaps: text("chavegooglemaps"),
	atualizadoem: timestamp({ precision: 3, mode: "string" }).notNull(),
});
