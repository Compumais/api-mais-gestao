"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
	IconBlockquote,
	IconBold,
	IconCode,
	IconEye,
	IconH1,
	IconH2,
	IconH3,
	IconItalic,
	IconLayoutColumns,
	IconLink,
	IconList,
	IconListNumbers,
	IconLoader2,
	IconPencil,
	IconPhoto,
	IconSeparatorHorizontal,
	IconUnderline,
	IconX,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { MarkdownContent } from "@/components/markdown-content";
import { MarkdownToc } from "@/components/markdown-toc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { resolverUrlImagemAjuda } from "@/lib/ajuda-imagem-url";
import { extrairHeadingsMarkdown } from "@/lib/markdown-headings";
import {
	aplicarMarcacaoMarkdown,
	inserirNaPosicao,
} from "@/lib/markdown-toolbar";
import { cn } from "@/lib/utils";
import {
	AJUDA_IMAGEM_MAX_BYTES,
	type AjudaPostFormData,
	ajudaPostFormSchema,
} from "@/schemas/ajuda-post.schema";
import { adminService } from "@/services/admin.service";
import { CategoriaComboboxInput } from "./categoria-combobox-input";

type ModoVisualizacao = "editar" | "dividido" | "preview";

function nomeAltDaImagem(file: File): string {
	const semExtensao = file.name.replace(/\.[^/.]+$/, "");
	const limpo = semExtensao
		.replace(/[[\]()]/g, "")
		.replace(/[-_]+/g, " ")
		.trim();
	return limpo || "imagem";
}

function validarArquivoImagem(file: File) {
	if (!file.type.startsWith("image/")) {
		throw new Error("Selecione um arquivo de imagem válido.");
	}
	if (file.size > AJUDA_IMAGEM_MAX_BYTES) {
		throw new Error("Imagem deve ter no máximo 5 MB.");
	}
}

const formDefaultValues: AjudaPostFormData = {
	titulo: "",
	subtitulo: "",
	categoria: "",
	descricao: "",
	capa: null,
	imagens: [],
	publicado: true,
};

type AjudaPostFormProps = {
	defaultValues?: Partial<AjudaPostFormData>;
	submitLabel: string;
	salvando?: boolean;
	onSubmit: (dados: AjudaPostFormData) => void;
};

