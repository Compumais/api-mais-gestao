"use client";

import { useRef } from "react";
import {
	Card,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "./financeiro-lista-colunas";

type RegistroValor = {
	id: string;
	valor: string;
};

type FinanceiroListaTotaisProps = {
	variante: "receber" | "pagar";
	totalRegistros: number;
	idsSelecionados: string[];
	registrosPagina: RegistroValor[];
	somaValor: number;
	somaSaldo: number;
};

function formatarInteiro(valor: number) {
	return new Intl.NumberFormat("pt-BR").format(valor);
}

function CartaoTotal({ titulo, valor }: { titulo: string; valor: string }) {
	return (
		<Card size="sm" className="shadow-none">
			<CardHeader className="gap-0.5">
				<CardDescription className="text-xs">{titulo}</CardDescription>
				<CardTitle className="text-sm font-semibold tabular-nums">
					{valor}
				</CardTitle>
			</CardHeader>
		</Card>
	);
}

export function FinanceiroListaTotais({
	variante,
	totalRegistros,
	idsSelecionados,
	registrosPagina,
	somaValor,
	somaSaldo,
}: FinanceiroListaTotaisProps) {
	const valoresPorId = useRef(new Map<string, number>());
	for (const registro of registrosPagina) {
		valoresPorId.current.set(
			registro.id,
			Number.parseFloat(registro.valor || "0") || 0,
		);
	}

	const somaSelecionada = idsSelecionados.reduce(
		(total, id) => total + (valoresPorId.current.get(id) ?? 0),
		0,
	);
	const rotuloMovimento = variante === "receber" ? "a receber" : "a pagar";

	return (
		<div className="grid gap-2 border-t px-4 py-3 sm:grid-cols-2 xl:grid-cols-5">
			<CartaoTotal
				titulo="Total de registros"
				valor={formatarInteiro(totalRegistros)}
			/>
			<CartaoTotal
				titulo="Total selecionado"
				valor={formatarInteiro(idsSelecionados.length)}
			/>
			<CartaoTotal
				titulo={`Soma total ${rotuloMovimento}`}
				valor={formatCurrency(String(somaValor))}
			/>
			<CartaoTotal
				titulo={`Soma total ${rotuloMovimento} saldo`}
				valor={formatCurrency(String(somaSaldo))}
			/>
			<CartaoTotal
				titulo="Soma total selecionado"
				valor={formatCurrency(String(somaSelecionada))}
			/>
		</div>
	);
}
