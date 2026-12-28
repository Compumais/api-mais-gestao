import {
	boolean,
	foreignKey,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";

export const ctributarialote = pgTable(
	"ctributarialote",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		numerolote: varchar({ length: 80 }).notNull(),
		tamanhototal: integer().default(0).notNull(),
		ultimaposicaoconfirmada: integer().default(0).notNull(),
		totalitensrecebidos: integer().default(0).notNull(),
		itensdivergentes: integer().default(0).notNull(),
		itensaprovados: integer().default(0).notNull(),
		itensrecusados: integer().default(0).notNull(),
		status: varchar({ length: 30 }).notNull(),
		confirmadonaapi: boolean().default(false).notNull(),
		confirmadoem: timestamp({ precision: 3, mode: "string" }),
		metadadosapi: jsonb(),
		ultimoerro: text(),
		recebidoem: timestamp({ precision: 3, mode: "string" })
			.defaultNow()
			.notNull(),
		atualizadoem: timestamp({ precision: 3, mode: "string" }).notNull(),
	},
	(table) => [
		uniqueIndex("ctributarialote_idempresa_numerolote_key").on(
			table.idempresa,
			table.numerolote,
		),
		index("ctributarialote_idempresa_status_idx").on(
			table.idempresa,
			table.status,
		),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "ctributarialote_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);
