"use client";

import { cn } from "@/lib/utils";
import type { NotaFiscal } from "@/services/nota-fiscal.service";

/** Acima da grade isolada e abaixo de dialog/select (z-50). */
export const TOTAIS_CONFERENCIA_ANCORADOS =
	"sticky bottom-0 z-[45] rounded-lg border bg-card p-4 shadow-md";

export const TOTAIS_CONFERENCIA_FLUXO =
	"rounded-lg border bg-card p-4 shadow-sm";

/** Espaço para rolar a última linha da grade acima do painel sticky. */
export const LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS = "pb-56";

const formatCurrency = (value: string | number | null | undefined) => {
	if (value === null || value === undefined || value === "") return "R$ 0,00";
	const num =
		typeof value === "number" ? value : Number.parseFloat(String(value));
	if (Number.isNaN(num)) return String(value);
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(num);
};

function TotaisItem({
	rotulo,
	valor,
}: {
	rotulo: string;
	valor: string | number | null | undefined;
}) {
	return (
		<div>
			<p className="text-xs text-muted-foreground">{rotulo}</p>
			<p className="text-sm font-medium">{formatCurrency(valor)}</p>
		</div>
	);
}

function TotaisTexto({
	rotulo,
	valor,
}: {
	rotulo: string;
	valor: string | null | undefined;
}) {
	return (
		<div>
			<p className="text-xs text-muted-foreground">{rotulo}</p>
			<p className="text-sm font-medium">{valor?.trim() || "-"}</p>
		</div>
	);
}

export function TotaisConferenciaImportacao({
	nota,
	ancorado = true,
}: {
	nota: NotaFiscal;
	ancorado?: boolean;
}) {
	return (
		<section
			className={cn(
				ancorado ? TOTAIS_CONFERENCIA_ANCORADOS : TOTAIS_CONFERENCIA_FLUXO,
			)}
			data-testid="totais-conferencia-importacao"
		>
			<h2 className="mb-3 text-sm font-semibold">Totais da nota</h2>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
				<TotaisItem rotulo="Base ICMS" valor={nota.baseicms} />
				<TotaisItem rotulo="Valor ICMS" valor={nota.icms} />
				<TotaisItem rotulo="Valor IPI" valor={nota.ipi} />
				<TotaisItem rotulo="Descontos" valor={nota.descontoproduto} />
				<TotaisItem rotulo="Seguro" valor={nota.seguro} />
				<TotaisItem rotulo="Outras despesas" valor={nota.outrasdespesas} />
				<TotaisItem rotulo="Valor frete" valor={nota.frete} />
				<TotaisItem rotulo="Valor FCP" valor={nota.icmsfundopobreza} />
				<TotaisItem rotulo="Valor FCP ST" valor={nota.icmsfundopobrezast} />
			</div>
			<div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
				<TotaisTexto rotulo="Peso bruto" valor={nota.pesobruto} />
				<TotaisTexto rotulo="Peso líquido" valor={nota.pesoliquido} />
				<TotaisItem rotulo="Total produtos" valor={nota.totalproduto} />
				<TotaisItem rotulo="Total serviços" valor={nota.totalservicos} />
				<TotaisItem rotulo="Total da nota" valor={nota.valortotalnota} />
				<TotaisItem rotulo="Total IBS" valor={nota.valoribs} />
				<TotaisItem rotulo="Total CBS" valor={nota.valorcbs} />
			</div>
		</section>
	);
}
