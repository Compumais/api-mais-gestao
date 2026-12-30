"use client";

import type { NotaFiscal } from "@/services/nota-fiscal.service";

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

export function TotaisConferenciaImportacao({ nota }: { nota: NotaFiscal }) {
	return (
		<section
			className="sticky bottom-0 z-20 rounded-lg border bg-card p-4 shadow-sm"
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
