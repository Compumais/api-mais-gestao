"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/ui/money-input";
import { precoInsercaoInformadoValido } from "@/util/resolver-valor-unitario-natureza";

type ModalPrecoInsercaoItemNfeProps = {
	open: boolean;
	nomeProduto?: string;
	contexto?: "inserir" | "recalcular";
	onConfirmar: (valorUnitario: number) => void;
	onCancelar: () => void;
};

export function ModalPrecoInsercaoItemNfe({
	open,
	nomeProduto,
	contexto = "inserir",
	onConfirmar,
	onCancelar,
}: ModalPrecoInsercaoItemNfeProps) {
	const [valor, setValor] = useState("");
	const [erro, setErro] = useState<string | null>(null);

	useEffect(() => {
		if (!open) return;
		setValor("");
		setErro(null);
	}, [open]);

	function confirmar() {
		const numero = valor ? Number.parseFloat(valor.replace(",", ".")) : 0;
		if (!precoInsercaoInformadoValido(numero)) {
			setErro("Informe um preço de inserção maior que zero.");
			return;
		}
		onConfirmar(numero);
	}

	return (
		<Dialog open={open} onOpenChange={(aberto) => !aberto && onCancelar()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Informe o preço de inserção</DialogTitle>
					<DialogDescription>
						{nomeProduto
							? `${nomeProduto} está sem preço de custo cadastrado.`
							: "O produto está sem preço de custo cadastrado."}{" "}
						A natureza desta nota usa preço de custo. Informe o valor unitário
						{contexto === "recalcular"
							? " para recalcular o item."
							: " para inserir o item."}
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-1 py-2">
					<label
						className="text-sm font-medium"
						htmlFor="preco-insercao-item-nfe"
					>
						Preço de inserção
					</label>
					<MoneyInput
						id="preco-insercao-item-nfe"
						value={valor}
						onChange={(proximo) => {
							setValor(proximo);
							setErro(null);
						}}
					/>
					{erro ? <p className="text-sm text-destructive">{erro}</p> : null}
				</div>
				<DialogFooter className="gap-2">
					<Button type="button" variant="outline" onClick={onCancelar}>
						Cancelar
					</Button>
					<Button type="button" onClick={confirmar}>
						Confirmar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
