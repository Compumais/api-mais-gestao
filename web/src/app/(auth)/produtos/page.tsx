"use client";

import {
	IconBan,
	IconCalculator,
	IconChartLine,
	IconCheck,
	IconCopy,
	IconDotsVertical,
	IconHistory,
	IconPackage,
	IconPencil,
	IconPlus,
	IconScale,
	IconSearch,
	IconSettings,
	IconTrash,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	flexRender,
	getCoreRowModel,
	type RowSelectionState,
	useReactTable,
} from "@tanstack/react-table";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { AjusteEstoqueDialog } from "@/app/(auth)/produtos/components/ajuste-estoque-dialog";
import { BalizarSaldoDialog } from "@/app/(auth)/produtos/components/balizar-saldo-dialog";
import { AlterarProdutosEmMassaDialog } from "@/app/(auth)/produtos/components/alterar-produtos-em-massa-dialog";
import { GraficosProdutoModal } from "@/app/(auth)/produtos/components/graficos-produto-modal";
import { HistoricoProdutoModal } from "@/app/(auth)/produtos/components/historico-produto-modal";
import { ExportarProdutosDialog } from "@/app/(auth)/produtos/components/exportar-produtos-dialog";
import { ImportarProdutosDialog } from "@/app/(auth)/produtos/components/importar-produtos-dialog";
import { ModalComposicaoPrecoProduto } from "@/app/(auth)/produtos/components/modal-composicao-preco-produto";
import type { OrdenacaoColunaTabela } from "@/components/cabecalho-coluna-tabela";
import { PersonalizarColunasDropdown } from "@/components/personalizar-colunas-dropdown";
import { TableSkeleton } from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useEmpresa } from "@/hooks/use-empresa";
import {
	TABELA_PRODUTOS,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import { baixarArquivo } from "@/lib/baixar-arquivo";
import {
	coletarTodasAsPaginas,
	gradeDaTabela,
	gradeDeRegistros,
} from "@/lib/exportar-grade";
import {
	type FormatoImportacaoProdutos,
	type Produto,
	produtosService,
} from "@/services/produtos.service";
import { PageContainer } from "../components/page-container";
import {
	CLASSE_CABECALHO_ACOES_PRODUTOS,
	CLASSE_CELULA_ACOES_PRODUTOS,
	campoFiltroColunaProduto,
	criarColunasProdutos,
	criarFiltrosColunaProdutosVazios,
	type FiltrosColunaProdutosState,
	hrefEdicaoProduto,
	idsColunasFiltravelProdutos,
	listarDefinicoesColunasProdutos,
	montarConfigFiltroColunasProdutos,
	restaurarVisibilidadePadraoColunasProdutos,
	visibilidadePadraoColunasProdutos,
} from "./produtos-colunas";

function rotuloColuna(column: {
	id: string;
	columnDef: { meta?: unknown; header?: unknown };
}) {
	const meta = column.columnDef.meta as { label?: string } | undefined;
	if (meta?.label) return meta.label;
	if (typeof column.columnDef.header === "string") {
		return column.columnDef.header;
	}
	return column.id;
}

function filtrosColunaAtivos(filtros: FiltrosColunaProdutosState) {
	return Object.values(filtros).some((valor) => valor.trim() !== "");
}

function serializarFiltrosColunaProdutos(
	filtrosColuna: FiltrosColunaProdutosState,
) {
	const ativos = Object.fromEntries(
		Object.entries(filtrosColuna).filter(([, v]) => v.trim() !== ""),
	);
	return Object.keys(ativos).length ? JSON.stringify(ativos) : undefined;
}

function montarParamsFiltroProdutos(params: {
	idempresa: string;
	qAplicado: string;
	filtrosColuna: FiltrosColunaProdutosState;
	ordenarPor: string | null;
	ordem: "asc" | "desc" | null;
	mostrarInativos: boolean;
}) {
	const {
		idempresa,
		qAplicado,
		filtrosColuna,
		ordenarPor,
		ordem,
		mostrarInativos,
	} = params;
	const filtrosSerializados = serializarFiltrosColunaProdutos(filtrosColuna);
	return {
		idempresa,
		tipo: "P" as const,
		...(qAplicado ? { q: qAplicado } : {}),
		...(filtrosSerializados ? { filtrosColuna: filtrosSerializados } : {}),
		...(ordenarPor ? { ordenarPor } : {}),
		...(ordem ? { ordem } : {}),
		...(mostrarInativos ? {} : { inativo: 0 }),
	};
}

export default function ProdutosPage() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const queryClient = useQueryClient();
	const { localStorageEmpresa } = useEmpresa();
	const idPorPagina = useId();
	const idInativos = useId();
	const qAplicado = searchParams.get("q")?.trim() ?? "";
	const [mostrarInativos, setMostrarInativos] = useState(false);
	const [qInput, setQInput] = useState(qAplicado);
	const [pagination, setPagination] = useState({
		pageIndex: 0,
		pageSize: 10,
	});
	const [formatoImportacao, setFormatoImportacao] =
		useState<FormatoImportacaoProdutos | null>(null);
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
	const [dialogAlteracaoAberto, setDialogAlteracaoAberto] = useState(false);
	const [produtoComposicao, setProdutoComposicao] = useState<Produto | null>(
		null,
	);
	const [produtoMovimentos, setProdutoMovimentos] = useState<Produto | null>(
		null,
	);
	const [produtoGraficos, setProdutoGraficos] = useState<Produto | null>(null);
	const [ajusteAberto, setAjusteAberto] = useState(false);
	const [balizarSaldoAberto, setBalizarSaldoAberto] = useState(false);
	const [filtrosColuna, setFiltrosColuna] =
		useState<FiltrosColunaProdutosState>({});
	const [ordenarPor, setOrdenarPor] = useState<string | null>(null);
	const [ordem, setOrdem] = useState<"asc" | "desc" | null>(null);

	const { data: metaColunas = [], isLoading: carregandoMetaColunas } = useQuery(
		{
			queryKey: ["produtos", "meta-colunas-listagem"],
			queryFn: () => produtosService.metaColunasListagem(),
			staleTime: 1000 * 60 * 60,
		},
	);

	useEffect(() => {
		if (!metaColunas.length) return;
		setFiltrosColuna((atual) => {
			const base = criarFiltrosColunaProdutosVazios(
				idsColunasFiltravelProdutos(metaColunas),
			);
			return { ...base, ...atual };
		});
	}, [metaColunas]);

	const visibilidadePadrao = useMemo(
		() =>
			metaColunas.length ? visibilidadePadraoColunasProdutos(metaColunas) : {},
		[metaColunas],
	);
	const { columnVisibility, onColumnVisibilityChange, isLoadingPreferencias } =
		useColunasTabelaPersistidas(TABELA_PRODUTOS, visibilidadePadrao, {
			enabled: metaColunas.length > 0,
		});
	const retornarColunasAoPadrao = useCallback(() => {
		onColumnVisibilityChange((atual) =>
			restaurarVisibilidadePadraoColunasProdutos(atual, visibilidadePadrao),
		);
	}, [onColumnVisibilityChange, visibilidadePadrao]);

	useEffect(() => {
		setQInput(qAplicado);
	}, [qAplicado]);

	const empresaId = localStorageEmpresa?.id;
	// biome-ignore lint/correctness/useExhaustiveDependencies: limpa a seleção ao mudar busca ou empresa
	useEffect(() => {
		setRowSelection({});
	}, [qAplicado, empresaId, filtrosColuna, ordenarPor, ordem, mostrarInativos]);

	const handleBuscar = () => {
		const termo = qInput.trim();
		setPagination((p) => ({ ...p, pageIndex: 0 }));

		const params = new URLSearchParams();
		if (termo) {
			params.set("q", termo);
		}

		const query = params.toString();
		router.replace(query ? `/produtos?${query}` : "/produtos");
	};

	const onOrdenarColuna = useCallback(
		(colunaId: string, direcao: OrdenacaoColunaTabela) => {
			if (!direcao) {
				setOrdenarPor(null);
				setOrdem(null);
			} else {
				setOrdenarPor(colunaId);
				setOrdem(direcao);
			}
			setPagination((p) => ({ ...p, pageIndex: 0 }));
		},
		[],
	);

	const onFiltrarColuna = useCallback((colunaId: string, valor: string) => {
		const campo = campoFiltroColunaProduto(colunaId);
		if (!campo) return;
		setFiltrosColuna((atual) => ({ ...atual, [campo]: valor }));
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}, []);

	const configFiltroPorColuna = useMemo(
		() => montarConfigFiltroColunasProdutos(metaColunas),
		[metaColunas],
	);

	const definicoesColunas = useMemo(
		() => listarDefinicoesColunasProdutos(metaColunas),
		[metaColunas],
	);

	const { data, isLoading } = useQuery({
		queryKey: [
			"produtos",
			localStorageEmpresa?.id,
			qAplicado,
			pagination.pageIndex + 1,
			pagination.pageSize,
			filtrosColuna,
			ordenarPor,
			ordem,
			mostrarInativos,
		],
		queryFn: async () => {
			if (!localStorageEmpresa) {
				throw new Error("Empresa não selecionada");
			}
			return await produtosService.listar({
				...montarParamsFiltroProdutos({
					idempresa: localStorageEmpresa.id,
					qAplicado,
					filtrosColuna,
					ordenarPor,
					ordem,
					mostrarInativos,
				}),
				page: pagination.pageIndex + 1,
				limit: pagination.pageSize,
			});
		},
		enabled: !!localStorageEmpresa,
	});

	const { mutate: deletarProduto } = useMutation({
		mutationFn: async ({
			id,
			idempresa,
		}: {
			id: string;
			idempresa: string;
		}) => {
			return await produtosService.deletar(id, idempresa);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["produtos"] });
			toast.success("Produto excluído com sucesso!");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao excluir produto");
		},
	});

	const { mutate: alterarSituacao } = useMutation({
		mutationFn: async ({
			id,
			inativo,
			idempresa,
		}: {
			id: string;
			inativo: number;
			idempresa: string;
		}) => {
			return await produtosService.inativar(id, inativo, idempresa);
		},
		onSuccess: (_data, variables) => {
			queryClient.invalidateQueries({ queryKey: ["produtos"] });
			toast.success(
				variables.inativo === 1
					? "Produto inativado com sucesso!"
					: "Produto reativado com sucesso!",
			);
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao alterar situação do produto");
		},
	});

	const handleEdit = useCallback(
		(produto: Produto) => {
			router.push(hrefEdicaoProduto(produto.id));
		},
		[router],
	);

	const handleClone = useCallback(
		(produto: Produto) => {
			router.push(`/produtos/novo?clonar=${produto.id}`);
		},
		[router],
	);

	const handleDelete = useCallback(
		(id: string) => {
			if (!localStorageEmpresa) {
				toast.error("Empresa não selecionada");
				return;
			}

			toast.message("Tem certeza que deseja excluir este produto?", {
				position: "top-center",
				duration: 3000,
				action: {
					label: "Excluir",
					onClick: () =>
						deletarProduto({ id, idempresa: localStorageEmpresa.id }),
				},
				description: "Esta ação não pode ser desfeita.",
			});
		},
		[deletarProduto, localStorageEmpresa],
	);

	const handleToggleInativo = useCallback(
		(produto: Produto) => {
			if (!localStorageEmpresa) {
				toast.error("Empresa não selecionada");
				return;
			}

			const novoInativo = produto.inativo === 1 ? 0 : 1;
			const acao = novoInativo === 1 ? "inativar" : "reativar";

			toast.message(`Tem certeza que deseja ${acao} este produto?`, {
				position: "top-center",
				duration: 3000,
				action: {
					label: novoInativo === 1 ? "Inativar" : "Reativar",
					onClick: () =>
						alterarSituacao({
							id: produto.id,
							inativo: novoInativo,
							idempresa: localStorageEmpresa.id,
						}),
				},
			});
		},
		[alterarSituacao, localStorageEmpresa],
	);

	const columns = useMemo(
		() =>
			metaColunas.length
				? criarColunasProdutos({
						metaColunas,
						filtros: filtrosColuna,
						ordenarPor,
						ordem,
						onOrdenarColuna,
						onFiltrarColuna,
						configFiltroPorColuna,
						renderSelectHeader: (table) => (
							<Checkbox
								checked={
									table.getIsAllPageRowsSelected() ||
									(table.getIsSomePageRowsSelected() && "indeterminate")
								}
								onCheckedChange={(value) =>
									table.toggleAllPageRowsSelected(!!value)
								}
								aria-label="Selecionar todos da página"
							/>
						),
						renderSelectCell: (row) => (
							<Checkbox
								checked={row.getIsSelected()}
								onCheckedChange={(value) => row.toggleSelected(!!value)}
								aria-label={`Selecionar produto ${row.original.nome}`}
							/>
						),
						renderAcoes: (produto) => {
							const inativo = produto.inativo === 1;
							return (
								<div className="flex justify-end">
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button
												variant="ghost"
												size="icon"
												className="h-8 w-8"
												aria-label="Abrir menu de ações"
											>
												<IconDotsVertical className="size-4" />
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent align="end">
											<DropdownMenuItem onClick={() => handleEdit(produto)}>
												<IconPencil className="size-4" />
												Editar
											</DropdownMenuItem>
											<DropdownMenuItem onClick={() => handleClone(produto)}>
												<IconCopy className="size-4" />
												Clonar
											</DropdownMenuItem>
											<DropdownMenuItem
												onClick={() => setProdutoMovimentos(produto)}
											>
												<IconHistory className="size-4" />
												Histórico
											</DropdownMenuItem>
											<DropdownMenuItem
												onClick={() => setProdutoGraficos(produto)}
											>
												<IconChartLine className="size-4" />
												Gráficos
											</DropdownMenuItem>
											<DropdownMenuItem
												onClick={() => setProdutoComposicao(produto)}
											>
												<IconCalculator className="size-4" />
												Composição de preço
											</DropdownMenuItem>
											<DropdownMenuItem
												onClick={() => handleToggleInativo(produto)}
											>
												{inativo ? (
													<>
														<IconCheck className="size-4" />
														Reativar
													</>
												) : (
													<>
														<IconBan className="size-4" />
														Inativar
													</>
												)}
											</DropdownMenuItem>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												variant="destructive"
												onClick={() => handleDelete(produto.id)}
											>
												<IconTrash className="size-4" />
												Excluir
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								</div>
							);
						},
					})
				: [],
		[
			metaColunas,
			filtrosColuna,
			ordenarPor,
			ordem,
			onOrdenarColuna,
			onFiltrarColuna,
			configFiltroPorColuna,
			handleEdit,
			handleClone,
			handleDelete,
			handleToggleInativo,
		],
	);

	const table = useReactTable({
		data: data?.data || [],
		columns,
		state: {
			pagination,
			rowSelection,
			columnVisibility,
		},
		onPaginationChange: setPagination,
		onRowSelectionChange: setRowSelection,
		onColumnVisibilityChange,
		getCoreRowModel: getCoreRowModel(),
		getRowId: (row) => row.id,
		enableRowSelection: true,
		manualPagination: true,
		pageCount: data?.paginacao.totalPages ?? 0,
	});

	const colunasVisiveis = table.getVisibleLeafColumns();
	const produtosSelecionados = table
		.getSelectedRowModel()
		.rows.map((row) => row.original);
	const idsSelecionados = Object.keys(rowSelection).filter(
		(id) => rowSelection[id],
	);

	const baixarModeloMutation = useMutation({
		mutationFn: async (formato: FormatoImportacaoProdutos) => {
			const blob = await produtosService.baixarTemplate(formato);
			return { blob, formato };
		},
		onSuccess: ({ blob, formato }) => {
			baixarArquivo(blob, `modelo-produtos.${formato}`);
			toast.success("Modelo baixado com sucesso");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao baixar modelo");
		},
	});

	const buscarFiltrados = useCallback(async () => {
		if (!localStorageEmpresa) return [];
		return coletarTodasAsPaginas(async (page, limit) => {
			const res = await produtosService.listar({
				...montarParamsFiltroProdutos({
					idempresa: localStorageEmpresa.id,
					qAplicado,
					filtrosColuna,
					ordenarPor,
					ordem,
					mostrarInativos,
				}),
				page,
				limit,
			});
			return { registros: res.data, totalPages: res.paginacao.totalPages };
		});
	}, [
		localStorageEmpresa,
		qAplicado,
		filtrosColuna,
		ordenarPor,
		ordem,
		mostrarInativos,
	]);

	const mostrarSkeleton =
		carregandoMetaColunas || isLoading || isLoadingPreferencias;
	const comFiltros =
		!!qAplicado || filtrosColunaAtivos(filtrosColuna) || !!ordenarPor;
	const filtrosExportacao = useMemo(() => {
		if (!localStorageEmpresa) return undefined;
		const { idempresa: _idempresa, ...filtros } = montarParamsFiltroProdutos({
			idempresa: localStorageEmpresa.id,
			qAplicado,
			filtrosColuna,
			ordenarPor,
			ordem,
			mostrarInativos,
		});
		return filtros;
	}, [
		localStorageEmpresa,
		qAplicado,
		filtrosColuna,
		ordenarPor,
		ordem,
		mostrarInativos,
	]);

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex flex-wrap items-center justify-between gap-2 px-4">
					<div className="flex flex-wrap items-center gap-4">
						<h1 className="text-2xl font-bold">Produtos</h1>
						<div className="flex items-center gap-2">
							<Checkbox
								id={idInativos}
								checked={mostrarInativos}
								disabled={!localStorageEmpresa}
								onCheckedChange={(marcado) => {
									setMostrarInativos(marcado === true);
									setPagination((p) => ({ ...p, pageIndex: 0 }));
								}}
							/>
							<Label
								htmlFor={idInativos}
								className="cursor-pointer text-sm font-normal"
							>
								Inativos
							</Label>
						</div>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="outline"
									size="icon"
									aria-label="Ações"
									disabled={!localStorageEmpresa}
								>
									<IconSettings className="size-4" aria-hidden="true" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="min-w-56">
								<DropdownMenuItem
									onClick={() => setFormatoImportacao("csv")}
									disabled={!localStorageEmpresa}
								>
									<FileText className="h-4 w-4" aria-hidden="true" />
									Importar CSV
								</DropdownMenuItem>
								<DropdownMenuItem
									onClick={() => setFormatoImportacao("xlsx")}
									disabled={!localStorageEmpresa}
								>
									<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
									Importar XLSX
								</DropdownMenuItem>
								<DropdownMenuSub>
									<DropdownMenuSubTrigger
										disabled={
											!localStorageEmpresa || baixarModeloMutation.isPending
										}
									>
										<Download className="h-4 w-4" aria-hidden="true" />
										Baixar modelo
									</DropdownMenuSubTrigger>
									<DropdownMenuSubContent>
										<DropdownMenuItem
											onClick={() => baixarModeloMutation.mutate("csv")}
										>
											Modelo CSV
										</DropdownMenuItem>
										<DropdownMenuItem
											onClick={() => baixarModeloMutation.mutate("xlsx")}
										>
											Modelo XLSX
										</DropdownMenuItem>
									</DropdownMenuSubContent>
								</DropdownMenuSub>
								<DropdownMenuSeparator />
								<DropdownMenuItem
									onClick={() => setAjusteAberto(true)}
									disabled={!localStorageEmpresa}
								>
									<IconPackage className="size-4" aria-hidden="true" />
									Ajuste de estoque
									{idsSelecionados.length > 0
										? ` (${idsSelecionados.length})`
										: ""}
								</DropdownMenuItem>
								<DropdownMenuItem
									onClick={() => setBalizarSaldoAberto(true)}
									disabled={!localStorageEmpresa}
								>
									<IconScale className="size-4" aria-hidden="true" />
									Balizar saldo
									{idsSelecionados.length > 0
										? ` (${idsSelecionados.length})`
										: ""}
								</DropdownMenuItem>
								<DropdownMenuItem
									onClick={() => setDialogAlteracaoAberto(true)}
									disabled={
										!localStorageEmpresa || idsSelecionados.length === 0
									}
								>
									<IconPencil className="size-4" aria-hidden="true" />
									Alterar em massa
									{idsSelecionados.length > 0
										? ` (${idsSelecionados.length})`
										: ""}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
						<ExportarProdutosDialog
							desabilitado={!localStorageEmpresa}
							idempresa={localStorageEmpresa?.id ?? ""}
							filtros={filtrosExportacao}
							obterGrade={async (escopo) =>
								escopo === "visualizada"
									? gradeDaTabela(table, "pagina")
									: gradeDeRegistros(table, await buscarFiltrados())
							}
						/>
						<Button
							onClick={() => router.push("/produtos/novo")}
							className="gap-2"
							disabled={!localStorageEmpresa}
						>
							<IconPlus className="size-4" />
							Incluir Novo Produto
						</Button>
					</div>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-2 px-4">
					<div className="flex gap-2">
						<Input
							value={qInput}
							onChange={(event) => setQInput(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									handleBuscar();
								}
							}}
							placeholder="Buscar por nome, código, EAN ou preço..."
							disabled={!localStorageEmpresa}
							className="max-w-md"
						/>
						<Button
							onClick={handleBuscar}
							disabled={!localStorageEmpresa}
							className="gap-2"
						>
							<IconSearch className="size-4" />
							Buscar
						</Button>
					</div>
					{localStorageEmpresa && metaColunas.length > 0 ? (
						<PersonalizarColunasDropdown
							table={table}
							definicoes={definicoesColunas}
							onRetornarPadrao={retornarColunasAoPadrao}
						/>
					) : null}
				</div>
				<div className="rounded-lg border bg-card mx-4">
					{!localStorageEmpresa ? (
						<div className="flex items-center justify-center py-8">
							<p className="text-muted-foreground">
								Selecione uma empresa para visualizar os produtos
							</p>
						</div>
					) : mostrarSkeleton ? (
						<TableSkeleton columns={colunasVisiveis.length || 6} rows={10}>
							{colunasVisiveis.map((coluna) => (
								<TableHead
									key={coluna.id}
									className={
										coluna.id === "acoes"
											? CLASSE_CABECALHO_ACOES_PRODUTOS
											: coluna.id === "select"
												? "w-10"
												: undefined
									}
								>
									{rotuloColuna(coluna)}
								</TableHead>
							))}
						</TableSkeleton>
					) : (
						<>
							<Table>
								<TableHeader>
									{table.getHeaderGroups().map((headerGroup) => (
										<TableRow key={headerGroup.id}>
											{headerGroup.headers.map((header) => (
												<TableHead
													className={
														header.id === "acoes"
															? CLASSE_CABECALHO_ACOES_PRODUTOS
															: ""
													}
													key={header.id}
												>
													{header.isPlaceholder
														? null
														: flexRender(
																header.column.columnDef.header,
																header.getContext(),
															)}
												</TableHead>
											))}
										</TableRow>
									))}
								</TableHeader>
								<TableBody>
									{table.getRowModel().rows?.length ? (
										table.getRowModel().rows.map((row) => (
											<TableRow
												key={row.id}
												className="group"
												data-state={row.getIsSelected() && "selected"}
											>
												{row.getVisibleCells().map((cell) => (
													<TableCell
														key={cell.id}
														className={
															cell.column.id === "acoes"
																? CLASSE_CELULA_ACOES_PRODUTOS
																: undefined
														}
													>
														{flexRender(
															cell.column.columnDef.cell,
															cell.getContext(),
														)}
													</TableCell>
												))}
											</TableRow>
										))
									) : (
										<TableRow>
											<TableCell
												colSpan={colunasVisiveis.length}
												className="h-24 text-center"
											>
												{comFiltros
													? "Nenhum produto encontrado para os filtros selecionados."
													: "Nenhum produto encontrado."}
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
							{data && data.paginacao.total > 0 && (
								<div className="flex flex-col gap-4 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
									<div className="flex items-center gap-2">
										<Label htmlFor={idPorPagina} className="text-sm">
											Itens por página
										</Label>
										<Select
											value={`${pagination.pageSize}`}
											onValueChange={(value) => {
												table.setPageSize(Number(value));
												table.setPageIndex(0);
											}}
										>
											<SelectTrigger id={idPorPagina} className="h-8 w-[72px]">
												<SelectValue placeholder={pagination.pageSize} />
											</SelectTrigger>
											<SelectContent side="top">
												{[10, 20, 30, 50, 100].map((tamanho) => (
													<SelectItem key={tamanho} value={`${tamanho}`}>
														{tamanho}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</div>
									<div className="text-sm text-muted-foreground">
										Página {pagination.pageIndex + 1} de{" "}
										{data.paginacao.totalPages} ({data.paginacao.total}{" "}
										registros)
									</div>
									<div className="flex gap-2">
										<Button
											variant="outline"
											size="sm"
											onClick={() => table.previousPage()}
											disabled={!table.getCanPreviousPage()}
										>
											Anterior
										</Button>
										<Button
											variant="outline"
											size="sm"
											onClick={() => table.nextPage()}
											disabled={!table.getCanNextPage()}
										>
											Próxima
										</Button>
									</div>
								</div>
							)}
						</>
					)}
				</div>
			</div>

			<ImportarProdutosDialog
				formato={formatoImportacao}
				onFechar={() => setFormatoImportacao(null)}
			/>
			<AlterarProdutosEmMassaDialog
				aberto={dialogAlteracaoAberto}
				onAbertoChange={setDialogAlteracaoAberto}
				ids={idsSelecionados}
				onSucesso={() => setRowSelection({})}
			/>
			{produtoComposicao && localStorageEmpresa ? (
				<ModalComposicaoPrecoProduto
					produto={produtoComposicao}
					idempresa={localStorageEmpresa.id}
					aberto={!!produtoComposicao}
					onAbertoChange={(aberto) => {
						if (!aberto) setProdutoComposicao(null);
					}}
				/>
			) : null}
			{localStorageEmpresa ? (
				<>
					<HistoricoProdutoModal
						produto={produtoMovimentos}
						idempresa={localStorageEmpresa.id}
						onFechar={() => setProdutoMovimentos(null)}
					/>
					<GraficosProdutoModal
						produto={produtoGraficos}
						idempresa={localStorageEmpresa.id}
						onFechar={() => setProdutoGraficos(null)}
					/>
					<AjusteEstoqueDialog
						aberto={ajusteAberto}
						onAbertoChange={setAjusteAberto}
						idempresa={localStorageEmpresa.id}
						produtosIniciais={produtosSelecionados}
						onSucesso={() => {
							setRowSelection({});
							void queryClient.invalidateQueries({ queryKey: ["produtos"] });
							void queryClient.invalidateQueries({
								queryKey: ["estoque-movimentos"],
							});
							void queryClient.invalidateQueries({
								queryKey: ["estoque-lotes"],
							});
						}}
					/>
					<BalizarSaldoDialog
						aberto={balizarSaldoAberto}
						onAbertoChange={setBalizarSaldoAberto}
						idempresa={localStorageEmpresa.id}
						idsProdutosSelecionados={idsSelecionados}
						onSucesso={() => {
							setRowSelection({});
							void queryClient.invalidateQueries({ queryKey: ["produtos"] });
							void queryClient.invalidateQueries({
								queryKey: ["saldo-estoque"],
							});
							void queryClient.invalidateQueries({
								queryKey: ["estoque-movimentos"],
							});
						}}
					/>
				</>
			) : null}
		</PageContainer>
	);
}
