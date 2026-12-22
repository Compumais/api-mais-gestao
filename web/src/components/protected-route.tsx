"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BannerAcessoBase } from "@/components/banner-acesso-base";
import { LogoMaisGestao } from "@/components/logo-mais-gestao";
import { useAuth } from "@/hooks/use-auth";
import { useEmpresa } from "@/hooks/use-empresa";
import { useEmpresasUsuario } from "@/hooks/use-empresas-usuario";
import { useEntitlements } from "@/hooks/use-plano";
import {
	isErroAcessoBloqueado,
	ROTA_ACESSO_BLOQUEADO,
} from "@/lib/acesso-bloqueado";
import { authClient } from "@/lib/auth-client";
import {
	AUTH_SESSION_COOKIE,
	limparSessaoFrontend,
} from "@/lib/auth-session-cookie";
import { getSessionToken, setSessionToken } from "@/lib/auth-token";
import {
	getDefaultRouteForUser,
	isGarcom,
	isRouteAllowedForGarcom,
	isSuper,
	rotaQuandoUsuarioSemEmpresa,
} from "@/lib/perfis";
import { podeAcessarRota } from "@/lib/regras-acesso-rotas";
import {
	EMPRESA_FORCAR_PRIMEIRA_KEY,
	EMPRESA_SELECIONADA_KEY,
	limparEmpresaSelecionada,
} from "@/provider/empresa-provider";

function temIndicadorSessao(): boolean {
	if (typeof window === "undefined") return false;

	const temCookie = document.cookie
		.split(";")
		.some((parte) => parte.trim().startsWith(`${AUTH_SESSION_COOKIE}=`));

	return temCookie || !!getSessionToken();
}

interface ProtectedRouteProps {
	children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
	const { isAuthenticated, isLoading, user, isError, error, refetchUser } =
		useAuth();
	const queryClient = useQueryClient();
	const { localStorageEmpresa, selecionarEmpresa } = useEmpresa();
	const {
		hasFeature,
		hasModulo,
		isLoading: entitlementsLoading,
	} = useEntitlements();
	const router = useRouter();
	const pathname = usePathname();
	const [isMounted, setIsMounted] = useState(false);
	const [sessionHint, setSessionHint] = useState(false);
	const empresaSelecionadaRef = useRef(false);
	const refetchSessaoTentadoRef = useRef(false);
	const redirecionandoBloqueioRef = useRef(false);

