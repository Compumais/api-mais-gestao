import { useCallback, useEffect, useMemo, useState } from "react";
import { pdvInvoke } from "@/lib/pdv-api";
import {
	digitosDeKg,
	formatarKg,
	kgDeDigitos,
	parsePesoKg,
} from "@/lib/produto-kg";
import { money } from "@/lib/utils";
import { NumericKeypad } from "@/ui/components/numeric-keypad";
import { Button } from "@/ui/components/ui/button";
import { Input } from "@/ui/components/ui/input";
import { useEscapeFechaModal } from "@/ui/hooks/use-escape-fecha-modal";

type ProdutoPeso = {
	descricao: string;
	preco: number;
};

type BalancaPeso = {
	peso: number;
	conectado: boolean;
	origem: "balanca" | "nenhuma";
	mensagem: string;
};

export function DialogQuantidadePeso({
	produto,
	pesoInicial,
	onCancelar,
	onConfirmar,
}: {
	produto: ProdutoPeso;
	pesoInicial?: number;
	onCancelar: () => void;
	onConfirmar: (quantidadeKg: number) => void;
}) {
	const inicial =
		pesoInicial && pesoInicial > 0 ? formatarKg(pesoInicial) : "";
	const [pesoTexto, setPesoTexto] = useState(inicial);
	const [digitos, setDigitos] = useState(
		pesoInicial && pesoInicial > 0 ? digitosDeKg(pesoInicial) : "0",
	);
	const [manual, setManual] = useState(Boolean(pesoInicial && pesoInicial > 0));
	const [status, setStatus] = useState("Procurando a balança…");
	const [conectado, setConectado] = useState(false);

	useEscapeFechaModal(true, onCancelar);

	const kgDigitado = useMemo(() => parsePesoKg(pesoTexto), [pesoTexto]);
	const kgTeclado = useMemo(() => kgDeDigitos(digitos), [digitos]);
	const kg = kgDigitado > 0 ? kgDigitado : kgTeclado;
	const total = Math.round(kg * produto.preco * 100) / 100;
	const pesoInvalido = pesoTexto.trim() !== "" && kgDigitado <= 0 && kg <= 0;

	const aplicarTexto = useCallback((valor: string) => {
		setManual(valor.trim() !== "");
		setPesoTexto(valor);
		const peso = parsePesoKg(valor);
		setDigitos(peso > 0 ? digitosDeKg(peso) : "0");
	}, []);

	const aplicarTeclado = useCallback((proximo: string) => {
		setManual(proximo !== "0");
		setDigitos(proximo);
		const peso = kgDeDigitos(proximo);
		setPesoTexto(peso > 0 ? formatarKg(peso) : "");
	}, []);

	useEffect(() => {
		let ativo = true;
		let emCurso = false;
		async function poll() {
			if (!ativo || manual || emCurso) return;
			emCurso = true;
			try {
				const leitura = await pdvInvoke<BalancaPeso>("balanca.lerPeso");
				if (!ativo || manual) return;
				setConectado(leitura.conectado);
				setStatus(leitura.mensagem);
				if (leitura.peso > 0) {
					setDigitos(digitosDeKg(leitura.peso));
					setPesoTexto(formatarKg(leitura.peso));
				}
			} catch (err) {
				if (!ativo) return;
				setConectado(false);
				setStatus(
					err instanceof Error
						? err.message
						: "Balança indisponível — informe o peso",
				);
			} finally {
				emCurso = false;
			}
		}
		void poll();
		const timer = setInterval(() => void poll(), 400);
		return () => {
			ativo = false;
			clearInterval(timer);
		};
	}, [manual]);

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
			<div className="pdv-surface w-[26rem] space-y-4 p-5">
				<div>
					<h2 className="text-lg font-semibold">Informe o peso</h2>
					<p className="text-sm text-muted-foreground">{produto.descricao}</p>
				</div>
				<div className="grid grid-cols-2 gap-2 rounded-md border bg-background px-3 py-2 text-sm">
					<div>
						<p className="text-xs text-muted-foreground">Preço / kg</p>
						<p className="font-semibold">{money(produto.preco)}</p>
					</div>
					<div className="text-right">
						<p className="text-xs text-muted-foreground">Peso</p>
						<p className="font-semibold tabular-nums">
							{kg > 0 ? `${formatarKg(kg)} kg` : "—"}
						</p>
					</div>
					<div className="col-span-2 border-t pt-2 text-right">
						<p className="text-xs text-muted-foreground">Total</p>
						<p className="text-xl font-bold text-primary">{money(total)}</p>
					</div>
				</div>
				<div className="grid gap-1.5">
					<label htmlFor="peso-kg-pdv-local" className="text-sm font-medium">
						Peso (kg)
					</label>
					<Input
						id="peso-kg-pdv-local"
						inputMode="decimal"
						autoComplete="off"
						placeholder="0,350"
						value={pesoTexto}
						onChange={(e) => aplicarTexto(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								if (kg > 0) onConfirmar(kg);
							}
						}}
						aria-invalid={pesoInvalido}
					/>
					{pesoInvalido ? (
						<p className="text-xs text-destructive">
							Informe um peso maior que zero.
						</p>
					) : null}
				</div>
				<p
					className={
						conectado
							? "text-xs text-emerald-700"
							: "text-xs text-muted-foreground"
					}
				>
					{manual
						? "Peso informado no teclado. A leitura automática foi pausada."
						: status}
				</p>
				<NumericKeypad
					digits={digitos}
					onChange={aplicarTeclado}
					capturarSobreInput={false}
					onEnter={() => {
						if (kg > 0) onConfirmar(kg);
					}}
				/>
				<div className="flex gap-2">
					<Button
						type="button"
						variant="outline"
						className="flex-1"
						onClick={onCancelar}
					>
						Cancelar
					</Button>
					<Button
						type="button"
						className="flex-1"
						disabled={kg <= 0}
						onClick={() => onConfirmar(kg)}
					>
						Confirmar
					</Button>
				</div>
			</div>
		</div>
	);
}
