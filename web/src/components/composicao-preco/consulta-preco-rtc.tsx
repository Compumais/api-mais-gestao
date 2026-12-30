"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import {
	calculadoraRtcService,
	type SimulacaoPrecoRtc,
} from "@/services/calculadora-rtc.service";
import { parseNumeroComposicao } from "@/util/calcular-composicao-preco";

type ConsultaPrecoRtcProps = {
	idproduto?: string | null;
	precoSugerido: number;
	resetKey?: string;
	campoId?: string;
	mensagemSemProduto?: string;
	onAceitar: (precoMercadoria: string) => Promise<void>;
};

function formatarMoeda(valor: number): string {
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(valor);
}

function formatarAliquota(valor: number): string {
	return `${new Intl.NumberFormat("pt-BR", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 4,
	}).format(valor)}%`;
}

export function ConsultaPrecoRtc({
	idproduto,
	precoSugerido,
	resetKey,
	campoId = "preco-mercadoria-rtc",
	mensagemSemProduto = "Vincule um produto para consultar o IBS/CBS.",
	onAceitar,
}: ConsultaPrecoRtcProps) {
	const queryClient = useQueryClient();
	const [preco, setPreco] = useState("");
	const [consulta, setConsulta] = useState<SimulacaoPrecoRtc | null>(null);

	useEffect(() => {
		setPreco(precoSugerido > 0 ? precoSugerido.toFixed(2) : "");
		setConsulta(null);
	}, [precoSugerido, resetKey, idproduto]);

	const precoNumero = parseNumeroComposicao(preco);
	const consultaValida =
		consulta != null &&
		Math.abs(consulta.precoMercadoria - precoNumero) < 0.001;

	const calcular = useMutation({
		mutationFn: () => {
			if (!idproduto) {
				throw new Error("Vincule um produto para consultar o IBS/CBS.");
			}
			return calculadoraRtcService.simularPreco(idproduto, precoNumero);
		},
		onSuccess: (resultado) => setConsulta(resultado),
		onError: (erro: Error) => {
			setConsulta(null);
			toast.error(erro.message || "Não foi possível calcular o IBS/CBS.");
		},
	});

	const aceitar = useMutation({
		mutationFn: async (simulacao: SimulacaoPrecoRtc) => {
			await onAceitar(simulacao.precoMercadoria.toFixed(2));
			await calculadoraRtcService.aceitarPreco(simulacao);
		},
		onSuccess: async () => {
			toast.success("Preço da mercadoria aceito. IBS e CBS ficam por fora.");
			if (idproduto) {
				await queryClient.invalidateQueries({
					queryKey: ["precificacao-rtc", idproduto],
				});
			}
		},
		onError: (erro: Error) => {
			toast.error(erro.message || "Não foi possível aceitar o preço.");
		},
	});

	return (
		<section className="space-y-3 rounded-lg border p-4">
			<div className="space-y-1">
				<h3 className="text-sm font-semibold">IBS/CBS por fora</h3>
				<p className="text-sm text-muted-foreground">
					Informe o preço da mercadoria. O imposto é calculado à parte e o
					aceite grava só esse preço.
				</p>
			</div>
			{idproduto ? (
				<div className="grid gap-3 md:grid-cols-[minmax(0,16rem)_auto] md:items-end">
					<div className="space-y-1">
						<Label htmlFor={campoId}>Preço da mercadoria</Label>
						<MoneyInput
							id={campoId}
							value={preco}
							onChange={(valor) => {
								setPreco(valor);
								setConsulta(null);
							}}
						/>
					</div>
					<Button
						type="button"
						variant="secondary"
						disabled={calcular.isPending || precoNumero <= 0}
						onClick={() => calcular.mutate()}
					>
						{calcular.isPending ? "Calculando..." : "Calcular imposto"}
					</Button>
				</div>
			) : (
				<p className="text-sm text-muted-foreground">{mensagemSemProduto}</p>
			)}
			{consultaValida && consulta ? (
				<div className="space-y-3">
					{consulta.simulado ? (
						<p className="text-sm text-amber-700">
							Cálculo simulado pela calculadora oficial. Confira as alíquotas
							antes de aceitar.
						</p>
					) : null}
					<dl className="grid gap-2 text-sm sm:grid-cols-3">
						<div>
							<dt className="text-muted-foreground">Base</dt>
							<dd>{formatarMoeda(consulta.baseCalculo)}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">IBS estadual</dt>
							<dd>
								{formatarAliquota(consulta.aliquotaIbsUf)} ·{" "}
								{formatarMoeda(consulta.valorIbsUf)}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">IBS municipal</dt>
							<dd>
								{formatarAliquota(consulta.aliquotaIbsMun)} ·{" "}
								{formatarMoeda(consulta.valorIbsMun)}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">CBS</dt>
							<dd>
								{formatarAliquota(consulta.aliquotaCbs)} ·{" "}
								{formatarMoeda(consulta.valorCbs)}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Preço da mercadoria</dt>
							<dd>{formatarMoeda(consulta.precoMercadoria)}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Total com imposto</dt>
							<dd className="font-medium">{formatarMoeda(consulta.total)}</dd>
						</div>
					</dl>
					<div className="flex flex-wrap gap-2">
						<Button
							type="button"
							disabled={aceitar.isPending}
							onClick={() => aceitar.mutate(consulta)}
						>
							{aceitar.isPending ? "Salvando..." : "Aceitar preço"}
						</Button>
						<Button
							type="button"
							variant="outline"
							disabled={aceitar.isPending}
							onClick={() => setConsulta(null)}
						>
							Descartar
						</Button>
					</div>
				</div>
			) : null}
		</section>
	);
}
