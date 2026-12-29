"use client";

import {
	IconAlertCircle,
	IconCalculator,
	IconCheck,
	IconDotsVertical,
	IconLink,
	IconLinkOff,
	IconPencil,
	IconPlus,
} from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	getCoreRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PersonalizarColunasDropdown } from "@/components/personalizar-colunas-dropdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSugestoesVinculoProdutoImportacao } from "@/hooks/use-configuracao-nota-entrada";
import {
	TABELA_ITENS_NOTA_ENTRADA,
	useColunasTabelaPersistidas,
} from "@/hooks/use-preferencias-ui-usuario";
import { cn } from "@/lib/utils";
import {
	type BuscarRascunhoImportacaoResponse,
	type DadosImportacaoItem,
	type NotaFiscalItemImportacao,
	notaFiscalService,
} from "@/services/nota-fiscal.service";
import { listarPendenciasCamposImportacao } from "@/util/pendencias-finalizacao-importacao-nf";
import { itemTemSugestaoVinculo } from "@/util/sugestao-vinculo-importacao-nf";
import { CelulaCfopEntradaImportacao } from "./celula-cfop-entrada-importacao";
import { CelulaFatorConversaoImportacao } from "./celula-fator-conversao-importacao";
import { CelulaLocalEstoqueImportacao } from "./celula-local-estoque-importacao";
import { DialogCadastrarEmMassaImportacao } from "./dialog-cadastrar-em-massa-importacao";
import {
	COLUNAS_ITENS_IMPORTACAO,
	colunaItemImportacaoVisivel,
	IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO,
	restaurarVisibilidadePadraoColunasItensImportacao,
	textoColunaExtraItemImportacao,
	visibilidadePadraoColunasItensImportacao,
} from "./grid-itens-importacao-colunas";
import {
	GRID_IMPORTACAO_CABECALHO,
	GRID_IMPORTACAO_CANTO_CABECALHO,
	GRID_IMPORTACAO_CELULA_CABECALHO,
	GRID_IMPORTACAO_CELULA_FIXA,
	GRID_IMPORTACAO_COL_ACOES,
	GRID_IMPORTACAO_COL_CFOP,
	GRID_IMPORTACAO_COL_CHECK,
	GRID_IMPORTACAO_COL_CLASSTRIB,
	GRID_IMPORTACAO_COL_ESTOQUE,
	GRID_IMPORTACAO_COL_FATOR,
	GRID_IMPORTACAO_COL_FORNECEDOR,
	GRID_IMPORTACAO_COL_INDICE,
	GRID_IMPORTACAO_COL_LOCAL,
	GRID_IMPORTACAO_COL_NCM,
	GRID_IMPORTACAO_COL_QTD,
	GRID_IMPORTACAO_COL_STATUS,
	GRID_IMPORTACAO_COL_VALOR,
	GRID_IMPORTACAO_FUNDO_CABECALHO,
	GRID_IMPORTACAO_SCROLL,
	GRID_IMPORTACAO_TABELA,
} from "./grid-itens-importacao-layout";
import { LocalizarProdutoDialog } from "./localizar-produto-dialog";
import { ModalComposicaoPrecoImportacao } from "./modal-composicao-preco-importacao";
import { ModalItemImportacao } from "./modal-item-importacao";

type GridItensImportacaoProps = {
	idempresa: string;
	idRascunho: string;
	itens: NotaFiscalItemImportacao[];
	idgrupoPadrao?: string | null;
};

function statusCor(
	item: NotaFiscalItemImportacao,
	sugestoesHabilitadas: boolean,
): string {
	const dados = item.dadosimportacao;
	if (itemTemSugestaoVinculo(dados, sugestoesHabilitadas)) {
		return "bg-yellow-50 dark:bg-yellow-950/20";
	}
	if (!dados || dados.statusVinculo === "pendente") {
		return "bg-red-50 dark:bg-red-950/20";
	}
	const pendencias = listarPendenciasCamposImportacao([item]);
	if (pendencias.length > 0) {
		return "bg-yellow-50 dark:bg-yellow-950/20";
	}
	if (dados.statusVinculo === "vinculado" || dados.statusVinculo === "novo") {
		return "bg-green-50 dark:bg-green-950/20";
	}
	return "bg-red-50 dark:bg-red-950/20";
}

