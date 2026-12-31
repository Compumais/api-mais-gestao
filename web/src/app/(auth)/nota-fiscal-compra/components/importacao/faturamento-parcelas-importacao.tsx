"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useEmpresa } from "@/hooks/use-empresa";
import {
	type NotaFiscal,
	type NotaFiscalItemImportacao,
	notaFiscalService,
} from "@/services/nota-fiscal.service";
import { tipoDocumentoFinanceiroService } from "@/services/tipo-documento-financeiro.service";
import {
	calcularTotalNotaParaFaturamento,
	diferencaParcelasNota,
	type ParcelaImportacaoNf,
	parcelasConferemComTotal,
	somarItensBonificacaoImportacao,
	somarParcelasImportacao,
} from "@/util/parcelas-importacao-nf";
import {
	CampoFormaPagamentoCompra,
	CampoPlanoContasDespesa,
} from "../campos-financeiros-nf-compra";

type FaturamentoParcelasImportacaoProps = {
	idempresa: string;
	idRascunho: string;
	nota: NotaFiscal;
	itens?: NotaFiscalItemImportacao[];
};

export function FaturamentoParcelasImportacao({
	idempresa,
	idRascunho,
	nota,
	itens,
}: FaturamentoParcelasImportacaoProps) {
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const [parcelas, setParcelas] = useState<ParcelaImportacaoNf[]>(
		nota.dadosimportacao?.duplicatas ?? [],
	);

	useEffect(() => {
		setParcelas(nota.dadosimportacao?.duplicatas ?? []);
	}, [nota.dadosimportacao?.duplicatas]);

	const { data: formas = [] } = useQuery({
		queryKey: ["tipos-documento-financeiro", empresa?.id, "compra"],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return tipoDocumentoFinanceiroService.listarTodos({
				idempresa: empresa.id,
				inativo: 0,
			});
		},
		enabled: !!empresa,
	});

	const { mutate: salvar, isPending } = useMutation({
		mutationFn: (duplicatas: ParcelaImportacaoNf[]) =>
			notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
				idempresa,
				duplicatas,
			}),
		onSuccess: () => {
			toast.success("Parcelas atualizadas");
			void queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});
		},
		onError: (error: Error) => toast.error(error.message),
	});

	const { mutate: salvarFinanceiro } = useMutation({
		mutationFn: (payload: {
			idtipodocumento?: string | null;
			idplanocontas?: string | null;
		}) =>
			notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
				idempresa,
				...payload,
			}),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			}),
		onError: (error: Error) => toast.error(error.message),
	});

	const soma = somarParcelasImportacao(parcelas);
	const totalBonificacao = somarItensBonificacaoImportacao(itens);
	const totalNotaFaturamento = calcularTotalNotaParaFaturamento(
		nota.valortotalnota,
		itens,
	);
	const diferenca = diferencaParcelasNota(parcelas, nota.valortotalnota, itens);
	const confere = parcelasConferemComTotal(
		parcelas,
		nota.valortotalnota,
		itens,
	);
	const quantidade = parcelas.length;
	const formaParcelas =
		quantidade > 1
			? `A prazo ${quantidade}x`
			: quantidade === 1
				? "A prazo 1x"
				: "À vista / sem duplicata";
	const portador =
		formas.find((forma) => forma.id === nota.idtipodocumento)?.descricao ?? "-";

	const atualizarParcela = (
		indice: number,
		campo: keyof ParcelaImportacaoNf,
		valor: string,
	) => {
		setParcelas((atual) =>
			atual.map((parcela, i) =>
				i === indice ? { ...parcela, [campo]: valor } : parcela,
			),
		);
	};

	return (
		<section
			className="rounded-lg border bg-card p-4"
			data-testid="faturamento-parcelas"
		>
			<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-lg font-semibold">Faturamento</h2>
					<p className="text-sm text-muted-foreground">
						As duplicatas do XML viram contas a pagar ao finalizar.
					</p>
				</div>
				<Button
					type="button"
					variant="outline"
					disabled={isPending}
					onClick={() => salvar(parcelas)}
				>
					Salvar parcelas
				</Button>
			</div>

			<div className="mb-4 grid gap-4 md:grid-cols-3">
				<CampoFormaPagamentoCompra
					id="idtipodocumento-faturamento"
					value={nota.idtipodocumento ?? undefined}
					onChange={(value) =>
						salvarFinanceiro({ idtipodocumento: value || null })
					}
				/>
				<div>
					<p className="mb-2 text-sm font-medium">Parcelas</p>
					<p className="flex h-9 items-center rounded-md border px-3 text-sm">
						{formaParcelas}
					</p>
				</div>
				<CampoPlanoContasDespesa
					id="idplanocontas-faturamento"
					value={nota.idplanocontas ?? undefined}
					onChange={(value) =>
						salvarFinanceiro({ idplanocontas: value || null })
					}
				/>
			</div>

			{parcelas.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					O XML não trouxe duplicatas. Informe a condição de pagamento na
					finalização.
				</p>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Duplicata</TableHead>
							<TableHead>Vencimento</TableHead>
							<TableHead>Valor</TableHead>
							<TableHead>Portador</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{parcelas.map((parcela, indice) => (
							<TableRow key={`${parcela.numero ?? "dup"}-${indice}`}>
								<TableCell>
									<Input
										value={parcela.numero ?? ""}
										onChange={(evento) =>
											atualizarParcela(indice, "numero", evento.target.value)
										}
									/>
								</TableCell>
								<TableCell>
									<Input
										type="date"
										value={parcela.vencimento?.substring(0, 10) ?? ""}
										onChange={(evento) =>
											atualizarParcela(
												indice,
												"vencimento",
												evento.target.value,
											)
										}
									/>
								</TableCell>
								<TableCell>
									<Input
										value={parcela.valor ?? ""}
										onChange={(evento) =>
											atualizarParcela(indice, "valor", evento.target.value)
										}
									/>
								</TableCell>
								<TableCell className="text-sm text-muted-foreground">
									{portador}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}

			<p
				className={`mt-3 text-sm ${confere ? "text-green-700 dark:text-green-400" : "text-destructive"}`}
			>
				Soma das parcelas:{" "}
				{soma.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
				{" · "}
				Total da nota:{" "}
				{totalNotaFaturamento.toLocaleString("pt-BR", {
					style: "currency",
					currency: "BRL",
				})}
				{totalBonificacao > 0
					? ` (descontados ${totalBonificacao.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} de bonificação)`
					: ""}
				{confere
					? " · conferido"
					: ` · diferença de ${diferenca.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`}
			</p>
		</section>
	);
}
