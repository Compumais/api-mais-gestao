import { sql } from "drizzle-orm";
import {
	foreignKey,
	index,
	numeric,
	pgTable,
	smallint,
	text,
	timestamp,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";
import { produtos } from "./produtos.js";
import { usuarios } from "./usuarios.js";

const numeric2110 = () =>
	numeric({ precision: 21, scale: 10, mode: "string" });

export const precificacaortc = pgTable(
	"precificacaortc",
	{
		id: text().primaryKey().notNull(),
		idproduto: text().notNull(),
		idempresa: text().notNull(),
		idusuario: text(),
		precovenda: numeric2110().notNull(),
		basecalculo: numeric2110().notNull(),
		valoriibsuf: numeric2110().notNull(),
		valoriibsmun: numeric2110().notNull(),
		valoriibs: numeric2110().notNull(),
		valorcbs: numeric2110().notNull(),
		total: numeric2110().notNull(),
		datafatogerador: varchar({ length: 10 }).notNull(),
		simulado: smallint().default(0).notNull(),
		criadoem: timestamp({ precision: 3, mode: "string" })
			.default(sql`CURRENT_TIMESTAMP`)
			.notNull(),
	},
	(table) => [
		index("precificacaortc_produto_idx").on(table.idproduto, table.criadoem),
		foreignKey({
			columns: [table.idproduto],
			foreignColumns: [produtos.id],
			name: "fk_precificacao_rtc_produto",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "fk_precificacao_rtc_empresa",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idusuario],
			foreignColumns: [usuarios.id],
			name: "fk_precificacao_rtc_usuario",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
	],
);
