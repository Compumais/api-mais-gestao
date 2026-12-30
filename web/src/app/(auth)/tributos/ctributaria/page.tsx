"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { PageContainer } from "@/app/(auth)/components/page-container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	useCtributariaAcoesRevisao,
	useCtributariaConfiguracao,
	useCtributariaEnvios,
	useCtributariaLoteItens,
	useCtributariaLotes,
} from "@/hooks/use-ctributaria";
import { useEmpresa } from "@/hooks/use-empresa";
import { formatDateTimeBrasilia } from "@/lib/date";
import {
	type CtributariaConsultaIndividualFormData,
	type CtributariaRecusaFormData,
	ctributariaConsultaIndividualFormSchema,
	ctributariaRecusaFormSchema,
} from "@/schemas/ctributaria.schema";
import type {
	ClassificacaoMercadologicaCtributariaResposta,
	ConsultaProdutoCtributariaResposta,
	CtributariaEnvio,
	CtributariaLoteItem,
	CtributariaStatusRevisaoItem,
} from "@/services/ctributaria.service";
import {
	CAMPOS_COMPARATIVO_CTRIBUTARIA,
	campoTemDivergencia,
	lerValorSnapshot,
	TabelaComparativoDetalhado,
} from "./components/ctributaria-comparativo-campos";

function mensagemErroApi(erro: unknown): string {
	if (axios.isAxiosError(erro)) {
		const data = erro.response?.data as
			| { error?: string; message?: string }
			| undefined;
		if (data?.error) return data.error;
		if (data?.message) return data.message;
		if (erro.message) return erro.message;
	}
	if (erro instanceof Error) return erro.message;
	return "Erro desconhecido";
}

const LABEL_STATUS_REVISAO: Record<string, string> = {
	PENDENTE: "Pendente",
	SEM_DIVERGENCIA: "Sem divergência",
	APROVADO: "Aprovado",
	RECUSADO: "Recusado",
	REVERTIDO: "Revertido",
	PRODUTO_NAO_ENCONTRADO: "Produto não encontrado",
	ERRO_APLICACAO: "Erro na aplicação",
};

const LABEL_STATUS_LOTE: Record<string, string> = {
	RECEBENDO: "Recebendo",
	AGUARDANDO_REVISAO: "Aguardando revisão",
	PARCIALMENTE_REVISADO: "Parcialmente revisado",
	CONCLUIDO: "Concluído",
	ERRO: "Erro",
};

const LABEL_TIPO_ENVIO: Record<string, string> = {
	CARGA_INICIAL: "Carga inicial",
	PERIODICO: "Periódico",
	DIARIO: "Diário",
	IMEDIATO: "Imediato",
	MANUAL: "Manual",
	HOMOLOGACAO_5_2: "Homologação 5.2",
};

const LIMITE_ENVIOS = 20;

