"use client";

import * as React from "react";
import { Suspense } from "react";
import { DashboardFiltersBar } from "@/components/dashboard/dashboard-filters-bar";
import { VisualErrorBoundary } from "@/components/error-boundary/visual-error-boundary";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	DashboardFiltersProvider,
	useDashboardFilters,
} from "@/hooks/dashboard/dashboard-filters-context";
import { useDashboardFiltroOpcoes } from "@/hooks/dashboard/use-dashboard-filtro-opcoes";
import { useEntitlements } from "@/hooks/use-plano";
import {
	DASHBOARD_TAB_LABELS,
	DASHBOARD_TABS_BASICAS,
	DASHBOARD_TABS_COMPLETAS,
	type DashboardTab,
} from "@/lib/dashboard-periodo";
import { PageContainer } from "../components/page-container";
import { AlertasSection } from "./components/alertas-section";
import { ClientesSection } from "./components/clientes-section";
import { ComparativoSection } from "./components/comparativo-section";
import { ControleSection } from "./components/controle-section";
import { DreSection } from "./components/dre-section";
import { EstoqueSection } from "./components/estoque-section";
import { FinanceiroSection } from "./components/financeiro-section";
import { FluxoCaixaSection } from "./components/fluxo-caixa-section";
import { MetasSection } from "./components/metas-section";
import { PersonalizadoSection } from "./components/personalizado-section";
import { RentabilidadeSection } from "./components/rentabilidade-section";
import { VendasSection } from "./components/vendas-section";
import { VisaoGeralSection } from "./components/visao-geral-section";

const FEATURE_DASHBOARD_COMPLETO = "dashboard_completo";

function DashboardShell() {
	const { tab, setTab } = useDashboardFilters();
	const { vendedores, categorias, carregandoOpcoes } =
		useDashboardFiltroOpcoes();
	const { hasFeature, isLoading: loadingPlano } = useEntitlements();
	const temCompleto = hasFeature(FEATURE_DASHBOARD_COMPLETO);

	const tabsVisiveis = React.useMemo(() => {
		const ordem: DashboardTab[] = [
			"visao-geral",
			"vendas",
			"estoque",
			"clientes",
			"financeiro",
			"fluxo-caixa",
			"rentabilidade",
			"dre",
			"metas",
			"comparativo",
			"alertas",
			"controle",
			"personalizado",
		];
		return ordem.filter((t) => {
			if (DASHBOARD_TABS_BASICAS.includes(t)) return true;
			if (DASHBOARD_TABS_COMPLETAS.includes(t)) {
				return temCompleto || loadingPlano;
			}
			return true;
		});
	}, [temCompleto, loadingPlano]);

	React.useEffect(() => {
		if (
			!loadingPlano &&
			!temCompleto &&
			DASHBOARD_TABS_COMPLETAS.includes(tab)
		) {
			setTab("visao-geral");
		}
	}, [loadingPlano, temCompleto, tab, setTab]);

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="px-4 lg:px-6">
					<div className="mb-4">
						<h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
						<p className="text-sm text-muted-foreground">
							Gestão e tomada de decisão — visão executiva com drill-down por
							área
						</p>
					</div>

					<DashboardFiltersBar
						vendedores={vendedores}
						categorias={categorias}
						carregandoOpcoes={carregandoOpcoes}
					/>

					<ToggleGroup
						type="single"
						value={tab}
						onValueChange={(value) => {
							if (value) setTab(value as DashboardTab);
						}}
						variant="outline"
						className="mt-4 flex flex-wrap justify-start gap-1"
					>
						{tabsVisiveis.map((t) => (
							<ToggleGroupItem key={t} value={t}>
								{DASHBOARD_TAB_LABELS[t]}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				</div>

				<VisualErrorBoundary
					key={tab}
					title="Não foi possível carregar este painel"
					className="min-h-60 w-full"
				>
					{tab === "visao-geral" && <VisaoGeralSection />}
					{tab === "vendas" && <VendasSection />}
					{tab === "estoque" && <EstoqueSection />}
					{tab === "clientes" && <ClientesSection />}
					{tab === "financeiro" && <FinanceiroSection />}
					{tab === "fluxo-caixa" && <FluxoCaixaSection />}
					{tab === "rentabilidade" && <RentabilidadeSection />}
					{tab === "dre" && <DreSection />}
					{tab === "metas" && <MetasSection />}
					{tab === "comparativo" && <ComparativoSection />}
					{tab === "alertas" && <AlertasSection />}
					{tab === "controle" && <ControleSection />}
					{tab === "personalizado" && <PersonalizadoSection />}
				</VisualErrorBoundary>
			</div>
		</PageContainer>
	);
}

export default function Page() {
	return (
		<Suspense
			fallback={
				<PageContainer>
					<div className="px-4 py-6 text-sm text-muted-foreground lg:px-6">
						Carregando dashboard…
					</div>
				</PageContainer>
			}
		>
			<DashboardFiltersProvider>
				<DashboardShell />
			</DashboardFiltersProvider>
		</Suspense>
	);
}
