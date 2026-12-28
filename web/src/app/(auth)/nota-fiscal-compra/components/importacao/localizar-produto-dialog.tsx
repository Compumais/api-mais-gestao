"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	type BuscarProdutoNfResponse,
	type NotaFiscalItemImportacao,
	notaFiscalService,
} from "@/services/nota-fiscal.service";

function termoUtilBusca(texto: string): string {
	const tokens = texto
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.split(/[^a-zA-Z0-9]+/)
		.filter((token) => token.length >= 3);
	return tokens.slice(0, 3).join(" ") || texto.trim();
}

type LocalizarProdutoDialogProps = {
	idempresa: string;
	idRascunho: string;
	modo: "unitario" | "massa";
	item?: NotaFiscalItemImportacao;
	selectedIds?: string[];
	aberto: boolean;
	onAbertoChange: (aberto: boolean) => void;
};

export function LocalizarProdutoDialog({
	idempresa,
	idRascunho,
	modo,
	item,
	selectedIds,
	aberto,
	onAbertoChange,
}: LocalizarProdutoDialogProps) {
	const queryClient = useQueryClient();
	const eanXml = item?.dadosimportacao?.eanXml ?? "";
	const idsParaVincular =
		modo === "massa" ? (selectedIds ?? []) : item ? [item.id] : [];
	const isBulk = modo === "massa" && idsParaVincular.length > 0;
	
	const [busca, setBusca] = useState("");
	const [resultado, setResultado] = useState<BuscarProdutoNfResponse | null>(
		null,
	);

	const { mutate: buscar, isPending: buscando } = useMutation({
		mutationFn: (params: { q?: string; ean?: string; codigo?: string }) =>
			notaFiscalService.buscarProduto({
				idempresa,
				...params,
			}),
		onSuccess: (data) => setResultado(data),
		onError: (error: Error) => toast.error(error.message),
	});

	useEffect(() => {
		if (!aberto) {
			setResultado(null);
			return;
		}

		const descricao =
			item?.dadosimportacao?.descricaoFornecedor ?? item?.descricao ?? "";
		const termoInicial = termoUtilBusca(descricao);
		setBusca(termoInicial);

		let cancelado = false;

		const buscarInicial = async () => {
			try {
				if (eanXml) {
					const porEan = await notaFiscalService.buscarProduto({
						idempresa,
						ean: eanXml,
					});
					if (!cancelado && porEan.produtos.length > 0) {
						setResultado(porEan);
						return;
					}
				}

				if (!termoInicial) return;

				const porNome = await notaFiscalService.buscarProduto({
					idempresa,
					q: termoInicial,
				});
				if (!cancelado) setResultado(porNome);
			} catch (error) {
				if (!cancelado) {
					toast.error(
						error instanceof Error ? error.message : "Erro ao buscar produto",
					);
				}
			}
		};

		void buscarInicial();

		return () => {
			cancelado = true;
		};
	}, [aberto, eanXml, idempresa, item]);

	const { mutate: vincular, isPending: vinculando } = useMutation({
		mutationFn: async (idproduto: string) => {
			if (idsParaVincular.length === 0) {
				throw new Error("Nenhum item selecionado para vínculo.");
			}

			await Promise.all(
				idsParaVincular.map((idItem) =>
					notaFiscalService.atualizarItemRascunhoImportacao(idRascunho, idItem, {
						idempresa,
						statusVinculo: "vinculado",
						idproduto,
					}),
				),
			);
		},
		onSuccess: () => {
			toast.success(
				isBulk
					? `Produtos vinculados com sucesso (${idsParaVincular.length} itens)`
					: "Produto vinculado com sucesso",
			);
			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});
			onAbertoChange(false);
		},
		onError: (error: Error) => toast.error(error.message),
	});

	const executarBusca = () => {
		const termo = busca.trim();
		const somenteDigitos = termo.replace(/\D/g, "");

		if (somenteDigitos.length >= 8) {
			buscar({ ean: somenteDigitos });
			return;
		}

		if (/^\d+$/.test(termo)) {
			buscar({ codigo: termo });
			return;
		}

		buscar({ q: termoUtilBusca(termo) || termo });
	};

	const produtos = resultado?.produtos ?? [];

	return (
		<Dialog open={aberto} onOpenChange={onAbertoChange}>
			<DialogContent className="max-h-[90vh] w-[95vw] max-w-6xl sm:max-w-6xl overflow-y-auto">
				<DialogHeader>
					<DialogTitle>
						{isBulk ? "Vincular produtos em massa" : "Localizar produto"}
					</DialogTitle>
				</DialogHeader>
				
				{item && (
					<>
						<p className="text-sm text-muted-foreground">
							{item.dadosimportacao?.descricaoFornecedor ?? item.descricao}
						</p>
						{eanXml ? (
							<p className="text-sm">
								EAN do XML: <span className="font-mono font-medium">{eanXml}</span>
							</p>
						) : null}
					</>
				)}

				{isBulk && (
					<p className="text-sm font-medium text-amber-600 dark:text-amber-400">
						Atenção: O produto selecionado será vinculado a {idsParaVincular.length} itens. A busca usa a descrição e o EAN do primeiro item selecionado.
					</p>
				)}

				<div className="flex gap-2">
					<Input
						value={busca}
						onChange={(e) => setBusca(e.target.value)}
						placeholder="Buscar por descrição, código ou EAN"
						aria-label="Buscar produto"
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								executarBusca();
							}
						}}
					/>
					<Button
						type="button"
						variant="outline"
						onClick={executarBusca}
						disabled={buscando}
					>
						Buscar
					</Button>
				</div>
				{resultado?.encontrado && produtos.length > 0 ? (
					<div className="max-h-[min(60vh,520px)] space-y-2 overflow-y-auto">
						{produtos.map((produto) => {
							const eanProduto = produto.ean != null ? String(produto.ean) : "";
							const eanDivergente =
								Boolean(eanXml) && Boolean(eanProduto) && eanProduto !== eanXml;

							return (
								<div
									key={produto.id}
									className="rounded-md border p-3 text-sm"
								>
									<p className="font-medium">{produto.nome ?? "-"}</p>
									<p className="text-muted-foreground">
										Cód: {produto.codigo ?? "-"} | EAN: {produto.ean ?? "-"}
									</p>
									{eanDivergente ? (
										<p className="mt-1 text-amber-600 dark:text-amber-400">
											Atenção: o EAN do estoque difere do EAN da nota.
										</p>
									) : null}
									<Button
										type="button"
										className="mt-2"
										size="sm"
										onClick={() => vincular(produto.id)}
										disabled={vinculando}
									>
										{vinculando ? "Vinculando..." : isBulk ? `Vincular aos ${idsParaVincular.length} itens` : "Vincular"}
									</Button>
								</div>
							);
						})}
					</div>
				) : resultado ? (
					<p className="text-sm text-muted-foreground">
						Nenhum produto encontrado com este EAN/código/descrição.
					</p>
				) : null}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onAbertoChange(false)}
					>
						Fechar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
