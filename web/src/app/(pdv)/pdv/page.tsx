"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CarrinhoVendaRapida } from "@/components/pdv/carrinho-venda-rapida";
import { DialogQuantidadePesoPdv } from "@/components/pdv/dialog-quantidade-peso-pdv";
import { PagamentoPdvDialog } from "@/components/pdv/pagamento-pdv-dialog";
import { PdvBarraFinalizar } from "@/components/pdv/pdv-barra-finalizar";
import { PdvBuscaProduto } from "@/components/pdv/pdv-busca-produto";
import { PdvGradeProdutos } from "@/components/pdv/pdv-grade-produtos";
import { PdvHeader } from "@/components/pdv/pdv-header";
import { useAuth } from "@/hooks/use-auth";
import { useCaixaPdv } from "@/hooks/use-caixa-pdv";
import { useVendaSemEstoque } from "@/hooks/use-configuracao-pdv";
import { useEmpresa } from "@/hooks/use-empresa";
import { useFecharVenda } from "@/hooks/use-fechar-venda";
import { useNfceAmbientePdv } from "@/hooks/use-nfce-ambiente-pdv";
import { useSaldosEstoque } from "@/hooks/use-saldos-estoque";
import { produtoBloqueadoPorEstoque } from "@/lib/estoque-venda";
import {
	buildContaMesaItemFromProduto,
	buildCupomNfceInfo,
	type CarrinhoLocalItem,
	calcularSubtotalItens,
} from "@/lib/gourmet-utils";
import {
	adicionarProdutoPesadoNoCarrinho,
	adicionarProdutoUnitarioNoCarrinho,
	atualizarQuantidadeCarrinho,
	montarItemCarrinhoPdv,
} from "@/lib/pdv-carrinho";
import {
	PDV_PRODUTOS_POR_PAGINA,
	paginaProdutosPdvValida,
} from "@/lib/pdv-paginacao-produtos";
import { devePedirPeso, formatarKg } from "@/lib/produto-kg";
import type { FecharContaFormData } from "@/schemas/fechar-conta.schema";
import type { Produto } from "@/services/produtos.service";
import { produtosService } from "@/services/produtos.service";

