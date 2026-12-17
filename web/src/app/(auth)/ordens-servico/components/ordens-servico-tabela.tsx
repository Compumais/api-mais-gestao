"use client";

import {
	IconChevronDown,
	IconDotsVertical,
	IconEye,
	IconLayoutColumns,
	IconPencil,
	IconTrash,
} from "@tabler/icons-react";
import {
	flexRender,
	getCoreRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import { TableSkeleton } from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	TABELA_ORDENS_SERVICO,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import { useEmpresa } from "@/hooks/use-empresa";
import {
	coletarTodasAsPaginas,
	gradeDaTabela,
	gradeDeRegistros,
} from "@/lib/exportar-grade";
import {
	type ConfiguracaoOrdemServico,
	ordemServicoService,
	type OrdemServico,
	type TipoOrdemServicoEvento,
} from "@/services/ordem-servico.service";
import { osBloqueadaEdicao, osPodeExcluir } from "@/util/ordem-servico-ui";
import {
	type ConfigFiltroColunaOs,
	criarColunasOrdensServico,
	type FiltrosColunaOsState,
	type MapaNomes,
	visibilidadePadraoColunasOs,
} from "../ordens-servico-colunas";
import type { OrdenacaoColunaOs } from "./cabecalho-coluna-os";
import { OrdemServicoStatusBadge } from "./ordem-servico-status-badge";

type OrdensServicoTabelaProps = {
	ordens: OrdemServico[];
	isLoading: boolean;
	tipos: TipoOrdemServicoEvento[];
	config: ConfiguracaoOrdemServico | null | undefined;
	configPronta?: boolean;
	mapaUsuarios: MapaNomes;
	mapaObjetos: MapaNomes;
	mapaAreas: MapaNomes;
	mapaTiposProblema: MapaNomes;
	comFiltros: boolean;
	page: number;
	totalPages: number;
	totalRegistros: number;
	onPageChange: (page: number) => void;
	onExcluir: (os: OrdemServico) => void;
	filtros: FiltrosColunaOsState;
	ordenarPor: string | null;
	ordem: "asc" | "desc" | null;
	onOrdenarColuna: (colunaId: string, direcao: OrdenacaoColunaOs) => void;
	onFiltrarColuna: (colunaId: string, valor: string) => void;
	configFiltroPorColuna: Record<string, ConfigFiltroColunaOs>;
};

function numeroOpcional(valor: string): number | undefined {
	if (valor.trim() === "") return undefined;
	const n = Number(valor);
	return Number.isFinite(n) ? n : undefined;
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

export function OrdensServicoTabela({
	ordens,
	isLoading,
	tipos,
	config,
	configPronta = true,
	mapaUsuarios,
	mapaObjetos,
	mapaAreas,
	mapaTiposProblema,
	comFiltros,
	page,
	totalPages,
	totalRegistros,
	onPageChange,
	onExcluir,
	filtros,
	ordenarPor,
	ordem,
	onOrdenarColuna,
	onFiltrarColuna,
	configFiltroPorColuna,
}: OrdensServicoTabelaProps) {
	const router = useRouter();
	const { localStorageEmpresa: empresa } = useEmpresa();

	const visibilidadePadrao = useMemo(
		() =>
			visibilidadePadraoColunasOs({
				config,
				camposextras: config?.camposextras,
			}),
		[config],
	);

	const { columnVisibility, onColumnVisibilityChange, isLoadingPreferencias } =
		useColunasTabelaPersistidas(TABELA_ORDENS_SERVICO, visibilidadePadrao, {
			enabled: configPronta,
		});

	const colunas = useMemo(
		() =>
			criarColunasOrdensServico({
				config,
				mapaUsuarios,
				mapaObjetos,
				mapaAreas,
				mapaTiposProblema,
				filtros,
				ordenarPor,
				ordem,
				onOrdenarColuna,
				onFiltrarColuna,
				configFiltroPorColuna,
				renderStatus: (status) => (
					<OrdemServicoStatusBadge status={status} tipos={tipos} />
				),
				renderAcoes: (os) => {
					const podeEditar = !osBloqueadaEdicao(os);
					const podeExcluir = osPodeExcluir(os);

					return (
						<div className="flex justify-end">
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										variant="ghost"
										size="icon"
										className="h-8 w-8"
										aria-label={`Ações da OS ${os.codigo ?? ""}`}
									>
										<IconDotsVertical className="size-4" />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuItem
										onClick={() => router.push(`/ordens-servico/${os.id}`)}
									>
										<IconEye className="size-4" />
										Visualizar
									</DropdownMenuItem>
									{podeEditar && (
										<DropdownMenuItem
											onClick={() => router.push(`/ordens-servico/${os.id}`)}
										>
											<IconPencil className="size-4" />
											Editar
										</DropdownMenuItem>
									)}
									{podeExcluir && (
										<>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												variant="destructive"
												onClick={() => onExcluir(os)}
											>
												<IconTrash className="size-4" />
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
			tipos,
			config,
			mapaUsuarios,
			mapaObjetos,
			mapaAreas,
			mapaTiposProblema,
			filtros,
			ordenarPor,
			ordem,
			onOrdenarColuna,
			onFiltrarColuna,
			configFiltroPorColuna,
			router,
			onExcluir,
		],
	);

	const buscarFiltrados = useCallback(async () => {
		if (!empresa) return [];
		return coletarTodasAsPaginas(async (pageBusca, limitBusca) => {
			const res = await ordemServicoService.listar({
				idempresa: empresa.id,
				page: pageBusca,
				limit: limitBusca,
				dataInicio: filtros.dataInicio || undefined,
				dataFim: filtros.dataFim || undefined,
				idcliente: filtros.idcliente || undefined,
				idultimotecnico: filtros.idultimotecnico || undefined,
				idatendente: filtros.idatendente || undefined,
				idobjeto: filtros.idobjeto || undefined,
				idarea: filtros.idarea || undefined,
				idtipoproblema: filtros.idtipoproblema || undefined,
				status: numeroOpcional(filtros.status),
				codigo: numeroOpcional(filtros.codigo),
				orcamento: numeroOpcional(filtros.orcamento),
				busca: filtros.busca || undefined,
				cnpjcpfcliente: filtros.cnpjcpfcliente || undefined,
				geroufinanceiro: numeroOpcional(filtros.geroufinanceiro),
				faturouparanota: numeroOpcional(filtros.faturouparanota),
				faturouparacupom: numeroOpcional(filtros.faturouparacupom),
				agendamento: filtros.agendamento || undefined,
				previsaoconclusao: filtros.previsaoconclusao || undefined,
				dataultimoevento: filtros.dataultimoevento || undefined,
				problemadescrito: filtros.problemadescrito || undefined,
				laudotecnico: filtros.laudotecnico || undefined,
				observacao: filtros.observacao || undefined,
				descricaotipoultimoevento:
					filtros.descricaotipoultimoevento || undefined,
				descricaoultimoevento: filtros.descricaoultimoevento || undefined,
				placa: filtros.placa || undefined,
				marca: filtros.marca || undefined,
				modelo: filtros.modelo || undefined,
				renavam: filtros.renavam || undefined,
				extra1: filtros.extra1 || undefined,
				extra2: filtros.extra2 || undefined,
				extra3: filtros.extra3 || undefined,
				extra4: filtros.extra4 || undefined,
				extra5: filtros.extra5 || undefined,
				extra6: filtros.extra6 || undefined,
				extra7: filtros.extra7 || undefined,
				extra8: filtros.extra8 || undefined,
				extra9: filtros.extra9 || undefined,
				extra10: filtros.extra10 || undefined,
				extra11: filtros.extra11 || undefined,
				extra12: filtros.extra12 || undefined,
				extra13: filtros.extra13 || undefined,
				extra14: filtros.extra14 || undefined,
				extra15: filtros.extra15 || undefined,
				extra16: filtros.extra16 || undefined,
				ordenarPor: ordenarPor || undefined,
				ordem: ordem || undefined,
			});
			return { registros: res.data, totalPages: res.paginacao.totalPages };
		});
	}, [empresa, filtros, ordenarPor, ordem]);

	const tabela = useReactTable({
		data: ordens,
		columns: colunas,
		state: { columnVisibility },
		onColumnVisibilityChange,
		getCoreRowModel: getCoreRowModel(),
		getRowId: (row) => row.id,
	});

	const colunasVisiveis = tabela.getVisibleLeafColumns();
	const quantidadeColunasVisiveis = colunasVisiveis.length;

	const mostrarSkeleton = isLoading || isLoadingPreferencias;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex justify-end gap-2">
				<BotaoExportarGrade
					nomeArquivo="ordens-servico"
					desabilitado={!empresa}
					obterGrade={async (escopo) =>
						escopo === "visualizada"
							? gradeDaTabela(tabela, "pagina")
							: gradeDeRegistros(tabela, await buscarFiltrados())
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
						{tabela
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
				<div className="rounded-md border">
					<TableSkeleton columns={quantidadeColunasVisiveis || 7} rows={8}>
						{colunasVisiveis.map((coluna) => (
							<TableHead
								key={coluna.id}
								className={coluna.id === "acoes" ? "w-12" : undefined}
							>
								{rotuloColuna(coluna)}
							</TableHead>
						))}
					</TableSkeleton>
				</div>
			) : (
				<>
					<div className="rounded-md border overflow-x-auto">
						<Table>
							<TableHeader>
								{tabela.getHeaderGroups().map((headerGroup) => (
									<TableRow key={headerGroup.id}>
										{headerGroup.headers.map((header) => (
											<TableHead key={header.id}>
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
								{tabela.getRowModel().rows.length > 0 ? (
									tabela.getRowModel().rows.map((row) => (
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
								) : (
									<TableRow>
										<TableCell
											colSpan={quantidadeColunasVisiveis}
											className="h-32 text-center text-muted-foreground"
										>
											{comFiltros
												? "Nenhuma ordem encontrada para os filtros selecionados."
												: "Nenhuma ordem de serviço encontrada."}
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					</div>

					{totalPages > 1 && (
						<div className="flex items-center justify-between gap-2">
							<p className="text-sm text-muted-foreground">
								Página {page} de {totalPages} · {totalRegistros} registro(s)
							</p>
							<div className="flex gap-2">
								<Button
									variant="outline"
									size="sm"
									disabled={page <= 1}
									onClick={() => onPageChange(Math.max(1, page - 1))}
								>
									Anterior
								</Button>
								<Button
									variant="outline"
									size="sm"
									disabled={page >= totalPages}
									onClick={() => onPageChange(page + 1)}
								>
									Próxima
								</Button>
							</div>
						</div>
					)}
				</>
			)}
		</div>
	);
}
