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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { preverConversaoEstoque } from "@/util/fator-conversao-conferencia-nf";

type DialogSimularFatorConversaoProps = {
	aberto: boolean;
	onAbertoChange: (aberto: boolean) => void;
	quantidadeXml: string;
	precounitarioXml: string;
	fatorAtual: string;
	unidadeXml?: string;
	unidadeEstoque?: string;
	onAplicar: (fator: string) => void;
};

function formatarNumero(valor: string | number): string {
	const numero =
		typeof valor === "number" ? valor : Number.parseFloat(String(valor));
	if (Number.isNaN(numero)) return String(valor);
	return numero.toLocaleString("pt-BR", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 4,
	});
}

export function DialogSimularFatorConversao({
	aberto,
	onAbertoChange,
	quantidadeXml,
	precounitarioXml,
	fatorAtual,
	unidadeXml,
	unidadeEstoque,
	onAplicar,
}: DialogSimularFatorConversaoProps) {
	const [fator, setFator] = useState(fatorAtual || "1");
	const [simulado, setSimulado] = useState(false);

	useEffect(() => {
		if (aberto) {
			setFator(fatorAtual || "1");
			setSimulado(false);
		}
	}, [aberto, fatorAtual]);

	const previa = preverConversaoEstoque({
		quantidadeXml,
		precounitarioXml,
		fatorConversao: fator,
	});
	const fatorNumero = Number.parseFloat(fator.replace(",", ".")) || 1;

	return (
		<Dialog open={aberto} onOpenChange={onAbertoChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						Fator de conversão: multiplicar por {fatorNumero}
					</DialogTitle>
					<DialogDescription>
						Unidade XML {unidadeXml ?? "-"} para estoque {unidadeEstoque ?? "-"}
						. A quantidade convertida entra no estoque; o custo é dividido pelo
						fator.
					</DialogDescription>
				</DialogHeader>
				<div className="grid gap-3 text-sm">
					<div className="grid gap-2">
						<Label htmlFor="fator-simulacao">Conversor</Label>
						<Input
							id="fator-simulacao"
							value={fator}
							onChange={(evento) => {
								setFator(evento.target.value);
								setSimulado(false);
							}}
						/>
					</div>
					<div className="grid gap-2 rounded-md border p-3">
						<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
							<div>
								<p className="text-xs text-muted-foreground">Qtd.</p>
								<p className="font-medium">{formatarNumero(quantidadeXml)}</p>
							</div>
							<p>× {fatorNumero}</p>
							<div>
								<p className="text-xs text-muted-foreground">Qtd. convertida</p>
								<p className="font-medium">
									{simulado ? formatarNumero(previa.quantidadeEstoque) : "—"}
								</p>
							</div>
						</div>
						<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
							<div>
								<p className="text-xs text-muted-foreground">Custo compra</p>
								<p className="font-medium">
									{formatarNumero(precounitarioXml)}
								</p>
							</div>
							<p>/ {fatorNumero}</p>
							<div>
								<p className="text-xs text-muted-foreground">Custo fator</p>
								<p className="font-medium">
									{simulado ? formatarNumero(previa.custoEstoque) : "—"}
								</p>
							</div>
						</div>
					</div>
				</div>
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onAbertoChange(false)}
					>
						Cancelar
					</Button>
					<Button
						type="button"
						variant="outline"
						onClick={() => setSimulado(true)}
					>
						Simular
					</Button>
					<Button
						type="button"
						onClick={() => {
							onAplicar(fator.replace(",", "."));
							onAbertoChange(false);
						}}
					>
						Aplicar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
