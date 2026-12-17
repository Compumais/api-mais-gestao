"use client";

import {
	IconEye,
	IconEyeOff,
	IconPencil,
	IconPlus,
	IconSearch,
	IconThumbDown,
	IconThumbUp,
	IconTrash,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatDateTimeBrasilia } from "@/lib/date";
import { montarGrade } from "@/lib/exportar-grade";
import { adminService } from "@/services/admin.service";

function normalizarTexto(valor: string): string {
	return valor
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
}

export default function SuperCmsPage() {
	const queryClient = useQueryClient();
	const [busca, setBusca] = useState("");

	const { data, isLoading } = useQuery({
		queryKey: ["admin-ajuda-posts"],
		queryFn: () => adminService.listarAjudaPosts(),
	});

	const invalidar = () => {
		queryClient.invalidateQueries({ queryKey: ["admin-ajuda-posts"] });
		queryClient.invalidateQueries({ queryKey: ["admin-ajuda-categorias"] });
		queryClient.invalidateQueries({ queryKey: ["ajuda-posts"] });
	};

	const publicarMutation = useMutation({
		mutationFn: ({ id, publicado }: { id: string; publicado: boolean }) =>
			adminService.atualizarAjudaPost(id, { publicado }),
		onSuccess: (_data, vars) => {
			invalidar();
			toast.success(vars.publicado ? "Postagem publicada" : "Postagem ocultada");
		},
		onError: () => toast.error("Erro ao alterar status"),
	});

	const excluirMutation = useMutation({
		mutationFn: (id: string) => adminService.excluirAjudaPost(id),
		onSuccess: () => {
			invalidar();
			toast.success("Postagem excluída");
		},
		onError: () => toast.error("Erro ao excluir postagem"),
	});

	const posts = data?.posts ?? [];
	const postsFiltrados = useMemo(() => {
		const termo = normalizarTexto(busca.trim());
		if (!termo) return posts;
		return posts.filter((post) => {
			const texto = normalizarTexto(
				[
					post.titulo,
					post.subtitulo ?? "",
					post.categoria ?? "",
					post.autorNome ?? "",
				].join(" "),
			);
			return texto.includes(termo);
		});
	}, [posts, busca]);

	const gradePosts = useCallback(
		(lista: typeof postsFiltrados) =>
			montarGrade(
				[
					"Título",
					"Categoria",
					"Breve descrição",
					"Likes",
					"Deslikes",
					"Última alteração",
					"Autor",
					"Publicado",
				],
				lista.map((post) => [
					post.titulo,
					post.categoria ?? "",
					post.subtitulo ?? "",
					post.likesCount ?? 0,
					post.dislikesCount ?? 0,
					formatDateTimeBrasilia(post.atualizadoem),
					post.autorNome ?? "",
					post.publicado ? "Sim" : "Não",
				]),
			),
		[],
	);

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold">CMS</h1>
					<p className="text-muted-foreground">
						Gerencie as postagens da Central de Ajuda
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<BotaoExportarGrade
						nomeArquivo="cms-ajuda"
						obterGrade={async (escopo) =>
							gradePosts(
								escopo === "visualizada" ? postsFiltrados : posts,
							)
						}
					/>
				<Button asChild>
					<Link href="/super/cms/nova">
						<IconPlus className="size-4" />
						Nova postagem
					</Link>
				</Button>
				</div>
			</div>

			{posts.length > 0 && (
				<div className="relative max-w-md">
					<IconSearch
						className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
						aria-hidden="true"
					/>
					<Input
						type="search"
						placeholder="Filtrar por título, categoria ou autor..."
						value={busca}
						onChange={(e) => setBusca(e.target.value)}
						className="pl-9"
						aria-label="Filtrar postagens"
					/>
				</div>
			)}

			{isLoading ? (
				<p>Carregando...</p>
			) : posts.length === 0 ? (
				<p className="text-muted-foreground">Nenhuma postagem cadastrada.</p>
			) : postsFiltrados.length === 0 ? (
				<p className="text-muted-foreground">
					Nenhuma postagem encontrada para &ldquo;{busca.trim()}&rdquo;.
				</p>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Título</TableHead>
							<TableHead>Categoria</TableHead>
							<TableHead>Breve descrição</TableHead>
							<TableHead>Avaliações</TableHead>
							<TableHead>Última alteração</TableHead>
							<TableHead>Autor</TableHead>
							<TableHead className="text-right">Ações</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{postsFiltrados.map((post) => (
							<TableRow key={post.id}>
								<TableCell className="font-medium">
									<div className="flex flex-col gap-1">
										<span>{post.titulo}</span>
										{!post.publicado && (
											<span className="text-xs text-muted-foreground">
												Oculto
											</span>
										)}
									</div>
								</TableCell>
								<TableCell>
									{post.categoria ? (
										<Badge variant="secondary">{post.categoria}</Badge>
									) : (
										<span className="text-muted-foreground">—</span>
									)}
								</TableCell>
								<TableCell className="max-w-xs truncate text-muted-foreground">
									{post.subtitulo || "—"}
								</TableCell>
								<TableCell>
									<div className="flex items-center gap-3 text-xs text-muted-foreground">
										<span
											className="inline-flex items-center gap-1"
											title="Likes"
										>
											<IconThumbUp className="size-3.5" aria-hidden="true" />
											{post.likesCount ?? 0}
										</span>
										<span
											className="inline-flex items-center gap-1"
											title="Deslikes"
										>
											<IconThumbDown className="size-3.5" aria-hidden="true" />
											{post.dislikesCount ?? 0}
										</span>
									</div>
								</TableCell>
								<TableCell>
									{formatDateTimeBrasilia(post.atualizadoem)}
								</TableCell>
								<TableCell>{post.autorNome || "—"}</TableCell>
								<TableCell>
									<div className="flex justify-end gap-1">
										<Button variant="ghost" size="icon" title="Editar" asChild>
											<Link href={`/super/cms/${post.id}/editar`}>
												<IconPencil className="size-4" />
											</Link>
										</Button>
										<Button
											variant="ghost"
											size="icon"
											title={post.publicado ? "Ocultar" : "Publicar"}
											onClick={() =>
												publicarMutation.mutate({
													id: post.id,
													publicado: !post.publicado,
												})
											}
										>
											{post.publicado ? (
												<IconEyeOff className="size-4" />
											) : (
												<IconEye className="size-4" />
											)}
										</Button>
										<Button
											variant="ghost"
											size="icon"
											title="Excluir"
											onClick={() => {
												if (
													window.confirm(
														`Excluir a postagem "${post.titulo}"?`,
													)
												) {
													excluirMutation.mutate(post.id);
												}
											}}
										>
											<IconTrash className="size-4 text-destructive" />
										</Button>
									</div>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
		</div>
	);
}
