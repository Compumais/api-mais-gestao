"use client";

import { IconCalculator } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useEmpresa } from "@/hooks/use-empresa";
import { contasCorrentesService } from "@/services/contas-correntes.service";
import { PageContainer } from "../../components/page-container";

type ResumoConta = {
	id: string;
	descricao?: string | null;
	agencia?: string | null;
	numeroconta?: string | null;
	codigo?: number | null;
	linhas: number;
	saldoatual: string | null;
};

type ResultadoRecalculo = {
	descricao: string | null;
	linhas: number;
	linhasIgnoradas: number;
	linhasAlteradas: number;
	saldoInicial: string;
	saldoFinal: string | null;
};

function dinheiro(valor: string | null | undefined) {
	const numero = Number(valor);
	if (!Number.isFinite(numero)) return "—";
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(numero);
}

function rotuloConta(conta: ResumoConta) {
	const nome = conta.descricao?.trim() || "Sem descrição";
	const codigo = conta.codigo != null ? `${conta.codigo} · ` : "";
	const agencia = conta.agencia?.trim() ? ` · Ag ${conta.agencia.trim()}` : "";
	const numero = conta.numeroconta?.trim()
		? ` · Cc ${conta.numeroconta.trim()}`
		: "";
	return `${codigo}${nome}${agencia}${numero}`;
}

export default function RecalcularSaldoPage() {
	const { localStorageEmpresa } = useEmpresa();
	const idempresa = localStorageEmpresa?.id ?? "";
	const queryClient = useQueryClient();
	const [idconta, setIdconta] = useState("");
	const [confirmar, setConfirmar] = useState(false);
	const [resultado, setResultado] = useState<ResultadoRecalculo | null>(null);

	const contas = useQuery({
		queryKey: ["contas-correntes-resumo-saldos", idempresa],
		queryFn: () => contasCorrentesService.listarResumoSaldos(idempresa),
		enabled: !!idempresa,
	});

	const contaSelecionada = (contas.data?.contas ?? []).find(
		(conta) => conta.id === idconta,
	);

	const recalcular = useMutation({
		mutationFn: (id: string) =>
			contasCorrentesService.recalcularSaldo(id, idempresa),
		onSuccess: (resposta) => {
			setResultado(resposta);
			setConfirmar(false);
			queryClient.invalidateQueries({
				queryKey: ["contas-correntes-resumo-saldos", idempresa],
			});
			toast.success("Saldo recalculado");
		},
		onError: (erro: Error) => {
			toast.error("Não foi possível recalcular o saldo", {
				description: erro.message,
			});
		},
	});

	return (
		<PageContainer>
			<div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 md:p-6">
				<div>
					<h1 className="text-2xl font-semibold">Recalcular saldo</h1>
					<p className="text-sm text-muted-foreground">
						Reescreve o saldo de cada movimentação da conta, da primeira linha
						até a última. A abertura é o saldo anterior da movimentação mais
						antiga.
					</p>
				</div>

				{!idempresa ? (
					<p className="text-sm text-muted-foreground">
						Selecione uma empresa para continuar.
					</p>
				) : (
					<Card>
						<CardHeader>
							<CardTitle>Conta corrente</CardTitle>
							<CardDescription>
								{localStorageEmpresa?.nome ?? "Empresa selecionada"}
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-4">
							<div className="flex flex-col gap-2">
								<Label>Conta corrente</Label>
								<Select
									value={idconta || undefined}
									onValueChange={(valor) => {
										setIdconta(valor);
										setResultado(null);
									}}
									disabled={contas.isLoading}
								>
									<SelectTrigger className="w-full">
										<SelectValue placeholder="Selecione a conta corrente" />
									</SelectTrigger>
									<SelectContent>
										{(contas.data?.contas ?? []).map((conta) => (
											<SelectItem key={conta.id} value={conta.id}>
												{rotuloConta(conta)}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{!contas.isLoading && contas.data?.contas.length === 0 ? (
									<p className="text-sm text-muted-foreground">
										Esta empresa não tem conta corrente.
									</p>
								) : null}
							</div>

							{contaSelecionada ? (
								<div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
									<div>
										<p className="text-xs text-muted-foreground">
											Movimentações
										</p>
										<p className="text-lg font-semibold">
											{contaSelecionada.linhas}
										</p>
									</div>
									<div>
										<p className="text-xs text-muted-foreground">
											Saldo da última linha
										</p>
										<p className="text-lg font-semibold">
											{dinheiro(contaSelecionada.saldoatual)}
										</p>
									</div>
								</div>
							) : null}

							<Button
								className="w-fit"
								disabled={!contaSelecionada || recalcular.isPending}
								onClick={() => setConfirmar(true)}
							>
								<IconCalculator className="size-4" />
								Recalcular a partir da primeira linha
							</Button>
						</CardContent>
					</Card>
				)}

				{resultado ? (
					<Card>
						<CardHeader>
							<CardTitle>Resultado</CardTitle>
							<CardDescription>
								{resultado.descricao?.trim() || "Conta corrente"}
							</CardDescription>
						</CardHeader>
						<CardContent className="grid gap-3 sm:grid-cols-2">
							<div>
								<p className="text-xs text-muted-foreground">Abertura</p>
								<p className="font-medium">
									{dinheiro(resultado.saldoInicial)}
								</p>
							</div>
							<div>
								<p className="text-xs text-muted-foreground">Saldo final</p>
								<p className="font-medium">{dinheiro(resultado.saldoFinal)}</p>
							</div>
							<div>
								<p className="text-xs text-muted-foreground">Linhas lidas</p>
								<p className="font-medium">{resultado.linhas}</p>
							</div>
							<div>
								<p className="text-xs text-muted-foreground">
									Linhas alteradas
								</p>
								<p className="font-medium">{resultado.linhasAlteradas}</p>
							</div>
							{resultado.linhasIgnoradas > 0 ? (
								<p className="text-sm text-muted-foreground sm:col-span-2">
									{resultado.linhasIgnoradas} linha(s) ficaram de fora da soma
									porque o tipo não é entrada nem saída, ou o valor está vazio.
								</p>
							) : null}
						</CardContent>
					</Card>
				) : null}

				<AlertDialog open={confirmar} onOpenChange={setConfirmar}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>
								Recalcular o saldo desta conta?
							</AlertDialogTitle>
							<AlertDialogDescription>
								O saldo anterior e o saldo atual de todas as movimentações de{" "}
								{contaSelecionada
									? rotuloConta(contaSelecionada)
									: "esta conta"}{" "}
								serão reescritos a partir da primeira linha.
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel disabled={recalcular.isPending}>
								Cancelar
							</AlertDialogCancel>
							<Button
								disabled={recalcular.isPending || !idconta}
								onClick={() => recalcular.mutate(idconta)}
							>
								{recalcular.isPending ? "Recalculando..." : "Recalcular"}
							</Button>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</div>
		</PageContainer>
	);
}
