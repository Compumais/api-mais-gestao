import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarAjudaPost,
	buscarAjudaPostPorId,
	criarAjudaPost,
	excluirAjudaPost,
	listarAjudaPostsAdmin,
	listarCategoriasAjudaPosts,
	obterContagensReacoesPorPosts,
} from "@/repositories/ajuda-posts-repositories.js";
import { httpCriacao, httpNaoEncontrado, httpOk } from "@/util/http-util.js";

export async function listarAjudaPostsAdminService(): Promise<
	HttpResponse<unknown>
> {
	const posts = await listarAjudaPostsAdmin();
	const contagens = await obterContagensReacoesPorPosts(
		posts.map((post) => post.id),
	);

	const postsComReacoes = posts.map((post) => {
		const totais = contagens.get(post.id) ?? {
			likesCount: 0,
			dislikesCount: 0,
		};
		return {
			...post,
			likesCount: totais.likesCount,
			dislikesCount: totais.dislikesCount,
		};
	});

	return httpOk({ posts: postsComReacoes });
}

export async function listarCategoriasAjudaPostsAdminService(): Promise<
	HttpResponse<unknown>
> {
	const categorias = await listarCategoriasAjudaPosts();
	return httpOk({ categorias });
}

export async function criarAjudaPostAdminService(dados: {
	titulo: string;
	subtitulo?: string | null;
	categoria?: string | null;
	descricao: string;
	capa?: string | null;
	imagens?: string[];
	publicado?: boolean;
	autorid: string;
}): Promise<HttpResponse<unknown>> {
	const post = await criarAjudaPost(dados);
	return httpCriacao(post);
}

export async function atualizarAjudaPostAdminService(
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
): Promise<HttpResponse<unknown>> {
	const existente = await buscarAjudaPostPorId(id);
	if (!existente) {
		return httpNaoEncontrado();
	}

	const post = await atualizarAjudaPost(id, dados);
	return httpOk(post);
}

export async function excluirAjudaPostAdminService(
	id: string,
): Promise<HttpResponse<unknown>> {
	const existente = await buscarAjudaPostPorId(id);
	if (!existente) {
		return httpNaoEncontrado();
	}

	await excluirAjudaPost(id);
	return httpOk({ sucesso: true });
}
