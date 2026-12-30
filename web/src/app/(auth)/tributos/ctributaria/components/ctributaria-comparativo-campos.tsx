"use client";

import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { CtributariaSnapshotTributario } from "@/services/ctributaria.service";

export type CampoComparativoDefinicao = {
	chave: string;
	rotulo: string;
	chavesAlternativas?: string[];
};

export const CAMPOS_COMPARATIVO_CTRIBUTARIA: CampoComparativoDefinicao[] = [
	{ chave: "ncm", rotulo: "NCM" },
	{ chave: "cest", rotulo: "CEST" },
	{ chave: "origem", rotulo: "Origem" },
	{
		chave: "cstIcms",
		rotulo: "CST ICMS",
		chavesAlternativas: ["situacaotributaria"],
	},
	{
		chave: "csosn",
		rotulo: "CSOSN",
		chavesAlternativas: ["situacaotributariasn"],
	},
	{
		chave: "aliquotaIcmsInterna",
		rotulo: "Alíq. ICMS Interna (%)",
		chavesAlternativas: ["aliquotaicmsinterna"],
	},
	{ chave: "aliquotaIcmsNf", rotulo: "Alíq. ICMS NF (%)" },
	{ chave: "aliquotaIcmsPdv", rotulo: "Alíq. ICMS PDV (%)" },
	{
		chave: "reducaoBcIcms",
		rotulo: "Redução BC ICMS (%)",
		chavesAlternativas: [
			"percentualreducaoicms",
			"aliquotareducaoicmsnfcesat",
		],
	},
	{
		chave: "fcp",
		rotulo: "FCP (%)",
		chavesAlternativas: ["aliquotafcpnf"],
	},
	{
		chave: "mva",
		rotulo: "MVA (%)",
		chavesAlternativas: ["percentualmva"],
	},
	{ chave: "motivoDesoneracao", rotulo: "Motivo Desoneração" },
	{
		chave: "cBenef",
		rotulo: "cBenef",
		chavesAlternativas: ["codBeneficio", "codigobeneficiofiscal"],
	},
	{
		chave: "cstPisEntrada",
		rotulo: "CST PIS Entrada",
		chavesAlternativas: ["cstPisCofinsEntrada", "cstpisentrada"],
	},
	{
		chave: "cstCofinsEntrada",
		rotulo: "CST COFINS Entrada",
		chavesAlternativas: ["cstPisCofinsEntrada", "cstcofinsentrada"],
	},
	{
		chave: "aliquotaPisEntrada",
		rotulo: "Alíq. PIS Entrada (%)",
		chavesAlternativas: ["aliquotapisentrada"],
	},
	{
		chave: "aliquotaCofinsEntrada",
		rotulo: "Alíq. COFINS Entrada (%)",
		chavesAlternativas: ["aliquotaconfinsentrada"],
	},
	{
		chave: "cstPisSaida",
		rotulo: "CST PIS Saída",
		chavesAlternativas: ["cstPisCofinsSaida", "cstpis"],
	},
	{
		chave: "cstCofinsSaida",
		rotulo: "CST COFINS Saída",
		chavesAlternativas: ["cstPisCofinsSaida", "cstcofins"],
	},
	{
		chave: "aliquotaPisSaida",
		rotulo: "Alíq. PIS Saída (%)",
		chavesAlternativas: ["aliquotapis"],
	},
	{
		chave: "aliquotaCofinsSaida",
		rotulo: "Alíq. COFINS Saída (%)",
		chavesAlternativas: ["aliquotacofins"],
	},
	{ chave: "naturezaReceita", rotulo: "Natureza Receita" },
	{
		chave: "cstIbs",
		rotulo: "CST IBS/CBS",
		chavesAlternativas: ["ibsCbsCst", "cstibs"],
	},
	{
		chave: "classTribIbs",
		rotulo: "cClassTrib IBS/CBS",
		chavesAlternativas: ["ibsCbsClassTrib", "classtributariaibs"],
	},
	{
		chave: "aliquotaIbs",
		rotulo: "Alíq. IBS (%)",
		chavesAlternativas: ["aliquotaIbsUf", "aliquotaiibs"],
	},
	{
		chave: "aliquotaCbs",
		rotulo: "Alíq. CBS (%)",
		chavesAlternativas: ["aliquotacbs"],
	},
];