export default function CtributariaPage() {
	const { localStorageEmpresa: empresa } = useEmpresa();
	const idempresa = empresa?.id ?? null;

	const [loteSelecionadoId, setLoteSelecionadoId] = useState<string>("");
	const [somenteDivergentes, setSomenteDivergentes] = useState<boolean>(true);
	const [statusRevisaoFiltro, setStatusRevisaoFiltro] =
		useState<string>("TODOS");
	const [categoriaFiltro, setCategoriaFiltro] = useState<string>("TODAS");
	const [buscaFiltro, setBuscaFiltro] = useState<string>("");
	const [selecionados, setSelecionados] = useState<string[]>([]);
	const [itemDetalhes, setItemDetalhes] = useState<CtributariaLoteItem | null>(
		null,
	);
	const [dialogRecusaAberto, setDialogRecusaAberto] = useState(false);

	const [paginaEnvios, setPaginaEnvios] = useState(0);
	const [envioDetalhes, setEnvioDetalhes] = useState<CtributariaEnvio | null>(
		null,
	);

	const [resultadoConsulta, setResultadoConsulta] =
		useState<ConsultaProdutoCtributariaResposta | null>(null);
	const [resultadoClassificacao, setResultadoClassificacao] =
		useState<ClassificacaoMercadologicaCtributariaResposta | null>(null);

	const { sincronizarLotes, sincronizandoLotes } =
		useCtributariaConfiguracao(idempresa);

	const { data: lotes = [], isLoading: carregandoLotes } =
		useCtributariaLotes(idempresa);

	useEffect(() => {
		if (!loteSelecionadoId && lotes.length > 0 && lotes[0]) {
			setLoteSelecionadoId(lotes[0].id);
		}
	}, [lotes, loteSelecionadoId]);

	const { data: itensLote = [], isLoading: carregandoItens } =
		useCtributariaLoteItens({
			idempresa,
			idLote: loteSelecionadoId || null,
			statusrevisao:
				statusRevisaoFiltro !== "TODOS"
					? (statusRevisaoFiltro as CtributariaStatusRevisaoItem)
					: undefined,
			categoria: categoriaFiltro !== "TODAS" ? categoriaFiltro : undefined,
			busca: buscaFiltro,
		});

	const itensFiltrados = useMemo(() => {
		if (!somenteDivergentes) return itensLote;
		return itensLote.filter((item) => item.possuidivergencia);
	}, [itensLote, somenteDivergentes]);

	const { data: envios = [], isLoading: carregandoEnvios } =
		useCtributariaEnvios(idempresa, LIMITE_ENVIOS, paginaEnvios * LIMITE_ENVIOS);

	const {
		aprovarItens,
		aprovandoItens,
		recusarItens,
		recusandoItens,
		reverterItem,
		revertendoItem,
		consultarProduto,
		consultandoProduto,
		consultarClassificacao,
		consultandoClassificacao,
	} = useCtributariaAcoesRevisao(idempresa);

	const formRecusa = useForm<CtributariaRecusaFormData>({
		resolver: zodResolver(ctributariaRecusaFormSchema),
		defaultValues: { motivo: "" },
	});

	const formConsulta = useForm<CtributariaConsultaIndividualFormData>({
		resolver: zodResolver(ctributariaConsultaIndividualFormSchema),
		defaultValues: { codigo: "", ean: "" },
	});

	const todosSelecionados =
		itensFiltrados.length > 0 &&
		itensFiltrados.every((item) => selecionados.includes(item.id));

	const alternarTodos = (marcar: boolean) => {
		if (marcar) {
			setSelecionados(itensFiltrados.map((i) => i.id));
		} else {
			setSelecionados([]);
		}
	};

	const alternarItem = (id: string, marcar: boolean) => {
		setSelecionados((prev) =>
			marcar ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
		);
	};

	const handleAprovarSelecionados = async () => {
		if (selecionados.length === 0) return;
		try {
			const res = await aprovarItens(selecionados);
			toast.success(`${res.aprovados} item(ns) aprovado(s) com sucesso`);
			setSelecionados([]);
		} catch (erro) {
			toast.error("Erro ao aprovar itens", {
				description: mensagemErroApi(erro),
			});
		}
	};

	const handleConfirmarRecusa = formRecusa.handleSubmit(async (dados) => {
		if (selecionados.length === 0) return;
		try {
			const res = await recusarItens({
				idsItens: selecionados,
				motivo: dados.motivo?.trim() || null,
			});
			toast.success(`${res.recusados} item(ns) recusado(s)`);
			setSelecionados([]);
			setDialogRecusaAberto(false);
			formRecusa.reset({ motivo: "" });
		} catch (erro) {
			toast.error("Erro ao recusar itens", {
				description: mensagemErroApi(erro),
			});
		}
	});

	const handleReverterItem = async (id: string) => {
		try {
			await reverterItem(id);
			toast.success("Aprovação revertida com sucesso");
		} catch (erro) {
			toast.error("Erro ao reverter aprovação", {
				description: mensagemErroApi(erro),
			});
		}
	};

	const handleSincronizarLotes = async () => {
		try {
			const res = await sincronizarLotes();
			toast.success(`${res.lotesProcessados} lote(s) sincronizado(s)`);
		} catch (erro) {
			toast.error("Erro ao sincronizar lotes", {
				description: mensagemErroApi(erro),
			});
		}
	};

	const handleConsultarIndividual = formConsulta.handleSubmit(async (dados) => {
		setResultadoConsulta(null);
		setResultadoClassificacao(null);
		const payload = {
			codigo: dados.codigo?.trim() || undefined,
			ean: dados.ean?.trim() || undefined,
		};
		try {
			const res = await consultarProduto(payload);
			setResultadoConsulta(res);
		} catch (erro) {
			toast.error("Erro na consulta tributária", {
				description: mensagemErroApi(erro),
			});
		}

		try {
			const classRes = await consultarClassificacao({
				...payload,
				salvar: false,
			});
			setResultadoClassificacao(classRes);
		} catch {
			// Classificação mercadológica é opcional e pode não estar disponível para o item
		}
	});

	if (!empresa) {
		return (
			<PageContainer>
				<div className="flex items-center justify-center py-12">
					<p className="text-muted-foreground">
						Selecione uma empresa para acessar a revisão tributária CTributária.
					</p>
				</div>
			</PageContainer>
		);
	}

	return (
		<PageContainer>
			<TooltipProvider>
				<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6 px-4">
					<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h1 className="text-2xl font-bold">
								Revisão tributária (CTributária)
							</h1>
							<p className="text-sm text-muted-foreground">
								Compare a tributação atual com o retorno da CTributária antes de
								aprovar alterações nos produtos.
							</p>
						</div>
						<Button
							type="button"
							variant="outline"
							disabled={sincronizandoLotes}
							onClick={() => void handleSincronizarLotes()}
						>
							{sincronizandoLotes ? "Sincronizando..." : "Buscar lotes agora"}
						</Button>
					</div>

					<Tabs defaultValue="comparativo">
						<TabsList className="h-auto flex-wrap">
							<TabsTrigger value="comparativo">Grid Comparativo</TabsTrigger>
							<TabsTrigger value="envios">Histórico de Envios</TabsTrigger>
							<TabsTrigger value="consulta">Consulta Individual</TabsTrigger>
						</TabsList>

						{/* ABA 1 — GRID COMPARATIVO */}
						<TabsContent value="comparativo" className="mt-4 space-y-4">
							<Card>
								<CardHeader className="pb-3">
									<CardTitle className="text-base">
										Seleção de Lote e Filtros
									</CardTitle>
								</CardHeader>
								<CardContent className="space-y-4">
									<div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
										<div className="space-y-1">
											<Label>Lote recebido</Label>
											<Select
												value={loteSelecionadoId}
												onValueChange={(val) => {
													setLoteSelecionadoId(val);
													setSelecionados([]);
												}}
												disabled={carregandoLotes || lotes.length === 0}
											>
												<SelectTrigger className="w-full">
													<SelectValue
														placeholder={
															carregandoLotes
																? "Carregando lotes..."
																: "Nenhum lote disponível"
														}
													/>
												</SelectTrigger>
												<SelectContent>
													{lotes.map((lote) => (
														<SelectItem key={lote.id} value={lote.id}>
															Lote #{lote.numerolote} —{" "}
															{LABEL_STATUS_LOTE[lote.status] ?? lote.status} (
															{lote.itensdivergentes} div. /{" "}
															{lote.totalitensrecebidos} itens)
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</div>

										<div className="space-y-1">
											<Label>Status de revisão</Label>
											<Select
												value={statusRevisaoFiltro}
												onValueChange={setStatusRevisaoFiltro}
											>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="TODOS">Todos</SelectItem>
													<SelectItem value="PENDENTE">Pendente</SelectItem>
													<SelectItem value="SEM_DIVERGENCIA">
														Sem divergência
													</SelectItem>
													<SelectItem value="APROVADO">Aprovado</SelectItem>
													<SelectItem value="RECUSADO">Recusado</SelectItem>
													<SelectItem value="REVERTIDO">Revertido</SelectItem>
													<SelectItem value="PRODUTO_NAO_ENCONTRADO">
														Produto não encontrado
													</SelectItem>
													<SelectItem value="ERRO_APLICACAO">
														Erro na aplicação
													</SelectItem>
												</SelectContent>
											</Select>
										</div>

										<div className="space-y-1">
											<Label>Categoria tributária</Label>
											<Select
												value={categoriaFiltro}
												onValueChange={setCategoriaFiltro}
											>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="TODAS">Todas</SelectItem>
													<SelectItem value="ICMS">ICMS</SelectItem>
													<SelectItem value="PIS_COFINS">PIS/COFINS</SelectItem>
													<SelectItem value="IBS_CBS">IBS/CBS</SelectItem>
													<SelectItem value="NCM_CEST">NCM/CEST</SelectItem>
												</SelectContent>
											</Select>
										</div>

										<div className="space-y-1">
											<Label htmlFor="ctrib-busca">
												Buscar (código, EAN ou descrição)
											</Label>
											<Input
												id="ctrib-busca"
												placeholder="Digite para filtrar..."
												value={buscaFiltro}
												onChange={(e) => setBuscaFiltro(e.target.value)}
											/>
										</div>
									</div>

									<div className="flex flex-wrap items-center justify-between gap-3">
										<div className="flex items-center gap-2">
											<Checkbox
												id="ctrib-somente-div"
												checked={somenteDivergentes}
												onCheckedChange={(v) =>
													setSomenteDivergentes(v === true)
												}
											/>
											<Label htmlFor="ctrib-somente-div">
												Somente divergentes
											</Label>
										</div>

										<div className="flex flex-wrap items-center gap-2">
											<Button
												type="button"
												size="sm"
												disabled={selecionados.length === 0 || aprovandoItens}
												onClick={() => void handleAprovarSelecionados()}
											>
												{aprovandoItens
													? "Aprovando..."
													: `Aprovar selecionados (${selecionados.length})`}
											</Button>
											<Button
												type="button"
												size="sm"
												variant="destructive"
												disabled={selecionados.length === 0 || recusandoItens}
												onClick={() => setDialogRecusaAberto(true)}
											>
												Recusar selecionados ({selecionados.length})
											</Button>
										</div>
									</div>
								</CardContent>
							</Card>

							<div className="rounded-md border overflow-x-auto">
								{carregandoItens ? (
									<div className="p-8 text-center text-sm text-muted-foreground">
										Carregando itens do lote...
									</div>
								) : itensFiltrados.length === 0 ? (
									<div className="p-8 text-center text-sm text-muted-foreground">
										Nenhum item encontrado para os filtros selecionados.
									</div>
								) : (
									<Table>
										<TableHeader>
											<TableRow>
												<TableHead className="w-10">
													<Checkbox
														checked={todosSelecionados}
														onCheckedChange={(v) => alternarTodos(v === true)}
														aria-label="Selecionar todos"
													/>
												</TableHead>
												<TableHead className="min-w-48">Produto</TableHead>
												<TableHead>Status</TableHead>
												{CAMPOS_COMPARATIVO_CTRIBUTARIA.map((campo) => (
													<TableHead
														key={campo.chave}
														className="min-w-32 whitespace-nowrap"
													>
														{campo.rotulo}
													</TableHead>
												))}
												<TableHead className="min-w-36">
													Alertas / Base Legal
												</TableHead>
												<TableHead className="text-right min-w-32">
													Ações
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{itensFiltrados.map((item) => {
												const marcado = selecionados.includes(item.id);
												const alertas = item.alertas ?? [];
												return (
													<TableRow key={item.id}>
														<TableCell>
															<Checkbox
																checked={marcado}
																onCheckedChange={(v) =>
																	alternarItem(item.id, v === true)
																}
																aria-label={`Selecionar ${item.codprod}`}
															/>
														</TableCell>
														<TableCell>
															<div className="flex flex-col">
																<span className="font-medium text-xs">
																	{item.codprod} — {item.descricao || "Sem nome"}
																</span>
																{item.ean && (
																	<span className="text-[11px] text-muted-foreground font-mono">
																		EAN: {item.ean}
																	</span>
																)}
															</div>
														</TableCell>
														<TableCell>
															<Badge
																variant={
																	item.statusrevisao === "APROVADO"
																		? "default"
																		: item.statusrevisao === "RECUSADO" ||
																				item.statusrevisao === "ERRO_APLICACAO"
																			? "destructive"
																			: "secondary"
																}
															>
																{LABEL_STATUS_REVISAO[item.statusrevisao] ??
																	item.statusrevisao}
															</Badge>
														</TableCell>
														{CAMPOS_COMPARATIVO_CTRIBUTARIA.map((campo) => {
															const atual = lerValorSnapshot(
																item.snapshotatual,
																campo,
															);
															const ctrib = lerValorSnapshot(
																item.snapshotctributaria,
																campo,
															);
															const div = campoTemDivergencia(
																item.camposdivergentes,
																campo,
															);
															return (
																<TableCell
																	key={campo.chave}
																	className={
																		div
																			? "bg-amber-500/15 dark:bg-amber-500/20 text-xs"
																			: "text-xs"
																	}
																>
																	<div className="flex flex-col gap-0.5">
																		<span
																			className={
																				div
																					? "text-destructive line-through"
																					: "text-muted-foreground"
																			}
																		>
																			{atual}
																		</span>
																		<span
																			className={
																				div
																					? "font-semibold text-emerald-700 dark:text-emerald-400"
																					: ""
																			}
																		>
																			{ctrib}
																		</span>
																	</div>
																</TableCell>
															);
														})}
														<TableCell className="text-xs">
															<div className="flex flex-wrap gap-1">
																{alertas.length > 0 && (
																	<Tooltip>
																		<TooltipTrigger asChild>
																			<Badge
																				variant="destructive"
																				className="cursor-help"
																			>
																				{alertas.length} alerta(s)
																			</Badge>
																		</TooltipTrigger>
																		<TooltipContent className="max-w-xs">
																			<ul className="list-disc pl-4 space-y-1">
																				{alertas.map((a) => (
																					<li key={a}>{a}</li>
																				))}
																			</ul>
																		</TooltipContent>
																	</Tooltip>
																)}
																{(item.leifederal || item.leiestadual) && (
																	<Tooltip>
																		<TooltipTrigger asChild>
																			<Badge
																				variant="outline"
																				className="cursor-help"
																			>
																				Base legal
																			</Badge>
																		</TooltipTrigger>
																		<TooltipContent className="max-w-sm space-y-1">
																			{item.leifederal && (
																				<p>
																					<strong>Federal:</strong>{" "}
																					{item.leifederal}
																				</p>
																			)}
																			{item.leiestadual && (
																				<p>
																					<strong>Estadual:</strong>{" "}
																					{item.leiestadual}
																				</p>
																			)}
																		</TooltipContent>
																	</Tooltip>
																)}
															</div>
														</TableCell>
														<TableCell className="text-right">
															<div className="flex justify-end gap-1">
																<Button
																	type="button"
																	size="sm"
																	variant="outline"
																	onClick={() => setItemDetalhes(item)}
																>
																	Detalhes
																</Button>
																{item.statusrevisao === "APROVADO" && (
																	<Button
																		type="button"
																		size="sm"
																		variant="secondary"
																		disabled={revertendoItem}
																		onClick={() =>
																			void handleReverterItem(item.id)
																		}
																	>
																		Reverter
																	</Button>
																)}
															</div>
														</TableCell>
													</TableRow>
												);
											})}
										</TableBody>
									</Table>
								)}
							</div>
						</TabsContent>

						{/* ABA 2 — HISTÓRICO DE ENVIOS */}
						<TabsContent value="envios" className="mt-4 space-y-4">
							<Card>
								<CardHeader>
									<CardTitle className="text-base">
										Histórico de Envios à CTributária
									</CardTitle>
									<CardDescription>
										Acompanhe lotes enviados, contadores e eventuais itens
										inválidos (HTTP 400).
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									{carregandoEnvios ? (
										<p className="text-sm text-muted-foreground">
											Carregando histórico...
										</p>
									) : envios.length === 0 ? (
										<p className="text-sm text-muted-foreground">
											Nenhum envio registrado ainda.
										</p>
									) : (
										<div className="rounded-md border overflow-x-auto">
											<Table>
												<TableHeader>
													<TableRow>
														<TableHead>Data</TableHead>
														<TableHead>Tipo</TableHead>
														<TableHead>Status</TableHead>
														<TableHead>Total</TableHead>
														<TableHead>Enviados</TableHead>
														<TableHead>Inválidos</TableHead>
														<TableHead>HTTP</TableHead>
														<TableHead className="text-right">
															Detalhes
														</TableHead>
													</TableRow>
												</TableHeader>
												<TableBody>
													{envios.map((envio) => (
														<TableRow key={envio.id}>
															<TableCell>
																{formatDateTimeBrasilia(envio.iniciadoem)}
															</TableCell>
															<TableCell>
																{LABEL_TIPO_ENVIO[envio.tipo] ?? envio.tipo}
															</TableCell>
															<TableCell>
																<Badge
																	variant={
																		envio.status === "ERRO"
																			? "destructive"
																			: envio.status === "CONCLUIDO"
																				? "default"
																				: "secondary"
																	}
																>
																	{envio.status}
																</Badge>
															</TableCell>
															<TableCell>{envio.totalitens}</TableCell>
															<TableCell>{envio.itensenviados}</TableCell>
															<TableCell>{envio.itensinvalidos}</TableCell>
															<TableCell>{envio.httpstatus ?? "—"}</TableCell>
															<TableCell className="text-right">
																{Boolean(envio.erro || envio.detalhesinvalidos) ? (
																	<Button
																		type="button"
																		size="sm"
																		variant="outline"
																		onClick={() => setEnvioDetalhes(envio)}
																	>
																		Ver erros
																	</Button>
																) : (
																	<span className="text-muted-foreground">
																		—
																	</span>
																)}
															</TableCell>
														</TableRow>
													))}
												</TableBody>
											</Table>
										</div>
									)}

									<div className="flex items-center justify-end gap-2">
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={paginaEnvios === 0}
											onClick={() =>
												setPaginaEnvios((p) => Math.max(0, p - 1))
											}
										>
											Anterior
										</Button>
										<span className="text-xs text-muted-foreground">
											Página {paginaEnvios + 1}
										</span>
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={envios.length < LIMITE_ENVIOS}
											onClick={() => setPaginaEnvios((p) => p + 1)}
										>
											Próxima
										</Button>
									</div>
								</CardContent>
							</Card>
						</TabsContent>

						{/* ABA 3 — CONSULTA INDIVIDUAL */}
						<TabsContent value="consulta" className="mt-4 space-y-4">
							<Card>
								<CardHeader>
									<CardTitle className="text-base">
										Consulta Individual na CTributária
									</CardTitle>
									<CardDescription>
										Consulte a tributação e a classificação mercadológica (4
										níveis) por Código Interno ou EAN sem alterar o cadastro.
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									<form
										onSubmit={handleConsultarIndividual}
										className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end"
									>
										<div className="space-y-1">
											<Label htmlFor="consulta-codigo">Código Interno</Label>
											<Input
												id="consulta-codigo"
												placeholder="Ex.: 1001"
												{...formConsulta.register("codigo")}
											/>
										</div>
										<div className="space-y-1">
											<Label htmlFor="consulta-ean">EAN / GTIN</Label>
											<Input
												id="consulta-ean"
												placeholder="Ex.: 7891000100103"
												{...formConsulta.register("ean")}
											/>
										</div>
										<Button
											type="submit"
											disabled={consultandoProduto || consultandoClassificacao}
										>
											{consultandoProduto ? "Consultando..." : "Consultar"}
										</Button>
									</form>
									{formConsulta.formState.errors.codigo && (
										<p className="text-xs text-destructive">
											{formConsulta.formState.errors.codigo.message}
										</p>
									)}

									{resultadoClassificacao && (
										<div className="rounded-md border bg-muted/30 p-3 space-y-1 text-sm">
											<p className="font-medium">
												Classificação Mercadológica (4 níveis)
											</p>
											<div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-4">
												<div>
													<span className="text-muted-foreground">
														Nível 1:{" "}
													</span>
													<span>{resultadoClassificacao.nivel1 || "—"}</span>
												</div>
												<div>
													<span className="text-muted-foreground">
														Nível 2:{" "}
													</span>
													<span>{resultadoClassificacao.nivel2 || "—"}</span>
												</div>
												<div>
													<span className="text-muted-foreground">
														Nível 3:{" "}
													</span>
													<span>{resultadoClassificacao.nivel3 || "—"}</span>
												</div>
												<div>
													<span className="text-muted-foreground">
														Nível 4:{" "}
													</span>
													<span>{resultadoClassificacao.nivel4 || "—"}</span>
												</div>
											</div>
										</div>
									)}

									{resultadoConsulta && (
										<TabelaComparativoDetalhado
											snapshotAtual={resultadoConsulta.snapshotAtual}
											snapshotCtributaria={
												resultadoConsulta.snapshotCtributaria
											}
											camposDivergentes={resultadoConsulta.camposDivergentes}
											alertas={resultadoConsulta.alertas}
											leiFederal={resultadoConsulta.leiFederal}
											leiEstadual={resultadoConsulta.leiEstadual}
										/>
									)}
								</CardContent>
							</Card>
						</TabsContent>
					</Tabs>
				</div>

				{/* DIALOG DETALHES DO ITEM */}
				<Dialog
					open={!!itemDetalhes}
					onOpenChange={(aberto) => !aberto && setItemDetalhes(null)}
				>
					<DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
						<DialogHeader>
							<DialogTitle>
								Comparativo — {itemDetalhes?.codprod}{" "}
								{itemDetalhes?.descricao ? `(${itemDetalhes.descricao})` : ""}
							</DialogTitle>
							<DialogDescription>
								Cadastro Atual × Cadastro CTributária
							</DialogDescription>
						</DialogHeader>
						{itemDetalhes && (
							<TabelaComparativoDetalhado
								snapshotAtual={itemDetalhes.snapshotatual}
								snapshotCtributaria={itemDetalhes.snapshotctributaria}
								camposDivergentes={itemDetalhes.camposdivergentes}
								alertas={itemDetalhes.alertas}
								leiFederal={itemDetalhes.leifederal}
								leiEstadual={itemDetalhes.leiestadual}
							/>
						)}
					</DialogContent>
				</Dialog>

				{/* DIALOG RECUSA */}
				<Dialog open={dialogRecusaAberto} onOpenChange={setDialogRecusaAberto}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Recusar itens selecionados</DialogTitle>
							<DialogDescription>
								Informe opcionalmente o motivo da recusa para os{" "}
								{selecionados.length} item(ns) selecionado(s).
							</DialogDescription>
						</DialogHeader>
						<form onSubmit={handleConfirmarRecusa} className="space-y-4">
							<div className="space-y-1">
								<Label htmlFor="motivo-recusa">Motivo (opcional)</Label>
								<Textarea
									id="motivo-recusa"
									rows={3}
									placeholder="Ex.: Alíquota divergente do regime interno..."
									{...formRecusa.register("motivo")}
								/>
							</div>
							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									onClick={() => setDialogRecusaAberto(false)}
								>
									Cancelar
								</Button>
								<Button
									type="submit"
									variant="destructive"
									disabled={recusandoItens}
								>
									{recusandoItens ? "Recusando..." : "Confirmar recusa"}
								</Button>
							</DialogFooter>
						</form>
					</DialogContent>
				</Dialog>

				{/* DIALOG ERROS DE ENVIO */}
				<Dialog
					open={!!envioDetalhes}
					onOpenChange={(aberto) => !aberto && setEnvioDetalhes(null)}
				>
					<DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
						<DialogHeader>
							<DialogTitle>Detalhes de erro / itens inválidos</DialogTitle>
							<DialogDescription>
								Envio de{" "}
								{envioDetalhes
									? formatDateTimeBrasilia(envioDetalhes.iniciadoem)
									: ""}
							</DialogDescription>
						</DialogHeader>
						<div className="space-y-3 text-sm">
							{envioDetalhes?.erro && (
								<div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-destructive">
									{envioDetalhes.erro}
								</div>
							)}
							{envioDetalhes?.detalhesinvalidos !== null &&
								envioDetalhes?.detalhesinvalidos !== undefined && (
									<pre className="rounded-md border bg-muted p-3 text-xs overflow-x-auto whitespace-pre-wrap">
										{JSON.stringify(envioDetalhes.detalhesinvalidos, null, 2)}
									</pre>
								)}
						</div>
					</DialogContent>
				</Dialog>
			</TooltipProvider>
		</PageContainer>
	);
}
