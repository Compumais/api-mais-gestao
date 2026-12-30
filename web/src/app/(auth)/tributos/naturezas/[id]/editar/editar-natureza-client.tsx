"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useTituloAba } from "@/hooks/use-titulo-aba";
import { cfopService } from "@/services/cfop.service";
import { valoresIniciaisNaturezaForm } from "@/util/cfop-natureza-mapper";
import { NaturezaForm } from "../../components/natureza-form";

type EditarNaturezaClientProps = {
	id: string;
};

export function EditarNaturezaClient({ id }: EditarNaturezaClientProps) {
	const router = useRouter();

	const { data, isLoading, isError } = useQuery({
		queryKey: ["cfop", id],
		queryFn: () => cfopService.buscar(id),
	});

	useTituloAba(data?.descricao ?? data?.codigo ?? undefined);

	const valoresIniciais = useMemo(
		() => (data ? valoresIniciaisNaturezaForm(data) : undefined),
		[data],
	);

	if (isLoading) {
		return (
			<section className="px-4">
				<div className="flex items-center justify-center py-8">
					<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
				</div>
			</section>
		);
	}

	if (isError || !data || !valoresIniciais) {
		router.replace("/tributos/naturezas");
		return null;
	}

	return (
		<section className="px-4">
			<h1 className="mb-4 text-2xl font-bold">Editar natureza</h1>
			<div className="rounded-lg border bg-card p-4">
				<NaturezaForm
					key={`${id}:${data.currenttimemillis ?? ""}`}
					modo="editar"
					naturezaId={id}
					valoresIniciais={valoresIniciais}
				/>
			</div>
		</section>
	);
}