export function lerValorSnapshot(
	snapshot: CtributariaSnapshotTributario | null | undefined,
	campo: CampoComparativoDefinicao,
): string {
	if (!snapshot) return "—";
	const chaves = [campo.chave, ...(campo.chavesAlternativas ?? [])];
	for (const k of chaves) {
		const valor = snapshot[k];
		if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
			return String(valor);
		}
	}
	return "—";
}

export function campoTemDivergencia(
	camposDivergentes: string[] | null | undefined,
	campo: CampoComparativoDefinicao,
): boolean {
	if (!camposDivergentes || camposDivergentes.length === 0) return false;
	const chaves = [campo.chave, ...(campo.chavesAlternativas ?? [])].map((c) =>
		c.toLowerCase(),
	);
	return camposDivergentes.some((d) => chaves.includes(d.toLowerCase()));
}

type TabelaComparativoDetalhadoProps = {
	snapshotAtual: CtributariaSnapshotTributario | null;
	snapshotCtributaria: CtributariaSnapshotTributario | null;
	camposDivergentes?: string[] | null;
	alertas?: string[] | null;
	leiFederal?: string | null;
	leiEstadual?: string | null;
};

export function TabelaComparativoDetalhado({
	snapshotAtual,
	snapshotCtributaria,
	camposDivergentes,
	alertas,
	leiFederal,
	leiEstadual,
}: TabelaComparativoDetalhadoProps) {
	return (
		<div className="space-y-4">
			{alertas && alertas.length > 0 && (
				<div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm space-y-1">
					<p className="font-medium text-amber-700 dark:text-amber-400">
						Alertas da CTributária
					</p>
					<ul className="list-disc pl-5 text-xs space-y-0.5">
						{alertas.map((alerta) => (
							<li key={alerta}>{alerta}</li>
						))}
					</ul>
				</div>
			)}

			{(leiFederal || leiEstadual) && (
				<div className="grid grid-cols-1 gap-2 rounded-md border bg-muted/30 p-3 text-xs md:grid-cols-2">
					<div>
						<span className="font-medium text-muted-foreground">
							Base legal federal:{" "}
						</span>
						<span>{leiFederal || "—"}</span>
					</div>
					<div>
						<span className="font-medium text-muted-foreground">
							Base legal estadual:{" "}
						</span>
						<span>{leiEstadual || "—"}</span>
					</div>
				</div>
			)}

			<div className="rounded-md border overflow-x-auto">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Campo tributário</TableHead>
							<TableHead>Cadastro Atual</TableHead>
							<TableHead>Cadastro CTributária</TableHead>
							<TableHead className="w-28">Situação</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{CAMPOS_COMPARATIVO_CTRIBUTARIA.map((campo) => {
							const atual = lerValorSnapshot(snapshotAtual, campo);
							const ctrib = lerValorSnapshot(snapshotCtributaria, campo);
							const divergente = campoTemDivergencia(camposDivergentes, campo);
							return (
								<TableRow
									key={campo.chave}
									className={
										divergente ? "bg-amber-500/10 dark:bg-amber-500/15" : ""
									}
								>
									<TableCell className="font-medium">{campo.rotulo}</TableCell>
									<TableCell
										className={
											divergente
												? "text-destructive font-medium"
												: "text-muted-foreground"
										}
									>
										{atual}
									</TableCell>
									<TableCell
										className={
											divergente
												? "text-emerald-700 dark:text-emerald-400 font-semibold"
												: ""
										}
									>
										{ctrib}
									</TableCell>
									<TableCell>
										{divergente ? (
											<Badge variant="destructive">Divergente</Badge>
										) : (
											<Badge variant="secondary">Igual</Badge>
										)}
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			</div>
		</div>
	);
}