export function AjudaPostForm({
	defaultValues,
	submitLabel,
	salvando = false,
	onSubmit,
}: AjudaPostFormProps) {
	const [modo, setModo] = useState<ModoVisualizacao>("editar");
	const [enviandoCapa, setEnviandoCapa] = useState(false);
	const [enviandoImagemCorpo, setEnviandoImagemCorpo] = useState(false);
	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const imagemInputRef = useRef<HTMLInputElement | null>(null);
	const capaInputRef = useRef<HTMLInputElement | null>(null);

	const { data: categoriasData } = useQuery({
		queryKey: ["admin-ajuda-categorias"],
		queryFn: () => adminService.listarCategoriasAjuda(),
	});

	const sugestoesCategorias = categoriasData?.categorias ?? [];

	const form = useForm<AjudaPostFormData>({
		resolver: zodResolver(ajudaPostFormSchema),
		defaultValues: { ...formDefaultValues, ...defaultValues },
	});

	const capa = form.watch("capa");
	const titulo = form.watch("titulo");
	const subtitulo = form.watch("subtitulo");
	const categoria = form.watch("categoria") ?? "";
	const descricao = form.watch("descricao");
	const { ref: descricaoRegisterRef, ...descricaoRegister } =
		form.register("descricao");

	const headingsPreview = useMemo(
		() => extrairHeadingsMarkdown(descricao ?? ""),
		[descricao],
	);

	const somentePreview = modo === "preview";
	const mostrarEditor = modo === "editar" || modo === "dividido";
	const mostrarPreview = modo === "preview" || modo === "dividido";

	function aplicarFerramenta(
		acao:
			| "h1"
			| "h2"
			| "h3"
			| "bold"
			| "italic"
			| "underline"
			| "code"
			| "codeblock"
			| "quote"
			| "list"
			| "olist"
			| "link"
			| "hr",
	) {
		const el = textareaRef.current;
		if (!el || somentePreview) return;

		let novo: string;
		switch (acao) {
			case "h1":
				novo = aplicarMarcacaoMarkdown(el, "# ", "", "Título da seção");
				break;
			case "h2":
				novo = aplicarMarcacaoMarkdown(el, "## ", "", "Subtítulo");
				break;
			case "h3":
				novo = aplicarMarcacaoMarkdown(el, "### ", "", "Tópico");
				break;
			case "bold":
				novo = aplicarMarcacaoMarkdown(el, "**", "**");
				break;
			case "italic":
				novo = aplicarMarcacaoMarkdown(el, "*", "*");
				break;
			case "underline":
				novo = aplicarMarcacaoMarkdown(el, "<u>", "</u>");
				break;
			case "code":
				novo = aplicarMarcacaoMarkdown(el, "`", "`", "código");
				break;
			case "codeblock":
				novo = aplicarMarcacaoMarkdown(el, "\n```\n", "\n```\n", "código");
				break;
			case "quote":
				novo = aplicarMarcacaoMarkdown(el, "> ", "", "Citação ou destaque");
				break;
			case "list":
				novo = aplicarMarcacaoMarkdown(el, "- ", "", "Item da lista");
				break;
			case "olist":
				novo = aplicarMarcacaoMarkdown(el, "1. ", "", "Primeiro passo");
				break;
			case "hr":
				novo = inserirNaPosicao(el, "\n---\n");
				break;
			case "link": {
				const url = window.prompt("URL do link:", "https://");
				if (!url) return;
				novo = aplicarMarcacaoMarkdown(el, "[", `](${url})`, "texto");
				break;
			}
		}

		form.setValue("descricao", novo, { shouldValidate: true, shouldDirty: true });
	}

	async function onCapaChange(fileList: FileList | null) {
		const file = fileList?.[0];
		if (!file) return;
		setEnviandoCapa(true);
		try {
			validarArquivoImagem(file);
			const resposta = await adminService.uploadImagemAjuda(file);
			form.setValue("capa", resposta.url, {
				shouldValidate: true,
				shouldDirty: true,
			});
			toast.success("Capa enviada");
		} catch (erro) {
			toast.error(erro instanceof Error ? erro.message : "Erro ao enviar capa");
		} finally {
			setEnviandoCapa(false);
			if (capaInputRef.current) {
				capaInputRef.current.value = "";
			}
		}
	}

	async function inserirImagemNoCorpo(file: File) {
		const el = textareaRef.current;
		if (!el || somentePreview) return;

		setEnviandoImagemCorpo(true);
		try {
			validarArquivoImagem(file);
			const resposta = await adminService.uploadImagemAjuda(file);
			const alt = nomeAltDaImagem(file);
			const markdown = `\n![${alt}](${resposta.url})\n`;
			const novo = inserirNaPosicao(el, markdown);
			form.setValue("descricao", novo, {
				shouldValidate: true,
				shouldDirty: true,
			});
			toast.success("Imagem inserida no Markdown");
		} catch (erro) {
			toast.error(
				erro instanceof Error ? erro.message : "Erro ao enviar imagem",
			);
		} finally {
			setEnviandoImagemCorpo(false);
		}
	}

	async function onImagemCorpoChange(fileList: FileList | null) {
		const file = fileList?.[0];
		if (!file) return;
		try {
			await inserirImagemNoCorpo(file);
		} finally {
			if (imagemInputRef.current) {
				imagemInputRef.current.value = "";
			}
		}
	}

	function onEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
		if (e.ctrlKey || e.metaKey) {
			const key = e.key.toLowerCase();
			if (key === "b") {
				e.preventDefault();
				aplicarFerramenta("bold");
				return;
			}
			if (key === "i") {
				e.preventDefault();
				aplicarFerramenta("italic");
				return;
			}
		}

		if (e.key === "Tab") {
			const el = textareaRef.current;
			if (!el) return;
			e.preventDefault();
			const novo = inserirNaPosicao(el, "  ");
			form.setValue("descricao", novo, {
				shouldValidate: true,
				shouldDirty: true,
			});
		}
	}

	function onEditorPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
		const items = Array.from(e.clipboardData?.items ?? []);
		const itemImagem = items.find((item) => item.type.startsWith("image/"));
		const file = itemImagem?.getAsFile();
		if (!file) return;

		e.preventDefault();
		void inserirImagemNoCorpo(file);
	}

	function onEditorDrop(e: React.DragEvent<HTMLTextAreaElement>) {
		const file = Array.from(e.dataTransfer?.files ?? []).find((f) =>
			f.type.startsWith("image/"),
		);
		if (!file) return;

		e.preventDefault();
		void inserirImagemNoCorpo(file);
	}

	const capaResolvida = capa ? resolverUrlImagemAjuda(capa) : null;

	return (
		<form
			className={cn(
				"mr-auto w-full space-y-6 text-left",
				modo === "editar" ? "max-w-4xl" : "max-w-6xl",
			)}
			onSubmit={form.handleSubmit(onSubmit)}
		>
			<div className="space-y-4">
				{somentePreview ? (
					<div className="rounded-xl border bg-card px-5 py-4">
						{categoria.trim() && (
							<Badge variant="secondary" className="mb-3">
								{categoria.trim()}
							</Badge>
						)}
						<h2 className="text-4xl font-bold tracking-tight">
							{titulo || "Sem título"}
						</h2>
						{subtitulo ? (
							<p className="mt-2 text-xl text-muted-foreground">{subtitulo}</p>
						) : null}
					</div>
				) : (
					<>
						<Input
							aria-label="Título"
							placeholder="Título"
							className="h-auto rounded-xl border bg-card px-5 py-4 text-left text-4xl font-bold tracking-tight shadow-none focus-visible:ring-1"
							{...form.register("titulo")}
						/>
						{form.formState.errors.titulo && (
							<p className="px-1 text-sm text-destructive">
								{form.formState.errors.titulo.message}
							</p>
						)}

						<div className="grid gap-4 md:grid-cols-[1fr_280px]">
							<Input
								aria-label="Subtítulo"
								placeholder="Subtítulo (opcional)"
								className="h-auto rounded-xl border bg-card px-5 py-3 text-left text-base text-muted-foreground shadow-none focus-visible:ring-1"
								{...form.register("subtitulo")}
							/>
							<div>
								<CategoriaComboboxInput
									value={categoria}
									sugestoes={sugestoesCategorias}
									onChange={(valor) =>
										form.setValue("categoria", valor, {
											shouldValidate: true,
											shouldDirty: true,
										})
									}
								/>
								{form.formState.errors.categoria && (
									<p className="mt-1 px-1 text-xs text-destructive">
										{form.formState.errors.categoria.message}
									</p>
								)}
							</div>
						</div>
					</>
				)}
			</div>

			<div className="space-y-3">
				{!somentePreview && (
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={enviandoCapa}
							onClick={() => capaInputRef.current?.click()}
						>
							{enviandoCapa ? (
								<IconLoader2 className="size-4 animate-spin" />
							) : (
								<IconPhoto className="size-4" />
							)}
							{enviandoCapa
								? "Enviando capa..."
								: capa
									? "Trocar capa"
									: "Adicionar capa"}
						</Button>
						<input
							ref={capaInputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp,image/gif"
							className="sr-only"
							onChange={(e) => onCapaChange(e.target.files)}
						/>
						{capa && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() =>
									form.setValue("capa", null, {
										shouldValidate: true,
										shouldDirty: true,
									})
								}
							>
								<IconX className="size-4" />
								Remover capa
							</Button>
						)}
					</div>
				)}
				{capaResolvida && (
					<div className="overflow-hidden rounded-xl border">
						<img
							src={capaResolvida}
							alt="Prévia da capa"
							className="max-h-64 w-full object-cover"
						/>
					</div>
				)}
			</div>

			<div className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-3">
					{mostrarEditor ? (
						<div className="flex flex-wrap items-center gap-2">
							<ToggleGroup type="multiple" variant="outline" spacing={0}>
								<ToggleGroupItem
									value="h1"
									aria-label="Título H1"
									title="Título H1 (#)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("h1");
									}}
								>
									<IconH1 className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="h2"
									aria-label="Subtítulo H2"
									title="Subtítulo H2 (##)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("h2");
									}}
								>
									<IconH2 className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="h3"
									aria-label="Tópico H3"
									title="Tópico H3 (###)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("h3");
									}}
								>
									<IconH3 className="size-4" />
								</ToggleGroupItem>
							</ToggleGroup>

							<ToggleGroup type="multiple" variant="outline" spacing={0}>
								<ToggleGroupItem
									value="bold"
									aria-label="Negrito"
									title="Negrito (Ctrl+B)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("bold");
									}}
								>
									<IconBold className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="italic"
									aria-label="Itálico"
									title="Itálico (Ctrl+I)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("italic");
									}}
								>
									<IconItalic className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="underline"
									aria-label="Sublinhado"
									title="Sublinhado"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("underline");
									}}
								>
									<IconUnderline className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="code"
									aria-label="Código"
									title="Código inline"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("code");
									}}
								>
									<IconCode className="size-4" />
								</ToggleGroupItem>
							</ToggleGroup>

							<ToggleGroup type="multiple" variant="outline" spacing={0}>
								<ToggleGroupItem
									value="list"
									aria-label="Lista com marcadores"
									title="Lista com marcadores"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("list");
									}}
								>
									<IconList className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="olist"
									aria-label="Lista numerada"
									title="Lista numerada"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("olist");
									}}
								>
									<IconListNumbers className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="quote"
									aria-label="Citação"
									title="Citação (>)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("quote");
									}}
								>
									<IconBlockquote className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="hr"
									aria-label="Separador"
									title="Linha divisória (---)"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("hr");
									}}
								>
									<IconSeparatorHorizontal className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="link"
									aria-label="Link"
									title="Inserir link"
									onClick={(e) => {
										e.preventDefault();
										aplicarFerramenta("link");
									}}
								>
									<IconLink className="size-4" />
								</ToggleGroupItem>
								<ToggleGroupItem
									value="image"
									aria-label="Imagem"
									title="Enviar imagem (sem base64)"
									disabled={enviandoImagemCorpo}
									onClick={(e) => {
										e.preventDefault();
										imagemInputRef.current?.click();
									}}
								>
									{enviandoImagemCorpo ? (
										<IconLoader2 className="size-4 animate-spin" />
									) : (
										<IconPhoto className="size-4" />
									)}
								</ToggleGroupItem>
							</ToggleGroup>
						</div>
					) : (
						<span className="text-sm text-muted-foreground">
							Pré-visualização do artigo
						</span>
					)}

					<div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1">
						<Button
							type="button"
							variant={modo === "editar" ? "default" : "ghost"}
							size="sm"
							className="h-7 px-2.5 text-xs"
							onClick={() => setModo("editar")}
						>
							<IconPencil className="size-3.5" />
							Editar
						</Button>
						<Button
							type="button"
							variant={modo === "dividido" ? "default" : "ghost"}
							size="sm"
							className="hidden h-7 px-2.5 text-xs md:inline-flex"
							onClick={() => setModo("dividido")}
						>
							<IconLayoutColumns className="size-3.5" />
							Dividido
						</Button>
						<Button
							type="button"
							variant={modo === "preview" ? "default" : "ghost"}
							size="sm"
							className="h-7 px-2.5 text-xs"
							onClick={() => setModo("preview")}
						>
							<IconEye className="size-3.5" />
							Preview
						</Button>
					</div>

					<input
						ref={imagemInputRef}
						type="file"
						accept="image/jpeg,image/png,image/webp,image/gif"
						className="sr-only"
						onChange={(e) => onImagemCorpoChange(e.target.files)}
					/>
				</div>

				<div
					className={cn(
						"grid gap-4",
						modo === "dividido" && "md:grid-cols-2",
						modo === "preview" &&
							headingsPreview.length > 0 &&
							"lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-6",
					)}
				>
					{mostrarEditor && (
						<div className="space-y-2">
							<Textarea
								aria-label="Conteúdo em Markdown"
								placeholder={
									"Escreva o artigo em Markdown...\n\n# Introdução\nExplique o passo a passo usando **negrito**, listas ou cole uma imagem com Ctrl+V.\n\n## Configuração inicial\n- Passo 1\n- Passo 2"
								}
								className="min-h-[380px] resize-y rounded-xl border bg-card px-5 py-4 text-left font-mono text-sm leading-relaxed shadow-none focus-visible:ring-1"
								{...descricaoRegister}
								onKeyDown={onEditorKeyDown}
								onPaste={onEditorPaste}
								onDrop={onEditorDrop}
								ref={(el) => {
									descricaoRegisterRef(el);
									textareaRef.current = el;
								}}
							/>
							<div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
								<span>
									Use <code>#</code>, <code>##</code>, <code>###</code> para
									gerar as seções do sumário lateral automaticamente.
								</span>
								<span>
									{enviandoImagemCorpo
										? "Enviando imagem..."
										: "Cole (Ctrl+V) ou arraste imagens para inserir em Markdown"}
								</span>
							</div>
							{form.formState.errors.descricao && (
								<p className="px-1 text-sm text-destructive">
									{form.formState.errors.descricao.message}
								</p>
							)}
						</div>
					)}

					{mostrarPreview && (
						<div className="min-h-[380px] rounded-xl border bg-card px-5 py-4 text-left">
							{descricao?.trim() ? (
								<MarkdownContent content={descricao} />
							) : (
								<p className="text-muted-foreground">Nenhum conteúdo ainda.</p>
							)}
						</div>
					)}

					{modo === "preview" && headingsPreview.length > 0 && (
						<aside className="hidden lg:block">
							<div className="sticky top-24 rounded-xl border bg-card p-4">
								<MarkdownToc headings={headingsPreview} />
							</div>
						</aside>
					)}
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-4 border-t pt-6">
				<label className="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={form.watch("publicado") ?? true}
						onChange={(e) => form.setValue("publicado", e.target.checked)}
					/>
					Publicar imediatamente
				</label>

				<div className="flex gap-2">
					<Button type="button" variant="outline" asChild>
						<Link href="/super/cms">Cancelar</Link>
					</Button>
					<Button
						type="submit"
						disabled={salvando || enviandoCapa || enviandoImagemCorpo}
					>
						{salvando ? "Salvando..." : submitLabel}
					</Button>
				</div>
			</div>
		</form>
	);
}
