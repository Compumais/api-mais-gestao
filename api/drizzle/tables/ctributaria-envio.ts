import {
	foreignKey,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";
import { usuarios } from "./usuarios.js";

export const ctributariaenvio = pgTable(
	"ctributariaenvio",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		tipo: varchar({ length: 30 }).notNull(),
		status: varchar({ length: 20 }).notNull(),
		totalitens: integer().default(0).notNull(),
		itensenviados: integer().default(0).notNull(),
		itenscomerro: integer().default(0).notNull(),
		idusuario: text(),
		resumo: jsonb(),
		erro: text(),
		iniciadoem: timestamp({ precision: 3, mode: "string" })
			.defaultNow()
			.notNull(),
		finalizadoem: timestamp({ precision: 3, mode: "string" }),
	},
	(table) => [
		index("ctributariaenvio_idempresa_iniciadoem_idx").on(
			table.idempresa,
			table.iniciadoem,
		),
		index("ctributariaenvio_idempresa_status_idx").on(
			table.idempresa,
			table.status,
		),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "ctributariaenvio_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idusuario],
			foreignColumns: [usuarios.id],
			name: "ctributariaenvio_idusuario_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
	],
);
