"use client";

import {
	IconChevronDown,
	IconLayoutColumns,
	IconSearch,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	flexRender,
	getCoreRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import type { OrdenacaoColunaTabela } from "@/components/cabecalho-coluna-tabela";
import { TableSkeleton } from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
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
import { obterLabelStatus } from "@/constants/nfe-status";
import { useEmpresa } from "@/hooks/use-empresa";
import {
	coletarTodasAsPaginas,
	gradeDaTabela,
	gradeDeRegistros,
} from "@/lib/exportar-grade";
import { useNfeConfiguracao } from "@/hooks/use-nfe-configuracao";
import {
	TABELA_NOTA_FISCAL_PRODUTO,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import {
	cancelarNfe,
	consultarSituacaoNfe,
	inutilizarNfe,
	listarNfesEmitidas,
	listarRascunhosEmissaoNfe,
	type NotaFiscalEmitida,
	type ResultadoConsultaSituacaoNfe,
} from "@/services/nfe-emissao.service";
import { PageContainer } from "../components/page-container";
import { BotaoAlterarNumeracao } from "../configuracoes/components/dialog-alterar-numeracao";
import { AvisoAmbienteNfe } from "./components/aviso-ambiente-nfe";
import { ModalEventoNfe } from "./components/modal-evento-nfe";
import {
	COLUNA_PARA_CAMPO_FILTRO_NF_PRODUTO,
	type ConfigFiltroColunaNotaFiscalProduto,
	criarColunasNotaFiscalProduto,
	type FiltrosColunaNotaFiscalProdutoState,
	filtrosColunaNotaFiscalProdutoVazios,
	NFE_STATUS_OPCOES_FILTRO,
	visibilidadePadraoColunasNotaFiscalProduto,
} from "./nota-fiscal-venda-colunas";

const formatCurrency = (value: string | null | undefined) => {
	if (!value) return "R$ 0,00";
	const num = parseFloat(value);
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(num);
};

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

function filtrosColunaAtivos(filtros: FiltrosColunaNotaFiscalProdutoState) {
	return Object.values(filtros).some((valor) => valor.trim() !== "");
}

export default function NotaFiscalVendaPage() {
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { nfeConfiguracao } = useNfeConfiguracao(empresa?.id);
	const queryClient = useQueryClient();
	const idPorPagina = useId();
	const [consultandoId, setConsultandoId] = useState<string | null>(null);
	const [eventoModal, setEventoModal] = useState<{
		tipo: "cancelar" | "cancelar-extemporaneo" | "inutilizar";
		nota: NotaFiscalEmitida;
	} | null>(null);
	const [pagination, setPagination] = useState({
		pageIndex: 0,
		pageSize: 20,
	});
	const [qInput, setQInput] = useState("");
	const [qAplicado, setQAplicado] = useState("");
	const [filtrosColuna, setFiltrosColuna] =
		useState<FiltrosColunaNotaFiscalProdutoState>(
			filtrosColunaNotaFiscalProdutoVazios,
		);
	const [ordenarPor, setOrdenarPor] = useState<string | null>(null);
	const [ordem, setOrdem] = useState<"asc" | "desc" | null>(null);

	const handleBuscar = () => {
		const termo = qInput.trim();
		setQAplicado(termo);
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	};

	const visibilidadePadrao = useMemo(
		() => visibilidadePadraoColunasNotaFiscalProduto(),
		[],
	);
	const { columnVisibility, onColumnVisibilityChange, isLoadingPreferencias } =
		useColunasTabelaPersistidas(TABELA_NOTA_FISCAL_PRODUTO, visibilidadePadrao);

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
		const campo = COLUNA_PARA_CAMPO_FILTRO_NF_PRODUTO[colunaId];
		if (!campo) return;
		setFiltrosColuna((atual) => ({ ...atual, [campo]: valor }));
		setPagination((p) => ({ ...p, pageIndex: 0 }));
	}, []);

	const configFiltroPorColuna = useMemo((): Record<
		string,
		ConfigFiltroColunaNotaFiscalProduto
	> => {
		return {
			numeronotafiscal: { tipo: "texto", placeholder: "Número" },
			razaosocial: { tipo: "texto", placeholder: "Destinatário" },
			dataEmissao: { tipo: "data" },
			valortotalnota: { tipo: "nenhum" },
			tipoambientenfe: { tipo: "nenhum" },
			status: { tipo: "opcoes", opcoes: NFE_STATUS_OPCOES_FILTRO },
			chavenfe: { tipo: "texto", placeholder: "Chave" },
		};
	}, []);

	const { data, isLoading } = useQuery({
		queryKey: [
			"nfe-emitidas",
			empresa?.id,
			qAplicado,
			pagination.pageIndex + 1,
			pagination.pageSize,
			filtrosColuna,
			ordenarPor,
			ordem,
		],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return listarNfesEmitidas({
				idempresa: empresa.id,
				page: pagination.pageIndex + 1,
				limit: pagination.pageSize,
				...(qAplicado ? { q: qAplicado } : {}),
				...(filtrosColuna.numero ? { numero: filtrosColuna.numero } : {}),
				...(filtrosColuna.razaosocial
					? { razaosocial: filtrosColuna.razaosocial }
					: {}),
				...(filtrosColuna.emissao
					? {
							dataInicio: filtrosColuna.emissao,
							dataFim: filtrosColuna.emissao,
						}
					: {}),
				...(filtrosColuna.status
					? { status: Number(filtrosColuna.status) }
					: {}),
				...(filtrosColuna.chavenfe ? { chavenfe: filtrosColuna.chavenfe } : {}),
				...(ordenarPor ? { ordenarPor } : {}),
				...(ordem ? { ordem } : {}),
			});
		},
		enabled: !!empresa,
	});

	const { data: rascunhos } = useQuery({
		queryKey: ["rascunhos-emissao-nfe", empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return listarRascunhosEmissaoNfe({
				idempresa: empresa.id,
				limit: 5,
			});
		},
		enabled: !!empresa,
	});

	const descreverConsulta = (resultado: ResultadoConsultaSituacaoNfe) =>
		[resultado.xMotivo, ...(resultado.avisos ?? [])]
			.filter(Boolean)
			.join("\n") || undefined;

	const { mutate: consultarSituacao } = useMutation({
		mutationFn: (id: string) => consultarSituacaoNfe(id),
		onSuccess: (resultado) => {
			void queryClient.invalidateQueries({ queryKey: ["nfe-emitidas"] });
			void queryClient.invalidateQueries({ queryKey: ["nfe-detalhe"] });
			if (resultado.alterouStatus) {
				toast.success(
					`Situação atualizada: ${obterLabelStatus(resultado.status)}`,
					{ description: descreverConsulta(resultado) },
				);
				return;
			}
			toast.success(
				resultado.situacao === "autorizada"
					? "A SEFAZ confirma a NF-e autorizada"
					: "A consulta não alterou o status da NF-e",
				{ description: descreverConsulta(resultado) },
			);
		},
		onError: (erro) => {
			toast.error("Não foi possível consultar a situação da NF-e", {
				description: erro instanceof Error ? erro.message : "Erro desconhecido",
			});
		},
		onSettled: () => setConsultandoId(null),
	});

	const { mutate: executarEvento, isPending: processandoEvento } = useMutation({
		mutationFn: async ({
			tipo,
			nota,
			justificativa,
		}: {
			tipo: "cancelar" | "cancelar-extemporaneo" | "inutilizar";
			nota: NotaFiscalEmitida;
			justificativa: string;
		}) => {
			if (tipo === "cancelar" || tipo === "cancelar-extemporaneo") {
				return cancelarNfe(
					nota.id,
					justificativa,
					tipo === "cancelar-extemporaneo",
				);
			}
			return inutilizarNfe(nota.id, justificativa);
		},
		onSuccess: (resultado, variaveis) => {
			void queryClient.invalidateQueries({ queryKey: ["nfe-emitidas"] });
			setEventoModal(null);
			toast.success(
				variaveis.tipo === "inutilizar"
					? "Numeração inutilizada com sucesso"
					: variaveis.tipo === "cancelar-extemporaneo"
						? "SEFAZ aceitou o cancelamento"
						: "NF-e cancelada com sucesso",
				{ description: resultado.xMotivo ?? undefined },
			);
		},
		onError: (erro, variaveis) => {
			toast.error(
				variaveis.tipo === "inutilizar"
					? "Não foi possível inutilizar a numeração"
					: variaveis.tipo === "cancelar-extemporaneo"
						? "A SEFAZ não aceitou o cancelamento. A NF-e continua autorizada"
						: "Não foi possível cancelar a NF-e",
				{
					description:
						erro instanceof Error ? erro.message : "Erro desconhecido",
				},
			);
		},
	});

	const columns = useMemo(
		() =>
			criarColunasNotaFiscalProduto({
				filtros: filtrosColuna,
				ordenarPor,
				ordem,
				onOrdenarColuna,
				onFiltrarColuna,
				configFiltroPorColuna,
				onCancelar: (nota) => setEventoModal({ tipo: "cancelar", nota }),
				onEfetivarCancelamento: (nota) =>
					setEventoModal({ tipo: "cancelar-extemporaneo", nota }),
				onInutilizar: (nota) => setEventoModal({ tipo: "inutilizar", nota }),
				consultandoId,
				onConsultarSituacao: (nota) => {
					setConsultandoId(nota.id);
					consultarSituacao(nota.id);
				},
			}),
		[
			filtrosColuna,
			ordenarPor,
			ordem,
			onOrdenarColuna,
			onFiltrarColuna,
			configFiltroPorColuna,
			consultandoId,
			consultarSituacao,
		],
	);

	const buscarFiltrados = useCallback(async () => {
		if (!empresa) return [];
		return coletarTodasAsPaginas(async (page, limit) => {
			const res = await listarNfesEmitidas({
				idempresa: empresa.id,
				page,
				limit,
				...(qAplicado ? { q: qAplicado } : {}),
				...(filtrosColuna.numero ? { numero: filtrosColuna.numero } : {}),
				...(filtrosColuna.razaosocial
					? { razaosocial: filtrosColuna.razaosocial }
					: {}),
				...(filtrosColuna.emissao
					? {
							dataInicio: filtrosColuna.emissao,
							dataFim: filtrosColuna.emissao,
						}
					: {}),
				...(filtrosColuna.status
					? { status: Number(filtrosColuna.status) }
					: {}),
				...(filtrosColuna.chavenfe ? { chavenfe: filtrosColuna.chavenfe } : {}),
				...(ordenarPor ? { ordenarPor } : {}),
				...(ordem ? { ordem } : {}),
			});
			return { registros: res.data, totalPages: res.paginacao.totalPages };
		});
	}, [empresa, qAplicado, filtrosColuna, ordenarPor, ordem]);

	const table = useReactTable({
		data: data?.data ?? [],
		columns,
		state: { pagination, columnVisibility },
		onPaginationChange: setPagination,
		onColumnVisibilityChange,
		getCoreRowModel: getCoreRowModel(),
		manualPagination: true,
		pageCount: data?.paginacao?.totalPages ?? 0,
	});

	const colunasVisiveis = table.getVisibleLeafColumns();
	const mostrarSkeleton = isLoading || isLoadingPreferencias;
	const comFiltros =
		!!qAplicado || filtrosColunaAtivos(filtrosColuna) || !!ordenarPor;

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex items-center justify-between px-4">
					<h1 className="text-2xl font-bold">Notas Fiscais de Venda (NF-e)</h1>
					{empresa && (
						<div className="flex flex-wrap items-center gap-2">
							<BotaoExportarGrade
								nomeArquivo="nota-fiscal-venda"
								desabilitado={!empresa}
								obterGrade={async (escopo) =>
									escopo === "visualizada"
										? gradeDaTabela(table, "pagina")
										: gradeDeRegistros(table, await buscarFiltrados())
								}
							/>
							<BotaoAlterarNumeracao idempresa={empresa.id} abaInicial="nfe" />
							<Link href="/nota-fiscal-venda/nova">
								<Button className="gap-2">
									<Plus className="h-4 w-4" />
									Emitir NF-e
								</Button>
							</Link>
						</div>
					)}
				</div>

				<div className="flex flex-wrap items-center justify-between gap-2 px-4">
					<div className="flex flex-1 gap-2 max-w-md">
						<Input
							value={qInput}
							onChange={(event) => {
								const valor = event.target.value;
								setQInput(valor);
								if (valor.trim() === "" && qAplicado !== "") {
									setQAplicado("");
									setPagination((p) => ({ ...p, pageIndex: 0 }));
								}
							}}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									handleBuscar();
								}
							}}
							placeholder="Filtrar em todos os campos (nº, destinatário, chave, valor...)"
							disabled={!empresa}
							className="max-w-md"
						/>
						<Button
							onClick={handleBuscar}
							disabled={!empresa}
							className="gap-2"
						>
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

				<AvisoAmbienteNfe
					ambiente={nfeConfiguracao?.ambiente}
					className="px-4"
				/>

				{rascunhos && rascunhos.data.length > 0 ? (
					<section className="mx-4 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
						<h2 className="font-semibold mb-2">Rascunhos pendentes</h2>
						<ul className="flex flex-col gap-2">
							{rascunhos.data.map((rascunho) => (
								<li key={rascunho.id}>
									<Link
										href={`/nota-fiscal-venda/nova?rascunho=${rascunho.id}`}
										className="text-sm underline-offset-4 hover:underline"
									>
										{rascunho.razaosocial ?? "Destinatário não informado"} (
										{formatCurrency(rascunho.valortotalnota)})
									</Link>
								</li>
							))}
						</ul>
					</section>
				) : null}

				<div className="rounded-lg border bg-card mx-4">
					{!empresa ? (
						<div className="flex items-center justify-center py-8">
							<p className="text-muted-foreground">
								Selecione uma empresa para visualizar as notas fiscais
							</p>
						</div>
					) : mostrarSkeleton ? (
						<TableSkeleton rows={10} columns={colunasVisiveis.length || 7}>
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
									{table.getRowModel().rows?.length ? (
										table.getRowModel().rows.map((row) => (
											<TableRow
												key={row.id}
												className="cursor-pointer hover:bg-muted/50"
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
												className="h-24 text-center text-muted-foreground"
											>
												{comFiltros ? (
													"Nenhuma NF-e encontrada para os filtros selecionados."
												) : (
													<>
														Nenhuma NF-e emitida.{" "}
														<Link
															href="/nota-fiscal-venda/nova"
															className="text-primary underline"
														>
															Emitir agora
														</Link>
													</>
												)}
											</TableCell>
										</TableRow>
									)}
								</TableBody>
							</Table>
							{data && (data.paginacao?.total ?? 0) > 0 && (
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
										{data.paginacao?.totalPages} ({data.paginacao?.total}{" "}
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

			<ModalEventoNfe
				open={eventoModal !== null}
				onClose={() => setEventoModal(null)}
				onConfirmar={(justificativa) => {
					if (!eventoModal) return;
					executarEvento({
						tipo: eventoModal.tipo,
						nota: eventoModal.nota,
						justificativa,
					});
				}}
				carregando={processandoEvento}
				titulo={
					eventoModal?.tipo === "cancelar-extemporaneo"
						? `Efetivar cancelamento ${eventoModal.nota.serie}-${eventoModal.nota.numeronotafiscal}`
						: eventoModal?.tipo === "cancelar"
							? `Cancelar NF-e ${eventoModal.nota.serie}-${eventoModal.nota.numeronotafiscal}`
							: `Inutilizar ${eventoModal?.nota.serie}-${eventoModal?.nota.numeronotafiscal}`
				}
				descricao={
					eventoModal?.tipo === "cancelar-extemporaneo"
						? "A NF-e continua autorizada até a SEFAZ aceitar o evento. Envie somente se o fisco já aprovou o pedido e liberou um novo prazo. Se o prazo não estiver aberto, a SEFAZ recusa e o status local não muda."
						: eventoModal?.tipo === "cancelar"
							? "Cancelamento permitido em até 24 horas após a autorização. Justificativa mínima de 15 caracteres."
							: "Inutilização para NF-e não autorizada (pendente ou rejeitada). Justificativa mínima de 15 caracteres."
				}
				rotuloConfirmar={
					eventoModal?.tipo === "cancelar-extemporaneo"
						? "Enviar cancelamento à SEFAZ"
						: eventoModal?.tipo === "cancelar"
							? "Confirmar cancelamento"
							: "Confirmar inutilização"
				}
			/>
		</PageContainer>
	);
}