	useEffect(() => {
		setIsMounted(true);
		setSessionHint(temIndicadorSessao());
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: user?.id é uma dependência necessária para o useEffect
	useEffect(() => {
		empresaSelecionadaRef.current = false;
	}, [user?.id]);

	const {
		data: empresas,
		isSuccess: empresasCarregadas,
		isError: empresasErro,
		isFetching: empresasFetching,
	} = useEmpresasUsuario();

	const listaEmpresas = empresas ?? [];

	useEffect(() => {
		if (!isMounted || isLoading || !user) return;

		if (isSuper(user) && pathname.startsWith("/super") === false) {
			router.push(getDefaultRouteForUser(user));
			return;
		}

		if (isGarcom(user) && !isRouteAllowedForGarcom(pathname)) {
			router.push(getDefaultRouteForUser(user));
			return;
		}

		if (
			!isSuper(user) &&
			!entitlementsLoading &&
			!podeAcessarRota(pathname, {
				perfil: user.perfil,
				hasFeature,
				hasModulo,
			})
		) {
			router.push(getDefaultRouteForUser(user));
		}
	}, [
		isMounted,
		isLoading,
		user,
		pathname,
		router,
		entitlementsLoading,
		hasFeature,
		hasModulo,
	]);

	useEffect(() => {
		if (!isMounted || !user?.id) return;
		if (!empresasCarregadas) return;
		if (empresaSelecionadaRef.current) return;

		if (listaEmpresas.length > 0) {
			const forcarPrimeira =
				typeof window !== "undefined" &&
				sessionStorage.getItem(EMPRESA_FORCAR_PRIMEIRA_KEY) === "1";

			if (forcarPrimeira) {
				sessionStorage.removeItem(EMPRESA_FORCAR_PRIMEIRA_KEY);
				const primeiraEmpresa = listaEmpresas[0];
				if (primeiraEmpresa) {
					empresaSelecionadaRef.current = true;
					selecionarEmpresa(primeiraEmpresa);
				}
				return;
			}

			const empresaAtual = localStorageEmpresa
				? listaEmpresas.find((empresa) => empresa.id === localStorageEmpresa.id)
				: null;

			if (empresaAtual) {
				empresaSelecionadaRef.current = true;
				if (!localStorage.getItem(EMPRESA_SELECIONADA_KEY)) {
					selecionarEmpresa(empresaAtual);
				}
				return;
			}

			const primeiraEmpresa = listaEmpresas[0];
			if (primeiraEmpresa) {
				empresaSelecionadaRef.current = true;
				selecionarEmpresa(primeiraEmpresa);
			}
			return;
		}

		const destinoSemEmpresa = rotaQuandoUsuarioSemEmpresa(user);
		if (listaEmpresas.length === 0 && pathname !== destinoSemEmpresa) {
			router.push(destinoSemEmpresa);
		}
	}, [
		listaEmpresas,
		empresasCarregadas,
		localStorageEmpresa,
		selecionarEmpresa,
		router,
		pathname,
		isMounted,
		user,
		user?.id,
		user?.perfil,
	]);

	useEffect(() => {
		if (!isMounted || isLoading || user) return;
		if (!sessionHint || isError || refetchSessaoTentadoRef.current) return;

		refetchSessaoTentadoRef.current = true;
		void refetchUser();
	}, [isMounted, isLoading, user, sessionHint, isError, refetchUser]);

	useEffect(() => {
		if (!isMounted || isLoading) return;

		if (isError && isErroAcessoBloqueado(error)) {
			if (redirecionandoBloqueioRef.current) return;
			redirecionandoBloqueioRef.current = true;

			void (async () => {
				try {
					await authClient.signOut();
				} catch {
					// ignora falha ao revogar sessão remota
				}
				setSessionToken(null);
				limparSessaoFrontend();
				limparEmpresaSelecionada();
				queryClient.clear();
				router.replace(ROTA_ACESSO_BLOQUEADO);
			})();
			return;
		}

		if (!user && (!sessionHint || isError)) {
			router.push("/entrar");
		}
	}, [
		user,
		isLoading,
		router,
		isMounted,
		sessionHint,
		isError,
		error,
		queryClient,
	]);

	const isResolvendo =
		!isMounted ||
		isLoading ||
		(!user && sessionHint && !isError) ||
		(isAuthenticated &&
			!!user?.id &&
			!localStorageEmpresa &&
			(empresasFetching || (!empresasCarregadas && !empresasErro)));

	const loadingScreen = (
		<div className="flex min-h-svh items-center justify-center bg-background">
			<div className="flex flex-col items-center gap-6">
				<LogoMaisGestao className="h-16" prioridade />
				<div className="flex flex-col items-center gap-2">
					<p className="text-sm text-muted-foreground">
						Carregando sua área de trabalho
						<span className="loading-dots">
							<span className="dot">.</span>
							<span className="dot">.</span>
							<span className="dot">.</span>
						</span>
					</p>
				</div>
			</div>
		</div>
	);

	if (isResolvendo || !user) {
		return loadingScreen;
	}

	if (isGarcom(user) && !isRouteAllowedForGarcom(pathname)) {
		return loadingScreen;
	}

	if (
		!isSuper(user) &&
		(entitlementsLoading ||
			!podeAcessarRota(pathname, {
				perfil: user.perfil,
				hasFeature,
				hasModulo,
			}))
	) {
		return loadingScreen;
	}

	return (
		<>
			<BannerAcessoBase />
			{children}
		</>
	);
}
