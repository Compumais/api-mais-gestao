"use client";

import { IconArrowRight, IconFileText, IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { resolverUrlImagemAjuda } from "@/lib/ajuda-imagem-url";
import { formatDataCivilBrasilia } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
	type AjudaPostPublico,
	ajudaService,
} from "@/services/ajuda.service";

function normalizarTexto(valor: string): string {
	return valor
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
}

function filtrarPosts(
	posts: AjudaPostPublico[],
	query: string,
	categoriaSelecionada: string | null,
) {
	const termo = normalizarTexto(query.trim());

	return posts.filter((post) => {
		if (
			categoriaSelecionada &&
			normalizarTexto(post.categoria ?? "") !==
				normalizarTexto(categoriaSelecionada)
		) {
			return false;
		}

		if (!termo) return true;

		const haystack = normalizarTexto(
			[
				post.titulo,
				post.subtitulo ?? "",
				post.categoria ?? "",
				post.descricao,
				post.autorNome ?? "",
			].join(" "),
		);
		return haystack.includes(termo);
	});
}

function PostCard({ post }: { post: AjudaPostPublico }) {
	const capaResolvida = post.capa ? resolverUrlImagemAjuda(post.capa) : null;

	return (
		<Link
			href={`/ajuda/artigo/${post.slug}`}
			className="group relative overflow-hidden rounded-xl border bg-card transition-all hover:border-primary hover:shadow-lg"
		>
			{capaResolvida ? (
				<div className="aspect-[16/9] overflow-hidden border-b bg-muted">
					<img
						src={capaResolvida}
						alt=""
						loading="lazy"
						className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
					/>
				</div>
			) : (
				<div className="flex aspect-[16/9] items-center justify-center border-b bg-primary/5">
					<IconFileText className="size-10 text-primary/60" aria-hidden="true" />
				</div>
			)}
			<div className="p-5">
				{post.categoria && (
					<Badge variant="secondary" className="mb-2.5 text-xs">
						{post.categoria}
					</Badge>
				)}
				<h3 className="mb-2 font-semibold text-card-foreground group-hover:text-primary">
					{post.titulo}
				</h3>
				{post.subtitulo && (
					<p className="mb-3 line-clamp-2 text-sm text-muted-foreground">
						{post.subtitulo}
					</p>
				)}
				<div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
					<span>{post.autorNome || "Equipe Mais Gestão"}</span>
					<span>{formatDataCivilBrasilia(post.atualizadoem)}</span>
				</div>
			</div>
		</Link>
	);
}

function PopularCard({ post }: { post: AjudaPostPublico }) {
	return (
		<Link
			href={`/ajuda/artigo/${post.slug}`}
			className="group rounded-lg border bg-card p-5 transition-all hover:border-primary hover:shadow-md"
		>
			<div className="mb-3 flex items-center justify-between gap-2">
				<span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
					{post.categoria || post.autorNome || "Ajuda"}
				</span>
				<span className="text-xs text-muted-foreground">
					{formatDataCivilBrasilia(post.atualizadoem)}
				</span>
			</div>
			<h3 className="mb-2 font-medium leading-snug text-card-foreground group-hover:text-primary">
				{post.titulo}
			</h3>
			{post.subtitulo && (
				<p className="mb-3 line-clamp-2 text-sm text-muted-foreground">
					{post.subtitulo}
				</p>
			)}
			<div className="flex items-center gap-1 text-sm text-primary opacity-0 transition-opacity group-hover:opacity-100">
				Ler artigo
				<IconArrowRight className="size-4" aria-hidden="true" />
			</div>
		</Link>
	);
}

export function AjudaHomeContent() {
	const [searchQuery, setSearchQuery] = useState("");
	const [categoriaSelecionada, setCategoriaSelecionada] = useState<
		string | null
	>(null);

	const { data, isLoading, isError } = useQuery({
		queryKey: ["ajuda-posts"],
		queryFn: () => ajudaService.listarPublicos(),
	});

	const posts = data?.posts ?? [];

	const categorias = useMemo(() => {
		const conjunto = new Set<string>();
		for (const post of posts) {
			const cat = post.categoria?.trim();
			if (cat) conjunto.add(cat);
		}
		return Array.from(conjunto).sort((a, b) => a.localeCompare(b, "pt-BR"));
	}, [posts]);

	const filtrados = useMemo(
		() => filtrarPosts(posts, searchQuery, categoriaSelecionada),
		[posts, searchQuery, categoriaSelecionada],
	);
	const populares = useMemo(() => [...filtrados].slice(0, 6), [filtrados]);
	const temFiltroAtivo = Boolean(searchQuery.trim() || categoriaSelecionada);

	return (
		<>
			<section className="bg-gradient-to-br from-primary/10 via-primary/5 to-background py-16">
				<div className="container mx-auto max-w-4xl px-4">
					<h1 className="mb-4 text-center text-4xl font-bold tracking-tight">
						Como podemos ajudar?
					</h1>
					<p className="mb-8 text-center text-muted-foreground">
						Pesquise artigos por palavra-chave ou categoria
					</p>
					<form
						onSubmit={(e) => e.preventDefault()}
						className="relative"
						role="search"
					>
						<IconSearch
							className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
							aria-hidden="true"
						/>
						<Input
							type="search"
							placeholder="Descreva seu problema, pesquise uma palavra-chave ou categoria..."
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							className="h-14 rounded-full border-2 pr-4 pl-12 text-base shadow-lg transition-shadow focus-visible:shadow-xl"
							aria-label="Pesquisar na central de ajuda"
						/>
					</form>

					{categorias.length > 0 && (
						<div
							role="group"
							className="mt-5 flex flex-wrap items-center justify-center gap-2"
							aria-label="Filtrar por categoria"
						>
							<button
								type="button"
								onClick={() => setCategoriaSelecionada(null)}
								className={cn(
									"cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
									categoriaSelecionada === null
										? "border-primary bg-primary text-primary-foreground"
										: "bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
								)}
							>
								Todas
							</button>
							{categorias.map((categoria) => {
								const ativa = categoriaSelecionada === categoria;
								return (
									<button
										key={categoria}
										type="button"
										onClick={() =>
											setCategoriaSelecionada(ativa ? null : categoria)
										}
										className={cn(
											"cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
											ativa
												? "border-primary bg-primary text-primary-foreground"
												: "bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
										)}
									>
										{categoria}
									</button>
								);
							})}
						</div>
					)}
				</div>
			</section>

			<section className="container mx-auto max-w-7xl px-4 py-12">
				<h2 className="mb-8 text-2xl font-semibold">Artigos de ajuda</h2>
				{isLoading ? (
					<p className="text-muted-foreground">Carregando artigos...</p>
				) : isError ? (
					<p className="text-muted-foreground">
						Não foi possível carregar os artigos no momento.
					</p>
				) : filtrados.length === 0 ? (
					<p className="text-muted-foreground">
						{temFiltroAtivo
							? "Nenhum artigo encontrado para essa busca."
							: "Nenhum artigo publicado ainda."}
					</p>
				) : (
					<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{filtrados.map((post) => (
							<PostCard key={post.id} post={post} />
						))}
					</div>
				)}
			</section>

			{populares.length > 0 && !temFiltroAtivo && (
				<section className="bg-muted/30 py-12">
					<div className="container mx-auto max-w-7xl px-4">
						<h2 className="mb-8 text-2xl font-semibold">Artigos recentes</h2>
						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{populares.map((post) => (
								<PopularCard key={post.id} post={post} />
							))}
						</div>
					</div>
				</section>
			)}
		</>
	);
}
