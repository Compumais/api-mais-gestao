import { sql } from "drizzle-orm";
import {
	foreignKey,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { ajudaposts } from "./ajuda-posts.js";
import { usuarios } from "./usuarios.js";

export const ajudapostreacoes = pgTable(
	"ajuda_post_reacoes",
	{
		id: text("id").primaryKey().notNull(),
		postid: text("postid").notNull(),
		usuarioid: text("usuarioid").notNull(),
		tipo: text("tipo").$type<"like" | "dislike">().notNull(),
		criadoem: timestamp({ precision: 3, mode: "string" })
			.default(sql`CURRENT_TIMESTAMP`)
			.notNull(),
		atualizadoem: timestamp({ precision: 3, mode: "string" }).notNull(),
	},
	(table) => [
		uniqueIndex("ajuda_post_reacoes_post_usuario_uidx").on(
			table.postid,
			table.usuarioid,
		),
		foreignKey({
			columns: [table.postid],
			foreignColumns: [ajudaposts.id],
			name: "ajuda_post_reacoes_postid_fkey",
		}).onDelete("cascade"),
		foreignKey({
			columns: [table.usuarioid],
			foreignColumns: [usuarios.id],
			name: "ajuda_post_reacoes_usuarioid_fkey",
		}).onDelete("cascade"),
	],
);
