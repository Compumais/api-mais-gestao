"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ExternalLink, Loader2, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Combobox } from "@/components/ui/combobox";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { getSessionToken } from "@/lib/auth-token";
import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import { cestService } from "@/services/cest.service";
import { type Produto, produtosService } from "@/services/produtos.service";
import { taxaUfService } from "@/services/taxauf.service";
import {
	aplicarTributacaoPadraoNaturezaNoItem,
	type NaturezaTributacaoPadraoItem,
	naturezaPorCodigoCfop,
} from "@/util/aplicar-tributacao-padrao-natureza-item";
import {
	cstSemIcmsProprio,
	round2,
} from "@/util/calcular-totais-fiscais-emissao-nfe";
import {
	OPCOES_CSOSN,
	OPCOES_CST_ICMS,
	OPCOES_CST_PIS_COFINS,
} from "@/util/cst-produto-util";
import {
	formatarTextoEstoqueItemEmissao,
	quantidadeEstoqueParaExibicao,
} from "@/util/estoque-item-emissao-nfe";
import {
	codigoCfopPorId,
	empresaUsaCsosn,
	itemEmissaoPodeSerConfirmado,
	itemEmissaoRequerCest,
	itemEmissaoSemTributacaoCompleta,
	itemPrecisaAliquotaIcmsParaSt,
	mapearProdutoParaItemNfe,
	mapearTributacaoCfopParaItem,
	normalizarGtinItemFormulario,
	normalizarTributacaoItemFormulario,
	preencherItemComCadastro,
	prepararItemEmissaoFormulario,
	sugerirIcmsStPeloMva,
} from "@/util/mapear-produto-item-nfe";
import { resolverIcmsItemDeTaxaUf } from "@/util/resolver-icms-taxa-uf";
import {
	precisaInformarPrecoInsercaoNatureza,
	tipoValorPrecoPorCodigoCfop,
} from "@/util/resolver-valor-unitario-natureza";
import { BlocoLotesItemNfe } from "./bloco-lotes-item-nfe";
import { ModalPrecoInsercaoItemNfe } from "./modal-preco-insercao-item-nfe";

async function resolverCestCodigoProduto(produto: {
	cestCodigo?: string | null;
	idcest?: string | null;
	cest?: string | number | null;
}): Promise<string | undefined> {
	const direto = produto.cestCodigo?.replace(/\D/g, "");
	if (direto && direto.length === 7 && !/^0+$/.test(direto)) {
		return direto;
	}

	if (produto.idcest) {
		try {
			const cest = await cestService.buscar(produto.idcest);
			const codigo = cest.codigo?.replace(/\D/g, "") ?? "";
			if (codigo.length === 7 && !/^0+$/.test(codigo)) {
				return codigo;
			}
		} catch {
			// Continua tentando o campo legado abaixo.
		}
	}

	const legado = String(produto.cest ?? "").replace(/\D/g, "");
	if (legado.length === 7 && !/^0+$/.test(legado)) {
		return legado;
	}

	return undefined;
}

const OPCOES_ORIGEM = [
	{ value: "0", label: "0 - Nacional" },
	{ value: "1", label: "1 - Estrangeira (importação direta)" },
	{ value: "2", label: "2 - Estrangeira (adquirida no mercado interno)" },
	{ value: "3", label: "3 - Nacional (conteúdo importação > 40%)" },
	{ value: "4", label: "4 - Nacional (processos produtivos básicos)" },
	{ value: "5", label: "5 - Nacional (conteúdo importação <= 40%)" },
	{ value: "6", label: "6 - Estrangeira (importação direta, sem similar)" },
	{
		value: "7",
		label: "7 - Estrangeira (adquirida no mercado interno, sem similar)",
	},
	{ value: "8", label: "8 - Nacional (conteúdo importação > 70%)" },
];

interface ModalItemEmissaoProps {
	open: boolean;
	onClose: () => void;
	onConfirmar: (item: ItemNfe) => void;
	idempresa: string;
	crt?: number | null;
	itemParaEditar?: ItemNfe | null;
	cfopSaidaPadrao?: string;
	cfopOpcoes?: { value: string; label: string }[];
	cfopsReferencia?: Array<
		NaturezaTributacaoPadraoItem & {
			id: string;
			codigo: string;
			tipovalorpreco?: number | null;
		}
	>;
	ufEmpresa?: string | null;
	devolucaoCompra?: boolean;
	idlocalestoque?: string;
}

