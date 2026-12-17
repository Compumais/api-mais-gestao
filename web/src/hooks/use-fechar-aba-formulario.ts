"use client";

import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { useNavAbasAbertasOpcional } from "@/hooks/use-nav-abas-abertas";
import { classificarRotaAba } from "@/lib/nav-aba-titulos";

/**
 * Fecha automaticamente a aba atual na barra de abas quando ela é do tipo
 * registro (`/novo`, `/nova`) ou edição (`/editar`) ao salvar ou cancelar.
 * Fora de rotas de criação/edição (ex.: formulário em modal ou tela de detalhe),
 * apenas navega sem fechar a aba hospedeira.
 */
export function useFecharAbaFormulario() {
	const router = useRouter();
	const pathname = usePathname() ?? "";
	const ctx = useNavAbasAbertasOpcional();

	const ehRegistroOuEdicao = React.useMemo(() => {
		const { tipo } = classificarRotaAba(pathname);
		return tipo === "criacao" || tipo === "edicao";
	}, [pathname]);

	const fecharAposSalvar = React.useCallback(
		(destino: string, opcoes?: { replace?: boolean }) => {
			if (ctx && ehRegistroOuEdicao) {
				ctx.fecharAba(pathname, {
					navegarPara: destino,
					replace: opcoes?.replace,
				});
				return;
			}
			if (opcoes?.replace) {
				router.replace(destino);
			} else {
				router.push(destino);
			}
		},
		[ctx, ehRegistroOuEdicao, pathname, router],
	);

	const fecharAposCancelar = React.useCallback(
		(destinoFallback?: string) => {
			if (ctx && ehRegistroOuEdicao) {
				ctx.fecharAba(pathname);
				return;
			}
			if (destinoFallback) {
				router.push(destinoFallback);
			} else {
				router.back();
			}
		},
		[ctx, ehRegistroOuEdicao, pathname, router],
	);

	return {
		ehRegistroOuEdicao,
		fecharAposSalvar,
		fecharAposCancelar,
	};
}
