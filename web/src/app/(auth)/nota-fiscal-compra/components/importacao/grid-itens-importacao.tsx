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
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PersonalizarColunasDropdown } from "@/components/personalizar-colunas-dropdown";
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
	type DadosImportacaoItem,
	type NotaFiscalItemImportacao,
	notaFiscalService,
} from "@/services/nota-fiscal.service";
import { contarPendenciasItens } from "@/util/contar-pendencias-vinculo-importacao-nf";
import { separarCstCsosn } from "@/util/cst-csosn-conferencia-nf";
import { listarPendenciasCamposImportacao } from "@/util/pendencias-finalizacao-importacao-nf";
import {
	CLASSES_LINHA_CONFERENCIA,
	CLASSES_LINHA_CONFERENCIA_STICKY,
	contarStatusConferencia,
	statusConferenciaItem,
} from "@/util/status-conferencia-importacao-nf";
import { itemTemSugestaoVinculo } from "@/util/sugestao-vinculo-importacao-nf";
import { CelulaCfopEntradaImportacao } from "./celula-cfop-entrada-importacao";
import { CelulaFatorConversaoImportacao } from "./celula-fator-conversao-importacao";
import { CelulaFatorInlineConferencia } from "./celula-fator-inline-conferencia";
import { CelulaLocalEstoqueImportacao } from "./celula-local-estoque-importacao";
import { DialogCadastrarEmMassaImportacao } from "./dialog-cadastrar-em-massa-importacao";
import { DialogSimularFatorConversao } from "./dialog-simular-fator-conversao";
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
	GRID_IMPORTACAO_SCROLL_CONFERENCIA,
	GRID_IMPORTACAO_TABELA,
} from "./grid-itens-importacao-layout";
import { LegendaStatusConferencia } from "./legenda-status-conferencia";
import { LocalizarProdutoDialog } from "./localizar-produto-dialog";
import { ModalComposicaoPrecoImportacao } from "./modal-composicao-preco-importacao";
import { ModalItemImportacao } from "./modal-item-importacao";

