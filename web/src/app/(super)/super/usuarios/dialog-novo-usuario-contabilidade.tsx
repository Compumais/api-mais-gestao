"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminService } from "@/services/admin.service";
import { SeletorEmpresasContabilidade } from "../components/seletor-empresas-contabilidade";

const formularioInicial = {
	nome: "",
	email: "",
	password: "",
	empresasIds: [] as string[],
};

type DialogNovoUsuarioContabilidadeProps = {
	open: boolean;
	onOpenChange: (aberto: boolean) => void;
};

export function DialogNovoUsuarioContabilidade({
	open,
	onOpenChange,
}: DialogNovoUsuarioContabilidadeProps) {
	const queryClient = useQueryClient();
	const [formulario, setFormulario] = useState(formularioInicial);

	const { data: empresasData } = useQuery({
		queryKey: ["admin-empresas"],
		queryFn: () => adminService.listarEmpresas(),
		enabled: open,
	});

	const criarMutation = useMutation({
		mutationFn: () =>
			adminService.criarUsuario({
				nome: formulario.nome.trim(),
				email: formulario.email.trim(),
				password: formulario.password,
				perfil: "contabilidade",
				empresasIds: formulario.empresasIds,
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
			toast.success("Usuário de contabilidade criado");
			setFormulario(formularioInicial);
			onOpenChange(false);
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao criar usuário");
		},
	});

	const podeSalvar =
		formulario.nome.trim().length >= 3 &&
		formulario.email.includes("@") &&
		formulario.password.length >= 6 &&
		!criarMutation.isPending;

	return (
		<Dialog
			open={open}
			onOpenChange={(aberto) => {
				if (!aberto) setFormulario(formularioInicial);
				onOpenChange(aberto);
			}}
		>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Cadastrar contabilidade</DialogTitle>
					<DialogDescription>
						O acesso fica limitado às empresas marcadas abaixo.
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-3">
					<div className="space-y-2">
						<Label>Nome</Label>
						<Input
							value={formulario.nome}
							onChange={(event) =>
								setFormulario((atual) => ({
									...atual,
									nome: event.target.value,
								}))
							}
						/>
					</div>
					<div className="space-y-2">
						<Label>E-mail</Label>
						<Input
							type="email"
							value={formulario.email}
							onChange={(event) =>
								setFormulario((atual) => ({
									...atual,
									email: event.target.value,
								}))
							}
						/>
					</div>
					<div className="space-y-2">
						<Label>Senha</Label>
						<Input
							type="password"
							value={formulario.password}
							onChange={(event) =>
								setFormulario((atual) => ({
									...atual,
									password: event.target.value,
								}))
							}
						/>
					</div>
					<SeletorEmpresasContabilidade
						empresas={empresasData?.empresas ?? []}
						selecionadas={formulario.empresasIds}
						onChange={(empresasIds) =>
							setFormulario((atual) => ({ ...atual, empresasIds }))
						}
					/>
					<Button
						onClick={() => criarMutation.mutate()}
						disabled={!podeSalvar}
					>
						Cadastrar
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
