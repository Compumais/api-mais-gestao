"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { notaFiscalService } from "@/services/nota-fiscal.service";
import {
	preverConversaoEstoque,
	rotuloUnidadeConversao,
} from "@/util/fator-conversao-conferencia-nf";
import { DialogSimularFatorConversao } from "./dialog-simular-fator-conversao";

type CelulaFatorInlineConferenciaProps = {
	idempresa: string;
	idRascunho: string;
	idItem: string;
	fatorAtual: string;
	quantidadeXml: string;
	precounitarioXml: string;
	unidadeXml?: string;
	unidadeEstoque?: string;
	disabled?: boolean;
};

export function CelulaFatorInlineConferencia({
	idempresa,
	idRascunho,
	idItem,
	fatorAtual,
	quantidadeXml,
	precounitarioXml,
	unidadeXml,
	unidadeEstoque,
	disabled = false,
}: CelulaFatorInlineConferenciaProps) {
	const queryClient = useQueryClient();
	const [aberto, setAberto] = useState(false);
	const previa = preverConversaoEstoque({
		quantidadeXml,
		precounitarioXml,
		fatorConversao: fatorAtual || "1",
	});

	const { mutate: salvar, isPending } = useMutation({
		mutationFn: (novoFator: string) =>
			notaFiscalService.atualizarItemRascunhoImportacao(idRascunho, idItem, {
				idempresa,
				fatorConversao: novoFator,
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});
		},
		onError: (error: Error) => toast.error(error.message),
	});

	return (
		<div className="min-w-[8.5rem] space-y-1">
			<Button
				type="button"
				variant="ghost"
				className="h-8 px-2 text-xs font-medium"
				disabled={disabled || isPending}
				onClick={(evento) => {
					evento.stopPropagation();
					setAberto(true);
				}}
			>
				{rotuloUnidadeConversao({
					unidadeXml,
					unidadeEstoque,
					fatorConversao: fatorAtual || "1",
				})}
			</Button>
			<p className="text-[11px] text-muted-foreground">
				{quantidadeXml} → {previa.quantidadeEstoque}
			</p>
			<DialogSimularFatorConversao
				aberto={aberto}
				onAbertoChange={setAberto}
				quantidadeXml={quantidadeXml}
				precounitarioXml={precounitarioXml}
				fatorAtual={fatorAtual || "1"}
				unidadeXml={unidadeXml}
				unidadeEstoque={unidadeEstoque}
				onAplicar={(fator) => salvar(fator)}
			/>
		</div>
	);
}