type GridItensImportacaoProps = {
	idempresa: string;
	idRascunho: string;
	itens: NotaFiscalItemImportacao[];
	idgrupoPadrao?: string | null;
	modoConferencia?: boolean;
	modoNotaAlternativa?: boolean;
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
	modoConferencia = false,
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
		dados.produtoSugerido &&
		(modoConferencia || itemTemSugestaoVinculo(dados, sugestoesHabilitadas))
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
	modoConferencia = false,
	modoNotaAlternativa = false,
}: GridItensImportacaoProps) {
	const gradeEnxuta = modoConferencia || modoNotaAlternativa;
	const queryClient = useQueryClient();
	const visibilidadePadrao = useMemo(
		() => visibilidadePadraoColunasItensImportacao(),
		[],
	);
	const { columnVisibility, onColumnVisibilityChange } =
		useColunasTabelaPersistidas(TABELA_ITENS_NOTA_ENTRADA, visibilidadePadrao);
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
	const visivel = (id: string) => {
		if (gradeEnxuta) {
			if (["check", "indice", "fornecedor", "estoque"].includes(id)) {
				return true;
			}
			if (id === "acoes" || id === "status") return false;
			if (modoConferencia) {
				return ["qtd", "unitario", "total", "fator", "cfop"].includes(id);
			}
			return ["ncm", "cfop", "qtd", "unitario", "total"].includes(id);
		}
		return colunaItemImportacaoVisivel(columnVisibility, id);
	};
	const colunasExtrasVisiveis = gradeEnxuta
		? ["unidadeXml"]
		: IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO.filter((id) => visivel(id));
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
	const [itemSelecionadoId, setItemSelecionadoId] = useState<string | null>(
		null,
	);
	const [itemDesvincular, setItemDesvincular] =
		useState<NotaFiscalItemImportacao | null>(null);
	const [itemFator, setItemFator] = useState<NotaFiscalItemImportacao | null>(
		null,
	);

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

	const itemSelecionado =
		itens.find((item) => item.id === itemSelecionadoId) ?? itens[0] ?? null;
	const contagemConferencia = contarStatusConferencia(
		itens,
		sugestoesHabilitadas,
	);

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
			{gradeEnxuta ? null : (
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
			)}
			<TooltipProvider>
				<div
					className={cn(
						GRID_IMPORTACAO_SCROLL,
						gradeEnxuta && GRID_IMPORTACAO_SCROLL_CONFERENCIA,
					)}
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
									{modoConferencia
										? "Descrição do fornecedor"
										: modoNotaAlternativa
											? "Descrição"
											: "Produto (fornecedor)"}
								</TableHead>
								<TableHead
									className={cn(
										GRID_IMPORTACAO_COL_ESTOQUE,
										GRID_IMPORTACAO_CELULA_CABECALHO,
										GRID_IMPORTACAO_FUNDO_CABECALHO,
										GRID_IMPORTACAO_CANTO_CABECALHO,
									)}
								>
									{modoConferencia
										? "Descrição do cadastro de estoque"
										: "Produto estoque"}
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
								{visivel("cfop") && !gradeEnxuta ? (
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
										{gradeEnxuta ? "Quant." : "Qtd NF"}
									</TableHead>
								) : null}
								{visivel("fator") && !gradeEnxuta ? (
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
										{gradeEnxuta ? "Unitário" : "Unit. estoque"}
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
								{visivel("fator") && gradeEnxuta ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_FATOR,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										Unidade de conversão
									</TableHead>
								) : null}
								{gradeEnxuta ? (
									<>
										<TableHead
											className={cn(
												GRID_IMPORTACAO_COL_VALOR,
												GRID_IMPORTACAO_CELULA_CABECALHO,
											)}
										>
											CST
										</TableHead>
										<TableHead
											className={cn(
												GRID_IMPORTACAO_COL_VALOR,
												GRID_IMPORTACAO_CELULA_CABECALHO,
											)}
										>
											CSOSN
										</TableHead>
									</>
								) : null}
								{visivel("cfop") && gradeEnxuta ? (
									<TableHead
										className={cn(
											GRID_IMPORTACAO_COL_CFOP,
											GRID_IMPORTACAO_CELULA_CABECALHO,
										)}
									>
										CFOP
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
								{gradeEnxuta ? null : (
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
								)}
							</TableRow>
						</TableHeader>
						<TableBody>
							{itens.map((item) => {
								const dados = item.dadosimportacao;
								const statusConferencia = statusConferenciaItem(
									item,
									sugestoesHabilitadas,
								);
								const fundoSticky = modoConferencia
									? CLASSES_LINHA_CONFERENCIA_STICKY[statusConferencia]
									: statusCorSticky(item, sugestoesHabilitadas);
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
											"group cursor-pointer",
											modoConferencia
												? CLASSES_LINHA_CONFERENCIA[statusConferencia]
												: statusCor(item, sugestoesHabilitadas),
											modoConferencia && itemSelecionado?.id === item.id
												? "ring-1 ring-primary"
												: null,
										)}
										onClick={() => {
											if (modoConferencia) setItemSelecionadoId(item.id);
										}}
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
											{exibirProdutoCadastro(
												dados,
												sugestoesHabilitadas,
												modoConferencia,
											)}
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
										{visivel("cfop") && !gradeEnxuta ? (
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
										{visivel("fator") && !gradeEnxuta ? (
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
														gradeEnxuta
															? (dados.precounitarioXml ?? item.precounitario)
															: (dados.precounitarioEstoque ??
																	dados.precounitarioXml ??
																	item.precounitario),
													)}
												</p>
												{!gradeEnxuta && dados.fatorConversao !== "1" ? (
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
										{visivel("fator") && gradeEnxuta ? (
											<TableCell className={GRID_IMPORTACAO_COL_FATOR}>
												<CelulaFatorInlineConferencia
													idempresa={idempresa}
													idRascunho={idRascunho}
													idItem={item.id}
													fatorAtual={dados.fatorConversao ?? "1"}
													quantidadeXml={
														dados.quantidadeXml ?? item.quantidade ?? "0"
													}
													precounitarioXml={
														dados.precounitarioXml ?? item.precounitario ?? "0"
													}
													unidadeXml={
														dados.unidadeXml ?? item.unidade ?? undefined
													}
													unidadeEstoque={dados.unidadeEstoque}
													disabled={isPending}
												/>
											</TableCell>
										) : null}
										{gradeEnxuta ? (
											<>
												<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
													{separarCstCsosn(dados.tributacao.situacaotributaria)
														.cst || "-"}
												</TableCell>
												<TableCell className={GRID_IMPORTACAO_COL_VALOR}>
													{separarCstCsosn(dados.tributacao.situacaotributaria)
														.csosn || "-"}
												</TableCell>
											</>
										) : null}
										{visivel("cfop") && gradeEnxuta ? (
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
										{colunasExtrasVisiveis.map((id) => (
											<TableCell key={id} className={GRID_IMPORTACAO_COL_VALOR}>
												{textoColunaExtraItemImportacao(item, id)}
											</TableCell>
										))}
										{visivel("status") ? (
											<TableCell className={GRID_IMPORTACAO_COL_STATUS}>
												{statusBadge(item, sugestoesHabilitadas)}
											</TableCell>
										) : null}
										{gradeEnxuta ? null : (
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
																		onClick={() =>
																			modoConferencia
																				? setItemDesvincular(item)
																				: desvincular(item)
																		}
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
										)}
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</div>
			</TooltipProvider>

			{gradeEnxuta && itemSelecionado?.dadosimportacao ? (
				<div
					className="mt-3 flex flex-wrap items-center justify-between gap-3"
					data-testid="acoes-item-conferencia"
				>
					<div className="flex flex-wrap gap-2">
						<Button
							type="button"
							variant="outline"
							onClick={() => abrirLocalizarUnitario(itemSelecionado)}
						>
							Localizar
						</Button>
						<Button
							type="button"
							variant="outline"
							onClick={() => marcarCadastro(itemSelecionado)}
						>
							Cadastrar
						</Button>
						<Button
							type="button"
							variant="outline"
							onClick={() => setItemModal(itemSelecionado)}
						>
							Editar produto
						</Button>
						<Button
							type="button"
							variant="outline"
							disabled={!podeDesvincular(itemSelecionado.dadosimportacao)}
							onClick={() => setItemDesvincular(itemSelecionado)}
						>
							Desvincular
						</Button>
						{modoConferencia ? (
							<Button
								type="button"
								variant="outline"
								onClick={() => setItemFator(itemSelecionado)}
							>
								Fator conversão
							</Button>
						) : null}
						{itemTemSugestaoVinculo(itemSelecionado.dadosimportacao, true) ? (
							<Button
								type="button"
								onClick={() => confirmarSugestao(itemSelecionado)}
							>
								Conferir vínculo
							</Button>
						) : null}
					</div>
					{modoConferencia ? (
						<LegendaStatusConferencia contagem={contagemConferencia} />
					) : null}
				</div>
			) : null}

			{itemFator?.dadosimportacao ? (
				<DialogSimularFatorConversao
					aberto={!!itemFator}
					onAbertoChange={(aberto) => {
						if (!aberto) setItemFator(null);
					}}
					quantidadeXml={
						itemFator.dadosimportacao.quantidadeXml ??
						itemFator.quantidade ??
						"0"
					}
					precounitarioXml={
						itemFator.dadosimportacao.precounitarioXml ??
						itemFator.precounitario ??
						"0"
					}
					fatorAtual={itemFator.dadosimportacao.fatorConversao ?? "1"}
					unidadeXml={itemFator.dadosimportacao.unidadeXml}
					unidadeEstoque={itemFator.dadosimportacao.unidadeEstoque}
					onAplicar={(fator) =>
						atualizarItem({
							idItem: itemFator.id,
							dados: { idempresa, fatorConversao: fator },
						})
					}
				/>
			) : null}

			<AlertDialog
				open={!!itemDesvincular}
				onOpenChange={(aberto) => {
					if (!aberto) setItemDesvincular(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Desvincular este item?</AlertDialogTitle>
						<AlertDialogDescription>
							A descrição do estoque será limpa e o item volta para Localizar.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancelar</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (itemDesvincular) desvincular(itemDesvincular);
								setItemDesvincular(null);
							}}
						>
							Desvincular
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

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

export { contarPendenciasItens };
