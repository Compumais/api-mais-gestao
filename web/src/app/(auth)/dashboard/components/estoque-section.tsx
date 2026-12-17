"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { VisualErrorBoundary } from "@/components/error-boundary/visual-error-boundary";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
} from "@/components/ui/chart";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDashboardEstoque } from "@/hooks/dashboard/use-dashboard-queries";
import { formatCurrency, formatNumber } from "@/lib/dashboard-periodo";
import {
	formatDateCurtaBrasilia,
	formatDateOnlyDisplay,
	formatMesAnoCivil,
} from "@/lib/date";
import { obterGradeEstatica } from "@/lib/obter-grade-listagem";
import type { AgrupamentoEstoqueDashboard } from "@/services/dashboard.service";

const chartConfig = {
	valor: { label: "Valor do estoque", color: "var(--chart-1)" },
} satisfies ChartConfig;

function formatQuantidade(value: number) {
	const inteiro = Math.abs(value - Math.round(value)) < 0.0001;
	return formatNumber(value, inteiro ? 0 : 3);
}

function rotuloEixo(
	referencia: string,
	agrupamento: AgrupamentoEstoqueDashboard,
) {
	return agrupamento === "mes"
		? formatMesAnoCivil(referencia)
		: formatDateCurtaBrasilia(referencia);
}

type PontoGrafico = {
	label: string;
	valor: number;
	quantidade: number;
};

function TooltipEstoque({
	active,
	payload,
}: {
	active?: boolean;
	payload?: ReadonlyArray<{ payload?: PontoGrafico }>;
}) {
	const ponto = payload?.[0]?.payload;
	if (!active || !ponto) return null;

	return (
		<div className="rounded-lg border bg-background px-3 py-2 text-xs shadow-sm">
			<p className="font-medium">{ponto.label}</p>
			<p className="mt-1 tabular-nums">{formatCurrency(ponto.valor)}</p>
			<p className="text-muted-foreground tabular-nums">
				{formatQuantidade(ponto.quantidade)} un
			</p>
		</div>
	);
}

