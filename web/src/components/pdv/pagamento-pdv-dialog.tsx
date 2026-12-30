"use client";

import {
	IconArrowLeft,
	IconCash,
	IconCreditCard,
	IconFileInvoice,
	IconQrcode,
	IconTrash,
	IconWallet,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AvisoAmbienteNfe } from "@/app/(auth)/nota-fiscal-venda/components/aviso-ambiente-nfe";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Combobox } from "@/components/ui/combobox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useEmitirNfe55Cnpj } from "@/hooks/use-configuracao-pdv";
import { useEmpresa } from "@/hooks/use-empresa";
import { useNfceAmbientePdv } from "@/hooks/use-nfce-ambiente-pdv";
import {
	arredondarMoeda,
	type ConfirmacaoVendaPdvResult,
	type CupomItemLinha,
	type CupomNaoFiscalData,
	calcularTotalComTaxas,
	calcularTroco,
	extrairPagamentosErpForm,
	fecharContaFormToPagamentosParciais,
	formatCurrency,
	isPagamentoMeioPdv,
	itemContaMesaEstaPago,
	MEIOS_PAGAMENTO_PDV,
	type MeioPagamentoPdv,
	type PagamentoParcialPdv,
	pagamentoCobreTotal,
	pagamentoPdvExigeCliente,
	pagamentosToFecharContaForm,
	parseValor,
	totalPagamentosParciais,
} from "@/lib/gourmet-utils";
import { ESCOPO_CONDICAO_PAGAMENTO } from "@/schemas/condicao-pagamento.schema";
import type { FecharContaFormData } from "@/schemas/fechar-conta.schema";
import { condicaoPagamentoService } from "@/services/condicao-pagamento.service";
import type { ContaMesaItem } from "@/services/conta-mesa-item.service";
import { entidadesService } from "@/services/entidades.service";
import {
	type TipoDocumentoFinanceiro,
	tipoDocumentoFinanceiroService,
} from "@/services/tipo-documento-financeiro.service";
import { CupomNaoFiscal } from "./cupom-nao-fiscal";

const ICONES_MEIO: Record<MeioPagamentoPdv, typeof IconCash> = {
	dinheiro: IconCash,
	cartao_credito: IconCreditCard,
	cartao_debito: IconCreditCard,
	pix: IconQrcode,
	prepago: IconWallet,
};

type PassoPagamento = "selecao" | "valor" | "cupom";

interface PagamentoPdvDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	subtotal: number;
	itens: CupomItemLinha[];
	empresaNome: string;
	contexto?: string;
	titulo?: string;
	onConfirmarVenda: (
		pagamento: FecharContaFormData,
	) => Promise<ConfirmacaoVendaPdvResult | void>;
	onVendaConcluida?: () => void;
	isPending?: boolean;
	pagamentoInicial?: FecharContaFormData;
	modoFatiaItens?: boolean;
	itensContaMesa?: ContaMesaItem[];
	idsItensSelecionados?: string[];
	onToggleItemConta?: (id: string) => void;
	onSelecionarTodosPendentes?: () => void;
	onFatiaParcialConcluida?: () => void;
	ajustesExternos?: {
		desconto: string;
		taxaServico: string;
		couvert: string;
		onDescontoChange: (valor: string) => void;
		onTaxaServicoChange: (valor: string) => void;
		onCouvertChange: (valor: string) => void;
	};
}

