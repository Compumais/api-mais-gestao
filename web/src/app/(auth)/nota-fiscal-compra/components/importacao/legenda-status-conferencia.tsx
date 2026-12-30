"use client";

import type { StatusConferenciaImportacao } from "@/util/status-conferencia-importacao-nf";

const ITENS_LEGENDA: Array<{
	status: StatusConferenciaImportacao;
	rotulo: string;
	classe: string;
}> = [
	{
		status: "localizar",
		rotulo: "Localizar",
		classe: "bg-fuchsia-500",
	},
	{
		status: "conferir",
		rotulo: "Conferir",
		classe: "bg-orange-500",
	},
	{
		status: "conferido",
		rotulo: "Conferido",
		classe: "bg-green-600",
	},
];

type LegendaStatusConferenciaProps = {
	contagem: Record<StatusConferenciaImportacao, number>;
};

export function LegendaStatusConferencia({
	contagem,
}: LegendaStatusConferenciaProps) {
	return (
		<div
			className="flex flex-wrap items-center gap-3"
			data-testid="legenda-status-conferencia"
		>
			{ITENS_LEGENDA.map((item) => (
				<span
					key={item.status}
					className="inline-flex items-center gap-2 text-sm"
				>
					<span className={`size-3 rounded-sm ${item.classe}`} />
					<span className="font-medium">{item.rotulo}</span>
					<span className="text-muted-foreground">({contagem[item.status]})</span>
				</span>
			))}
		</div>
	);
}