function statusCorSticky(
	item: NotaFiscalItemImportacao,
	sugestoesHabilitadas: boolean,
): string {
	const dados = item.dadosimportacao;
	if (itemTemSugestaoVinculo(dados, sugestoesHabilitadas)) {
		return "bg-yellow-50 dark:bg-yellow-950 group-hover:bg-yellow-100 dark:group-hover:bg-yellow-900";
	}
	if (!dados || dados.statusVinculo === "pendente") {
		return "bg-red-50 dark:bg-red-950 group-hover:bg-red-100 dark:group-hover:bg-red-900";
	}
	const pendencias = listarPendenciasCamposImportacao([item]);
	if (pendencias.length > 0) {
		return "bg-yellow-50 dark:bg-yellow-950 group-hover:bg-yellow-100 dark:group-hover:bg-yellow-900";
	}
	if (dados.statusVinculo === "vinculado" || dados.statusVinculo === "novo") {
		return "bg-green-50 dark:bg-green-950 group-hover:bg-green-100 dark:group-hover:bg-green-900";
	}
	return "bg-red-50 dark:bg-red-950 group-hover:bg-red-100 dark:group-hover:bg-red-900";
}

function TextoTruncado({
	texto,
	className,
}: {
	texto: string;
	className?: string;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<p className={cn("truncate", className)}>{texto}</p>
			</TooltipTrigger>
			<TooltipContent className="max-w-sm">{texto}</TooltipContent>
		</Tooltip>
	);
}

function statusBadge(
	item: NotaFiscalItemImportacao,
	sugestoesHabilitadas: boolean,
) {
	const dados = item.dadosimportacao;
	if (!dados) return <Badge variant="destructive">Sem dados</Badge>;
	const pendencias = listarPendenciasCamposImportacao([item]);
	const temPendencia = pendencias.length > 0;

	if (dados.statusVinculo === "pendente") {
		return itemTemSugestaoVinculo(dados, sugestoesHabilitadas) ? (
			<Badge
				variant="outline"
				className="border-amber-500 text-amber-700 flex gap-1"
			>
				<IconAlertCircle className="size-3" />
				Sugestão
			</Badge>
		) : (
			<Badge variant="destructive" className="flex gap-1">
				<IconAlertCircle className="size-3" />
				Pendente
			</Badge>
		);
	}
	if (dados.statusVinculo === "vinculado") {
		return temPendencia ? (
			<Badge
				variant="outline"
				className="border-amber-500 text-amber-600 flex gap-1"
			>
				<IconAlertCircle className="size-3" />
				Ajustar Vínculo
			</Badge>
		) : (
			<Badge className="bg-green-600 flex gap-1">
				<IconCheck className="size-3" />
				Vinculado
			</Badge>
		);
	}
	if (dados.statusVinculo === "novo") {
		return temPendencia ? (
			<Badge
				variant="outline"
				className="border-amber-500 text-amber-600 flex gap-1"
			>
				<IconAlertCircle className="size-3" />
				Ajustar Cadastro
			</Badge>
		) : (
			<Badge variant="secondary" className="flex gap-1">
				<IconCheck className="size-3" />
				Novo
			</Badge>
		);
	}
	return <Badge variant="destructive">Pendente</Badge>;
}

function podeDesvincular(dados: DadosImportacaoItem): boolean {
	return Boolean(dados.idproduto) || dados.statusVinculo === "vinculado";
}

