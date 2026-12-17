"use client";

import * as React from "react";
import { VisualErrorBoundary } from "@/components/error-boundary/visual-error-boundary";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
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
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import { useDashboardDreAvancado } from "@/hooks/dashboard/use-dashboard-queries";
import { obterGradeEstatica } from "@/lib/obter-grade-listagem";
import { formatCurrency, formatPercent } from "@/lib/dashboard-periodo";
import { anoMesBrasilia } from "@/lib/date";
import { cn } from "@/lib/utils";

export function DreSection() {
	const [granularidade, setGranularidade] = React.useState<
		"ano" | "trimestre" | "mes"
	>("mes");

	const { ano, mes, trimestre } = anoMesBrasilia();

	const { data, isLoading } = useDashboardDreAvancado(granularidade, {
		ano,
		...(granularidade === "mes" ? { mes } : {}),
		...(granularidade === "trimestre" ? { trimestre } : {}),
	});

	const referenciaLabel =
		granularidade === "ano"
			? String(ano)
			: granularidade === "trimestre"
				? `${ano}-T${trimestre}`
				: `${ano}-${String(mes).padStart(2, "0")}`;

	return (
		<div className="flex flex-col gap-4 px-4 lg:px-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="text-sm text-muted-foreground">
					Referência: {referenciaLabel}
				</div>
				<Select
					value={granularidade}
					onValueChange={(v) =>
						setGranularidade(v as "ano" | "trimestre" | "mes")
					}
				>
					<SelectTrigger className="w-44" size="sm">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="ano">Ano</SelectItem>
						<SelectItem value="trimestre">Trimestre</SelectItem>
						<SelectItem value="mes">Mês</SelectItem>
					</SelectContent>
				</Select>
			</div>

			{data && !isLoading ? (
				<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<Card>
						<CardHeader className="pb-2">
							<CardDescription>Receita</CardDescription>
							<CardTitle className="text-emerald-700 tabular-nums text-xl">
								{formatCurrency(data.receitaTotal)}
							</CardTitle>
						</CardHeader>
					</Card>
					<Card>
						<CardHeader className="pb-2">
							<CardDescription>Margem de contribuição</CardDescription>
							<CardTitle
								className={cn(
									"tabular-nums text-xl",
									data.margemContribuicao >= 0
										? "text-emerald-700"
										: "text-red-700",
								)}
							>
								{formatCurrency(data.margemContribuicao)}
							</CardTitle>
						</CardHeader>
					</Card>
					<Card>
						<CardHeader className="pb-2">
							<CardDescription>Lucro</CardDescription>
							<CardTitle
								className={cn(
									"tabular-nums text-xl",
									data.lucro >= 0 ? "text-emerald-700" : "text-red-700",
								)}
							>
								{formatCurrency(data.lucro)}
							</CardTitle>
						</CardHeader>
					</Card>
					<Card>
						<CardHeader className="pb-2">
							<CardDescription>CMV</CardDescription>
							<CardTitle className="text-red-700 tabular-nums text-xl">
								{formatCurrency(data.cmv)}
							</CardTitle>
						</CardHeader>
					</Card>
				</div>
			) : null}

			<VisualErrorBoundary>
				<Card>
					<CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
						<div className="space-y-1.5">
							<CardTitle>DRE gerencial</CardTitle>
							<CardDescription>
								Receita, CMV, custos variáveis e fixos, investimentos, margem e
								lucro
							</CardDescription>
						</div>
						{data ? (
							<BotaoExportarGrade
								nomeArquivo="dashboard-dre"
								desabilitado={data.linhas.length === 0}
								obterGrade={() =>
									obterGradeEstatica(
										["Indicador", "Valor", "% Receita"],
										data.linhas.map((linha) => [
											linha.nome,
											formatCurrency(linha.valor),
											formatPercent(linha.percentualReceita),
										]),
									)
								}
							/>
						) : null}
					</CardHeader>
					<CardContent>
						{isLoading || !data ? (
							<p className="text-sm text-muted-foreground">Carregando DRE…</p>
						) : (
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Indicador</TableHead>
										<TableHead className="text-right">Valor</TableHead>
										<TableHead className="text-right">% Receita</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{data.linhas.map((linha) => (
										<TableRow
											key={linha.id}
											className={cn(
												linha.tipo === "resultado" && "bg-muted/40",
											)}
										>
											<TableCell
												className={cn(
													linha.nivel === 0 && "font-semibold",
													linha.nivel === 1 && "pl-6",
												)}
											>
												{linha.nome}
											</TableCell>
											<TableCell
												className={cn(
													"text-right tabular-nums",
													linha.tipo === "receita" && "text-emerald-700",
													linha.tipo === "despesa" && "text-red-700",
													linha.tipo === "resultado" &&
														(linha.valor >= 0
															? "text-emerald-700"
															: "text-red-700"),
												)}
											>
												{formatCurrency(linha.valor)}
											</TableCell>
											<TableCell className="text-right tabular-nums">
												{formatPercent(linha.percentualReceita)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						)}
					</CardContent>
				</Card>
			</VisualErrorBoundary>
		</div>
	);
}