export default function PdvPage() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const editarNfceId = searchParams.get("editarNfce");
	const { user } = useAuth();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { estaAberto } = useCaixaPdv();
	const { fecharVendaRapida } = useFecharVenda();
	const { ambiente: ambienteNfce } = useNfceAmbientePdv();

	const [carrinho, setCarrinho] = useState<CarrinhoLocalItem[]>([]);
	const [pagamentoDialogAberto, setPagamentoDialogAberto] = useState(false);
	const [busca, setBusca] = useState("");
	const [buscaAplicada, setBuscaAplicada] = useState("");
	const [pagina, setPagina] = useState(1);
	const [produtoPeso, setProdutoPeso] = useState<Produto | null>(null);
	const [indicePesoEdicao, setIndicePesoEdicao] = useState<number | null>(null);
	const vendaPendenteIdRef = useRef<string | null>(null);

	const { saldoPorCodigo } = useSaldosEstoque(empresa?.id);
	const vendaSemEstoque = useVendaSemEstoque(empresa?.id);

	useEffect(() => {
		if (editarNfceId) {
			router.replace(`/nfce/editar?editarNfce=${editarNfceId}`);
		}
	}, [editarNfceId, router]);

	useEffect(() => {
		const timer = window.setTimeout(() => {
			setBuscaAplicada(busca.trim());
			setPagina(1);
		}, 300);
		return () => window.clearTimeout(timer);
	}, [busca]);

	const { data: produtosData, isLoading: isLoadingProdutos } = useQuery({
		queryKey: [
			"produtos-pdv",
			empresa?.id,
			{
				inativo: 0,
				page: pagina,
				limit: PDV_PRODUTOS_POR_PAGINA,
				q: buscaAplicada,
			},
		],
		queryFn: () =>
			produtosService.listar({
				idempresa: empresa?.id ?? "",
				inativo: 0,
				page: pagina,
				limit: PDV_PRODUTOS_POR_PAGINA,
				...(buscaAplicada ? { q: buscaAplicada } : {}),
			}),
		enabled: !!empresa?.id && !editarNfceId,
	});

	const produtosPagina = produtosData?.data ?? [];
	const paginacao = produtosData?.paginacao ?? {
		page: pagina,
		limit: PDV_PRODUTOS_POR_PAGINA,
		total: 0,
		totalPages: 0,
	};

	useEffect(() => {
		if (!produtosData) return;
		const paginaValida = paginaProdutosPdvValida(
			pagina,
			produtosData.paginacao.totalPages,
		);
		if (paginaValida !== pagina) setPagina(paginaValida);
	}, [pagina, produtosData]);

	const subtotal = calcularSubtotalItens(carrinho);

	const validarProdutoParaVenda = useCallback(
		(produto: Produto) => {
			if (!estaAberto) {
				toast.error("Abra o caixa antes de realizar vendas");
				return false;
			}

			if (
				produtoBloqueadoPorEstoque(
					produto.codigo,
					saldoPorCodigo,
					vendaSemEstoque,
				)
			) {
				toast.error(`${produto.nome} está sem estoque disponível`);
				return false;
			}

			return true;
		},
		[saldoPorCodigo, estaAberto, vendaSemEstoque],
	);

	const adicionarProduto = useCallback(
		(produto: Produto) => {
			if (!validarProdutoParaVenda(produto)) return;

			if (devePedirPeso(produto)) {
				setIndicePesoEdicao(null);
				setProdutoPeso(produto);
				return;
			}

			try {
				const itemBase = buildContaMesaItemFromProduto({
					produto,
					idcontamesa: "local",
					idgarcom: "local",
				});

				setCarrinho((prev) =>
					adicionarProdutoUnitarioNoCarrinho(
						prev,
						montarItemCarrinhoPdv({
							produto: {
								...produto,
								unidademedida: produto.unidademedida,
							},
							quantidade: Number.parseFloat(itemBase.quantidade),
							precounitario: itemBase.precounitario,
						}),
					),
				);
				toast.success("Item adicionado");
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : "Erro ao adicionar item",
				);
			}
		},
		[validarProdutoParaVenda],
	);

	const confirmarPeso = useCallback(
		(pesoKg: number) => {
			if (pesoKg <= 0) {
				toast.error("Informe um peso maior que zero");
				return;
			}

			if (indicePesoEdicao != null) {
				setCarrinho((prev) =>
					atualizarQuantidadeCarrinho(prev, indicePesoEdicao, pesoKg),
				);
				setIndicePesoEdicao(null);
				setProdutoPeso(null);
				toast.success("Peso atualizado");
				return;
			}

			const produto = produtoPeso;
			if (!produto) return;

			try {
				const itemBase = buildContaMesaItemFromProduto({
					produto,
					idcontamesa: "local",
					idgarcom: "local",
					quantidade: pesoKg.toFixed(3),
				});

				setCarrinho((prev) =>
					adicionarProdutoPesadoNoCarrinho(
						prev,
						montarItemCarrinhoPdv({
							produto,
							quantidade: pesoKg,
							precounitario: itemBase.precounitario,
						}),
					),
				);
				toast.success("Item adicionado");
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : "Erro ao adicionar item",
				);
			} finally {
				setProdutoPeso(null);
			}
		},
		[indicePesoEdicao, produtoPeso],
	);

	const adicionarPrimeiroMatch = useCallback(() => {
		const primeiro = produtosPagina[0];
		if (!primeiro) {
			toast.error("Nenhum produto encontrado para a busca");
			return;
		}
		adicionarProduto(primeiro);
	}, [produtosPagina, adicionarProduto]);

	const atualizarQuantidade = useCallback((index: number, qty: number) => {
		setCarrinho((prev) => atualizarQuantidadeCarrinho(prev, index, qty));
	}, []);

	const removerItem = useCallback((index: number) => {
		setCarrinho((prev) => prev.filter((_, i) => i !== index));
	}, []);

	const editarPeso = useCallback(
		(index: number) => {
			const item = carrinho[index];
			if (!item) return;
			setIndicePesoEdicao(index);
			setProdutoPeso({
				id: item.idproduto,
				nome: item.nomeproduto,
				preco: item.precounitario,
				unidademedida: item.unidademedida,
				idunidademedida: null,
			} as Produto);
		},
		[carrinho],
	);

	const abrirPagamento = useCallback(() => {
		if (!estaAberto) {
			toast.error("Abra o caixa antes de realizar vendas");
			return;
		}
		setPagamentoDialogAberto(true);
	}, [estaAberto]);

	const handleConfirmarVenda = async (pagamento: FecharContaFormData) => {
		if (!estaAberto) {
			throw new Error("Abra o caixa antes de realizar vendas");
		}

		if (!empresa?.id || !user?.id) {
			throw new Error("Empresa ou usuário não selecionado");
		}

		const resultado = await fecharVendaRapida.mutateAsync({
			idempresa: empresa.id,
			userId: user.id,
			itens: carrinho,
			subtotal,
			pagamento,
			...(vendaPendenteIdRef.current
				? { idVendaExistente: vendaPendenteIdRef.current }
				: {}),
			onVendaCriada: (vendaId) => {
				vendaPendenteIdRef.current = vendaId;
			},
		});

		vendaPendenteIdRef.current = null;
		return {
			vendaId: resultado.venda.id,
			nfce: buildCupomNfceInfo(resultado.baixa.emissaoNfce, ambienteNfce),
		};
	};

	const handleVendaConcluida = () => {
		vendaPendenteIdRef.current = null;
		setCarrinho([]);
		setBusca("");
		setPagina(1);
	};

	const handlePagamentoDialogOpenChange = (aberto: boolean) => {
		setPagamentoDialogAberto(aberto);
		if (!aberto && vendaPendenteIdRef.current) {
			vendaPendenteIdRef.current = null;
			setCarrinho([]);
			setBusca("");
			setPagina(1);
			toast.info(
				"Venda registrada sem NFC-e autorizada. Reemita o cupom em Vendas PDV.",
			);
		}
	};

	const itemEdicaoPeso =
		indicePesoEdicao != null ? carrinho[indicePesoEdicao] : null;

	if (editarNfceId) {
		return (
			<>
				<PdvHeader />
				<main className="flex flex-1 items-center justify-center p-8">
					<p className="text-muted-foreground">
						Redirecionando para edição da NFC-e...
					</p>
				</main>
			</>
		);
	}

	return (
		<>
			<PdvHeader voltarHref="/dashboard" voltarLabel="Sistema" />
			<main className="flex min-h-0 flex-1 flex-col pb-20 lg:pb-0">
				<div className="flex min-h-0 flex-1 flex-col lg:flex-row">
					<div className="flex min-h-0 flex-1 flex-col lg:w-3/5">
						<PdvBuscaProduto
							value={busca}
							onChange={setBusca}
							onEnter={adicionarPrimeiroMatch}
						/>
						<PdvGradeProdutos
							produtos={produtosPagina}
							isLoading={isLoadingProdutos}
							onAdicionar={adicionarProduto}
							saldoPorCodigo={saldoPorCodigo}
							vendaSemEstoque={vendaSemEstoque}
							paginacao={paginacao}
							onPaginaAnterior={() =>
								setPagina((atual) => Math.max(1, atual - 1))
							}
							onProximaPagina={() =>
								setPagina((atual) =>
									paginacao.totalPages > 0
										? Math.min(paginacao.totalPages, atual + 1)
										: atual,
								)
							}
						/>
					</div>
					<div className="max-h-64 min-h-48 shrink-0 lg:max-h-none lg:min-h-0 lg:w-2/5">
						<CarrinhoVendaRapida
							itens={carrinho}
							onAtualizarQuantidade={atualizarQuantidade}
							onRemover={removerItem}
							onEditarPeso={editarPeso}
							onFinalizar={abrirPagamento}
							ocultarRodape
						/>
					</div>
				</div>
				<PdvBarraFinalizar
					total={subtotal}
					qtdItens={carrinho.length}
					onLimpar={() => setCarrinho([])}
					onFinalizar={abrirPagamento}
					desabilitado={!estaAberto}
				/>
			</main>

			<DialogQuantidadePesoPdv
				aberto={produtoPeso != null}
				nomeProduto={produtoPeso?.nome ?? ""}
				precoKg={produtoPeso?.preco ?? "0"}
				pesoInicial={
					itemEdicaoPeso
						? formatarKg(Number.parseFloat(itemEdicaoPeso.quantidade))
						: ""
				}
				onCancelar={() => {
					setProdutoPeso(null);
					setIndicePesoEdicao(null);
				}}
				onConfirmar={confirmarPeso}
			/>

			<PagamentoPdvDialog
				open={pagamentoDialogAberto}
				onOpenChange={handlePagamentoDialogOpenChange}
				subtotal={subtotal}
				itens={carrinho.map((item) => ({
					codigo: item.codigo,
					nome: item.nomeproduto,
					quantidade: item.quantidade,
					precounitario: item.precounitario,
				}))}
				empresaNome={empresa?.nome ?? "Empresa"}
				contexto="Venda rápida — Balcão"
				titulo="Finalizar venda"
				onConfirmarVenda={handleConfirmarVenda}
				onVendaConcluida={handleVendaConcluida}
				isPending={fecharVendaRapida.isPending}
			/>
		</>
	);
}
