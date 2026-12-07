"use client";

import {
	IconArrowLeft,
	IconArrowRight,
	IconList,
	IconThumbDown,
	IconThumbDownFilled,
	IconThumbUp,
	IconThumbUpFilled,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";
import { MarkdownContent } from "@/components/markdown-content";
import { MarkdownToc } from "@/components/markdown-toc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolverUrlImagemAjuda } from "@/lib/ajuda-imagem-url";
import { formatDataCivilBrasilia } from "@/lib/date";
import { extrairHeadingsMarkdown } from "@/lib/markdown-headings";
import { cn } from "@/lib/utils";
import {
	type AjudaPostPublico,
	ajudaService,
	type TipoReacaoAjudaPost,
} from "@/services/ajuda.service";

export default function ArticlePage() {
	const params = useParams<{ slug: string }>();
	const slug = params.slug;
	const queryClient = useQueryClient();

	const {
		data: post,
		isLoading,
		isError,
	} = useQuery({
		queryKey: ["ajuda-post", slug],
		queryFn: () => ajudaService.buscarPorSlug(slug),
		enabled: Boolean(slug),
	});

	const headings = useMemo(
		() => extrairHeadingsMarkdown(post?.descricao ?? ""),
		[post?.descricao],
	);

	const reagirMutation = useMutation({
		mutationFn: (tipo: TipoReacaoAjudaPost) =>
			ajudaService.reagirPost(slug, tipo),
		onSuccess: (resumo) => {
			queryClient.setQueryData<AjudaPostPublico>(["ajuda-post", slug], (atual) =>
				atual
					? {
							...atual,
							likesCount: resumo.likesCount,
							dislikesCount: resumo.dislikesCount,
							minhaReacao: resumo.minhaReacao,
						}
					: atual,
			);
			queryClient.invalidateQueries({ queryKey: ["ajuda-posts"] });
		},
		onError: () => {
			toast.error("Não foi possível registrar sua avaliação");
		},
	});

	if (isLoading) {
		return (
			<div className="container mx-auto max-w-6xl px-4 py-8">
				<p className="text-muted-foreground">Carregando artigo...</p>
			</div>
		);
	}

	if (isError || !post) {
		return (
			<div className="container mx-auto max-w-4xl px-4 py-8">
				<nav className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
					<Link href="/ajuda" className="hover:text-foreground">
						Central de Ajuda
					</Link>
				</nav>
				<h1 className="mb-4 text-3xl font-bold">Artigo não encontrado</h1>
				<p className="mb-6 text-muted-foreground">
					Este artigo pode ter sido removido ou ainda não está publicado.
				</p>
				<Link
					href="/ajuda"
					className="inline-flex items-center gap-2 text-primary hover:underline"
				>
					<IconArrowLeft className="size-4" aria-hidden="true" />
					Voltar para a Central de Ajuda
				</Link>
			</div>
		);
	}

	const temSecoes = headings.length > 0;
	const capaResolvida = post.capa ? resolverUrlImagemAjuda(post.capa) : null;
	const minhaReacao = post.minhaReacao ?? null;
	const likesCount = post.likesCount ?? 0;
	const dislikesCount = post.dislikesCount ?? 0;

	return (
		<div
			className={cn(
				"container mx-auto px-4 py-8",
				temSecoes ? "max-w-6xl" : "max-w-4xl",
			)}
		>
			<nav className="mb-8 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				<Link href="/ajuda" className="hover:text-foreground">
					Central de Ajuda
				</Link>
				{post.categoria && (
					<>
						<IconArrowRight className="size-4" aria-hidden="true" />
						<span>{post.categoria}</span>
					</>
				)}
				<IconArrowRight className="size-4" aria-hidden="true" />
				<span className="text-foreground">{post.titulo}</span>
			</nav>

			<div
				className={cn(
					"grid gap-10",
					temSecoes && "lg:grid-cols-[minmax(0,1fr)_240px]",
				)}
			>
				<div className="min-w-0">
					<article className="mb-10">
						<div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
							{post.categoria && (
								<Badge variant="secondary">{post.categoria}</Badge>
							)}
							<span>Por {post.autorNome || "Equipe Mais Gestão"}</span>
							<span aria-hidden="true">•</span>
							<span>
								Atualizado em {formatDataCivilBrasilia(post.atualizadoem)}
							</span>
						</div>

						<h1 className="mb-4 text-4xl font-bold tracking-tight">
							{post.titulo}
						</h1>
						{post.subtitulo && (
							<p className="mb-8 text-xl text-muted-foreground">
								{post.subtitulo}
							</p>
						)}

						{temSecoes && (
							<details className="mb-8 rounded-xl border bg-muted/30 p-4 lg:hidden">
								<summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
									<IconList className="size-4" aria-hidden="true" />
									Nesta página ({headings.length})
								</summary>
								<div className="mt-3">
									<MarkdownToc headings={headings} title="" />
								</div>
							</details>
						)}

						{capaResolvida && (
							<div className="mb-8 overflow-hidden rounded-xl border">
								<img
									src={capaResolvida}
									alt={`Capa do artigo ${post.titulo}`}
									className="max-h-[420px] w-full object-cover"
								/>
							</div>
						)}

						<MarkdownContent content={post.descricao} />

						{post.imagens.length > 0 && (
							<div className="mt-10 grid gap-4 sm:grid-cols-2">
								{post.imagens.map((src, index) => (
									<div
										key={`${index.toString()}-${src.slice(0, 24)}`}
										className="overflow-hidden rounded-lg border"
									>
										<img
											src={resolverUrlImagemAjuda(src)}
											alt={`Imagem ${index + 1} do artigo`}
											loading="lazy"
											className="h-auto w-full object-cover"
										/>
									</div>
								))}
							</div>
						)}
					</article>

					<section
						aria-label="Avaliação do artigo"
						className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5"
					>
						<div>
							<h2 className="text-base font-semibold">Este artigo foi útil?</h2>
							<p className="text-sm text-muted-foreground">
								Sua avaliação nos ajuda a melhorar a Central de Ajuda.
							</p>
						</div>

						<div className="flex items-center gap-2">
							<Button
								type="button"
								variant={minhaReacao === "like" ? "default" : "outline"}
								size="sm"
								disabled={reagirMutation.isPending}
								aria-pressed={minhaReacao === "like"}
								onClick={() => reagirMutation.mutate("like")}
								className="gap-2"
							>
								{minhaReacao === "like" ? (
									<IconThumbUpFilled className="size-4" aria-hidden="true" />
								) : (
									<IconThumbUp className="size-4" aria-hidden="true" />
								)}
								<span>Útil</span>
								<span className="rounded-full bg-background/20 px-1.5 py-0.5 text-xs tabular-nums">
									{likesCount}
								</span>
							</Button>

							<Button
								type="button"
								variant={minhaReacao === "dislike" ? "destructive" : "outline"}
								size="sm"
								disabled={reagirMutation.isPending}
								aria-pressed={minhaReacao === "dislike"}
								onClick={() => reagirMutation.mutate("dislike")}
								className="gap-2"
							>
								{minhaReacao === "dislike" ? (
									<IconThumbDownFilled className="size-4" aria-hidden="true" />
								) : (
									<IconThumbDown className="size-4" aria-hidden="true" />
								)}
								<span>Não ajudou</span>
								<span className="rounded-full bg-background/20 px-1.5 py-0.5 text-xs tabular-nums">
									{dislikesCount}
								</span>
							</Button>
						</div>
					</section>

					<div className="border-t pt-8">
						<Link
							href="/ajuda"
							className="inline-flex items-center gap-2 text-primary hover:underline"
						>
							<IconArrowLeft className="size-4" aria-hidden="true" />
							Voltar para a Central de Ajuda
						</Link>
					</div>
				</div>

				{temSecoes && (
					<aside className="hidden lg:block">
						<div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
							<MarkdownToc headings={headings} />
						</div>
					</aside>
				)}
			</div>
		</div>
	);
}
