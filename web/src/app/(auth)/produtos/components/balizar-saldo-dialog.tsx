"use client";

import { IconScale } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	estoqueGestaoService,
	type ResultadoBalizarSaldoEstoque,
} from "@/services/estoque-gestao.service";

interface BalizarSaldoDialogProps {
	aberto: boolean;
	onAbertoChange: (aberto: boolean) => void;
	idempresa: string;
	idsProdutosSelecionados?: string[];
	onSucesso?: () => void;
}

function formatarQtd(valor: number): string {
	return valor.toLocaleString("pt-BR", {
		minimumFractionDigits: 0,
		maximumFractionDigits: 4,
	});
}

export function BalizarSaldoDialog({
	aberto,
	onAbertoChange,
	idempresa,
	idsProdutosSelecionados = [],
	onSucesso,
}: BalizarSaldoDialogProps) {
	const [resultado, setResultado] =
		useState<ResultadoBalizarSaldoEstoque | null>(null);

	const escopoSelecionados = idsProdutosSelecionados.length > 0;

	const conferenciaMutation = useMutation({
		mutationFn: (aplicar: boolean) =>
			estoqueGestaoService.balizarSaldo({
				idempresa,
				...(escopoSelecionados
					? { idsProdutos: idsProdutosSelecionados }
					: {}),
				aplicar,
			}),
		onSuccess: (dados) => {
			setResultado(dados);
			if (dados.aplicado) {
				toast.success(
					`Balizamento concluído: ${dados.movimentosFiscaisComplementados} baixa(s) fiscal(is) de NFC-e complementada(s) e ${dados.produtosAjustados} saldo(s) ajustado(s).`,
				);
				onSucesso?.();
			}
		},
		onError: (erro: Error) => {
			toast.error(erro.message || "Erro ao balizar saldo");
		},
	});

	useEffect(() => {
		if (!aberto) {
			setResultado(null);
			return;
		}
		if (idempresa) {
			conferenciaMutation.mutate(false);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [aberto, idempresa]);

	const carregando = conferenciaMutation.isPending;
	const temPendencias =
		(resultado?.pendenciasNfce.length ?? 0) > 0 ||
		(resultado?.divergenciasSaldo.length ?? 0) > 0;

	return (
		<Dialog open={aberto} onOpenChange={onAbertoChange}>
			<DialogContent className="flex max-h-[88vh] flex-col sm:max-w-4xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<IconScale className="size-5" aria-hidden="true" />
						Balizar saldo de estoque
					</DialogTitle>
					<DialogDescription>
						{escopoSelecionados
							? `Conferência para ${idsProdutosSelecionados.length} produto(s) selecionado(s): valida NFC-e emitidas sem baixa fiscal e sincroniza o saldo com o histórico de movimentações.`
							: "Conferência geral da empresa: valida NFC-e emitidas sem baixa fiscal e sincroniza o saldo dos produtos com o histórico de movimentações."}
					</DialogDescription>
				</DialogHeader>

				<div className="flex-1 space-y-4 overflow-y-auto py-1">
					{carregando && !resultado ? (
						<div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
							<Loader2 className="size-4 animate-spin" />
							Conferindo NFC-e emitidas e histórico de movimentações...
						</div>
					) : null}

					{resultado ? (
						<>
							<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
								<div className="rounded-md border p-3">
									<p className="text-xs text-muted-foreground">
										NFC-e verificadas
									</p>
									<p className="mt-1 text-lg font-semibold tabular-nums">
										{resultado.nfcesVerificadas}
									</p>
								</div>
								<div className="rounded-md border p-3">
									<p className="text-xs text-muted-foreground">
										NFC-e sem baixa fiscal
									</p>
									<p className="mt-1 text-lg font-semibold tabular-nums">
										{resultado.nfcesComPendenciaFiscal}
									</p>
								</div>
								<div className="rounded-md border p-3">
									<p className="text-xs text-muted-foreground">
										Produtos verificados
									</p>
									<p className="mt-1 text-lg font-semibold tabular-nums">
										{resultado.produtosVerificados}
									</p>
								</div>
								<div className="rounded-md border p-3">
									<p className="text-xs text-muted-foreground">
										Divergências no saldo
									</p>
									<p className="mt-1 text-lg font-semibold tabular-nums">
										{resultado.produtosComDivergencia}
									</p>
								</div>
							</div>

							{resultado.aplicado ? (
								<div className="rounded-md border border-green-600/30 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-400">
									Balizamento aplicado: {resultado.movimentosFiscaisComplementados}{" "}
									movimento(s) fiscal(is) de NFC-e complementado(s) e{" "}
									{resultado.produtosAjustados} saldo(s) atualizado(s).
								</div>
							) : null}

							{resultado.avisos.length > 0 ? (
								<div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
									{resultado.avisos.map((aviso, i) => (
										<p key={`${aviso}-${i}`}>{aviso}</p>
									))}
								</div>
							) : null}

							{!temPendencias && !resultado.aplicado ? (
								<div className="rounded-md border border-green-600/30 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400">
									Nenhuma divergência encontrada entre as NFC-e emitidas, o
									histórico de movimentações e o saldo atual dos produtos.
								</div>
							) : null}

							{resultado.pendenciasNfce.length > 0 ? (
								<div className="space-y-2">
									<div className="flex items-center justify-between">
										<h3 className="text-sm font-semibold">
											NFC-e emitidas sem baixa fiscal completa
										</h3>
										<Badge variant="outline">
											{resultado.pendenciasNfce.length} item(ns)
										</Badge>
									</div>
									<div className="max-h-52 overflow-auto rounded-md border">
										<Table>
											<TableHeader>
												<TableRow>
													<TableHead>NFC-e</TableHead>
													<TableHead>Produto</TableHead>
													<TableHead className="text-right">Qtd NFC-e</TableHead>
													<TableHead className="text-right">
														Baixado fiscal
													</TableHead>
													<TableHead className="text-right">Faltante</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{resultado.pendenciasNfce.map((item) => (
													<TableRow
														key={`${item.idnotafiscal}-${item.idproduto}`}
													>
														<TableCell className="tabular-nums">
															{item.numero
																? `${item.numero}${item.serie ? `/${item.serie}` : ""}`
																: item.idnotafiscal.slice(0, 8)}
														</TableCell>
														<TableCell>
															{item.nomeproduto ?? item.idproduto}
														</TableCell>
														<TableCell className="text-right tabular-nums">
															{formatarQtd(item.quantidadeNfce)}
														</TableCell>
														<TableCell className="text-right tabular-nums">
															{formatarQtd(item.quantidadeBaixadaFiscal)}
														</TableCell>
														<TableCell className="text-right font-medium text-destructive tabular-nums">
															{formatarQtd(item.quantidadeFaltante)}
														</TableCell>
													</TableRow>
												))}
											</TableBody>
										</Table>
									</div>
								</div>
							) : null}

							{resultado.divergenciasSaldo.length > 0 ? (
								<div className="space-y-2">
									<div className="flex items-center justify-between">
										<h3 className="text-sm font-semibold">
											Produtos com saldo divergente do histórico
										</h3>
										<Badge variant="outline">
											{resultado.divergenciasSaldo.length} produto(s)
										</Badge>
									</div>
									<div className="max-h-64 overflow-auto rounded-md border">
										<Table>
											<TableHeader>
												<TableRow>
													<TableHead>Produto</TableHead>
													<TableHead className="text-right">
														Op. atual
													</TableHead>
													<TableHead className="text-right">
														Op. histórico
													</TableHead>
													<TableHead className="text-right">
														Fiscal atual
													</TableHead>
													<TableHead className="text-right">
														Fiscal histórico
													</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{resultado.divergenciasSaldo.map((item) => (
													<TableRow key={item.idproduto}>
														<TableCell>
															{item.codigo != null ? `${item.codigo} — ` : ""}
															{item.nome ?? item.idproduto}
														</TableCell>
														<TableCell className="text-right tabular-nums">
															{formatarQtd(item.saldoAtualOperacional)}
														</TableCell>
														<TableCell className="text-right font-medium tabular-nums">
															{formatarQtd(item.saldoHistoricoOperacional)}
														</TableCell>
														<TableCell className="text-right tabular-nums">
															{formatarQtd(item.saldoAtualFiscal)}
														</TableCell>
														<TableCell className="text-right font-medium tabular-nums">
															{formatarQtd(item.saldoHistoricoFiscal)}
														</TableCell>
													</TableRow>
												))}
											</TableBody>
										</Table>
									</div>
								</div>
							) : null}
						</>
					) : null}
				</div>

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onAbertoChange(false)}
					>
						Fechar
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={carregando || !idempresa}
						onClick={() => conferenciaMutation.mutate(false)}
					>
						{carregando ? "Conferindo..." : "Reconferir"}
					</Button>
					<Button
						type="button"
						disabled={carregando || !idempresa || !temPendencias}
						onClick={() => conferenciaMutation.mutate(true)}
					>
						{carregando ? "Balizando..." : "Balizar e ajustar saldos"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
