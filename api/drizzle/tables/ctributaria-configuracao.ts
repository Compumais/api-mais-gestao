import {
	boolean,
	foreignKey,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";

export const ctributariaconfiguracao = pgTable(
	"ctributariaconfiguracao",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		habilitado: boolean().default(false).notNull(),
		ambiente: varchar({ length: 20 }).default("homologacao").notNull(),
		aud: varchar({ length: 120 }),
		login: varchar({ length: 120 }).notNull(),
		secretcriptografado: text().notNull(),
		jwtsecretcriptografado: text(),
		formatoauthheader: varchar({ length: 20 }).default("raw").notNull(),
		tokenjwtcriptografado: text(),
		tokenexpiraem: timestamp({ precision: 3, mode: "string" }),
		bloquearalteracaomanual: boolean().default(true).notNull(),
		desvincularidtaxaufnaaprovacao: boolean().default(false).notNull(),
		habilitarclassificacaomercadologica: boolean().default(false).notNull(),
		frequenciareenvioperiodico: varchar({ length: 20 })
			.default("mensal")
			.notNull(),
		modoenvionovos: varchar({ length: 20 }).default("diario").notNull(),
		horariobuscalotes: varchar({ length: 5 }).default("05:00").notNull(),
		cargainicialconcluida: boolean().default(false).notNull(),
		ultimacargainicialem: timestamp({ precision: 3, mode: "string" }),
		ultimoreenvioperiodicoem: timestamp({ precision: 3, mode: "string" }),
		proximoreenvioperiodicoem: timestamp({ precision: 3, mode: "string" }),
		ultimoenviodiarioem: timestamp({ precision: 3, mode: "string" }),
		ultimabuscalotesem: timestamp({ precision: 3, mode: "string" }),
		ultimoerro: text(),
		criadoem: timestamp({ precision: 3, mode: "string" })
			.defaultNow()
			.notNull(),
		atualizadoem: timestamp({ precision: 3, mode: "string" }).notNull(),
	},
	(table) => [
		uniqueIndex("ctributariaconfiguracao_idempresa_key").on(table.idempresa),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "ctributariaconfiguracao_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);
