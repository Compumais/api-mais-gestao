import { api } from "@/lib/axios";

export type TipoReacaoAjudaPost = "like" | "dislike";

export interface ResumoReacoesAjudaPost {
	likesCount: number;
	dislikesCount: number;
	minhaReacao: TipoReacaoAjudaPost | null;
}

export interface AjudaPostPublico {
	id: string;
	titulo: string;
	subtitulo: string | null;
	categoria: string | null;
	descricao: string;
	capa: string | null;
	imagens: string[];
	slug: string;
	publicado: boolean;
	autorid: string;
	editorid: string;
	criadoem: string;
	atualizadoem: string;
	autorNome: string | null;
	editorNome: string | null;
	likesCount?: number;
	dislikesCount?: number;
	minhaReacao?: TipoReacaoAjudaPost | null;
}

export const ajudaService = {
	async listarPublicos() {
		const { data } = await api.get<{ posts: AjudaPostPublico[] }>(
			"/ajuda-posts",
		);
		return data;
	},

	async buscarPorSlug(slug: string) {
		const { data } = await api.get<AjudaPostPublico>(`/ajuda-posts/${slug}`);
		return data;
	},

	async reagirPost(slug: string, tipo: TipoReacaoAjudaPost) {
		const { data } = await api.post<ResumoReacoesAjudaPost>(
			`/ajuda-posts/${slug}/reacao`,
			{ tipo },
		);
		return data;
	},
};
