import {
	foreignKey,
	index,
	numeric,
	pgTable,
	smallint,
	text,
	varchar,
} from "drizzle-orm/pg-core";
import { empresa } from "./empresas.js";
import { produtos } from "./produtos.js";
import { vendapdvgourmet } from "./vendas-pdv-gourmet.js";

export const vendapdvitem = pgTable(
	"vendapdvitem",
	{
		id: text().primaryKey().notNull(),
		idempresa: text().notNull(),
		idvenda: text().notNull(),
		idproduto: text().notNull(),
		descricao: varchar({ length: 120 }),
		quantidade: numeric({ precision: 12, scale: 3 }).notNull(),
		precounitario: numeric({ precision: 12, scale: 3 }).notNull(),
		precototal: numeric({ precision: 12, scale: 3 }).notNull(),
		precopromocao: numeric({ precision: 12, scale: 3 }).notNull(),
		precoalterado: numeric({ precision: 12, scale: 3 }).notNull(),
		taxaservico: smallint().default(0), // 1=Sim, 0=Não
	},
	(table) => [
		index("vendapdvitem_idempresa_idproduto_idx").on(
			table.idempresa,
			table.idproduto,
		),
		foreignKey({
			columns: [table.idempresa],
			foreignColumns: [empresa.id],
			name: "vendapdvitem_idempresa_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idvenda],
			foreignColumns: [vendapdvgourmet.id],
			name: "vendapdvitem_idvenda_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.idproduto],
			foreignColumns: [produtos.id],
			name: "vendapdvitem_idproduto_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);
