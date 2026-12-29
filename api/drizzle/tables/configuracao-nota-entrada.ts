import { sql } from "drizzle-orm";
import {
	foreignKey,
	pgTable,
	smallint,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";

export const configuracaonotaentrada = pgTable(
	"configuracao_nota_entrada",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		sugestoesvinculoproduto: smallint().default(1).notNull(),
		obrigatoriedadeprecovenda: smallint().default(1).notNull(),
		layoutalternativoentrada: smallint().default(0).notNull(),
		exigirloteentrada: smallint().default(1).notNull(),
		atualizadoem: timestamp({ precision: 3, mode: "string" })
			.default(sql`CURRENT_TIMESTAMP`)
			.notNull(),
	},
	(table) => [
		uniqueIndex("configuracao_nota_entrada_idempresa_key").on(table.idempresa),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "configuracao_nota_entrada_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);
