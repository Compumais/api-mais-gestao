"use client";

import {
	IconCheck,
	IconChevronDown,
	IconDotsVertical,
	IconEye,
	IconLayoutColumns,
	IconPencil,
	IconPlus,
	IconSearch,
	IconTrash,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	flexRender,
	getCoreRowModel,
	type RowSelectionState,
	useReactTable,
} from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import type { OrdenacaoColunaTabela } from "@/components/cabecalho-coluna-tabela";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import {
	type DadosConfirmacaoBaixa,
	ModalBaixaFinanceiro,
} from "@/components/modal-baixa-financeiro";
import { ModalHistoricoBaixasFinanceiro } from "@/components/modal-historico-baixas-financeiro";
import { TableSkeleton } from "@/components/table-skeleton";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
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
	coletarTodasAsPaginas,
	gradeDaTabela,
	gradeDeRegistros,
} from "@/lib/exportar-grade";
import {
	TABELA_CONTAS_RECEBER,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import { contasCorrentesService } from "@/services/contas-correntes.service";
import { financeiroLancamentoService } from "@/services/financeiro-lancamento.service";
import {
	type Financeiro,
	financeiroService,
	type ListarFinanceirosResponse,
} from "@/services/financeiro.service";
import { tipoCobrancaService } from "@/services/tipo-cobranca.service";
import { tipoDocumentoFinanceiroService } from "@/services/tipo-documento-financeiro.service";
import {
	COLUNA_PARA_CAMPO_FILTRO_FINANCEIRO,
	criarColunasFinanceiro,
	criarConfigFiltroColunasFinanceiro,
	type FiltrosColunaFinanceiroState,
	filtrosColunaFinanceiroVazios,
	montarParamsFiltroFinanceiro,
	filtrosColunaFinanceiroIniciais,
	podeDarBaixa,
	visibilidadePadraoColunasFinanceiro,
} from "../components/financeiro-lista-colunas";
import { FinanceiroListaTotais } from "../components/financeiro-lista-totais";
import { PageContainer } from "../components/page-container";

const QUERY_KEY_CONTAS_RECEBER = ["financeiro", "contas-receber"] as const;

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

function filtrosColunaAtivos(filtros: FiltrosColunaFinanceiroState) {
	return Object.values(filtros).some((valor) => valor.trim() !== "");
}

export default function ContasAReceberPage() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const idPorPagina = useId();
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
	const [pagination, setPagination] = useState({
		pageIndex: 0,
		pageSize: 10,
	});
	const [filtrosColuna, setFiltrosColuna] =
		useState<FiltrosColunaFinanceiroState>(filtrosColunaFinanceiroIniciais);
	const [ordenarPor, setOrdenarPor] = useState<string | null>(null);
	const [ordem, setOrdem] = useState<"asc" | "desc" | null>(null);
	const [buscaInput, setBuscaInput] = useState("");
	const [buscaAplicada, setBuscaAplicada] = useState("");
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [financeiroToDelete, setFinanceiroToDelete] = useState<string | null>(
		null,
	);
	const [baixaDialogOpen, setBaixaDialogOpen] = useState(false);
	const [idsParaBaixa, setIdsParaBaixa] = useState<string[]>([]);
	const [baixando, setBaixando] = useState(false);
	const [historicoBaixasId, setHistoricoBaixasId] = useState<string | null>(
		null,
	);

	const visibilidadePadrao = useMemo(
		() => visibilidadePadraoColunasFinanceiro("receber"),
		[],
	);
	const { columnVisibility, onColumnVisibilityChange, isLoadingPreferencias } =
		useColunasTabelaPersistidas(TABELA_CONTAS_RECEBER, visibilidadePadrao);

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
			setRowSelection({});
		},
		[],
	);

	const onFiltrarColuna = useCallback((colunaId: string, valor: string) => {
		const campo = COLUNA_PARA_CAMPO_FILTRO_FINANCEIRO[colunaId];
		if (!campo) return;
		setFiltrosColuna((atual) => ({ ...atual, [campo]: valor }));
		setPagination((p) => ({ ...p, pageIndex: 0 }));
		setRowSelection({});
	}, []);

	const handleBuscar = useCallback(() => {
		setBuscaAplicada(buscaInput.trim());
		setPagination((p) => ({ ...p, pageIndex: 0 }));
		setRowSelection({});
	}, [buscaInput]);

	const { data: tiposCobranca = [] } = useQuery({
		queryKey: ["tipos-cobranca", empresa?.id, "lista-financeiro"],
		queryFn: async () => {
			if (!empresa) {
				throw new Error("Empresa não selecionada");
			}
			return await tipoCobrancaService.listarTodos({
				idempresa: empresa.id,
			});
		},
		enabled: !!empresa,
	});

	const opcoesTipoCobranca = useMemo(
		() =>
			tiposCobranca.map((tipo) => ({
				value: tipo.id,
				label: tipo.descricao,
			})),
		[tiposCobranca],
	);

	const configFiltroPorColuna = useMemo(
		() => criarConfigFiltroColunasFinanceiro(opcoesTipoCobranca),
		[opcoesTipoCobranca],
	);

	const { data, isLoading } = useQuery({
		queryKey: [
			...QUERY_KEY_CONTAS_RECEBER,
			empresa?.id,
			pagination.pageIndex + 1,
			pagination.pageSize,
			filtrosColuna,
			buscaAplicada,
			ordenarPor,
			ordem,
		],
		queryFn: async () => {
			if (!empresa) {
				throw new Error("Empresa não selecionada");
			}
			return await financeiroService.listar({
				idempresa: empresa.id,
				tipo: "R",
				page: pagination.pageIndex + 1,
				limit: pagination.pageSize,
				...montarParamsFiltroFinanceiro(filtrosColuna),
				...(buscaAplicada ? { q: buscaAplicada } : {}),
				...(ordenarPor ? { ordenarPor } : {}),
				...(ordem ? { ordem } : {}),
			});
		},
		enabled: !!empresa,
	});

	const alterarCobrancaMutation = useMutation({
		mutationFn: async ({
			id,
			idtipocobranca,
		}: {
			id: string;
			idtipocobranca: string | null;
		}) => {
			return await financeiroService.atualizar(id, { idtipocobranca });
		},
		onMutate: async ({ id, idtipocobranca }) => {
			await queryClient.cancelQueries({ queryKey: QUERY_KEY_CONTAS_RECEBER });
			const snapshots = queryClient.getQueriesData<ListarFinanceirosResponse>({
				queryKey: QUERY_KEY_CONTAS_RECEBER,
			});

			queryClient.setQueriesData<ListarFinanceirosResponse>(
				{ queryKey: QUERY_KEY_CONTAS_RECEBER },
				(atual) => {
					if (!atual) return atual;
					return {
						...atual,
						data: atual.data.map((item) =>
							item.id === id ? { ...item, idtipocobranca } : item,
						),
					};
				},
			);

			return { snapshots };
		},
		onError: (error: Error, _vars, context) => {
			for (const [key, data] of context?.snapshots ?? []) {
				queryClient.setQueryData(key, data);
			}
			toast.error(error.message || "Erro ao atualizar tipo de cobrança");
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ["financeiro"] });
		},
	});

	const onAlterarCobranca = useCallback(
		(financeiroId: string, idtipocobranca: string | null) => {
			alterarCobrancaMutation.mutate({ id: financeiroId, idtipocobranca });
		},
		[alterarCobrancaMutation],
	);

	const deleteMutation = useMutation({
		mutationFn: financeiroService.deletar,
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["financeiro"] });
			toast.success("Conta a receber excluída com sucesso!");
			setDeleteDialogOpen(false);
			setFinanceiroToDelete(null);
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao excluir conta a receber");
		},
	});

	const handleEdit = useCallback(
		(financeiro: Financeiro) => {
			router.push(`/contas-receber/${financeiro.id}/editar`);
		},
		[router],
	);

	const handleDelete = useCallback((id: string) => {
		setFinanceiroToDelete(id);
		setDeleteDialogOpen(true);
	}, []);

	const handleConfirmDelete = () => {
		if (financeiroToDelete) {
			deleteMutation.mutate(financeiroToDelete);
		}
	};

	const handleAbrirBaixa = (ids: string[]) => {
		if (ids.length === 0) return;
		setIdsParaBaixa(ids);
		setBaixaDialogOpen(true);
	};

	const handleDarBaixa = useCallback((id: string) => {
		handleAbrirBaixa([id]);
	}, []);

	const { data: contasBaixa } = useQuery({
		queryKey: ["contas-correntes", empresa?.id, "baixa-modal"],
		queryFn: () =>
			contasCorrentesService.listar({
				idempresa: empresa?.id as string,
				page: 1,
				limit: 100,
			}),
		enabled: baixaDialogOpen && !!empresa?.id,
	});

	const { data: meiosBaixa } = useQuery({
		queryKey: ["tipos-documento-financeiro", empresa?.id, "baixa-modal"],
		queryFn: () =>
			tipoDocumentoFinanceiroService.listarTodos({
				idempresa: empresa?.id as string,
				inativo: 0,
			}),
		enabled: baixaDialogOpen && !!empresa?.id,
	});

	const titulosParaBaixa = useMemo(() => {
		const mapa = new Map((data?.data ?? []).map((t) => [t.id, t]));
		return idsParaBaixa
			.map((id) => mapa.get(id))
			.filter((t): t is Financeiro => Boolean(t));
	}, [data?.data, idsParaBaixa]);

	const handleConfirmBaixa = async (dados: DadosConfirmacaoBaixa) => {
		setBaixando(true);
		let ok = 0;
		let falhas = 0;
		const lote = titulosParaBaixa.length > 1;

		for (const titulo of titulosParaBaixa) {
			try {
				const saldo = Number.parseFloat(titulo.saldo || "0") || 0;
				await financeiroLancamentoService.criar({
					idfinanceiro: titulo.id,
					valor: lote ? saldo.toFixed(2) : dados.valor,
					pagamento: dados.dataPagamento,
					baixa: dados.dataBaixa,
					juros: lote ? "0" : dados.juros,
					multa: lote ? "0" : dados.multa,
					desconto: lote ? "0" : dados.desconto,
					historico: dados.historico || undefined,
					evento: Date.now(),
					pagamentos: lote
						? [
								{
									valor: saldo.toFixed(2),
									metodo: dados.meioLote,
									conta: dados.contaLote,
								},
							]
						: dados.pagamentos,
				});
				ok += 1;
			} catch {
				falhas += 1;
			}
		}

		setBaixando(false);
		setBaixaDialogOpen(false);
		setIdsParaBaixa([]);
		setRowSelection({});
		void queryClient.invalidateQueries({ queryKey: ["financeiro"] });
		void queryClient.invalidateQueries({
			queryKey: ["conta-corrente-lancamentos"],
		});

		if (ok > 0) {
			toast.success(
				ok === 1
					? "Baixa realizada com sucesso!"
					: `${ok} baixas realizadas com sucesso!`,
			);
		}
		if (falhas > 0) {
			toast.error(
				falhas === 1
					? "Falha ao dar baixa em 1 documento"
					: `Falha ao dar baixa em ${falhas} documentos`,
			);
		}
	};

	const handleVerDetalhes = useCallback(
		(id: string) => {
			router.push(`/contas-receber/${id}`);
		},
		[router],
	);

	const columns = useMemo(
		() =>
			criarColunasFinanceiro({
				variante: "receber",
				filtros: filtrosColuna,
				ordenarPor,
				ordem,
				opcoesTipoCobranca,
				onOrdenarColuna,
				onFiltrarColuna,
				onAlterarCobranca,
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
						aria-label="Selecionar todos"
					/>
				),
				renderSelectCell: (row) => (
					<Checkbox
						checked={row.getIsSelected()}
						disabled={!row.getCanSelect()}
						onCheckedChange={(value) => row.toggleSelected(!!value)}
						aria-label="Selecionar documento"
					/>
				),
				renderAcoes: (financeiro) => {
					const saldo = Number.parseFloat(financeiro.saldo || "0") || 0;
					const podeExcluir = financeiro.status === "A" && saldo >= Number.parseFloat(financeiro.valor || "0") - 0.009;
					const podeBaixar = podeDarBaixa(financeiro);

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
									<DropdownMenuItem
										onClick={() => handleVerDetalhes(financeiro.id)}
									>
										<IconEye className="size-4 mr-2" />
										Ver detalhes
									</DropdownMenuItem>
									<DropdownMenuItem onClick={() => handleEdit(financeiro)}>
										<IconPencil className="size-4 mr-2" />
										Editar
									</DropdownMenuItem>
									<DropdownMenuItem
										onClick={() => setHistoricoBaixasId(financeiro.id)}
									>
										Ver baixas
									</DropdownMenuItem>
									{podeBaixar && (
										<>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												onClick={() => handleDarBaixa(financeiro.id)}
											>
												<IconCheck className="size-4 mr-2" />
												Dar baixa
											</DropdownMenuItem>
										</>
									)}
									{podeExcluir && (
										<>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												variant="destructive"
												onClick={() => handleDelete(financeiro.id)}
											>
												<IconTrash className="size-4 mr-2" />
												Excluir
											</DropdownMenuItem>
										</>
									)}
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					);
				},
			}),
		[
			filtrosColuna,
			ordenarPor,
			ordem,
			opcoesTipoCobranca,
			onOrdenarColuna,
			onFiltrarColuna,
			onAlterarCobranca,
			configFiltroPorColuna,
			handleEdit,
			handleDelete,
			handleDarBaixa,
			handleVerDetalhes,
		],
	);

	const table = useReactTable({
		data: data?.data || [],
		columns,
		state: {
			pagination,
			columnVisibility,
			rowSelection,
		},
		onPaginationChange: setPagination,
		onColumnVisibilityChange,
		onRowSelectionChange: setRowSelection,
		getCoreRowModel: getCoreRowModel(),
		manualPagination: true,
		pageCount: data?.paginacao.totalPages ?? 0,
		enableRowSelection: (row) => podeDarBaixa(row.original),
		getRowId: (row) => row.id,
	});

	const idsSelecionados = Object.keys(rowSelection).filter(
		(id) => rowSelection[id],
	);
	const colunasVisiveis = table.getVisibleLeafColumns();
	const mostrarSkeleton = isLoading || isLoadingPreferencias;
	const comFiltros = filtrosColunaAtivos(filtrosColuna) || !!ordenarPor || !!buscaAplicada;

	const buscarFiltrados = useCallback(async () => {
		if (!empresa) {
			throw new Error("Empresa não selecionada");
		}
		return coletarTodasAsPaginas(async (page, limit) => {
			const resposta = await financeiroService.listar({
				idempresa: empresa.id,
				tipo: "R",
				page,
				limit,
				...montarParamsFiltroFinanceiro(filtrosColuna),
				...(buscaAplicada ? { q: buscaAplicada } : {}),
				...(ordenarPor ? { ordenarPor } : {}),
				...(ordem ? { ordem } : {}),
			});
			return {
				registros: resposta.data,
				totalPages: resposta.paginacao.totalPages,
			};
		});
	}, [empresa, filtrosColuna, buscaAplicada, ordenarPor, ordem]);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const isInputFocused =
				event.target instanceof HTMLInputElement ||
				event.target instanceof HTMLTextAreaElement ||
				event.target instanceof HTMLSelectElement;

			if (isInputFocused) return;

			if (event.key === "F2") {
				event.preventDefault();
				router.push("/contas-receber/novo");
			}
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [router]);

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex flex-wrap items-center justify-between gap-2 px-4">
					<h1 className="text-2xl font-bold">Contas a Receber</h1>
					<div className="flex flex-wrap items-center gap-2">
						{comFiltros && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => {
									setFiltrosColuna(filtrosColunaFinanceiroVazios);
									setOrdenarPor(null);
									setOrdem(null);
									setPagination((p) => ({ ...p, pageIndex: 0 }));
								}}
							>
								Limpar filtros
							</Button>
						)}
						{idsSelecionados.length > 0 && (
							<Button
								onClick={() => handleAbrirBaixa(idsSelecionados)}
								className="gap-2"
							>
								<IconCheck className="size-4" />
								Dar baixa ({idsSelecionados.length})
							</Button>
						)}
						<BotaoExportarGrade
							nomeArquivo="contas-receber"
							desabilitado={!empresa}
							obterGrade={async (escopo) =>
								escopo === "visualizada"
									? gradeDaTabela(table, "pagina")
									: gradeDeRegistros(table, await buscarFiltrados())
							}
						/>
						<Button
							disabled={!empresa}
							onClick={() => router.push("/contas-receber/novo")}
							className="gap-2"
						>
							<IconPlus className="size-4" />
							Incluir (F2)
						</Button>
					</div>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-2 px-4">
					<div className="flex gap-2">
						<Input
							value={buscaInput}
							onChange={(event) => setBuscaInput(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") handleBuscar();
							}}
							placeholder="Buscar em todas as colunas (documento, nome, observação, valor...)"
							disabled={!empresa}
							className="max-w-md"
						/>
						<Button onClick={handleBuscar} disabled={!empresa} className="gap-2">
							<IconSearch className="size-4" />
							Buscar
						</Button>
					</div>
					{empresa && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="sm">
									<IconLayoutColumns className="size-4" />
									<span className="hidden lg:inline">Personalizar Colunas</span>
									<span className="lg:hidden">Colunas</span>
									<IconChevronDown className="size-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="end"
								className="max-h-72 w-56 overflow-y-auto"
							>
								{table
									.getAllColumns()
									.filter((column) => column.getCanHide())
									.map((column) => (
										<DropdownMenuCheckboxItem
											key={column.id}
											checked={column.getIsVisible()}
											onCheckedChange={(value) =>
												column.toggleVisibility(!!value)
											}
										>
											{rotuloColuna(column)}
										</DropdownMenuCheckboxItem>
									))}
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>

				<div className="rounded-lg border bg-card mx-4">
					{!empresa ? (
						<div className="flex items-center justify-center py-8">
							<p className="text-muted-foreground">
								Selecione uma empresa para visualizar as contas a receber
							</p>
						</div>
					) : mostrarSkeleton ? (
						<TableSkeleton rows={10} columns={colunasVisiveis.length || 11}>
							{colunasVisiveis.map((coluna) => (
								<TableHead key={coluna.id}>{rotuloColuna(coluna)}</TableHead>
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
														header.id === "valor" ||
														header.id === "valorpagorecebido" ||
														header.id === "saldo" ||
														header.id === "saldoSemJurosMulta"
															? "text-right"
															: header.id === "acoes"
																? "text-right"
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
												data-state={row.getIsSelected() && "selected"}
											>
												{row.getVisibleCells().map((cell) => (
													<TableCell key={cell.id}>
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
													? "Nenhuma conta a receber encontrada para os filtros selecionados."
													: "Nenhuma conta a receber encontrada."}
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
							<FinanceiroListaTotais
								variante="receber"
								totalRegistros={data?.paginacao.total ?? 0}
								idsSelecionados={idsSelecionados}
								registrosPagina={data?.data ?? []}
								somaValor={data?.totais?.valor ?? 0}
								somaSaldo={data?.totais?.saldo ?? 0}
							/>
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

			<AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Excluir conta a receber</AlertDialogTitle>
						<AlertDialogDescription>
							Tem certeza que deseja excluir esta conta a receber? Esta ação não
							pode ser desfeita.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleConfirmDelete}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							{deleteMutation.isPending ? "Excluindo..." : "Excluir"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<ModalBaixaFinanceiro
				open={baixaDialogOpen}
				onOpenChange={setBaixaDialogOpen}
				titulos={titulosParaBaixa}
				contas={contasBaixa?.data ?? []}
				meiosPagamento={meiosBaixa ?? []}
				onConfirm={handleConfirmBaixa}
				isPending={baixando}
			/>
			<ModalHistoricoBaixasFinanceiro
				open={!!historicoBaixasId}
				onOpenChange={(open) => {
					if (!open) setHistoricoBaixasId(null);
				}}
				idfinanceiro={historicoBaixasId}
			/>
		</PageContainer>
	);
}