export function PagamentoPdvDialog({
	open,
	onOpenChange,
	subtotal,
	itens,
	empresaNome,
	contexto,
	titulo = "Pagamento",
	onConfirmarVenda,
	onVendaConcluida,
	isPending,
	pagamentoInicial,
	modoFatiaItens,
	itensContaMesa,
	idsItensSelecionados = [],
	onToggleItemConta,
	onSelecionarTodosPendentes,
	onFatiaParcialConcluida,
	ajustesExternos,
}: PagamentoPdvDialogProps) {
	const [passo, setPasso] = useState<PassoPagamento>("selecao");
	const [pagamentos, setPagamentos] = useState<PagamentoParcialPdv[]>([]);
	const [meioSelecionado, setMeioSelecionado] =
		useState<MeioPagamentoPdv | null>(null);
	const [formaErpSelecionada, setFormaErpSelecionada] =
		useState<TipoDocumentoFinanceiro | null>(null);
	const [identidade, setIdentidade] = useState("");
	const [idcondicaopagto, setIdcondicaopagto] = useState("");
	const [valorParcial, setValorParcial] = useState("");
	const [descontoInterno, setDescontoInterno] = useState("");
	const [taxaServicoInterno, setTaxaServicoInterno] = useState("");
	const [couvertInterno, setCouvertInterno] = useState("");
	const desconto = ajustesExternos?.desconto ?? descontoInterno;
	const setDesconto = ajustesExternos?.onDescontoChange ?? setDescontoInterno;
	const taxaServico = ajustesExternos?.taxaServico ?? taxaServicoInterno;
	const setTaxaServico =
		ajustesExternos?.onTaxaServicoChange ?? setTaxaServicoInterno;
	const couvert = ajustesExternos?.couvert ?? couvertInterno;
	const setCouvert = ajustesExternos?.onCouvertChange ?? setCouvertInterno;
	const [ajustesAbertos, setAjustesAbertos] = useState(false);
	const [cupomDados, setCupomDados] = useState<CupomNaoFiscalData | null>(null);
	const [finalizando, setFinalizando] = useState(false);
	const { ambiente: ambienteNfce } = useNfceAmbientePdv();
	const { localStorageEmpresa: empresa } = useEmpresa();

	const { data: formasErpAprazo = [] } = useQuery({
		queryKey: ["tipos-documento-financeiro-pdv-aprazo", empresa?.id],
		queryFn: async () => {
			if (!empresa) return [];
			const formas = await tipoDocumentoFinanceiroService.listarTodos({
				idempresa: empresa.id,
				inativo: 0,
			});
			return formas.filter((f) => f.aprazo === 1 && f.inativo !== 1);
		},
		enabled: open && !!empresa?.id,
	});

	const { data: clientes = [] } = useQuery({
		queryKey: ["entidades-clientes-pdv", empresa?.id],
		queryFn: async () => {
			if (!empresa) return [];
			return entidadesService.listarTodos({
				idempresa: empresa.id,
				cliente: 1,
			});
		},
		enabled: open && !!empresa?.id,
	});

	const { data: condicoesPagamento = [] } = useQuery({
		queryKey: ["condicoes-pagamento-pdv", empresa?.id],
		queryFn: async () => {
			if (!empresa) return [];
			const condicoes = await condicaoPagamentoService.listarTodos({
				idempresa: empresa.id,
				inativo: 0,
			});
			return condicoes.filter(
				(c) =>
					c.inativo !== 1 &&
					(c.escopo === null ||
						c.escopo === ESCOPO_CONDICAO_PAGAMENTO.COMPRA_E_VENDA ||
						c.escopo === ESCOPO_CONDICAO_PAGAMENTO.VENDAS),
			);
		},
		enabled: open && !!empresa?.id,
	});

	const opcoesClientes = useMemo(
		() =>
			clientes.map((c) => ({
				value: c.id,
				label:
					c.razaosocial?.trim() ||
					c.nome?.trim() ||
					c.cnpjcpf?.trim() ||
					"Cliente sem nome",
			})),
		[clientes],
	);

	const exigeCliente =
		pagamentoPdvExigeCliente(pagamentos) ||
		(formaErpSelecionada?.aprazo === 1 && passo === "valor");
	const emitirNfe55Cnpj = useEmitirNfe55Cnpj(empresa?.id);
	const clienteSelecionado = clientes.find((c) => c.id === identidade);
	const documentoCliente = (clienteSelecionado?.cnpjcpf ?? "").replace(
		/\D/g,
		"",
	);
	const clienteCnpj = documentoCliente.length === 14;

	const descontoNum = parseValor(desconto);
	const taxaServicoNum = parseValor(taxaServico);
	const couvertNum = parseValor(couvert);
	const total = modoFatiaItens
		? subtotal
		: calcularTotalComTaxas(subtotal, descontoNum, taxaServicoNum, couvertNum);
	const pago = totalPagamentosParciais(pagamentos);
	const restante = Math.max(0, arredondarMoeda(total - pago));

	useEffect(() => {
		if (!open) {
			setPasso("selecao");
			setPagamentos([]);
			setMeioSelecionado(null);
			setFormaErpSelecionada(null);
			setIdentidade("");
			setIdcondicaopagto("");
			setValorParcial("");
			setDescontoInterno("");
			setTaxaServicoInterno("");
			setCouvertInterno("");
			setAjustesAbertos(false);
			setCupomDados(null);
			setFinalizando(false);
			return;
		}

		if (pagamentoInicial) {
			setPasso("selecao");
			setPagamentos(fecharContaFormToPagamentosParciais(pagamentoInicial));
			setMeioSelecionado(null);
			setFormaErpSelecionada(null);
			setIdentidade("");
			setIdcondicaopagto("");
			setValorParcial("");
			setDescontoInterno(pagamentoInicial.desconto ?? "");
			setTaxaServicoInterno(pagamentoInicial.valortaxaservico ?? "");
			setCouvertInterno(pagamentoInicial.valorcouverartistico ?? "");
			setAjustesAbertos(false);
			setCupomDados(null);
			setFinalizando(false);
		}
	}, [open, pagamentoInicial]);

	const selecionarMeio = (meio: MeioPagamentoPdv) => {
		if (modoFatiaItens && idsItensSelecionados.length === 0) {
			toast.error("Selecione ao menos um item para pagar");
			return;
		}

		const info = MEIOS_PAGAMENTO_PDV.find((m) => m.id === meio);
		if (!info) return;

		setFormaErpSelecionada(null);
		setMeioSelecionado(meio);
		setValorParcial(restante > 0 ? arredondarMoeda(restante).toFixed(2) : "");
		setPasso("valor");
	};

	const selecionarFormaErp = (forma: TipoDocumentoFinanceiro) => {
		if (modoFatiaItens && idsItensSelecionados.length === 0) {
			toast.error("Selecione ao menos um item para pagar");
			return;
		}

		setMeioSelecionado(null);
		setFormaErpSelecionada(forma);
		setValorParcial(restante > 0 ? arredondarMoeda(restante).toFixed(2) : "");
		setPasso("valor");
	};

	const tentarAvancarPagamentos = (novosPagamentos: PagamentoParcialPdv[]) => {
		const novoPago = totalPagamentosParciais(novosPagamentos);

		if (pagamentoCobreTotal(novoPago, total)) {
			if (pagamentoPdvExigeCliente(novosPagamentos) && !identidade.trim()) {
				toast.error("Selecione o cliente para pagamento a prazo");
				return;
			}
			setPagamentos(novosPagamentos);
			void finalizarVenda(novosPagamentos);
			return;
		}

		setPagamentos(novosPagamentos);
		setMeioSelecionado(null);
		setFormaErpSelecionada(null);
		setValorParcial("");
		setPasso("selecao");
		toast.info(
			`Restam ${formatCurrency(arredondarMoeda(total - novoPago))} para pagar`,
		);
	};

	const confirmarValorParcial = () => {
		const valor = parseValor(valorParcial);
		if (valor <= 0) {
			toast.error("Informe um valor maior que zero");
			return;
		}

		if (formaErpSelecionada) {
			if (formaErpSelecionada.aprazo === 1 && !identidade.trim()) {
				toast.error("Selecione o cliente para pagamento a prazo");
				return;
			}

			const novosPagamentos: PagamentoParcialPdv[] = [
				...pagamentos,
				{
					tipo: "erp",
					idtipodocumentofinanceiro: formaErpSelecionada.id,
					valor,
					label: formaErpSelecionada.descricao,
					aprazo: formaErpSelecionada.aprazo === 1,
				},
			];
			tentarAvancarPagamentos(novosPagamentos);
			return;
		}

		const info = MEIOS_PAGAMENTO_PDV.find((m) => m.id === meioSelecionado);
		if (!info) return;

		const novosPagamentos: PagamentoParcialPdv[] = [
			...pagamentos,
			{
				tipo: "meio",
				meio: info.id,
				valor,
				label: info.label,
			},
		];
		tentarAvancarPagamentos(novosPagamentos);
	};

	const removerPagamento = (indice: number) => {
		setPagamentos((atual) => atual.filter((_, i) => i !== indice));
		setMeioSelecionado(null);
		setFormaErpSelecionada(null);
		setValorParcial("");
		setPasso("selecao");
	};

	const limparPagamentos = () => {
		setPagamentos([]);
		setMeioSelecionado(null);
		setFormaErpSelecionada(null);
		setValorParcial("");
		setPasso("selecao");
	};

	const confirmarPagamentosAtuais = () => {
		if (!pagamentoCobreTotal(pago, total)) {
			toast.error("O valor pago ainda não cobre o total");
			return;
		}
		void finalizarVenda(pagamentos);
	};

	const finalizarVenda = async (pagamentosFinais: PagamentoParcialPdv[]) => {
		if (pagamentoPdvExigeCliente(pagamentosFinais) && !identidade.trim()) {
			toast.error("Selecione o cliente para pagamento a prazo");
			return;
		}

		const pagamentosMeio = pagamentosFinais.filter(isPagamentoMeioPdv);
		const formData: FecharContaFormData = {
			...pagamentosToFecharContaForm(pagamentosMeio, {
				desconto: descontoNum,
				taxaServico: taxaServicoNum,
				couvert: couvertNum,
			}),
			...(identidade.trim() ? { identidade: identidade.trim() } : {}),
			...(idcondicaopagto.trim()
				? { idcondicaopagto: idcondicaopagto.trim() }
				: {}),
			...(extrairPagamentosErpForm(pagamentosFinais).length > 0
				? { pagamentosErp: extrairPagamentosErpForm(pagamentosFinais) }
				: {}),
		};
		const troco = calcularTroco(total, formData);

		setFinalizando(true);
		try {
			const resultado = await onConfirmarVenda(formData);
			const idsPagosNestafatia = new Set(idsItensSelecionados);
			const itensCupomFinal =
				modoFatiaItens && itensContaMesa
					? itensContaMesa.map((item) => ({
							nome: item.nomeproduto,
							quantidade: item.quantidade,
							precounitario: item.precounitario,
							pago:
								itemContaMesaEstaPago(item) || idsPagosNestafatia.has(item.id),
						}))
					: itens;

			setCupomDados({
				vendaId: resultado?.vendaId,
				empresaNome,
				dataHora: new Date(),
				itens: itensCupomFinal,
				subtotal,
				desconto: descontoNum,
				taxaServico: taxaServicoNum,
				couvert: couvertNum,
				total,
				pagamentos: pagamentosFinais,
				troco,
				contexto,
				nfce: resultado?.nfce
					? {
							...resultado.nfce,
							ambiente: resultado.nfce.ambiente ?? ambienteNfce ?? undefined,
						}
					: undefined,
			});
			setPasso("cupom");
		} catch {
			setPasso("selecao");
		} finally {
			setFinalizando(false);
		}
	};

	const handleFecharCupom = () => {
		if (modoFatiaItens) {
			setPasso("selecao");
			setPagamentos([]);
			setMeioSelecionado(null);
			setFormaErpSelecionada(null);
			setValorParcial("");
			setIdentidade("");
			setIdcondicaopagto("");
			setCupomDados(null);
			onFatiaParcialConcluida?.();
			onOpenChange(false);
			return;
		}

		onOpenChange(false);
		onVendaConcluida?.();
	};

	const processando = isPending || finalizando;
	const meioAtual = MEIOS_PAGAMENTO_PDV.find((m) => m.id === meioSelecionado);
	const labelPagamentoAtual =
		meioAtual?.label ?? formaErpSelecionada?.descricao ?? "Pagamento";

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (passo === "cupom" && !next) {
					handleFecharCupom();
					return;
				}
				onOpenChange(next);
			}}
		>
			<DialogContent
				className={
					passo === "cupom"
						? "flex max-h-[95vh] flex-col sm:max-w-lg"
						: modoFatiaItens
							? "max-h-[90vh] overflow-y-auto sm:max-w-lg"
							: "max-h-[90vh] overflow-y-auto sm:max-w-md"
				}
			>
				{passo === "cupom" && cupomDados ? (
					<CupomNaoFiscal dados={cupomDados} onFechar={handleFecharCupom} />
				) : passo === "valor" && (meioAtual || formaErpSelecionada) ? (
					<>
						<DialogHeader>
							<DialogTitle>Pagamento — {labelPagamentoAtual}</DialogTitle>
							<DialogDescription>
								Informe o valor recebido nesta forma de pagamento.
							</DialogDescription>
						</DialogHeader>

						<AvisoAmbienteNfe ambiente={ambienteNfce} className="text-xs" />

						{formaErpSelecionada?.aprazo === 1 && (
							<FieldGroup className="gap-3">
								<Field>
									<FieldLabel>Cliente *</FieldLabel>
									<Combobox
										options={opcoesClientes}
										value={identidade}
										onChange={setIdentidade}
										placeholder="Selecionar cliente..."
										searchPlaceholder="Buscar cliente..."
										emptyMessage="Nenhum cliente encontrado."
										disabled={processando}
									/>
									{clienteCnpj ? (
										<p className="text-xs text-amber-700 dark:text-amber-400">
											{emitirNfe55Cnpj
												? "Esta venda sairá em NF-e 55. O DANFE será aberto após a autorização."
												: "Cliente com CNPJ exige NF-e 55. Ative a opção nas configurações do PDV ou remova o cliente para vender como consumidor."}
										</p>
									) : null}
								</Field>
								<Field>
									<FieldLabel>Condição de pagamento</FieldLabel>
									<Select
										value={idcondicaopagto || "none"}
										onValueChange={(v) =>
											setIdcondicaopagto(v === "none" ? "" : v)
										}
										disabled={processando}
									>
										<SelectTrigger>
											<SelectValue placeholder="À vista (1 parcela)" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">À vista (1 parcela)</SelectItem>
											{condicoesPagamento.map((condicao) => (
												<SelectItem key={condicao.id} value={condicao.id}>
													{condicao.codigo
														? `${condicao.codigo} - ${condicao.descricao}`
														: condicao.descricao}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</Field>
							</FieldGroup>
						)}

						<div className="rounded-lg bg-muted/50 p-4 text-center">
							<p className="text-sm text-muted-foreground">Restante a pagar</p>
							<p className="text-2xl font-bold text-primary">
								{formatCurrency(restante)}
							</p>
							{pago > 0 && (
								<p className="mt-1 text-xs text-muted-foreground">
									Já pago: {formatCurrency(pago)} de {formatCurrency(total)}
								</p>
							)}
						</div>

						<FieldGroup>
							<Field>
								<FieldLabel>Valor — {labelPagamentoAtual}</FieldLabel>
								<MoneyInput
									value={valorParcial}
									onChange={setValorParcial}
									placeholder="R$ 0,00"
									autoFocus
								/>
							</Field>
						</FieldGroup>

						<div className="mt-4 flex gap-2">
							<Button
								type="button"
								variant="outline"
								className="flex-1"
								disabled={processando}
								onClick={() => {
									setMeioSelecionado(null);
									setFormaErpSelecionada(null);
									setValorParcial("");
									setPasso("selecao");
								}}
							>
								<IconArrowLeft className="size-4" />
								Voltar
							</Button>
							<Button
								type="button"
								className="flex-1"
								disabled={processando}
								onClick={confirmarValorParcial}
							>
								{processando ? "Processando..." : "Confirmar pagamento"}
							</Button>
						</div>
					</>
				) : (
					<>
						<DialogHeader>
							<DialogTitle>{titulo}</DialogTitle>
							<DialogDescription>
								{modoFatiaItens
									? "Selecione os itens desta fatia e escolha a forma de pagamento."
									: "Selecione a forma de pagamento e informe o valor."}
							</DialogDescription>
						</DialogHeader>

						{modoFatiaItens && itensContaMesa && itensContaMesa.length > 0 && (
							<div className="space-y-2 rounded-lg border p-3">
								<div className="flex items-center justify-between gap-2">
									<p className="text-sm font-medium">Itens da comanda</p>
									{onSelecionarTodosPendentes && (
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="h-7 px-2 text-xs"
											disabled={processando}
											onClick={onSelecionarTodosPendentes}
										>
											Selecionar pendentes
										</Button>
									)}
								</div>
								<div className="max-h-40 space-y-1 overflow-y-auto">
									{itensContaMesa.map((item) => {
										const pago = itemContaMesaEstaPago(item);
										const qty = parseValor(item.quantidade);
										const totalItem = qty * parseValor(item.precounitario);
										const selecionado = idsItensSelecionados.includes(item.id);

										return (
											<label
												key={item.id}
												className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted/50"
											>
												<span className="flex min-w-0 flex-1 items-center gap-2">
													<Checkbox
														checked={pago ? true : selecionado}
														disabled={pago || processando}
														onCheckedChange={() => {
															if (!pago) {
																onToggleItemConta?.(item.id);
															}
														}}
														aria-label={`Selecionar ${item.nomeproduto}`}
													/>
													<span
														className={
															pago
																? "truncate line-through text-muted-foreground"
																: "truncate"
														}
													>
														{qty}x {item.nomeproduto}
														{pago && (
															<span className="ml-1 text-xs">(pago)</span>
														)}
													</span>
												</span>
												<span
													className={
														pago ? "text-muted-foreground line-through" : ""
													}
												>
													{formatCurrency(totalItem)}
												</span>
											</label>
										);
									})}
								</div>
								{modoFatiaItens && idsItensSelecionados.length > 0 && (
									<p className="text-xs text-muted-foreground">
										Total selecionado:{" "}
										<span className="font-medium text-foreground">
											{formatCurrency(total)}
										</span>
									</p>
								)}
							</div>
						)}

						<AvisoAmbienteNfe ambiente={ambienteNfce} className="text-xs" />

						<div className="rounded-lg bg-muted/50 p-4 text-center">
							<p className="text-sm text-muted-foreground">
								{pago > 0 ? "Restante a pagar" : "Total a pagar"}
							</p>
							<p className="text-3xl font-bold text-primary">
								{formatCurrency(pago > 0 ? restante : total)}
							</p>
							{pago > 0 && (
								<p className="mt-1 text-xs text-muted-foreground">
									Total: {formatCurrency(total)} · Pago: {formatCurrency(pago)}
								</p>
							)}
							{pago === 0 && (
								<p className="mt-1 text-xs text-muted-foreground">
									Subtotal: {formatCurrency(subtotal)}
								</p>
							)}
						</div>

						{pagamentos.length > 0 && (
							<div className="space-y-2 rounded-lg border p-3 text-sm">
								<div className="flex items-center justify-between gap-2">
									<p className="font-medium text-muted-foreground">
										Pagamentos registrados
									</p>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="h-7 px-2 text-xs"
										disabled={processando}
										onClick={limparPagamentos}
									>
										Limpar tudo
									</Button>
								</div>
								{pagamentos.map((p, i) => (
									<div
										key={`${p.tipo}-${p.label}-${i}`}
										className="flex items-center justify-between gap-2"
									>
										<span>{p.label}</span>
										<div className="flex items-center gap-2">
											<span>{formatCurrency(p.valor)}</span>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												className="size-7 text-destructive hover:text-destructive"
												disabled={processando}
												aria-label={`Remover pagamento ${p.label}`}
												onClick={() => removerPagamento(i)}
											>
												<IconTrash className="size-4" />
											</Button>
										</div>
									</div>
								))}
							</div>
						)}

						{exigeCliente && passo === "selecao" && (
							<FieldGroup className="gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900 dark:bg-amber-950/20">
								<Field>
									<FieldLabel>Cliente *</FieldLabel>
									<Combobox
										options={opcoesClientes}
										value={identidade}
										onChange={setIdentidade}
										placeholder="Selecionar cliente..."
										searchPlaceholder="Buscar cliente..."
										emptyMessage="Nenhum cliente encontrado."
										disabled={processando}
									/>
									<p className="text-xs text-muted-foreground">
										Obrigatório para gerar contas a receber do pagamento a
										prazo.
									</p>
									{clienteCnpj ? (
										<p className="text-xs text-amber-700 dark:text-amber-400">
											{emitirNfe55Cnpj
												? "Esta venda sairá em NF-e 55. O DANFE será aberto após a autorização."
												: "Cliente com CNPJ exige NF-e 55. Ative a opção nas configurações do PDV ou remova o cliente para vender como consumidor."}
										</p>
									) : null}
								</Field>
								<Field>
									<FieldLabel>Condição de pagamento</FieldLabel>
									<Select
										value={idcondicaopagto || "none"}
										onValueChange={(v) =>
											setIdcondicaopagto(v === "none" ? "" : v)
										}
										disabled={processando}
									>
										<SelectTrigger>
											<SelectValue placeholder="À vista (1 parcela)" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">À vista (1 parcela)</SelectItem>
											{condicoesPagamento.map((condicao) => (
												<SelectItem key={condicao.id} value={condicao.id}>
													{condicao.codigo
														? `${condicao.codigo} - ${condicao.descricao}`
														: condicao.descricao}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</Field>
							</FieldGroup>
						)}

						{!exigeCliente && passo === "selecao" && (
							<FieldGroup className="gap-3 rounded-lg border p-3">
								<Field>
									<FieldLabel>Cliente (opcional)</FieldLabel>
									<Combobox
										options={opcoesClientes}
										value={identidade}
										onChange={setIdentidade}
										placeholder="Consumidor não identificado"
										searchPlaceholder="Buscar cliente..."
										emptyMessage="Nenhum cliente encontrado."
										disabled={processando}
									/>
									{clienteCnpj ? (
										<p className="text-xs text-amber-700 dark:text-amber-400">
											{emitirNfe55Cnpj
												? "Esta venda sairá em NF-e 55. O DANFE será aberto após a autorização."
												: "Cliente com CNPJ exige NF-e 55. Ative a opção nas configurações do PDV ou remova o cliente para vender como consumidor."}
										</p>
									) : null}
								</Field>
							</FieldGroup>
						)}

						{!modoFatiaItens && (
							<Collapsible
								open={ajustesAbertos}
								onOpenChange={setAjustesAbertos}
							>
								<CollapsibleTrigger asChild>
									<Button type="button" variant="ghost" className="w-full">
										{ajustesAbertos
											? "Ocultar ajustes"
											: "Desconto, taxa e couvert"}
									</Button>
								</CollapsibleTrigger>
								<CollapsibleContent>
									<FieldGroup className="mt-2 gap-3">
										<Field>
											<FieldLabel>Desconto</FieldLabel>
											<MoneyInput
												value={desconto}
												onChange={setDesconto}
												placeholder="R$ 0,00"
											/>
										</Field>
										<Field>
											<FieldLabel>Taxa de serviço</FieldLabel>
											<MoneyInput
												value={taxaServico}
												onChange={setTaxaServico}
												placeholder="R$ 0,00"
											/>
										</Field>
										<Field>
											<FieldLabel>Couvert artístico</FieldLabel>
											<MoneyInput
												value={couvert}
												onChange={setCouvert}
												placeholder="R$ 0,00"
											/>
										</Field>
									</FieldGroup>
								</CollapsibleContent>
							</Collapsible>
						)}

						{modoFatiaItens && (
							<Collapsible
								open={ajustesAbertos}
								onOpenChange={setAjustesAbertos}
							>
								<CollapsibleTrigger asChild>
									<Button type="button" variant="ghost" className="w-full">
										{ajustesAbertos
											? "Ocultar ajustes"
											: "Desconto, taxa e couvert"}
									</Button>
								</CollapsibleTrigger>
								<CollapsibleContent>
									<FieldGroup className="mt-2 gap-3">
										<Field>
											<FieldLabel>Desconto (conta inteira)</FieldLabel>
											<MoneyInput
												value={desconto}
												onChange={setDesconto}
												placeholder="R$ 0,00"
											/>
										</Field>
										<Field>
											<FieldLabel>Taxa de serviço (conta inteira)</FieldLabel>
											<MoneyInput
												value={taxaServico}
												onChange={setTaxaServico}
												placeholder="R$ 0,00"
											/>
										</Field>
										<Field>
											<FieldLabel>Couvert artístico (conta inteira)</FieldLabel>
											<MoneyInput
												value={couvert}
												onChange={setCouvert}
												placeholder="R$ 0,00"
											/>
										</Field>
									</FieldGroup>
								</CollapsibleContent>
							</Collapsible>
						)}

						<div className="grid grid-cols-2 gap-3">
							{MEIOS_PAGAMENTO_PDV.map((meio) => {
								const Icon = ICONES_MEIO[meio.id];
								return (
									<button
										key={meio.id}
										type="button"
										disabled={processando || restante <= 0}
										onClick={() => selecionarMeio(meio.id)}
										className="flex flex-col items-center gap-2 rounded-xl border-2 border-border bg-card p-4 transition-colors hover:border-primary hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
									>
										<Icon className="size-8 text-primary" />
										<span className="font-medium">{meio.label}</span>
									</button>
								);
							})}
						</div>

						{formasErpAprazo.length > 0 && (
							<div className="space-y-2">
								<p className="text-sm font-medium text-muted-foreground">
									A prazo (ERP)
								</p>
								<div className="grid grid-cols-2 gap-3">
									{formasErpAprazo.map((forma) => (
										<button
											key={forma.id}
											type="button"
											disabled={processando || restante <= 0}
											onClick={() => selecionarFormaErp(forma)}
											className="flex flex-col items-center gap-2 rounded-xl border-2 border-border bg-card p-4 transition-colors hover:border-primary hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
										>
											<IconFileInvoice className="size-8 text-primary" />
											<span className="text-center text-sm font-medium">
												{forma.descricao}
											</span>
										</button>
									))}
								</div>
							</div>
						)}

						{pagamentoCobreTotal(pago, total) && (
							<Button
								type="button"
								className="w-full"
								disabled={processando || (exigeCliente && !identidade.trim())}
								onClick={confirmarPagamentosAtuais}
							>
								{processando
									? "Processando..."
									: pagamentoInicial
										? "Confirmar reemissão"
										: "Finalizar venda"}
							</Button>
						)}

						<Button
							type="button"
							variant="outline"
							className="w-full"
							onClick={() => onOpenChange(false)}
							disabled={processando}
						>
							Cancelar
						</Button>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