const ITEM_NOVO: ItemNfe = {
	descricao: "",
	ncm: "",
	cfop: "",
	unidade: "UN",
	quantidade: 1,
	valorUnitario: 0,
	orig: 0,
};

const CFOP_COMUNS = [
	{
		value: "5102",
		label:
			"5102 — Venda de mercadoria adquirida ou recebida de terceiros (dentro do estado)",
	},
	{
		value: "5405",
		label: "5405 — Venda de mercadoria com ST (dentro do estado)",
	},
	{
		value: "5101",
		label: "5101 — Venda de produto industrializado (dentro do estado)",
	},
	{
		value: "6102",
		label:
			"6102 — Venda de mercadoria adquirida ou recebida de terceiros (fora do estado)",
	},
	{
		value: "6101",
		label: "6101 — Venda de produto industrializado (fora do estado)",
	},
	{
		value: "6403",
		label: "6403 — Venda de mercadoria com ST (fora do estado)",
	},
];

const formatarMoeda = (v: number) =>
	new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(v);

export function ModalItemEmissao({
	open,
	onClose,
	onConfirmar,
	idempresa,
	crt,
	itemParaEditar,
	cfopSaidaPadrao = "",
	cfopOpcoes = CFOP_COMUNS,
	cfopsReferencia = [],
	ufEmpresa,
	devolucaoCompra = false,
	idlocalestoque,
}: ModalItemEmissaoProps) {
	const searchRef = useRef<HTMLInputElement>(null);
	const [busca, setBusca] = useState("");
	const [buscaDebounced, setBuscaDebounced] = useState("");
	const [item, setItem] = useState<ItemNfe>({ ...ITEM_NOVO });
	const [carregandoProduto, setCarregandoProduto] = useState(false);
	const [precoInsercaoPendente, setPrecoInsercaoPendente] = useState<{
		produto: Produto;
		itemMapeado: ItemNfe;
	} | null>(null);

	useEffect(() => {
		const timer = window.setTimeout(() => setBuscaDebounced(busca), 300);
		return () => window.clearTimeout(timer);
	}, [busca]);

	const { data: produtosData, isFetching: buscandoProdutos } = useQuery({
		queryKey: ["produtos-emissao-busca", idempresa, buscaDebounced],
		queryFn: () =>
			produtosService.listar({
				idempresa,
				q: buscaDebounced.trim() || undefined,
				page: 1,
				limit: 20,
				inativo: 0,
			}),
		enabled: !!idempresa && open,
		staleTime: 0,
		refetchOnWindowFocus: true,
	});

	const produtos = produtosData?.data ?? [];

	const { data: produtoEstoque } = useQuery({
		queryKey: [
			"produto-estoque-emissao",
			idempresa,
			item.idproduto,
			idlocalestoque ?? null,
		],
		queryFn: () => produtosService.buscar(item.idproduto ?? ""),
		enabled: open && !!idempresa && !!item.idproduto,
		staleTime: 0,
	});

	const estoqueExibido =
		item.idproduto && produtoEstoque?.id === item.idproduto
			? quantidadeEstoqueParaExibicao(produtoEstoque)
			: null;

	const usaCsosn = empresaUsaCsosn(crt);

	const idCfopReferencia = useMemo(() => {
		const codigo = cfopSaidaPadrao || item.cfop;
		if (!codigo) return undefined;
		return cfopsReferencia.find((cfop) => cfop.codigo === codigo)?.id;
	}, [cfopSaidaPadrao, item.cfop, cfopsReferencia]);

	const cfopOpcoesUnicas = useMemo(() => {
		const porCodigo = new Map<string, { value: string; label: string }>();
		for (const opcao of cfopOpcoes) {
			if (!opcao.value || porCodigo.has(opcao.value)) continue;
			porCodigo.set(opcao.value, opcao);
		}
		return Array.from(porCodigo.values());
	}, [cfopOpcoes]);

	useEffect(() => {
		if (!open) return;

		let cancelado = false;

		async function carregarItem() {
			if (itemParaEditar) {
				const itemNormalizado = prepararItemEmissaoFormulario(
					itemParaEditar,
					usaCsosn,
				);
				setItem(itemNormalizado);
				setBusca(itemNormalizado.descricao ?? "");

				const cestInvalido =
					!itemNormalizado.cest ||
					/^0+$/.test(itemNormalizado.cest.replace(/\D/g, ""));
				const precisaHidratacao =
					Boolean(itemNormalizado.idproduto) &&
					(!itemNormalizado.ean ||
						cestInvalido ||
						itemNormalizado.controlaLote == null ||
						itemEmissaoSemTributacaoCompleta(itemNormalizado, usaCsosn));

				if (precisaHidratacao && itemNormalizado.idproduto) {
					setCarregandoProduto(true);
					try {
						const produto = await produtosService.buscar(
							itemNormalizado.idproduto,
						);
						if (cancelado) return;
						const cestCodigo = await resolverCestCodigoProduto(produto);
						if (cancelado) return;
						const cfopCadastro =
							codigoCfopPorId(produto.idcfopsaida, cfopsReferencia) ||
							itemNormalizado.cfop ||
							cfopSaidaPadrao;
						const doCadastro = mapearProdutoParaItemNfe(
							{ ...produto, cestCodigo: cestCodigo ?? produto.cestCodigo },
							cfopCadastro,
							usaCsosn,
							tipoValorPrecoPorCodigoCfop(
								cfopSaidaPadrao || cfopCadastro,
								cfopsReferencia,
							),
						);
						const mesclado = preencherItemComCadastro(
							itemNormalizado,
							doCadastro,
						);
						const comNatureza = aplicarTributacaoPadraoNaturezaNoItem(
							mesclado,
							naturezaPorCodigoCfop(
								mesclado.cfop || cfopSaidaPadrao,
								cfopsReferencia,
							),
							usaCsosn,
						);
						setItem(
							prepararItemEmissaoFormulario(
								{
									...comNatureza,
									...sugerirIcmsStPeloMva(comNatureza),
								},
								usaCsosn,
							),
						);
					} catch {
						// Mantém o item já carregado se o cadastro não estiver disponível.
					} finally {
						if (!cancelado) setCarregandoProduto(false);
					}
				}
			} else {
				setItem({ ...ITEM_NOVO, cfop: cfopSaidaPadrao });
				setBusca("");
				setPrecoInsercaoPendente(null);
			}
			setTimeout(() => searchRef.current?.focus(), 100);
		}

		void carregarItem();
		return () => {
			cancelado = true;
		};
	}, [open, itemParaEditar, cfopSaidaPadrao, usaCsosn, cfopsReferencia]);

	async function finalizarSelecaoProduto(
		produto: Produto,
		itemMapeadoInicial: ItemNfe,
	) {
		let itemMapeado = {
			...itemMapeadoInicial,
			...normalizarTributacaoItemFormulario(itemMapeadoInicial, usaCsosn),
			...sugerirIcmsStPeloMva(itemMapeadoInicial),
		};

		if (produto.idtaxauf && ufEmpresa && !usaCsosn) {
			try {
				const taxa = await taxaUfService.buscar(produto.idtaxauf, idempresa);
				const valorProduto =
					(itemMapeado.quantidade || 0) * (itemMapeado.valorUnitario || 0);
				const icmsTaxa = resolverIcmsItemDeTaxaUf(
					taxa,
					ufEmpresa,
					valorProduto,
				);
				itemMapeado = {
					...itemMapeado,
					...icmsTaxa,
					...(icmsTaxa.aliquotaIcms != null
						? {
								valorIcms:
									Math.round(
										((icmsTaxa.baseIcms * icmsTaxa.aliquotaIcms) / 100) * 100,
									) / 100,
							}
						: {}),
				};
			} catch {
				// Mantém ICMS manual quando a taxa UF não estiver disponível.
			}
		}

		setBusca(produto.nome);
		setItem(itemMapeado);
	}

	async function selecionarProduto(idproduto: string) {
		setCarregandoProduto(true);
		try {
			const produto = await produtosService.buscar(idproduto);
			const cestCodigo = await resolverCestCodigoProduto(produto);
			const cfop =
				codigoCfopPorId(produto.idcfopsaida, cfopsReferencia) ||
				cfopSaidaPadrao ||
				item.cfop;
			const tipovalorpreco = tipoValorPrecoPorCodigoCfop(
				cfopSaidaPadrao || cfop,
				cfopsReferencia,
			);
			let itemMapeado = mapearProdutoParaItemNfe(
				{ ...produto, cestCodigo: cestCodigo ?? produto.cestCodigo },
				cfop,
				usaCsosn,
				tipovalorpreco,
			);

			const naturezaItem =
				naturezaPorCodigoCfop(itemMapeado.cfop || cfop, cfopsReferencia) ??
				naturezaPorCodigoCfop(cfopSaidaPadrao, cfopsReferencia);
			itemMapeado = aplicarTributacaoPadraoNaturezaNoItem(
				itemMapeado,
				naturezaItem,
				usaCsosn,
			);

			const idCfopTributacao =
				naturezaItem?.id || produto.idcfopsaida || idCfopReferencia;
			if (!itemMapeado.cst && !itemMapeado.csosn && idCfopTributacao) {
				try {
					const tributacaoCfop = await produtosService.tributacaoPorCfop(
						idempresa,
						idCfopTributacao,
					);
					itemMapeado = {
						...itemMapeado,
						...mapearTributacaoCfopParaItem(tributacaoCfop, usaCsosn),
					};
				} catch {
					// Mantém item sem tributação quando não houver padrão do CFOP.
				}
			}

			if (
				precisaInformarPrecoInsercaoNatureza(
					tipovalorpreco,
					itemMapeado.valorUnitario,
				)
			) {
				setPrecoInsercaoPendente({ produto, itemMapeado });
				return;
			}

			await finalizarSelecaoProduto(produto, itemMapeado);
		} catch {
			toast.error("Não foi possível carregar os dados fiscais do produto.");
		} finally {
			setCarregandoProduto(false);
		}
	}

	async function confirmarPrecoInsercao(valorUnitario: number) {
		if (!precoInsercaoPendente) return;
		const { produto, itemMapeado } = precoInsercaoPendente;
		setPrecoInsercaoPendente(null);
		setCarregandoProduto(true);
		try {
			await finalizarSelecaoProduto(produto, {
				...itemMapeado,
				valorUnitario,
			});
		} finally {
			setCarregandoProduto(false);
		}
	}

	function cancelarPrecoInsercao() {
		setPrecoInsercaoPendente(null);
	}

	function atualizarCampo<K extends keyof ItemNfe>(
		campo: K,
		valor: ItemNfe[K],
	) {
		setItem((prev) => {
			const atualizado = { ...prev, [campo]: valor };
			if (campo === "quantidade" || campo === "valorUnitario") {
				return {
					...atualizado,
					...sugerirIcmsStPeloMva({
						...atualizado,
						baseIcmsSt: undefined,
						valorIcmsSt: undefined,
					}),
				};
			}
			return atualizado;
		});
	}

	const totalItem = round2((item.quantidade || 0) * (item.valorUnitario || 0));
	const descontoItem = Math.min(
		round2(Math.max(0, item.desconto ?? 0)),
		totalItem,
	);
	const liquidoItem = round2(totalItem - descontoItem);

	function handleConfirmar() {
		const bruto = totalItem;
		const descontoInformado = round2(Math.max(0, item.desconto ?? 0));
		if (descontoInformado > bruto + 0.001) {
			toast.error("O desconto do item não pode ser maior que o valor bruto.");
			return;
		}

		const tributacao = normalizarTributacaoItemFormulario(item, usaCsosn);
		const gtin = normalizarGtinItemFormulario({ ...item, ...tributacao });
		const naturezaItem = naturezaPorCodigoCfop(item.cfop, cfopsReferencia);
		const itemFinal = {
			...item,
			...tributacao,
			...gtin,
			...(naturezaItem?.id ? { idcfop: naturezaItem.id } : {}),
			desconto: descontoInformado > 0 ? descontoInformado : undefined,
			...sugerirIcmsStPeloMva({ ...item, ...tributacao }),
		};

		if (!usaCsosn) {
			if (cstSemIcmsProprio(itemFinal.cst)) {
				// Grupo ICMS40: não persiste base/valor de ICMS próprio.
				itemFinal.baseIcms = undefined;
				itemFinal.valorIcms = undefined;
			} else if (
				itemFinal.valorIcms == null &&
				itemFinal.aliquotaIcms != null &&
				itemFinal.baseIcms != null &&
				descontoInformado === 0
			) {
				itemFinal.valorIcms =
					Math.round(
						((itemFinal.baseIcms * itemFinal.aliquotaIcms) / 100) * 100,
					) / 100;
			}
		} else {
			// Simples: não destaca ICMS próprio (vBC/vICMS). Mantém
			// aliquotaIcmsProprioSt para dedução do ST; limpa aliquotaIcms
			// para não misturar com crédito SN (pCredSN).
			itemFinal.baseIcms = undefined;
			itemFinal.valorIcms = undefined;
			itemFinal.aliquotaIcms = undefined;
			if (
				itemPrecisaAliquotaIcmsParaSt(itemFinal) &&
				itemFinal.aliquotaIcmsProprioSt == null &&
				item.aliquotaIcms != null
			) {
				itemFinal.aliquotaIcmsProprioSt = item.aliquotaIcms;
			}
		}

		onConfirmar(itemFinal);
		onClose();
	}

	const podeConfirmar = itemEmissaoPodeSerConfirmado(item, usaCsosn);

	return (
		<>
			<ModalPrecoInsercaoItemNfe
				open={precoInsercaoPendente != null}
				nomeProduto={precoInsercaoPendente?.produto.nome}
				onConfirmar={(valor) => {
					void confirmarPrecoInsercao(valor);
				}}
				onCancelar={cancelarPrecoInsercao}
			/>
			<Dialog open={open} onOpenChange={(v) => !v && onClose()}>
				<DialogContent className="w-full sm:max-w-3xl lg:max-w-5xl max-h-[90vh] overflow-y-auto overflow-x-hidden">
					<DialogHeader>
						<DialogTitle>
							{itemParaEditar ? "Editar item" : "Adicionar item"}
						</DialogTitle>
					</DialogHeader>

					<div className="space-y-4 py-2">
						{/* Busca de produto */}
						<div className="space-y-1">
							<div className="flex items-center justify-between gap-2">
								<span className="text-sm font-medium text-muted-foreground block">
									Produto
								</span>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 gap-1.5 text-xs"
									onClick={() => {
										getSessionToken();
										window.open(
											"/produtos/novo",
											"_blank",
											"noopener,noreferrer",
										);
									}}
								>
									<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
									Cadastrar produto
								</Button>
							</div>
							<div className="relative">
								<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
								<Input
									ref={searchRef}
									className="pl-9"
									placeholder="Buscar por nome, código ou código de barras..."
									value={busca}
									onChange={(e) => {
										const valor = e.target.value;
										setBusca(valor);
										setItem((prev) => ({
											...prev,
											descricao: valor,
											...(valor.trim() === ""
												? {
														idproduto: undefined,
														codigoProduto: undefined,
													}
												: {}),
										}));
									}}
								/>
							</div>

							{/* Lista de sugestões */}
							{carregandoProduto && (
								<p className="text-xs text-muted-foreground flex items-center gap-2 px-1">
									<Loader2 className="h-3.5 w-3.5 animate-spin" />
									Carregando tributação do produto...
								</p>
							)}

							{busca.length > 0 &&
								!item.idproduto &&
								!carregandoProduto &&
								produtos.length > 0 && (
									<div className="rounded-md border bg-popover text-popover-foreground shadow-md max-h-40 overflow-y-auto">
										{produtos.map((p) => (
											<button
												key={p.id}
												type="button"
												className="w-full text-left px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors flex items-center justify-between gap-3"
												onClick={() => selecionarProduto(p.id)}
											>
												<span className="font-medium truncate">{p.nome}</span>
												<span className="text-muted-foreground text-xs shrink-0">
													{p.preco ? formatarMoeda(parseFloat(p.preco)) : "—"}
												</span>
											</button>
										))}
									</div>
								)}

							{busca.length > 0 &&
								!item.idproduto &&
								!carregandoProduto &&
								!buscandoProdutos &&
								produtos.length === 0 && (
									<p className="text-xs text-muted-foreground px-1">
										Nenhum produto encontrado.
									</p>
								)}
						</div>

						{/* Campos do item */}
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
							<div className="space-y-1">
								<label
									className="text-sm font-medium text-muted-foreground block"
									htmlFor="item-quantidade"
								>
									Quantidade
									{estoqueExibido != null ? (
										<span
											className="ml-1 font-normal"
											data-testid="estoque-item-emissao"
										>
											{formatarTextoEstoqueItemEmissao(estoqueExibido)}
										</span>
									) : null}
								</label>
								<Input
									id="item-quantidade"
									type="number"
									min="0.001"
									step="0.001"
									value={item.quantidade}
									onChange={(e) =>
										atualizarCampo(
											"quantidade",
											parseFloat(e.target.value) || 0,
										)
									}
								/>
							</div>

							<div className="space-y-1">
								<label
									className="text-sm font-medium text-muted-foreground block"
									htmlFor="item-unidade"
								>
									Unidade
								</label>
								<Input
									id="item-unidade"
									value={item.unidade}
									maxLength={6}
									onChange={(e) =>
										atualizarCampo("unidade", e.target.value.toUpperCase())
									}
								/>
							</div>

							<div className="space-y-1">
								<label
									className="text-sm font-medium text-muted-foreground block"
									htmlFor="item-valor-unitario"
								>
									Vlr Unitário
								</label>
								<MoneyInput
									id="item-valor-unitario"
									value={String(item.valorUnitario ?? 0)}
									onChange={(v) =>
										atualizarCampo("valorUnitario", v ? parseFloat(v) : 0)
									}
								/>
							</div>

							<div className="space-y-1">
								<label
									className="text-sm font-medium text-muted-foreground block"
									htmlFor="item-desconto"
								>
									Desconto
								</label>
								<MoneyInput
									id="item-desconto"
									value={String(item.desconto ?? 0)}
									onChange={(v) =>
										atualizarCampo("desconto", v ? parseFloat(v) : 0)
									}
								/>
							</div>
						</div>
						<p className="text-xs text-muted-foreground">
							Bruto {formatarMoeda(totalItem)} · Desconto{" "}
							{formatarMoeda(descontoItem)} · Líquido{" "}
							{formatarMoeda(liquidoItem)}
						</p>

						{item.controlaLote ? (
							<BlocoLotesItemNfe
								item={item}
								idempresa={idempresa}
								idcfop={idCfopReferencia}
								onChange={(rastros) => atualizarCampo("rastros", rastros)}
							/>
						) : null}

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
							<div className="space-y-1">
								<span className="text-sm font-medium text-muted-foreground block">
									GTIN / Código de barras (cEAN)
								</span>
								<Input
									value={item.ean ?? ""}
									maxLength={14}
									placeholder="Vazio = SEM GTIN"
									onChange={(e) => {
										const valor = e.target.value.replace(/\D/g, "");
										setItem((prev) => ({
											...prev,
											ean: valor || undefined,
											eanTributavel: valor
												? prev.eanTributavel || valor
												: undefined,
										}));
									}}
								/>
							</div>
							<div className="space-y-1">
								<span className="text-sm font-medium text-muted-foreground block">
									GTIN da unidade tributável (cEANTrib)
								</span>
								<Input
									value={item.eanTributavel ?? ""}
									maxLength={14}
									placeholder={
										item.ean
											? "Igual ao GTIN se não informado"
											: "Informe o GTIN acima primeiro"
									}
									disabled={!item.ean}
									onChange={(e) => {
										const valor = e.target.value.replace(/\D/g, "");
										atualizarCampo("eanTributavel", valor || undefined);
									}}
								/>
								<p className="text-xs text-muted-foreground">
									Obrigatório quando houver GTIN comercial. Deixe ambos vazios
									se o produto não tiver código de barras.
								</p>
							</div>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
							<div className="space-y-1 min-w-0 sm:col-span-1 lg:col-span-1">
								<span className="text-sm font-medium text-muted-foreground block">
									NCM
								</span>
								<Input
									value={item.ncm}
									maxLength={10}
									placeholder="00000000"
									onChange={(e) =>
										atualizarCampo("ncm", e.target.value.replace(/\D/g, ""))
									}
								/>
							</div>

							<div className="space-y-1 min-w-0 sm:col-span-1 lg:col-span-1">
								<span className="text-sm font-medium text-muted-foreground block">
									CEST
									{itemEmissaoRequerCest(item) && (
										<span className="text-destructive"> *</span>
									)}
								</span>
								<Input
									value={item.cest ?? ""}
									maxLength={7}
									placeholder="0000000"
									onChange={(e) => {
										const digitos = e.target.value
											.replace(/\D/g, "")
											.slice(0, 7);
										atualizarCampo("cest", digitos || undefined);
									}}
								/>
								{itemEmissaoRequerCest(item) &&
									(item.cest?.replace(/\D/g, "").length ?? 0) !== 7 && (
										<p className="text-xs text-destructive">
											Obrigatório em operação com ICMS-ST (7 dígitos).
										</p>
									)}
							</div>

							<div className="space-y-1 min-w-0 sm:col-span-2 lg:col-span-4">
								<span className="text-sm font-medium text-muted-foreground block">
									CFOP
								</span>
								<Combobox
									options={cfopOpcoesUnicas}
									value={item.cfop || undefined}
									onChange={(v) =>
										setItem((prev) =>
											aplicarTributacaoPadraoNaturezaNoItem(
												{ ...prev, cfop: v },
												naturezaPorCodigoCfop(v, cfopsReferencia),
												usaCsosn,
											),
										)
									}
									placeholder="Selecionar CFOP..."
									searchPlaceholder="Buscar CFOP..."
									emptyMessage="Nenhum CFOP encontrado."
									className="w-full"
								/>
							</div>
						</div>

						<div className="rounded-lg border bg-muted/30 p-3 space-y-3">
							<p className="text-sm font-medium">
								Tributação do item
								{usaCsosn && (
									<span className="ml-2 text-xs font-normal text-muted-foreground">
										Simples Nacional — use CSOSN
									</span>
								)}
							</p>

							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
								<div className="space-y-1">
									<span className="text-sm font-medium text-muted-foreground block">
										Origem
									</span>
									<Select
										value={String(item.orig ?? 0)}
										onValueChange={(v) => atualizarCampo("orig", Number(v))}
									>
										<SelectTrigger className="w-full">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{OPCOES_ORIGEM.map((opcao) => (
												<SelectItem key={opcao.value} value={opcao.value}>
													{opcao.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>

								<div className="space-y-1">
									<span className="text-sm font-medium text-muted-foreground block">
										{usaCsosn ? "CSOSN" : "CST ICMS"}
									</span>
									{usaCsosn ? (
										<Select
											value={item.csosn ?? "none"}
											onValueChange={(v) =>
												setItem((prev) => ({
													...prev,
													csosn: v === "none" ? undefined : v,
													cst: undefined,
												}))
											}
										>
											<SelectTrigger className="w-full">
												<SelectValue placeholder="Selecione o CSOSN" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="none">Nenhum</SelectItem>
												{OPCOES_CSOSN.map((opcao) => (
													<SelectItem key={opcao.value} value={opcao.value}>
														{opcao.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									) : (
										<Select
											value={item.cst ?? "00"}
											onValueChange={(v) =>
												setItem((prev) => ({
													...prev,
													cst: v,
													csosn: undefined,
												}))
											}
										>
											<SelectTrigger className="w-full">
												<SelectValue placeholder="Selecione o CST" />
											</SelectTrigger>
											<SelectContent>
												{OPCOES_CST_ICMS.map((opcao) => (
													<SelectItem key={opcao.value} value={opcao.value}>
														{opcao.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									)}
								</div>

								<div className="space-y-1">
									<span className="text-sm font-medium text-muted-foreground block">
										CST PIS
									</span>
									<Select
										value={item.cstPis ?? "none"}
										onValueChange={(v) =>
											atualizarCampo("cstPis", v === "none" ? undefined : v)
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">Nenhum</SelectItem>
											{OPCOES_CST_PIS_COFINS.map((opcao) => (
												<SelectItem key={opcao.value} value={opcao.value}>
													{opcao.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>

								<div className="space-y-1">
									<span className="text-sm font-medium text-muted-foreground block">
										CST COFINS
									</span>
									<Select
										value={item.cstCofins ?? "none"}
										onValueChange={(v) =>
											atualizarCampo("cstCofins", v === "none" ? undefined : v)
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">Nenhum</SelectItem>
											{OPCOES_CST_PIS_COFINS.map((opcao) => (
												<SelectItem key={opcao.value} value={opcao.value}>
													{opcao.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							</div>

							{(!usaCsosn || itemPrecisaAliquotaIcmsParaSt(item)) && (
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
									<div className="space-y-1">
										<span className="text-sm font-medium text-muted-foreground block">
											{usaCsosn
												? "Alíquota ICMS interna — dedução ST (%)"
												: "Alíquota ICMS (%)"}
										</span>
										<Input
											type="number"
											min="0"
											step="0.01"
											value={
												usaCsosn
													? (item.aliquotaIcmsProprioSt ?? "")
													: (item.aliquotaIcms ?? "")
											}
											onChange={(e) => {
												const aliquota = e.target.value
													? parseFloat(e.target.value)
													: undefined;
												const base = item.baseIcms ?? totalItem;
												const valorIcms =
													!usaCsosn && aliquota !== undefined
														? Math.round(((base * aliquota) / 100) * 100) / 100
														: undefined;
												setItem((prev) => {
													const atualizado = {
														...prev,
														...(usaCsosn
															? { aliquotaIcmsProprioSt: aliquota }
															: {
																	aliquotaIcms: aliquota,
																	valorIcms,
																	aliquotaIcmsProprioSt: aliquota,
																}),
													};
													if (!itemPrecisaAliquotaIcmsParaSt(atualizado)) {
														return atualizado;
													}
													return {
														...atualizado,
														...sugerirIcmsStPeloMva({
															...atualizado,
															baseIcmsSt: undefined,
															valorIcmsSt: undefined,
														}),
													};
												});
											}}
										/>
										<p className="text-xs text-muted-foreground">
											{usaCsosn
												? "Usada só na dedução do ICMS ST (não é crédito SN)."
												: "Altera a alíquota e sugere o valor do ICMS. Você pode ajustar base e valor na seção abaixo."}
										</p>
									</div>
								</div>
							)}
						</div>

						<Collapsible className="rounded-lg border bg-muted/20">
							<CollapsibleTrigger className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium hover:bg-muted/40 transition-colors">
								Impostos do item (ICMS, IPI, ST, FCP)
								<ChevronDown className="h-4 w-4 text-muted-foreground" />
							</CollapsibleTrigger>
							<CollapsibleContent className="px-3 pb-3">
								<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
									<div className="space-y-1">
										<span className="text-sm font-medium text-muted-foreground block">
											MVA ST (%)
										</span>
										<Input
											type="number"
											min="0"
											step="0.01"
											value={item.percentualMvaSt ?? ""}
											onChange={(e) => {
												const mva = e.target.value
													? parseFloat(e.target.value)
													: undefined;
												setItem((prev) => {
													const atualizado = {
														...prev,
														percentualMvaSt: mva,
													};
													return {
														...atualizado,
														...sugerirIcmsStPeloMva({
															...atualizado,
															baseIcmsSt: undefined,
															valorIcmsSt: undefined,
														}),
													};
												});
											}}
										/>
									</div>
									<div className="space-y-1">
										<span className="text-sm font-medium text-muted-foreground block">
											Alíquota ICMS ST (%)
										</span>
										<Input
											type="number"
											min="0"
											step="0.01"
											value={item.aliquotaIcmsSt ?? ""}
											onChange={(e) => {
												const aliquota = e.target.value
													? parseFloat(e.target.value)
													: undefined;
												setItem((prev) => {
													const atualizado = {
														...prev,
														aliquotaIcmsSt: aliquota,
													};
													return {
														...atualizado,
														...sugerirIcmsStPeloMva({
															...atualizado,
															valorIcmsSt: undefined,
														}),
													};
												});
											}}
										/>
									</div>
									<div className="space-y-1">
										<span className="text-sm font-medium text-muted-foreground block">
											Alíquota FCP ST (%)
										</span>
										<Input
											type="number"
											min="0"
											step="0.01"
											value={item.aliquotaFcpSt ?? ""}
											onChange={(e) => {
												const aliquota = e.target.value
													? parseFloat(e.target.value)
													: undefined;
												atualizarCampo("aliquotaFcpSt", aliquota);
											}}
										/>
									</div>
									{(
										[
											...(!usaCsosn
												? ([
														["baseIcms", "Base de cálculo ICMS (R$)"],
														["valorIcms", "Valor ICMS (R$)"],
													] as const)
												: []),
											["valorIpi", "Valor IPI (R$)"],
											...(devolucaoCompra
												? ([["valorIpiDevol", "IPI Devolvido (R$)"]] as const)
												: []),
											["baseIcmsSt", "Base ICMS ST (R$)"],
											["valorIcmsSt", "Valor ICMS ST (R$)"],
											["valorFcpSt", "Valor FCP ST (R$)"],
											["valorFcpStRet", "FCP ST Retido (R$)"],
											["valorIcmsDesonerado", "ICMS Desonerado (R$)"],
											["valorIcmsMonoRet", "ICMS mono ret. (R$)"],
											["valorIcmsMonoReten", "ICMS mono reten. (R$)"],
										] as const
									).map(([campo, label]) => (
										<div key={campo} className="space-y-1">
											<span className="text-sm font-medium text-muted-foreground block">
												{label}
											</span>
											<MoneyInput
												value={
													campo === "baseIcms"
														? String(item.baseIcms ?? totalItem)
														: item[campo] == null
															? ""
															: String(item[campo])
												}
												onChange={(v) =>
													atualizarCampo(campo, v ? parseFloat(v) : undefined)
												}
											/>
										</div>
									))}
								</div>
							</CollapsibleContent>
						</Collapsible>

						{/* Total */}
						<div className="rounded-lg bg-muted/50 border px-4 py-3 flex items-center justify-between">
							<span className="text-sm text-muted-foreground">Total Item:</span>
							<span className="font-semibold text-lg">
								{formatarMoeda(totalItem)}
							</span>
						</div>
					</div>

					<DialogFooter className="gap-2">
						<Button type="button" variant="outline" onClick={onClose}>
							Cancelar
						</Button>
						<Button
							type="button"
							onClick={handleConfirmar}
							disabled={!podeConfirmar}
						>
							{itemParaEditar ? "Salvar alterações" : "Adicionar item"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
