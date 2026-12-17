"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import type { EnderecoEntregaDav } from "@/services/dav.service";
import type { Entidade } from "@/services/entidades.service";
import { localidadesService } from "@/services/localidades.service";

export function copiarEntrega(cliente?: Entidade): EnderecoEntregaDav {
	return {
		cepentrega: cliente?.cep ?? null,
		enderecoentrega: cliente?.endereco ?? null,
		numeroenderecoentrega: cliente?.numeroendereco ?? null,
		complementoentrega: cliente?.complemento ?? null,
		bairroentrega: cliente?.bairro ?? null,
		idestadoentrega: cliente?.idestado ?? null,
		idcidadeentrega: cliente?.idcidade ?? null,
	};
}
export function EnderecoEntrega({
	valor,
	alterar,
	cliente,
	bloqueado,
}: {
	valor: EnderecoEntregaDav;
	alterar: (v: EnderecoEntregaDav) => void;
	cliente?: Entidade;
	bloqueado: boolean;
}) {
	const uf = valor.idestadoentrega ?? "";
	const { data: estados } = useQuery({
		queryKey: ["estados-entrega"],
		queryFn: () => localidadesService.listarEstados(),
	});
	const { data: cidades } = useQuery({
		queryKey: ["municipios-entrega", uf],
		queryFn: () => localidadesService.listarMunicipios(uf),
		enabled: !!uf,
	});
	const cep = valor.cepentrega?.replace(/\D/g, "") ?? "";
	const busca = useMutation({
		mutationFn: () => localidadesService.buscarEnderecoPorCep(cep),
		onSuccess: (r) => {
			alterar({
				...valor,
				enderecoentrega: r.endereco ?? null,
				bairroentrega: r.bairro ?? null,
				idestadoentrega: r.idestado,
				idcidadeentrega: r.idcidade,
			});
		},
		onError: () =>
			toast.error("CEP não encontrado. Preencha o endereço manualmente."),
	});
	const disabled = bloqueado || busca.isPending;
	function campo(chave: keyof EnderecoEntregaDav, nome: string, max: number) {
		return (
			<label className="grid gap-1 text-sm font-medium">
				{nome}
				<Input
					disabled={disabled}
					maxLength={max}
					value={valor[chave] ?? ""}
					onChange={(e) =>
						alterar({ ...valor, [chave]: e.target.value || null })
					}
				/>
			</label>
		);
	}
	return (
		<fieldset className="my-4 rounded-lg border p-4 space-y-3">
			<legend className="px-2 font-medium text-sm">Endereço de entrega</legend>
			<div className="flex flex-wrap gap-3 items-end">
				{campo("cepentrega", "CEP", 9)}
				<Button
					type="button"
					variant="outline"
					disabled={disabled || cep.length !== 8}
					onClick={() => busca.mutate()}
				>
					{busca.isPending ? "Buscando…" : "Consultar CEP"}
				</Button>
				<Button
					className="md:ml-auto"
					variant="ghost"
					type="button"
					disabled={disabled || !cliente}
					onClick={() => alterar(copiarEntrega(cliente))}
				>
					Restaurar endereço do cliente
				</Button>
			</div>
			<div className="grid gap-3 md:grid-cols-4">
				<div className="md:col-span-2">
					{campo("enderecoentrega", "Logradouro", 60)}
				</div>
				{campo("numeroenderecoentrega", "Número", 6)}
				{campo("complementoentrega", "Complemento", 60)}
				{campo("bairroentrega", "Bairro", 50)}
				<div className="grid gap-1 text-sm font-medium">
					UF
					<Combobox
						allowEmpty
						placeholder="UF"
						disabled={disabled}
						options={(estados?.data ?? []).map((e) => ({
							value: e.idestado,
							label: e.idestado,
						}))}
						value={uf}
						onChange={(v) =>
							alterar({
								...valor,
								idestadoentrega: v || null,
								idcidadeentrega: null,
							})
						}
					/>
				</div>
				<div className="grid gap-1 text-sm font-medium md:col-span-2">
					Cidade
					<Combobox
						allowEmpty
						placeholder="Selecione a cidade"
						disabled={disabled || !uf}
						options={(cidades?.data ?? []).map((c) => ({
							value: c.idcidade,
							label: c.nome,
						}))}
						value={valor.idcidadeentrega ?? ""}
						onChange={(v) => alterar({ ...valor, idcidadeentrega: v || null })}
					/>
				</div>
			</div>
		</fieldset>
	);
}
