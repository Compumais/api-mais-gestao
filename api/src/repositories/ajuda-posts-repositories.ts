import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { gerarSlug } from "@/util/gerar-slug.js";
import * as schema from "../../drizzle/schema.js";
import { db } from "./connection.js";

export type AjudaPost = typeof schema.ajudaposts.$inferSelect;
export type TipoReacaoAjudaPost = "like" | "dislike";

const autorAlias = alias(schema.usuarios, "autor_ajuda");
const editorAlias = alias(schema.usuarios, "editor_ajuda");

export type AjudaPostComAutores = AjudaPost & {
	autorNome: string | null;
	editorNome: string | null;
};

export type ResumoReacoesAjudaPost = {
	likesCount: number;
	dislikesCount: number;
	minhaReacao: TipoReacaoAjudaPost | null;
};

const colunasPostComAutores = {
	id: schema.ajudaposts.id,
	titulo: schema.ajudaposts.titulo,
	subtitulo: schema.ajudaposts.subtitulo,
	categoria: schema.ajudaposts.categoria,
	descricao: schema.ajudaposts.descricao,
	capa: schema.ajudaposts.capa,
	imagens: schema.ajudaposts.imagens,
	slug: schema.ajudaposts.slug,
	publicado: schema.ajudaposts.publicado,
	autorid: schema.ajudaposts.autorid,
	editorid: schema.ajudaposts.editorid,
	criadoem: schema.ajudaposts.criadoem,
	atualizadoem: schema.ajudaposts.atualizadoem,
	autorNome: autorAlias.nome,
	editorNome: editorAlias.nome,
};

function normalizarCategoria(
	categoria: string | null | undefined,
): string | null {
	if (!categoria) return null;
	const limpa = categoria.trim();
	return limpa.length > 0 ? limpa : null;
}

async function garantirSlugUnico(slugBase: string, excluirId?: string) {
	let slug = slugBase;
	let sufixo = 2;

	while (true) {
		const conditions = [eq(schema.ajudaposts.slug, slug)];
		if (excluirId) {
			conditions.push(ne(schema.ajudaposts.id, excluirId));
		}

		const [existente] = await db
			.select({ id: schema.ajudaposts.id })
			.from(schema.ajudaposts)
			.where(and(...conditions))
			.limit(1);

		if (!existente) {
			return slug;
		}

		slug = `${slugBase}-${sufixo}`;
		sufixo += 1;
	}
}

export async function listarAjudaPostsAdmin(): Promise<AjudaPostComAutores[]> {
	return db
		.select(colunasPostComAutores)
		.from(schema.ajudaposts)
		.leftJoin(autorAlias, eq(schema.ajudaposts.autorid, autorAlias.id))
		.leftJoin(editorAlias, eq(schema.ajudaposts.editorid, editorAlias.id))
		.orderBy(desc(schema.ajudaposts.atualizadoem));
}

export async function listarAjudaPostsPublicados(
	limit = 100,
): Promise<AjudaPostComAutores[]> {
	return db
		.select(colunasPostComAutores)
		.from(schema.ajudaposts)
		.leftJoin(autorAlias, eq(schema.ajudaposts.autorid, autorAlias.id))
		.leftJoin(editorAlias, eq(schema.ajudaposts.editorid, editorAlias.id))
		.where(eq(schema.ajudaposts.publicado, true))
		.orderBy(desc(schema.ajudaposts.atualizadoem))
		.limit(limit);
}

export async function listarCategoriasAjudaPosts(): Promise<string[]> {
	const linhas = await db
		.selectDistinct({ categoria: schema.ajudaposts.categoria })
		.from(schema.ajudaposts)
		.where(
			and(
				isNotNull(schema.ajudaposts.categoria),
				sql`TRIM(${schema.ajudaposts.categoria}) <> ''`,
			),
		)
		.orderBy(asc(schema.ajudaposts.categoria));

	return linhas
		.map((item) => item.categoria?.trim() ?? "")
		.filter((categoria) => categoria.length > 0);
}

export async function buscarAjudaPostPorId(id: string) {
	const [post] = await db
		.select()
		.from(schema.ajudaposts)
		.where(eq(schema.ajudaposts.id, id))
		.limit(1);

	return post;
}

export async function buscarAjudaPostPublicadoPorSlug(slug: string) {
	const [post] = await db
		.select(colunasPostComAutores)
		.from(schema.ajudaposts)
		.leftJoin(autorAlias, eq(schema.ajudaposts.autorid, autorAlias.id))
		.leftJoin(editorAlias, eq(schema.ajudaposts.editorid, editorAlias.id))
		.where(
			and(
				eq(schema.ajudaposts.slug, slug),
				eq(schema.ajudaposts.publicado, true),
			),
		)
		.limit(1);

	return post;
}

export async function criarAjudaPost(dados: {
	titulo: string;
	subtitulo?: string | null;
	categoria?: string | null;
	descricao: string;
	capa?: string | null;
	imagens?: string[];
	publicado?: boolean;
	autorid: string;
}) {
	const agora = new Date().toISOString();
	const slug = await garantirSlugUnico(gerarSlug(dados.titulo));

	const [post] = await db
		.insert(schema.ajudaposts)
		.values({
			id: randomUUID(),
			titulo: dados.titulo,
			subtitulo: dados.subtitulo ?? null,
			categoria: normalizarCategoria(dados.categoria),
			descricao: dados.descricao,
			capa: dados.capa ?? null,
			imagens: dados.imagens ?? [],
			slug,
			publicado: dados.publicado ?? true,
			autorid: dados.autorid,
			editorid: dados.autorid,
			criadoem: agora,
			atualizadoem: agora,
		})
		.returning();

	return post;
}

