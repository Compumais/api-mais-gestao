"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	type NotaFiscal,
	notaFiscalService,
} from "@/services/nota-fiscal.service";

type DadosAdicionaisImportacaoProps = {
	idempresa: string;
	idRascunho: string;
	nota: NotaFiscal;
};

export function DadosAdicionaisImportacao({
	idempresa,
	idRascunho,
	nota,
}: DadosAdicionaisImportacaoProps) {
	const queryClient = useQueryClient();
	const [infCpl, setInfCpl] = useState(nota.observacao ?? "");
	const [observacaoInterna, setObservacaoInterna] = useState(
		nota.dadosimportacao?.observacaoInterna ?? "",
	);

	useEffect(() => {
		setInfCpl(nota.observacao ?? "");
		setObservacaoInterna(nota.dadosimportacao?.observacaoInterna ?? "");
	}, [nota.observacao, nota.dadosimportacao?.observacaoInterna]);

	const { mutate: salvar } = useMutation({
		mutationFn: () =>
			notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
				idempresa,
				observacao: infCpl,
				observacaoInterna,
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});
		},
		onError: (error: Error) => toast.error(error.message),
	});

	const salvarSeAlterado = () => {
		if (
			infCpl === (nota.observacao ?? "") &&
			observacaoInterna === (nota.dadosimportacao?.observacaoInterna ?? "")
		) {
			return;
		}
		salvar();
	};

	return (
		<section
			className="rounded-lg border bg-card p-4"
			data-testid="dados-adicionais-importacao"
		>
			<h2 className="mb-3 text-lg font-semibold">Dados adicionais</h2>
			<div className="grid gap-4 lg:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor="infcpl-importacao">Informações complementares</Label>
					<Textarea
						id="infcpl-importacao"
						rows={4}
						value={infCpl}
						onChange={(evento) => setInfCpl(evento.target.value)}
						onBlur={salvarSeAlterado}
					/>
					{nota.dadosimportacao?.infCplXml &&
					nota.dadosimportacao.infCplXml !== infCpl ? (
						<p className="text-xs text-muted-foreground">
							Texto original do XML preservado internamente para consulta.
						</p>
					) : null}
				</div>
				<div className="space-y-2">
					<Label htmlFor="obs-interna-importacao">
						Informações complementares editáveis
					</Label>
					<Textarea
						id="obs-interna-importacao"
						rows={4}
						value={observacaoInterna}
						onChange={(evento) => setObservacaoInterna(evento.target.value)}
						onBlur={salvarSeAlterado}
					/>
				</div>
			</div>
		</section>
	);
}