function exibirProdutoCadastro(
	dados: DadosImportacaoItem,
	sugestoesHabilitadas: boolean,
) {
	if (dados.produtoEncontrado) {
		return (
			<div className="w-full min-w-0 space-y-0.5">
				<TextoTruncado
					texto={dados.produtoEncontrado.nome}
					className="text-sm font-medium"
				/>
				<div className="flex gap-2 text-xs text-muted-foreground">
					{dados.produtoEncontrado.codigo != null ? (
						<span>Cód. {dados.produtoEncontrado.codigo}</span>
					) : null}
				</div>
				{dados.motivoVinculoTexto ? (
					<TextoTruncado
						texto={dados.motivoVinculoTexto}
						className="text-xs text-muted-foreground"
					/>
				) : null}
			</div>
		);
	}
	if (
		itemTemSugestaoVinculo(dados, sugestoesHabilitadas) &&
		dados.produtoSugerido
	) {
		return (
			<div className="w-full min-w-0 space-y-0.5">
				<TextoTruncado
					texto={`Sugestão: ${dados.produtoSugerido.nome}`}
					className="text-sm font-medium"
				/>
				{dados.produtoSugerido.codigo != null ? (
					<p className="text-xs text-muted-foreground">
						Cód. {dados.produtoSugerido.codigo}
					</p>
				) : null}
				{dados.motivoVinculoTexto ? (
					<TextoTruncado
						texto={dados.motivoVinculoTexto}
						className="text-xs text-amber-700 dark:text-amber-400"
					/>
				) : null}
			</div>
		);
	}
	if (dados.statusVinculo === "novo") {
		return (
			<div className="w-full min-w-0">
				<TextoTruncado
					texto="Cadastrar na finalização"
					className="text-sm font-medium text-amber-700 dark:text-amber-400"
				/>
				{dados.codigoProduto != null ? (
					<p className="text-xs text-muted-foreground">
						Cód. {dados.codigoProduto}
					</p>
				) : null}
			</div>
		);
	}
	return (
		<span className="text-sm italic text-muted-foreground">Não vinculado</span>
	);
}

const formatCurrency = (value: string | null | undefined) => {
	if (!value) return "-";
	const num = parseFloat(value);
	if (Number.isNaN(num)) return value;
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(num);
};

function listarItensPendentesCadastro(
	itens: NotaFiscalItemImportacao[],
): NotaFiscalItemImportacao[] {
	return itens.filter(
		(item) => item.dadosimportacao?.statusVinculo === "pendente",
	);
}

