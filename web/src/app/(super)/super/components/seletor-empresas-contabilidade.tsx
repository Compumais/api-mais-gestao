"use client";

import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type EmpresaOpcaoContabilidade = {
	id: string;
	nome: string;
	cnpj?: string | null;
	ativo?: boolean;
};

type SeletorEmpresasContabilidadeProps = {
	empresas: EmpresaOpcaoContabilidade[];
	selecionadas: string[];
	onChange: (ids: string[]) => void;
};

export function SeletorEmpresasContabilidade({
	empresas,
	selecionadas,
	onChange,
}: SeletorEmpresasContabilidadeProps) {
	const [busca, setBusca] = useState("");
	const termo = busca.trim().toLowerCase();

	const filtradas = useMemo(
		() =>
			empresas.filter((empresa) => {
				if (!termo) return true;
				const cnpj = (empresa.cnpj ?? "").toLowerCase();
				return (
					empresa.nome.toLowerCase().includes(termo) || cnpj.includes(termo)
				);
			}),
		[empresas, termo],
	);

	function alternar(id: string, marcado: boolean) {
		if (marcado) {
			if (selecionadas.includes(id)) return;
			onChange([...selecionadas, id]);
			return;
		}
		onChange(selecionadas.filter((item) => item !== id));
	}

	return (
		<div className="space-y-2">
			<Label>Empresas com acesso</Label>
			<Input
				value={busca}
				placeholder="Buscar por nome ou CNPJ"
				onChange={(event) => setBusca(event.target.value)}
			/>
			<div className="max-h-52 space-y-2 overflow-y-auto rounded-md border p-2">
				{filtradas.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Nenhuma empresa encontrada
					</p>
				) : (
					filtradas.map((empresa) => (
						<label
							key={empresa.id}
							className="flex items-start gap-2 text-sm"
						>
							<Checkbox
								checked={selecionadas.includes(empresa.id)}
								onCheckedChange={(valor) =>
									alternar(empresa.id, valor === true)
								}
							/>
							<span>
								{empresa.nome}
								{empresa.ativo === false ? " (inativa)" : ""}
								{empresa.cnpj ? (
									<span className="block text-muted-foreground">
										{empresa.cnpj}
									</span>
								) : null}
							</span>
						</label>
					))
				)}
			</div>
			<p className="text-xs text-muted-foreground">
				{selecionadas.length} empresa(s) selecionada(s). O acesso fica limitado
				a esta lista.
			</p>
		</div>
	);
}
