import {
	foreignKey,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";

export const ctributariaclassificacaomercadologica = pgTable(
	"ctributariaclassificacaomercadologica",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		codigosecao: varchar({ length: 30 }).notNull(),
		descricaosecao: varchar({ length: 120 }).notNull(),
		codigogrupo: varchar({ length: 30 }).notNull(),
		descricaogrupo: varchar({ length: 120 }).notNull(),
		codigosubgrupo: varchar({ length: 30 }).notNull(),
		descricaosubgrupo: varchar({ length: 120 }).notNull(),
		codigofamilia: varchar({ length: 30 }).notNull(),
		descricaofamilia: varchar({ length: 120 }).notNull(),
		payloadbruto: jsonb(),
		criadoem: timestamp({ precision: 3, mode: "string" })
			.defaultNow()
			.notNull(),
		atualizadoem: timestamp({ precision: 3, mode: "string" }).notNull(),
	},
	(table) => [
		uniqueIndex("ctrib_class_merc_empresa_hierarquia_key").on(
			table.idempresa,
			table.codigosecao,
			table.codigogrupo,
			table.codigosubgrupo,
			table.codigofamilia,
		),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "ctributariaclassificacaomercadologica_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);