export function GridItensImportacao({
	idempresa,
	idRascunho,
	itens,
	idgrupoPadrao,
}: GridItensImportacaoProps) {
	const queryClient = useQueryClient();
	const visibilidadePadrao = useMemo(
		() => visibilidadePadraoColunasItensImportacao(),
		[],
	);
	const { columnVisibility, onColumnVisibilityChange } =
		useColunasTabelaPersistidas(
			TABELA_ITENS_NOTA_ENTRADA,
			visibilidadePadrao,
		);
	const colunasTabela = useMemo(
		() =>
			COLUNAS_ITENS_IMPORTACAO.map((coluna) => ({
				id: coluna.id,
				header: coluna.label,
				enableHiding: coluna.enableHiding !== false,
			})),
		[],
	);
	const table = useReactTable({
		data: itens,
		columns: colunasTabela,
		state: { columnVisibility },
		onColumnVisibilityChange,
		getCoreRowModel: getCoreRowModel(),
		getRowId: (row) => row.id,
	});
	const visivel = (id: string) =>
		colunaItemImportacaoVisivel(columnVisibility, id);
	const colunasExtrasVisiveis = IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO.filter(
		(id) => visivel(id),
	);
	const [selectedIds, setSelectedIds] = useState<string[]>([]);
	const [itemLocalizar, setItemLocalizar] =
		useState<NotaFiscalItemImportacao | null>(null);
	const [modoVinculo, setModoVinculo] = useState<"unitario" | "massa">(
		"unitario",
	);
	const [isBulkLinking, setIsBulkLinking] = useState(false);
	const [itemModal, setItemModal] = useState<NotaFiscalItemImportacao | null>(
		null,
	);
	const [itemComposicao, setItemComposicao] =
		useState<NotaFiscalItemImportacao | null>(null);
	const [dialogMassaAberto, setDialogMassaAberto] = useState(false);

	const itensPendentes = listarItensPendentesCadastro(itens);
	const sugestoesHabilitadas = useSugestoesVinculoProdutoImportacao(idempresa);

	const { mutate: atualizarItem, isPending } = useMutation({
		mutationFn: (params: {
			idItem: string;
			dados: Parameters<
				typeof notaFiscalService.atualizarItemRascunhoImportacao
			>[2];
		}) =>
			notaFiscalService.atualizarItemRascunhoImportacao(
				idRascunho,
				params.idItem,
				params.dados,
			),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			}),
		onError: (error: Error) => toast.error(error.message),
	});

	const alternarSelecao = (id: string) => {
		setSelectedIds((atual) =>
			atual.includes(id) ? atual.filter((i) => i !== id) : [...atual, id],
		);
	};

	const selecionarTodosPendentes = () =>
		setSelectedIds(itensPendentes.map((i) => i.id));
	const desmarcarTodos = () => setSelectedIds([]);

	const abrirLocalizarUnitario = (item: NotaFiscalItemImportacao) => {
		setModoVinculo("unitario");
		setItemLocalizar(item);
		setIsBulkLinking(false);
	};

	const abrirVinculoMassa = () => {
		setModoVinculo("massa");
		setItemLocalizar(null);
		setIsBulkLinking(true);
	};

	const marcarCadastro = (item: NotaFiscalItemImportacao) => {
		atualizarItem(
			{ idItem: item.id, dados: { idempresa, statusVinculo: "novo" } },
			{
				onSuccess: () =>
					toast.success("Produto marcado para cadastro na finalização"),
			},
		);
	};

	const confirmarSugestao = (item: NotaFiscalItemImportacao) => {
		const idproduto = item.dadosimportacao?.produtoSugerido?.id;
		if (!idproduto) return;
		atualizarItem(
			{
				idItem: item.id,
				dados: { idempresa, statusVinculo: "vinculado", idproduto },
			},
			{
				onSuccess: () => toast.success("Sugestão confirmada"),
			},
		);
	};

	const desvincular = (item: NotaFiscalItemImportacao) => {
		atualizarItem(
			{ idItem: item.id, dados: { idempresa, statusVinculo: "pendente" } },
			{
				onSuccess: () => toast.success("Vínculo removido"),
			},
		);
	};

	const atualizarCfop = (item: NotaFiscalItemImportacao, idcfop: string) => {
		atualizarItem({
			idItem: item.id,
			dados: { idempresa, idcfop: idcfop || undefined },
		});
	};

	const atualizarLocalEstoque = (
		item: NotaFiscalItemImportacao,
		idlocalestoque: string | null,
	) => {
		atualizarItem({
			idItem: item.id,
			dados: { idempresa, idlocalestoque: idlocalestoque || null },
		});
	};

	return (
		<>
			<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					<Checkbox
						id="selecionar-todos-pendentes"
						checked={
							selectedIds.length === itensPendentes.length &&
							itensPendentes.length > 0
						}
						onCheckedChange={(checked) =>
							checked ? selecionarTodosPendentes() : desmarcarTodos()
						}
					/>
					<Label
						htmlFor="selecionar-todos-pendentes"
						className="text-sm text-muted-foreground"
					>
						Selecionar todos os pendentes
					</Label>
				</div>
				<div className="flex items-center gap-2">
					<Button
						type="button"
						variant="outline"
						disabled={selectedIds.length === 0}
						onClick={abrirVinculoMassa}
					>
						<IconLink className="mr-1 size-4" />
						Vincular selecionados ({selectedIds.length})
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={itensPendentes.length === 0}
						onClick={() => setDialogMassaAberto(true)}
					>
						<IconPlus className="mr-1 size-4" />
						Cadastrar pendentes
					</Button>
					<PersonalizarColunasDropdown
						table={table}
						definicoes={COLUNAS_ITENS_IMPORTACAO.map((coluna) => ({
							id: coluna.id,
							label: coluna.label,
							enableHiding: coluna.enableHiding,
						}))}
						onRetornarPadrao={() =>
							onColumnVisibilityChange((atual) =>
								restaurarVisibilidadePadraoColunasItensImportacao(
									atual,
									visibilidadePadrao,
								),
							)
						}
					/>
				</div>
			</div>
			<TooltipProvider>
				<div
					className={GRID_IMPORTACAO_SCROLL}
					data-testid="grid-itens-importacao-scroll"
				>
					<Table className={GRID_IMPORTACAO_TABELA}>
						<TableHeader className={GRID_IMPORTACAO_CABECALHO}>
							<TableRow>
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_CHECK,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									<Checkbox
										id="todos-itens"
										checked={
											selectedIds.length === itens.length && itens.length > 0
										}
										onCheckedChange={(checked) =>
											checked
												? setSelectedIds(itens.map((i) => i.id))
												: desmarcarTodos()
										}
									/>
								</TableHead>
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_INDICE,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									#
								</TableHead>
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_FORNECEDOR,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									Produto (fornecedor)
								</TableHead>
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_ESTOQUE,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									Produto estoque
								</TableHead>
								{visivel("local") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_LOCAL,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Local estoque
									</TableHead>
								) : null}
								{visivel("cfop") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_CFOP,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										CFOP entrada
									</TableHead>
								) : null}
								{visivel("ncm") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_NCM,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										NCM
									</TableHead>
								) : null}
								{visivel("classtrib") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_CLASSTRIB,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										cClassTrib
									</TableHead>
								) : null}
								{visivel("ibs") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_VALOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										IBS
									</TableHead>
								) : null}
								{visivel("cbs") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_VALOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										CBS
									</TableHead>
								) : null}
								{visivel("qtd") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_QTD,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Qtd NF
									</TableHead>
								) : null}
								{visivel("fator") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_FATOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Fator
									</TableHead>
								) : null}
								{visivel("unitario") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_VALOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Unit. estoque
									</TableHead>
								) : null}
								{visivel("total") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_VALOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Total
									</TableHead>
								) : null}
								{colunasExtrasVisiveis.map((id) => {
									const coluna = COLUNAS_ITENS_IMPORTACAO.find(
										(item) => item.id === id,
									);
									return (
										<TableHead
											key={id}
											className={cn(
												GRID_IMPORTACAO_COL_VALOR,
												GRID_IMPORTACAO_CELULA_CABECALHO,
											)}
										>
											{coluna?.label ?? id}
										</TableHead>
									);
								})}
								{visivel("status") ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_STATUS,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Status
									</TableHead>
								) : null}
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_ACOES,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									Ações
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{itens.map((item) => {
								const dados = item.dadosimportacao;
								const fundoSticky = statusCorSticky(
									item,
									sugestoesHabilitadas,
								);
								if (!dados)
									return (
										<TableRow key={item.id} className="group">
											<TableCell
												className={cn(
													GRID_IMPORTACAO_COL_CHECK,
													GRID_IMPORTACAO_CELULA_FIXA,
													"bg-background",
												)}
											/>
											<TableCell
												className={cn(
													GRID_IMPORTACAO_COL_INDICE,
													GRID_IMPORTACAO_CELULA_FIXA,
													"bg-background text-muted-foreground text-xs",
												)}
											>
												{item.contador}
											</TableCell>
											<TableCell
												colSpan={
													COLUNAS_ITENS_IMPORTACAO.filter((coluna) =>
														visivel(coluna.id),
													).length - 2
												}
											>
												<span className="text-destructive text-sm">
													Sem dados de importação
												</span>
											</TableCell>
										</TableRow>
									);

								const pendente = dados.statusVinculo === "pendente";
								const mostrarDesvincular = podeDesvincular(dados);
								const descricaoFornecedor =
									dados.descricaoFornecedor ?? item.descricao ?? "";

								return (
									<TableRow
										key={item.id}
										className={cn(
											"group",
											statusCor(item, sugestoesHabilitadas),
										)}
									>
										<TableCell
											className={cn(
												GRID_IMPORTACAO_COL_CHECK,
												GRID_IMPORTACAO_CELULA_FIXA,
												fundoSticky,
											)}
										>
											<Checkbox
												id={`item-sel-${item.id}`}
												checked={selectedIds.includes(item.id)}
												onCheckedChange={() => alternarSelecao(item.id)}
											/>
										</TableCell>
										<TableCell
											className={cn(
												GRID_IMPORTACAO_COL_INDICE,
												GRID_IMPORTACAO_CELULA_FIXA,
												"text-muted-foreground text-xs",
												fundoSticky,
											)}
										>
											{item.contador}
										</TableCell>
										<TableCell
											className={cn(
												GRID_IMPORTACAO_COL_FORNECEDOR,
												GRID_IMPORTACAO_CELULA_FIXA,
												fundoSticky,
											)}
										>
											<div className="w-full min-w-0 space-y-0.5">
												<TextoTruncado
													texto={descricaoFornecedor}
													className="text-sm font-medium"
												/>
												<div className="flex min-w-0 flex-wrap gap-x-2 text-xs text-muted-foreground">
													{dados.codigoFornecedor ? (
														<span className="truncate">
															Cód. {dados.codigoFornecedor}
														</span>
													) : null}
													{dados.eanXml ? (
														<span className="truncate font-mono">
															EAN {dados.eanXml}
														</span>
													) : null}
												</div>
											</div>
										</TableCell>
										<TableCell
											className={cn(
												GRID_IMPORTACAO_COL_ESTOQUE,
												GRID_IMPORTACAO_CELULA_FIXA,
												fundoSticky,
											)}
										>
											{exibirProdutoCadastro(dados, sugestoesHabilitadas)}
										</TableCell>
										{visivel("local") ? (
											<TableCell className={GRID_IMPORTACAO_COL_LOCAL}>
												<CelulaLocalEstoqueImportacao
													idempresa={idempresa}
													idlocalestoque={
														dados.idlocalestoque ?? item.idlocalestoque
													}
													disabled={isPending}
													onChange={(idlocal) =>
														atualizarLocalEstoque(item, idlocal)
													}
												/>
											</TableCell>
										) : null}
										{visivel("cfop") ? (
											<TableCell className={GRID_IMPORTACAO_COL_CFOP}>
												<CelulaCfopEntradaImportacao
													idempresa={idempresa}
													idcfop={dados.idcfop}
													disabled={isPending}
													tributacao={dados.tributacao}
													onChange={(idcfop) => atualizarCfop(item, idcfop)}
												/>
											</TableCell>
										) : null}
										{visivel("ncm") ? (
											<TableCell className={GRID_IMPORTACAO_COL_NCM}>
												{dados.ncmXml ?? item.ncm ?? "-"}
											</TableCell>
										) : null}
										{visivel("classtrib") ? (
											<TableCell
												className={cn(
													GRID_IMPORTACAO_COL_CLASSTRIB,
													"font-mono text-xs",
												)}
											>
												{dados.tributacao.classtributariaibs ??
													item.classtributariaibs ??
													"-"}
											</TableCell>
										) : null}
										{visivel("ibs") ? (
											<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
												{formatCurrency(
													dados.tributacao.valoribs ?? item.valoribs,
												)}
											</TableCell>
										) : null}
										{visivel("cbs") ? (
											<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
												{formatCurrency(
													dados.tributacao.valorcbs ?? item.valorcbs,
												)}
											</TableCell>
										) : null}
										{visivel("qtd") ? (
											<TableCell className={GRID_IMPORTACAO_COL_QTD}>
												{dados.quantidadeXml ?? item.quantidade}
											</TableCell>
										) : null}
										{visivel("fator") ? (
											<TableCell className={GRID_IMPORTACAO_COL_FATOR}>
												<CelulaFatorConversaoImportacao
													idempresa={idempresa}
													idRascunho={idRascunho}
													idItem={item.id}
													fatorAtual={dados.fatorConversao ?? "1"}
													disabled={isPending}
												/>
											</TableCell>
										) : null}
										{visivel("unitario") ? (
											<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
												<p>
													{formatCurrency(
														dados.precounitarioEstoque ??
															dados.precounitarioXml ??
															item.precounitario,
													)}
												</p>
												{dados.fatorConversao !== "1" ? (
													<p className="text-xs text-muted-foreground">
														NF:{" "}
														{formatCurrency(
															dados.precounitarioXml ?? item.precounitario,
														)}
													</p>
												) : null}
											</TableCell>
										) : null}
										{visivel("total") ? (
											<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
												{formatCurrency(item.total)}
											</TableCell>
										) : null}
										{colunasExtrasVisiveis.map((id) => (
											<TableCell
												key={id}
												className={GRID_IMPORTACAO_COL_VALOR}
											>
												{textoColunaExtraItemImportacao(item, id)}
											</TableCell>
										))}
										{visivel("status") ? (
											<TableCell className={GRID_IMPORTACAO_COL_STATUS}>
												{statusBadge(item, sugestoesHabilitadas)}
											</TableCell>
										) : null}
										<TableCell
											className={cn(
												GRID_IMPORTACAO_COL_ACOES,
												GRID_IMPORTACAO_CELULA_FIXA,
												fundoSticky,
											)}
										>
											<div className="flex items-center justify-end gap-1 whitespace-nowrap">
												{itemTemSugestaoVinculo(
													dados,
													sugestoesHabilitadas,
												) ? (
													<Button
														type="button"
														size="sm"
														variant="outline"
														disabled={isPending}
														onClick={() => confirmarSugestao(item)}
													>
														Confirmar
													</Button>
												) : null}
												<Button
													type="button"
													size="sm"
													variant="outline"
													disabled={isPending}
													onClick={() => abrirLocalizarUnitario(item)}
												>
													<IconLink className="mr-1 size-3.5" />
													{pendente ? "Vincular" : "Trocar vínculo"}
												</Button>
												{!pendente ? (
													<Button
														type="button"
														size="sm"
														variant="outline"
														onClick={() => setItemModal(item)}
													>
														<IconPencil className="mr-1 size-3.5" />
														Editar
													</Button>
												) : null}
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<Button
															type="button"
															variant="ghost"
															size="icon"
															className="size-8 shrink-0"
															disabled={isPending}
														>
															<IconDotsVertical className="size-4" />
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end">
														<DropdownMenuItem
															onClick={() => setItemComposicao(item)}
														>
															<IconCalculator className="mr-2 size-4" />
															Composição de preço
														</DropdownMenuItem>
														{pendente ? (
															<>
																<DropdownMenuItem
																	onClick={() => abrirLocalizarUnitario(item)}
																>
																	<IconLink className="mr-2 size-4" />
																	Localizar produto
																</DropdownMenuItem>
																<DropdownMenuItem
																	onClick={() => marcarCadastro(item)}
																>
																	<IconPlus className="mr-2 size-4" />
																	Cadastrar produto
																</DropdownMenuItem>
																<DropdownMenuSeparator />
																<DropdownMenuItem
																	onClick={() => setItemModal(item)}
																>
																	<IconPencil className="mr-2 size-4" />
																	Editar detalhes
																</DropdownMenuItem>
															</>
														) : (
															<DropdownMenuItem
																onClick={() => abrirLocalizarUnitario(item)}
															>
																<IconLink className="mr-2 size-4" />
																Trocar vínculo
															</DropdownMenuItem>
														)}
														{mostrarDesvincular ? (
															<>
																<DropdownMenuSeparator />
																<DropdownMenuItem
																	variant="destructive"
																	onClick={() => desvincular(item)}
																>
																	<IconLinkOff className="mr-2 size-4" />
																	Desvincular
																</DropdownMenuItem>
															</>
														) : null}
													</DropdownMenuContent>
												</DropdownMenu>
											</div>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</div>
			</TooltipProvider>

			{itemLocalizar || isBulkLinking ? (
				<LocalizarProdutoDialog
					idempresa={idempresa}
					idRascunho={idRascunho}
					modo={modoVinculo}
					item={
						modoVinculo === "unitario"
							? (itemLocalizar ?? undefined)
							: itens.find((item) => item.id === selectedIds[0])
					}
					selectedIds={modoVinculo === "massa" ? selectedIds : []}
					aberto={!!itemLocalizar || isBulkLinking}
					onAbertoChange={(aberto) => {
						if (!aberto) {
							setItemLocalizar(null);
							setIsBulkLinking(false);
						}
					}}
				/>
			) : null}

			{itemComposicao ? (
				<ModalComposicaoPrecoImportacao
					idempresa={idempresa}
					idRascunho={idRascunho}
					item={itemComposicao}
					aberto={!!itemComposicao}
					onAbertoChange={(aberto) => !aberto && setItemComposicao(null)}
				/>
			) : null}

			{itemModal ? (
				<ModalItemImportacao
					idempresa={idempresa}
					idRascunho={idRascunho}
					item={itemModal}
					aberto={!!itemModal}
					sugestoesHabilitadas={sugestoesHabilitadas}
					onAbertoChange={(aberto) => !aberto && setItemModal(null)}
				/>
			) : null}

			<DialogCadastrarEmMassaImportacao
				idempresa={idempresa}
				idRascunho={idRascunho}
				itensPendentes={itensPendentes}
				idgrupoPadrao={idgrupoPadrao}
				aberto={dialogMassaAberto}
				onAbertoChange={setDialogMassaAberto}
			/>
		</>
	);
}

export function contarPendenciasItens(
	itens: BuscarRascunhoImportacaoResponse["itens"],
): string[] {
	const pendencias: string[] = [];
	for (const item of itens) {
		const dados = item.dadosimportacao;
		if (!dados) {
			pendencias.push(`Item ${item.contador}: sem dados de importação`);
			continue;
		}
		if (dados.statusVinculo === "pendente") {
			pendencias.push(
				`Item ${item.contador}: ${dados.descricaoFornecedor} — produto pendente`,
			);
		}
		if (dados.confiancaVinculo === "baixa" && dados.vinculoRevisado !== true) {
			pendencias.push(
				`Item ${item.contador}: ${dados.descricaoFornecedor} — sugestão de baixa confiança não revisada`,
			);
		}
	}
	return pendencias;
}
