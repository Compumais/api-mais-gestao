"use client";

import { useEffect, useMemo, useState } from "react";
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
import { formatCurrency } from "@/lib/gourmet-utils";
import { formatarKg, parsePesoKg } from "@/lib/produto-kg";

type DialogQuantidadePesoPdvProps = {
	aberto: boolean;
	nomeProduto: string;
	precoKg: string | number;
	pesoInicial?: string;
	onCancelar: () => void;
	onConfirmar: (pesoKg: number) => void;
};

export function DialogQuantidadePesoPdv({
	aberto,
	nomeProduto,
	precoKg,
	pesoInicial = "",
	onCancelar,
	onConfirmar,
}: DialogQuantidadePesoPdvProps) {
	const [pesoTexto, setPesoTexto] = useState(pesoInicial);

	useEffect(() => {
		if (aberto) setPesoTexto(pesoInicial);
	}, [aberto, pesoInicial]);

	const pesoKg = useMemo(() => parsePesoKg(pesoTexto), [pesoTexto]);
	const preco = Number.parseFloat(String(precoKg).replace(",", ".")) || 0;
	const total = Math.round(pesoKg * preco * 100) / 100;
	const pesoInvalido = pesoTexto.trim() !== "" && pesoKg <= 0;

	return (
		<Dialog open={aberto} onOpenChange={(open) => !open && onCancelar()}>
			<DialogContent className="sm:max-w-md" data-testid="dialog-peso-pdv">
				<DialogHeader>
					<DialogTitle>Informe o peso</DialogTitle>
					<DialogDescription>{nomeProduto}</DialogDescription>
				</DialogHeader>
				<div className="grid gap-3">
					<div className="grid grid-cols-2 gap-2 rounded-lg border p-3 text-sm">
						<div>
							<p className="text-xs text-muted-foreground">Preço / kg</p>
							<p className="font-semibold">{formatCurrency(preco)}</p>
						</div>
						<div className="text-right">
							<p className="text-xs text-muted-foreground">Peso</p>
							<p className="font-semibold tabular-nums">
								{pesoKg > 0 ? `${formatarKg(pesoKg)} kg` : "—"}
							</p>
						</div>
						<div className="col-span-2 border-t pt-2 text-right">
							<p className="text-xs text-muted-foreground">Total</p>
							<p className="text-lg font-bold text-primary">
								{formatCurrency(total)}
							</p>
						</div>
					</div>
					<div className="grid gap-1.5">
						<Label htmlFor="peso-kg-pdv">Peso (kg)</Label>
						<Input
							id="peso-kg-pdv"
							inputMode="decimal"
							autoComplete="off"
							placeholder="0,350"
							value={pesoTexto}
							onChange={(e) => setPesoTexto(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									if (pesoKg > 0) onConfirmar(pesoKg);
								}
							}}
							aria-invalid={pesoInvalido}
						/>
						{pesoInvalido && (
							<p className="text-xs text-destructive">
								Informe um peso maior que zero.
							</p>
						)}
					</div>
				</div>
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onCancelar}>
						Cancelar
					</Button>
					<Button
						type="button"
						disabled={pesoKg <= 0}
						onClick={() => onConfirmar(pesoKg)}
					>
						Confirmar
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