export async function atualizarAjudaPost(
	id: string,
	dados: Partial<{
		titulo: string;
		subtitulo: string | null;
		categoria: string | null;
		descricao: string;
		capa: string | null;
		imagens: string[];
		publicado: boolean;
	}> & { editorid: string },
) {
	const updateData: Record<string, unknown> = {
		atualizadoem: new Date().toISOString(),
		editorid: dados.editorid,
	};

	if (dados.titulo !== undefined) {
		updateData.titulo = dados.titulo;
		updateData.slug = await garantirSlugUnico(gerarSlug(dados.titulo), id);
	}
	if (dados.subtitulo !== undefined) updateData.subtitulo = dados.subtitulo;
	if (dados.categoria !== undefined) {
		updateData.categoria = normalizarCategoria(dados.categoria);
	}
	if (dados.descricao !== undefined) updateData.descricao = dados.descricao;
	if (dados.capa !== undefined) updateData.capa = dados.capa;
	if (dados.imagens !== undefined) updateData.imagens = dados.imagens;
	if (dados.publicado !== undefined) updateData.publicado = dados.publicado;

	const [post] = await db
		.update(schema.ajudaposts)
		.set(updateData)
		.where(eq(schema.ajudaposts.id, id))
		.returning();

	return post;
}

export async function excluirAjudaPost(id: string) {
	const [post] = await db
		.delete(schema.ajudaposts)
		.where(eq(schema.ajudaposts.id, id))
		.returning();

	return post;
}

export async function obterContagensReacoesPorPosts(
	postIds: string[],
): Promise<Map<string, { likesCount: number; dislikesCount: number }>> {
	const mapa = new Map<string, { likesCount: number; dislikesCount: number }>();
	if (postIds.length === 0) return mapa;

	const linhas = await db
		.select({
			postid: schema.ajudapostreacoes.postid,
			tipo: schema.ajudapostreacoes.tipo,
			total: sql<number>`count(*)::int`,
		})
		.from(schema.ajudapostreacoes)
		.where(inArray(schema.ajudapostreacoes.postid, postIds))
		.groupBy(schema.ajudapostreacoes.postid, schema.ajudapostreacoes.tipo);

	for (const linha of linhas) {
		const atual = mapa.get(linha.postid) ?? {
			likesCount: 0,
			dislikesCount: 0,
		};
		if (linha.tipo === "like") {
			atual.likesCount = linha.total;
		} else if (linha.tipo === "dislike") {
			atual.dislikesCount = linha.total;
		}
		mapa.set(linha.postid, atual);
	}

	return mapa;
}

export async function obterResumoReacoesPost(
	postId: string,
	usuarioId?: string,
): Promise<ResumoReacoesAjudaPost> {
	const contagens = await obterContagensReacoesPorPosts([postId]);
	const totais = contagens.get(postId) ?? { likesCount: 0, dislikesCount: 0 };

	let minhaReacao: TipoReacaoAjudaPost | null = null;
	if (usuarioId) {
		const [reacao] = await db
			.select({ tipo: schema.ajudapostreacoes.tipo })
			.from(schema.ajudapostreacoes)
			.where(
				and(
					eq(schema.ajudapostreacoes.postid, postId),
					eq(schema.ajudapostreacoes.usuarioid, usuarioId),
				),
			)
			.limit(1);

		minhaReacao = reacao?.tipo ?? null;
	}

	return {
		likesCount: totais.likesCount,
		dislikesCount: totais.dislikesCount,
		minhaReacao,
	};
}

export async function alternarReacaoAjudaPost(
	postId: string,
	usuarioId: string,
	tipo: TipoReacaoAjudaPost,
): Promise<ResumoReacoesAjudaPost> {
	const agora = new Date().toISOString();

	await db.transaction(async (tx) => {
		const [existente] = await tx
			.select({
				id: schema.ajudapostreacoes.id,
				tipo: schema.ajudapostreacoes.tipo,
			})
			.from(schema.ajudapostreacoes)
			.where(
				and(
					eq(schema.ajudapostreacoes.postid, postId),
					eq(schema.ajudapostreacoes.usuarioid, usuarioId),
				),
			)
			.limit(1);

		if (existente) {
			if (existente.tipo === tipo) {
				await tx
					.delete(schema.ajudapostreacoes)
					.where(eq(schema.ajudapostreacoes.id, existente.id));
			} else {
				await tx
					.update(schema.ajudapostreacoes)
					.set({ tipo, atualizadoem: agora })
					.where(eq(schema.ajudapostreacoes.id, existente.id));
			}
			return;
		}

		await tx.insert(schema.ajudapostreacoes).values({
			id: randomUUID(),
			postid: postId,
			usuarioid: usuarioId,
			tipo,
			criadoem: agora,
			atualizadoem: agora,
		});
	});

	return obterResumoReacoesPost(postId, usuarioId);
}