export function EstoqueSection() {
	const [agrupamento, setAgrupamento] =
		React.useState<AgrupamentoEstoqueDashboard>("dia");
	const { data, isLoading, isError } = useDashboardEstoque(agrupamento);

	if (isLoading) {
		return (
			<div className="px-4 text-sm text-muted-foreground lg:px-6">
				Carregando estoque…
			</div>
		);
	}

	if (isError || !data) {
		return (
			<div className="px-4 text-sm text-muted-foreground lg:px-6">
				Não foi possível carregar o estoque.
			</div>
		);
	}

	const pontos: PontoGrafico[] = data.linhaTempo.map((ponto) => ({
		label: rotuloEixo(ponto.referencia, agrupamento),
		valor: ponto.valor,
		quantidade: ponto.quantidade,
	}));

	return (
		<div className="flex flex-col gap-4 px-4 lg:px-6">
			<div>
				<h2 className="text-lg font-semibold">Estoque</h2>
				<p className="text-sm text-muted-foreground">
					Posição operacional do mês passado e de hoje, com entradas e saídas do
					mês corrente. O valor usa o custo médio atual de cada produto.
				</p>
			</div>

			<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<KpiCard
					titulo="Estoque do mês passado"
					valor={formatCurrency(data.estoqueMesPassado.valor)}
					subtitulo={`${formatQuantidade(data.estoqueMesPassado.quantidade)} un em ${formatDateOnlyDisplay(data.estoqueMesPassado.referencia)}`}
				/>
				<KpiCard
					titulo="Estoque deste mês"
					valor={formatCurrency(data.estoqueMesAtual.valor)}
					variacaoPeriodoAnteriorPct={data.variacaoValorPct}
					subtitulo={`${formatQuantidade(data.estoqueMesAtual.quantidade)} un até ${formatDateOnlyDisplay(data.estoqueMesAtual.referencia)}`}
				/>
				<KpiCard
					titulo="Entradas do mês"
					valor={formatQuantidade(data.entradas.quantidade)}
					subtitulo={formatCurrency(data.entradas.valor)}
				/>
				<KpiCard
					titulo="Saídas do mês"
					valor={formatQuantidade(data.saidas.quantidade)}
					subtitulo={formatCurrency(data.saidas.valor)}
				/>
			</div>

			<VisualErrorBoundary>
				<Card>
					<CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
						<div className="space-y-1.5">
							<CardTitle>Produtos que mais entraram</CardTitle>
							<CardDescription>
								Maiores quantidades de entrada no mês corrente
							</CardDescription>
						</div>
						<BotaoExportarGrade
							nomeArquivo="dashboard-estoque-entradas"
							desabilitado={data.produtosMaisEntraram.length === 0}
							obterGrade={() =>
								obterGradeEstatica(
									["Código", "Produto", "Quantidade", "Valor estimado"],
									data.produtosMaisEntraram.map((produto) => [
										produto.codigo ?? "—",
										produto.nome,
										formatQuantidade(produto.quantidade),
										formatCurrency(produto.valor),
									]),
								)
							}
						/>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Produto</TableHead>
									<TableHead className="text-right">Quantidade</TableHead>
									<TableHead className="text-right">Valor estimado</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{data.produtosMaisEntraram.length === 0 ? (
									<TableRow>
										<TableCell
											colSpan={3}
											className="text-center text-muted-foreground"
										>
											Nenhuma entrada no mês
										</TableCell>
									</TableRow>
								) : (
									data.produtosMaisEntraram.map((produto) => (
										<TableRow key={produto.idproduto}>
											<TableCell>
												<div className="font-medium">{produto.nome}</div>
												{produto.codigo ? (
													<div className="text-xs text-muted-foreground">
														{produto.codigo}
													</div>
												) : null}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{formatQuantidade(produto.quantidade)}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{formatCurrency(produto.valor)}
											</TableCell>
										</TableRow>
									))
								)}
							</TableBody>
						</Table>
					</CardContent>
				</Card>
			</VisualErrorBoundary>

			<VisualErrorBoundary>
				<Card>
					<CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
						<div className="space-y-1.5">
							<CardTitle>Valor do estoque</CardTitle>
							<CardDescription>
								{agrupamento === "dia"
									? "Saldo ao fim de cada dia do mês corrente"
									: "Saldo ao fim de cada um dos últimos 12 meses"}
							</CardDescription>
						</div>
						<ToggleGroup
							type="single"
							value={agrupamento}
							variant="outline"
							onValueChange={(value) => {
								if (value === "dia" || value === "mes") setAgrupamento(value);
							}}
						>
							<ToggleGroupItem value="dia">Por dia</ToggleGroupItem>
							<ToggleGroupItem value="mes">Por mês</ToggleGroupItem>
						</ToggleGroup>
					</CardHeader>
					<CardContent>
						<ChartContainer config={chartConfig} className="h-[280px] w-full">
							<AreaChart data={pontos}>
								<CartesianGrid vertical={false} />
								<XAxis
									dataKey="label"
									tickLine={false}
									axisLine={false}
									minTickGap={agrupamento === "dia" ? 28 : 16}
								/>
								<YAxis
									tickLine={false}
									axisLine={false}
									width={72}
									tickFormatter={(value: number) =>
										new Intl.NumberFormat("pt-BR", {
											notation: "compact",
											maximumFractionDigits: 1,
										}).format(value)
									}
								/>
								<ChartTooltip content={<TooltipEstoque />} />
								<Area
									type="monotone"
									dataKey="valor"
									stroke="var(--color-valor)"
									fill="var(--color-valor)"
									fillOpacity={0.2}
								/>
							</AreaChart>
						</ChartContainer>
					</CardContent>
				</Card>
			</VisualErrorBoundary>
		</div>
	);
}
