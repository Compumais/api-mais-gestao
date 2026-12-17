"use client";

import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
import type { EscopoExportacaoGrade } from "@/lib/exportar-grade";
import { montarGrade } from "@/lib/exportar-grade";
import {
	IconArrowsSort,
	IconSortAscending,
	IconSortDescending,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type {
	ColunaRelatorioProduto,
	RelatorioProduto,
} from "@/services/relatorios-produtos.service";
import { formatarValorRelatorio } from "../relatorio-produto-formatters";

interface Props {
	colunas: ColunaRelatorioProduto[];
	dados: RelatorioProduto["data"];
	ordenarPor?: string;
	ordem?: "asc" | "desc";
	onOrdenar: (chave: string, ordem: "asc" | "desc") => void;
	nomeArquivo?: string;
	obterDadosFiltrados?: () => Promise<RelatorioProduto["data"]>;
}

export function TabelaRelatorioProduto({
	colunas,
	dados,
	ordenarPor,
	ordem,
	onOrdenar,
	nomeArquivo,
	obterDadosFiltrados,
}: Props) {
	const cabecalhos = colunas.map((coluna) => coluna.label);

	function linhasGrade(registros: RelatorioProduto["data"]) {
		return registros.map((linha) =>
			colunas.map((coluna) =>
				formatarValorRelatorio(linha[coluna.chave] ?? null, coluna.tipo),
			),
		);
	}

	async function obterGrade(escopo: EscopoExportacaoGrade) {
		if (escopo === "visualizada") {
			return montarGrade(cabecalhos, linhasGrade(dados));
		}
		const completos = obterDadosFiltrados
			? await obterDadosFiltrados()
			: dados;
		return montarGrade(cabecalhos, linhasGrade(completos));
	}

	return (
		<div className="overflow-x-auto rounded-lg border bg-card">
			{nomeArquivo ? (
				<div className="flex justify-end border-b px-4 py-2">
					<BotaoExportarGrade
						nomeArquivo={nomeArquivo}
						desabilitado={dados.length === 0}
						obterGrade={obterGrade}
					/>
				</div>
			) : null}
			<Table>
				<TableHeader>
					<TableRow>
						{colunas.map((coluna) => {
							const ativa = ordenarPor === coluna.chave;
							const proximaOrdem = ativa && ordem === "asc" ? "desc" : "asc";
							return (
								<TableHead
									key={coluna.chave}
									aria-sort={
										ativa
											? ordem === "asc"
												? "ascending"
												: "descending"
											: "none"
									}
									className={
										coluna.tipo === "numero" ||
										coluna.tipo === "moeda" ||
										coluna.tipo === "percentual"
											? "text-right"
											: undefined
									}
								>
									<Button
										variant="ghost"
										size="sm"
										className="-ml-3 h-8"
										onClick={() => onOrdenar(coluna.chave, proximaOrdem)}
										aria-label={`Ordenar por ${coluna.label} em ordem ${
											proximaOrdem === "asc" ? "crescente" : "decrescente"
										}`}
									>
										{coluna.label}
										{ativa && ordem === "asc" ? (
											<IconSortAscending
												className="size-4"
												aria-hidden="true"
											/>
										) : ativa ? (
											<IconSortDescending
												className="size-4"
												aria-hidden="true"
											/>
										) : (
											<IconArrowsSort className="size-4" aria-hidden="true" />
										)}
									</Button>
								</TableHead>
							);
						})}
					</TableRow>
				</TableHeader>
				<TableBody>
					{dados.map((linha, indice) => (
						<TableRow key={`${indice}-${String(linha.id ?? "")}`}>
							{colunas.map((coluna) => {
								const texto = formatarValorRelatorio(
									linha[coluna.chave] ?? null,
									coluna.tipo,
								);
								return (
									<TableCell
										key={coluna.chave}
										className={
											coluna.tipo === "numero" ||
											coluna.tipo === "moeda" ||
											coluna.tipo === "percentual"
												? "text-right tabular-nums"
												: undefined
										}
									>
										{coluna.tipo === "status" ? (
											<Badge variant="outline">{texto}</Badge>
										) : (
											texto
										)}
									</TableCell>
								);
							})}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
