"use client";

import {
	IconChevronDown,
	IconDotsVertical,
	IconLayoutColumns,
	IconPencil,
	IconSearch,
	IconTrash,
	IconX,
} from "@tabler/icons-react";
import {
	flexRender,
	getCoreRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { useCallback, useId, useMemo, useState } from "react";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import type { OrdenacaoColunaTabela } from "@/components/cabecalho-coluna-tabela";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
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
import {
	useContaCorrenteLancamentos,
	useContextoExclusaoMovimentacao,
	useDeletarContaCorrenteLancamento,
} from "@/hooks/use-conta-corrente-lancamento";
import { useEmpresa } from "@/hooks/use-empresa";
import {
	TABELA_MOVIMENTACOES,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import {
	extrairPeriodoFiltro,
	formatDateOnlyDisplay,
	serializarPeriodoFiltro,
} from "@/lib/date";
import {
	coletarTodasAsPaginas,
	gradeDaTabela,
	gradeDeRegistros,
} from "@/lib/exportar-grade";
import type {
	ContaCorrenteLancamento,
	ContextoExclusaoMovimentacao,
} from "@/services/conta-corrente-lancamento.service";
import { contaCorrenteLancamentoService } from "@/services/conta-corrente-lancamento.service";
import {
	COLUNA_PARA_CAMPO_FILTRO_MOVIMENTACAO,
	type ConfigFiltroColunaMovimentacao,
	criarColunasMovimentacoes,
	type FiltrosColunaMovimentacoesState,
	filtrosColunaMovimentacoesVazios,
	SENTIDO_OPCOES_FILTRO,
	visibilidadePadraoColunasMovimentacoes,
} from "../movimentacoes-colunas";
import { MovimentacoesTableSkeleton } from "./movimentacoes-table-skeleton";

interface MovimentacoesTableProps {
	idcontacorrente: string;
	onEdit: (lancamento: ContaCorrenteLancamento) => void;
}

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

function filtrosColunaAtivos(filtros: FiltrosColunaMovimentacoesState) {
	return Object.values(filtros).some((valor) => valor.trim() !== "");
}

type FiltrosBarraMovimentacoes = {
	clienteFornecedor: string;
	dataInicio: string;
	dataFim: string;
	valorMin: string;
	valorMax: string;
};

const filtrosBarraVazios: FiltrosBarraMovimentacoes = {
	clienteFornecedor: "",
	dataInicio: "",
	dataFim: "",
	valorMin: "",
	valorMax: "",
};

function filtrosBarraAtivos(filtros: FiltrosBarraMovimentacoes) {
	return Object.values(filtros).some((valor) => valor.trim() !== "");
}

function formatCurrencyExport(valor: string | null | undefined) {
	const num = Number(valor);
	if (!Number.isFinite(num)) return "";
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(num);
}

function ehEntradaExport(tipo: string | null | undefined) {
	return tipo === "C" || tipo === "E";
}

function ehSaidaExport(tipo: string | null | undefined) {
	return tipo === "D" || tipo === "S";
}

export function MovimentacoesTable({
	idcontacorrente,
	onEdit,
}: MovimentacoesTableProps) {
	const { localStorageEmpresa } = useEmpresa();
	const idPorPagina = useId();
	const idBuscaPessoa = useId();
	const idDataInicio = useId();
	const idDataFim = useId();
	const idValorMin = useId();
	const idValorMax = useId();

	const [pagination, setPagination] = useState({
		pageIndex: 0,
		pageSize: 10,
	});
	const [filtrosColuna, setFiltrosColuna] =
		useState<FiltrosColunaMovimentacoesState>(filtrosColunaMovimentacoesVazios);
	const [rascunhoBarra, setRascunhoBarra] =
		useState<FiltrosBarraMovimentacoes>(filtrosBarraVazios);
	const [filtrosBarra, setFiltrosBarra] =
		useState<FiltrosBarraMovimentacoes>(filtrosBarraVazios);
	const [ordenarPor, setOrdenarPor] = useState<string | null>(null);
	const [ordem, setOrdem] = useState<"asc" | "desc" | null>(null);

	const visibilidadePadrao = useMemo(
		() => visibilidadePadraoColunasMovimentacoes(),
		[],
	);
	const { columnVisibility, onColumnVisibilityChange, isLoadingPreferencias } =
		useColunasTabelaPersistidas(TABELA_MOVIMENTACOES, visibilidadePadrao);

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
		const campo = COLUNA_PARA_CAMPO_FILTRO_MOVIMENTACAO[colunaId];
		if (!campo) return;
		setFiltrosColuna((atual) => ({ ...atual, [campo]: valor }));
		if (campo === "datahora") {
			const periodo = extrairPeriodoFiltro(valor);
			setRascunhoBarra((b) => ({
				...b,
				dataInicio: periodo.inicio,
				dataFim: periodo.fim,
			}));
			setFiltrosBarra((b) => ({
				...b,
				dataInicio: periodo.inicio,
				dataFim: periodo.fim,
			}));
		} else if (campo === "entidadenome") {
			setRascunhoBarra((b) => ({ ...b, clienteFornecedor: valor }));
			setFiltrosBarra((b) => ({ ...b, clienteFornecedor: valor }));
		}
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}, []);

	const aplicarFiltrosBarra = useCallback(() => {
		let inicio = rascunhoBarra.dataInicio.trim();
		let fim = rascunhoBarra.dataFim.trim();
		if (inicio && fim && inicio > fim) {
			[inicio, fim] = [fim, inicio];
		}
		let min = rascunhoBarra.valorMin.trim();
		let max = rascunhoBarra.valorMax.trim();
		const minNum = Number(min.replace(",", "."));
		const maxNum = Number(max.replace(",", "."));
		if (
			min &&
			max &&
			Number.isFinite(minNum) &&
			Number.isFinite(maxNum) &&
			minNum > maxNum
		) {
			[min, max] = [max, min];
		}

		const normalizado: FiltrosBarraMovimentacoes = {
			clienteFornecedor: rascunhoBarra.clienteFornecedor.trim(),
			dataInicio: inicio,
			dataFim: fim,
			valorMin: min,
			valorMax: max,
		};
		setRascunhoBarra(normalizado);
		setFiltrosBarra(normalizado);
		setFiltrosColuna((atual) => ({
			...atual,
			datahora: serializarPeriodoFiltro(inicio, fim),
			entidadenome: normalizado.clienteFornecedor,
		}));
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}, [rascunhoBarra]);

	const limparTodosFiltros = useCallback(() => {
		setRascunhoBarra(filtrosBarraVazios);
		setFiltrosBarra(filtrosBarraVazios);
		setFiltrosColuna(filtrosColunaMovimentacoesVazios);
		setOrdenarPor(null);
		setOrdem(null);
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}, []);

	const configFiltroPorColuna = useMemo((): Record<
		string,
		ConfigFiltroColunaMovimentacao
	> => {
		return {
			datahora: { tipo: "periodo" },
			entidadenome: { tipo: "texto", placeholder: "Cliente / Fornecedor" },
			historico: { tipo: "texto", placeholder: "Histórico" },
			entrada: { tipo: "opcoes", opcoes: SENTIDO_OPCOES_FILTRO },
			saida: { tipo: "nenhum" },
			saldoatual: { tipo: "nenhum" },
			planocontasnome: { tipo: "texto", placeholder: "Plano" },
			documento: { tipo: "texto", placeholder: "Documento" },
		};
	}, []);

	const periodoColuna = extrairPeriodoFiltro(filtrosColuna.datahora);
	const dataInicioEfetiva = filtrosBarra.dataInicio || periodoColuna.inicio;
	const dataFimEfetiva = filtrosBarra.dataFim || periodoColuna.fim;
	const pessoaEfetiva =
		filtrosBarra.clienteFornecedor || filtrosColuna.entidadenome;

	const { data, isLoading } = useContaCorrenteLancamentos({
		idcontacorrente,
		page: pagination.pageIndex + 1,
		limit: pagination.pageSize,
		historico: filtrosColuna.historico || undefined,
		documento: filtrosColuna.documento || undefined,
		planocontasnome: filtrosColuna.planocontasnome || undefined,
		clienteFornecedor: pessoaEfetiva || undefined,
		dataInicio: dataInicioEfetiva || undefined,
		dataFim: dataFimEfetiva || undefined,
		valorMin: filtrosBarra.valorMin || undefined,
		valorMax: filtrosBarra.valorMax || undefined,
		sentido:
			filtrosColuna.sentido === "entrada" || filtrosColuna.sentido === "saida"
				? filtrosColuna.sentido
				: undefined,
		ordenarPor: ordenarPor ?? undefined,
		ordem: ordem ?? undefined,
	});

	const exclusao = useDeletarContaCorrenteLancamento();
	const consultaExclusao = useContextoExclusaoMovimentacao();
	const [confirmacao, setConfirmacao] = useState<{
		id: string;
		contexto: ContextoExclusaoMovimentacao;
	} | null>(null);

	const { mutateAsync: consultarContexto, isPending: consultando } =
		consultaExclusao;
	const handleDelete = useCallback(
		async (id: string) => {
			if (consultando) return;
			try {
				const contexto = await consultarContexto(id);
				setConfirmacao({ id, contexto });
			} catch {}
		},
		[consultarContexto, consultando],
	);
	const formatarDinheiro = (valor: string | null) =>
		new Intl.NumberFormat("pt-BR", {
			style: "currency",
			currency: "BRL",
		}).format(Number(valor ?? 0));
	const columns = useMemo(() => {
		const base = criarColunasMovimentacoes({
			filtros: filtrosColuna,
			ordenarPor,
			ordem,
			onOrdenarColuna,
			onFiltrarColuna,
			configFiltroPorColuna,
			renderAcoes: (lancamento) => (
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
							<DropdownMenuItem onClick={() => onEdit(lancamento)}>
								<IconPencil className="size-4" />
								Editar
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								variant="destructive"
								disabled={consultando || exclusao.isPending}
								onClick={() => handleDelete(lancamento.id)}
							>
								<IconTrash className="size-4" />
								Excluir
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			),
		});
		return base.map((coluna) => {
			if (coluna.id === "entrada") {
				return {
					...coluna,
					accessorFn: (row: ContaCorrenteLancamento) =>
						ehEntradaExport(row.tipo) ? formatCurrencyExport(row.valor) : "",
				};
			}
			if (coluna.id === "saida") {
				return {
					...coluna,
					accessorFn: (row: ContaCorrenteLancamento) =>
						ehSaidaExport(row.tipo) ? formatCurrencyExport(row.valor) : "",
				};
			}
			if (coluna.id === "datahora") {
				return {
					...coluna,
					accessorFn: (row: ContaCorrenteLancamento) =>
						formatDateOnlyDisplay(row.datahora) || "",
				};
			}
			return coluna;
		});
	}, [
		filtrosColuna,
		ordenarPor,
		ordem,
		onOrdenarColuna,
		onFiltrarColuna,
		configFiltroPorColuna,
		onEdit,
		handleDelete,
		consultando,
		exclusao.isPending,
	]);

	const buscarFiltrados = useCallback(async () => {
		const resposta = await coletarTodasAsPaginas(async (page, limit) => {
			const res = await contaCorrenteLancamentoService.listar({
				idcontacorrente,
				page,
				limit,
				...(filtrosColuna.historico
					? { historico: filtrosColuna.historico }
					: {}),
				...(filtrosColuna.documento
					? { documento: filtrosColuna.documento }
					: {}),
				...(filtrosColuna.planocontasnome
					? { planocontasnome: filtrosColuna.planocontasnome }
					: {}),
				...(pessoaEfetiva ? { clienteFornecedor: pessoaEfetiva } : {}),
				...(dataInicioEfetiva ? { dataInicio: dataInicioEfetiva } : {}),
				...(dataFimEfetiva ? { dataFim: dataFimEfetiva } : {}),
				...(filtrosBarra.valorMin ? { valorMin: filtrosBarra.valorMin } : {}),
				...(filtrosBarra.valorMax ? { valorMax: filtrosBarra.valorMax } : {}),
				...(filtrosColuna.sentido === "entrada" ||
				filtrosColuna.sentido === "saida"
					? { sentido: filtrosColuna.sentido }
					: {}),
				...(ordenarPor ? { ordenarPor } : {}),
				...(ordem ? { ordem } : {}),
			});
			return {
				registros: res.data,
				totalPages: res.paginacao.totalPages,
			};
		});
		return resposta;
	}, [
		idcontacorrente,
		filtrosColuna,
		pessoaEfetiva,
		dataInicioEfetiva,
		dataFimEfetiva,
		filtrosBarra.valorMin,
		filtrosBarra.valorMax,
		ordenarPor,
		ordem,
	]);

	const table = useReactTable({
		data: data?.data ?? [],
		columns,
		state: {
			pagination,
			columnVisibility,
		},
		onPaginationChange: setPagination,
		onColumnVisibilityChange,
		getCoreRowModel: getCoreRowModel(),
		getRowId: (row) => row.id,
		manualPagination: true,
		pageCount: data?.paginacao.totalPages ?? 0,
	});

	const colunasVisiveis = table.getVisibleLeafColumns();
	const mostrarSkeleton = isLoading || isLoadingPreferencias;
	const comFiltros =
		filtrosColunaAtivos(filtrosColuna) ||
		filtrosBarraAtivos(filtrosBarra) ||
		!!ordenarPor;

	return (
		<div className="flex flex-col gap-4">
			<AlertDialog
				open={!!confirmacao}
				onOpenChange={(aberto) => {
					if (!aberto && !exclusao.isPending) setConfirmacao(null);
				}}
			>
				<AlertDialogContent className="max-h-[85vh] overflow-y-auto">
					<AlertDialogHeader>
						<AlertDialogTitle>
							{confirmacao?.contexto.operacao === "estornar"
								? "Estornar baixa"
								: "Excluir movimentação"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmacao?.contexto.operacao === "estornar"
								? "A baixa inteira será desfeita, incluindo todas as contas abaixo. O histórico será preservado com movimentações inversas."
								: "A movimentação será excluída e o saldo da conta será recalculado."}
						</AlertDialogDescription>
					</AlertDialogHeader>
					{confirmacao?.contexto.operacao === "estornar" && (
						<div className="space-y-3 text-sm">
							<p>
								<strong>
									{confirmacao.contexto.titulo.tipo === "P"
										? "Conta a pagar"
										: "Conta a receber"}
								</strong>{" "}
								—{" "}
								{confirmacao.contexto.titulo.documento ||
									confirmacao.contexto.titulo.id}
							</p>
							<p>
								Valor que voltará a ficar em aberto{" "}
								<strong>
									{formatarDinheiro(
										confirmacao.contexto.titulo.valorReabertura,
									)}
								</strong>
							</p>
							<ul className="space-y-2">
								{confirmacao.contexto.movimentacoes.map((m) => (
									<li
										key={m.id}
										className="flex justify-between gap-3 border-b pb-2"
									>
										<span>
											{m.conta} ·{" "}
											{["C", "E"].includes(m.tipo ?? "") ? "Entrada" : "Saída"}
										</span>
										<span>{formatarDinheiro(m.valor)}</span>
									</li>
								))}
							</ul>
							<p>Outras baixas do título serão preservadas.</p>
						</div>
					)}
					<AlertDialogFooter>
						<Button
							variant="outline"
							disabled={exclusao.isPending}
							onClick={() => setConfirmacao(null)}
						>
							Cancelar
						</Button>
						<Button
							variant="destructive"
							disabled={exclusao.isPending || !confirmacao}
							onClick={async () => {
								if (!confirmacao || exclusao.isPending) return;
								try {
									await exclusao.mutateAsync({
										id: confirmacao.id,
										operacao: confirmacao.contexto.operacao,
										versao: confirmacao.contexto.versao,
									});
									setConfirmacao(null);
								} catch {
									setConfirmacao(null);
								}
							}}
						>
							{exclusao.isPending
								? "Processando…"
								: confirmacao?.contexto.operacao === "estornar"
									? "Estornar baixa"
									: "Excluir movimentação"}
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
			<div className="rounded-lg border bg-card p-4">
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(200px,1.5fr)_1fr_1fr_1fr_1fr_auto] lg:items-end">
					<div className="space-y-1.5">
						<Label htmlFor={idBuscaPessoa}>Cliente / Fornecedor</Label>
						<Input
							id={idBuscaPessoa}
							type="text"
							placeholder="Buscar por cliente ou fornecedor..."
							value={rascunhoBarra.clienteFornecedor}
							onChange={(e) =>
								setRascunhoBarra((b) => ({
									...b,
									clienteFornecedor: e.target.value,
								}))
							}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									aplicarFiltrosBarra();
								}
							}}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor={idDataInicio}>Data início</Label>
						<Input
							id={idDataInicio}
							type="date"
							value={rascunhoBarra.dataInicio}
							onChange={(e) =>
								setRascunhoBarra((b) => ({ ...b, dataInicio: e.target.value }))
							}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									aplicarFiltrosBarra();
								}
							}}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor={idDataFim}>Data fim</Label>
						<Input
							id={idDataFim}
							type="date"
							value={rascunhoBarra.dataFim}
							onChange={(e) =>
								setRascunhoBarra((b) => ({ ...b, dataFim: e.target.value }))
							}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									aplicarFiltrosBarra();
								}
							}}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor={idValorMin}>Valor mín. (R$)</Label>
						<Input
							id={idValorMin}
							type="number"
							step="0.01"
							min="0"
							placeholder="0,00"
							value={rascunhoBarra.valorMin}
							onChange={(e) =>
								setRascunhoBarra((b) => ({ ...b, valorMin: e.target.value }))
							}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									aplicarFiltrosBarra();
								}
							}}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor={idValorMax}>Valor máx. (R$)</Label>
						<Input
							id={idValorMax}
							type="number"
							step="0.01"
							min="0"
							placeholder="0,00"
							value={rascunhoBarra.valorMax}
							onChange={(e) =>
								setRascunhoBarra((b) => ({ ...b, valorMax: e.target.value }))
							}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									aplicarFiltrosBarra();
								}
							}}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Button type="button" onClick={aplicarFiltrosBarra}>
							<IconSearch className="size-4" />
							Filtrar
						</Button>
						{comFiltros && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={limparTodosFiltros}
							>
								<IconX className="size-4" />
								Limpar
							</Button>
						)}
					</div>
				</div>
			</div>

			<div className="flex items-center justify-end gap-2">
				<BotaoExportarGrade
					nomeArquivo="movimentacoes"
					desabilitado={!localStorageEmpresa}
					obterGrade={async (escopo) =>
						escopo === "visualizada"
							? gradeDaTabela(table, "pagina")
							: gradeDeRegistros(table, await buscarFiltrados())
					}
				/>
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
									onCheckedChange={(value) => column.toggleVisibility(!!value)}
								>
									{rotuloColuna(column)}
								</DropdownMenuCheckboxItem>
							))}
					</DropdownMenuContent>
				</DropdownMenu>
			</div>

			{mostrarSkeleton ? (
				<MovimentacoesTableSkeleton />
			) : (
				<div className="overflow-hidden rounded-lg border bg-card">
					<Table>
						<TableHeader>
							{table.getHeaderGroups().map((headerGroup) => (
								<TableRow key={headerGroup.id}>
									{headerGroup.headers.map((header) => (
										<TableHead
											key={header.id}
											className={
												header.id === "entrada" ||
												header.id === "saida" ||
												header.id === "saldoatual"
													? "text-right"
													: header.id === "acoes"
														? "text-right"
														: undefined
											}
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
							{table.getRowModel().rows.length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={colunasVisiveis.length}
										className="h-24 text-center"
									>
										{comFiltros
											? "Nenhuma movimentação encontrada para os filtros selecionados."
											: "Nenhum resultado encontrado."}
									</TableCell>
								</TableRow>
							) : (
								table.getRowModel().rows.map((row) => (
									<TableRow key={row.id}>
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
								Página {pagination.pageIndex + 1} de {data.paginacao.totalPages}{" "}
								({data.paginacao.total} registros)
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
				</div>
			)}
		</div>
	);
}
