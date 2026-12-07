"use client";

import { IconCheck, IconPlus, IconTag, IconX } from "@tabler/icons-react";
import { useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function normalizarBusca(valor: string): string {
	return valor
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.trim();
}

type CategoriaComboboxInputProps = {
	value: string;
	onChange: (valor: string) => void;
	sugestoes: string[];
	disabled?: boolean;
	placeholder?: string;
};

export function CategoriaComboboxInput({
	value,
	onChange,
	sugestoes,
	disabled = false,
	placeholder = "Categoria (ex.: Financeiro, Fiscal, PDV...)",
}: CategoriaComboboxInputProps) {
	const [aberto, setAberto] = useState(false);
	const containerRef = useRef<HTMLDivElement | null>(null);

	const termoNormalizado = normalizarBusca(value);

	const sugestoesFiltradas = useMemo(() => {
		if (!termoNormalizado) return sugestoes;
		return sugestoes.filter((item) =>
			normalizarBusca(item).includes(termoNormalizado),
		);
	}, [sugestoes, termoNormalizado]);

	const jaExisteExata = useMemo(
		() =>
			Boolean(termoNormalizado) &&
			sugestoes.some((item) => normalizarBusca(item) === termoNormalizado),
		[sugestoes, termoNormalizado],
	);

	function selecionar(categoria: string) {
		onChange(categoria);
		setAberto(false);
	}

	const exibirDropdown =
		aberto &&
		!disabled &&
		(sugestoesFiltradas.length > 0 ||
			(Boolean(value.trim()) && !jaExisteExata));

	return (
		<div
			ref={containerRef}
			className="relative"
			onBlur={(e) => {
				if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
					setAberto(false);
				}
			}}
		>
			<div className="relative">
				<IconTag
					className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
					aria-hidden="true"
				/>
				<Input
					aria-label="Categoria"
					value={value}
					disabled={disabled}
					placeholder={placeholder}
					maxLength={100}
					autoComplete="off"
					onFocus={() => setAberto(true)}
					onChange={(e) => {
						onChange(e.target.value);
						setAberto(true);
					}}
					onKeyDown={(e) => {
						if (e.key === "Escape") {
							setAberto(false);
						}
					}}
					className="h-auto rounded-xl border bg-card py-2.5 pr-9 pl-10 text-left text-sm shadow-none focus-visible:ring-1"
				/>
				{value && !disabled && (
					<button
						type="button"
						aria-label="Limpar categoria"
						onClick={() => onChange("")}
						className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
					>
						<IconX className="size-4" />
					</button>
				)}
			</div>

			{exibirDropdown && (
				<div className="absolute z-50 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg">
					{sugestoesFiltradas.length > 0 && (
						<div className="px-2 py-1 text-xs font-medium text-muted-foreground">
							Categorias existentes
						</div>
					)}
					{sugestoesFiltradas.map((categoria) => {
						const selecionada =
							normalizarBusca(categoria) === termoNormalizado &&
							Boolean(termoNormalizado);
						return (
							<button
								key={categoria}
								type="button"
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => selecionar(categoria)}
								className={cn(
									"flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
									selecionada && "bg-accent font-medium text-accent-foreground",
								)}
							>
								<span className="truncate">{categoria}</span>
								{selecionada && (
									<IconCheck className="size-4 shrink-0 text-primary" />
								)}
							</button>
						);
					})}

					{value.trim() && !jaExisteExata && (
						<button
							type="button"
							onMouseDown={(e) => e.preventDefault()}
							onClick={() => selecionar(value.trim())}
							className="mt-1 flex w-full items-center gap-2 rounded-lg border-t px-2.5 py-2 text-left text-sm text-primary hover:bg-accent"
						>
							<IconPlus className="size-4 shrink-0" />
							<span className="truncate">
								Usar nova categoria &ldquo;{value.trim()}&rdquo;
							</span>
						</button>
					)}
				</div>
			)}
		</div>
	);
}
