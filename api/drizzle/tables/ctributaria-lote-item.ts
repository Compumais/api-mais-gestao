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
import { ctributarialote } from "./ctributaria-lote.js";
import { empresa } from "./empresas.js";
import { produtos } from "./produtos.js";
import { usuarios } from "./usuarios.js";

export const ctributarialoteitem = pgTable(
	"ctributarialoteitem",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		idlote: text().notNull(),
		idproduto: text(),
		codprod: varchar({ length: 60 }).notNull(),
		ean: varchar({ length: 20 }),
		descricaoapi: varchar({ length: 200 }),
		posicaolote: integer(),
		statusrevisao: varchar({ length: 30 }).default("PENDENTE").notNull(),
		possuidivergencia: boolean().default(false).notNull(),
		camposdivergentes: jsonb().notNull(),
		snapshotatual: jsonb().notNull(),
		dadosctributaria: jsonb().notNull(),
		payloadbruto: jsonb().notNull(),
		alertas: jsonb(),
		motivorecusa: text(),
		revisadopor: text(),
		revisadoem: timestamp({ precision: 3, mode: "string" }),
		criadoem: timestamp({ precision: 3, mode: "string" })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("ctributarialoteitem_idlote_codprod_key").on(
			table.idlote,
			table.codprod,
		),
		index("ctributarialoteitem_idempresa_statusrevisao_idx").on(
			table.idempresa,
			table.statusrevisao,
		),
		index("ctributarialoteitem_idempresa_idproduto_idx").on(
			table.idempresa,
			table.idproduto,
		),
		index("ctributarialoteitem_idlote_possuidivergencia_idx").on(
			table.idlote,
			table.possuidivergencia,
		),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "ctributarialoteitem_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idlote],
			foreignColumns: [ctributarialote.id],
			name: "ctributarialoteitem_idlote_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idproduto],
			foreignColumns: [produtos.id],
			name: "ctributarialoteitem_idproduto_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.revisadopor],
			foreignColumns: [usuarios.id],
			name: "ctributarialoteitem_revisadopor_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
	],
);
