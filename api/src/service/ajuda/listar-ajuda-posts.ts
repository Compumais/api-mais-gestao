import type { HttpResponse } from "@/model/http-model.js";
import {
	alternarReacaoAjudaPost,
	buscarAjudaPostPublicadoPorSlug,
	listarAjudaPostsPublicados,
	obterContagensReacoesPorPosts,
	obterResumoReacoesPost,
	type TipoReacaoAjudaPost,
} from "@/repositories/ajuda-posts-repositories.js";
import { httpNaoEncontrado, httpOk } from "@/util/http-util.js";

export async function listarAjudaPostsPublicosService(): Promise<
	HttpResponse<unknown>
> {
	const posts = await listarAjudaPostsPublicados();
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

export async function buscarAjudaPostPublicoPorSlugService(
	slug: string,
	usuarioId?: string,
): Promise<HttpResponse<unknown>> {
	const post = await buscarAjudaPostPublicadoPorSlug(slug);
	if (!post) {
		return httpNaoEncontrado();
	}
	const reacoes = await obterResumoReacoesPost(post.id, usuarioId);
	return httpOk({
		...post,
		...reacoes,
	});
}

export async function registrarReacaoAjudaPostService(
	slug: string,
	usuarioId: string,
	tipo: TipoReacaoAjudaPost,
): Promise<HttpResponse<unknown>> {
	const post = await buscarAjudaPostPublicadoPorSlug(slug);
	if (!post) {
		return httpNaoEncontrado();
	}
	const resumo = await alternarReacaoAjudaPost(post.id, usuarioId, tipo);
	return httpOk(resumo);
}
