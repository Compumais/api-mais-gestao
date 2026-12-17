"use client";

import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { VisualErrorBoundary } from "@/components/error-boundary/visual-error-boundary";
import { NavAbasKeepAlive } from "@/components/nav-abas-keep-alive";
import { ProtectedRoute } from "@/components/protected-route";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { SearchDialog } from "@/components/search-dialog";
import { SearchShortcut } from "@/components/search-shortcut";
import { SiteHeader } from "@/components/site-header";
import { SiteHeaderTopbar } from "@/components/site-header-topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/use-auth";
import { useEmpresa } from "@/hooks/use-empresa";
import { NavAbasAbertasProvider } from "@/hooks/use-nav-abas-abertas";
import { useLayoutMenu } from "@/hooks/use-preferencias-ui-usuario";
import {
	SearchDialogProvider,
	useSearchDialog,
} from "@/hooks/use-search-dialog";

function SearchDialogWrapper() {
	const { open, setOpen } = useSearchDialog();
	return (
		<VisualErrorBoundary title="Não foi possível carregar a busca">
			<SearchDialog open={open} onOpenChange={setOpen} />
		</VisualErrorBoundary>
	);
}

function LayoutComum({ children }: { children: React.ReactNode }) {
	return (
		<>
			{children}
			<SearchShortcut />
			<SearchDialogWrapper />
		</>
	);
}

function LayoutSidebar({ children }: { children: React.ReactNode }) {
	return (
		<SidebarProvider
			style={
				{
					"--sidebar-width": "calc(var(--spacing) * 72)",
					"--header-height": "calc(var(--spacing) * 12)",
				} as React.CSSProperties
			}
		>
			<VisualErrorBoundary
				title="Não foi possível carregar o menu"
				className="min-h-svh w-(--sidebar-width) shrink-0"
			>
				<AppSidebar variant="inset" />
			</VisualErrorBoundary>
			<SidebarInset className="min-w-0">
				<PwaInstallPrompt />
				<SiteHeader />
				<NavAbasKeepAlive>{children}</NavAbasKeepAlive>
			</SidebarInset>
			<LayoutComum>{null}</LayoutComum>
		</SidebarProvider>
	);
}

function LayoutTopbar({ children }: { children: React.ReactNode }) {
	return (
		<div
			className="flex min-h-[calc(100svh-var(--banner-acesso-base-height,0px))] flex-col"
			style={
				{
					"--header-height": "calc(var(--spacing) * 12)",
				} as React.CSSProperties
			}
		>
			<div className="sticky top-[var(--banner-acesso-base-height,0px)] z-40">
				<VisualErrorBoundary
					title="Não foi possível carregar o menu"
					className="min-h-12 w-full"
				>
					<AppTopbar />
				</VisualErrorBoundary>
				<SiteHeaderTopbar />
			</div>
			<PwaInstallPrompt />
			<main className="flex flex-1 flex-col">
				<NavAbasKeepAlive>{children}</NavAbasKeepAlive>
			</main>
			<LayoutComum>{null}</LayoutComum>
		</div>
	);
}

function AuthLayoutShell({ children }: { children: React.ReactNode }) {
	const { layoutMenu, isLoading } = useLayoutMenu();
	const { user } = useAuth();
	const { localStorageEmpresa } = useEmpresa();

	const shell = (() => {
		// Evita flash do menu lateral para quem usa topbar enquanto preferências carregam.
		if (isLoading) {
			return <div className="min-h-svh bg-background" aria-busy="true" />;
		}
		if (layoutMenu === "topbar") {
			return <LayoutTopbar>{children}</LayoutTopbar>;
		}
		return <LayoutSidebar>{children}</LayoutSidebar>;
	})();

	return (
		<NavAbasAbertasProvider
			key={user?.id}
			userId={user?.id}
			empresaId={localStorageEmpresa?.id}
		>
			{shell}
		</NavAbasAbertasProvider>
	);
}

export default function AuthLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<ProtectedRoute>
			<SearchDialogProvider>
				<AuthLayoutShell>{children}</AuthLayoutShell>
			</SearchDialogProvider>
		</ProtectedRoute>
	);
}
