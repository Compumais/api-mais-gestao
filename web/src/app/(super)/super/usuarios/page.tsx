"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatarPerfilLabel } from "@/lib/perfis";
import { type AdminUsuario, adminService } from "@/services/admin.service";
import { DialogEntitlementProprietario } from "../components/dialog-entitlement-proprietario";
import { SeletorEmpresasContabilidade } from "../components/seletor-empresas-contabilidade";
import { DialogNovoUsuarioContabilidade } from "./dialog-novo-usuario-contabilidade";

const PERFIS = [
	"usuario",
	"admin",
	"proprietario",
	"financeiro",
	"contabilidade",
	"garcom",
	"super",
];

function ehProprietario(usuario: AdminUsuario) {
	return (usuario.perfil ?? []).includes("proprietario");
}

export default function SuperUsuariosPage() {
	const queryClient = useQueryClient();
	const [selecionado, setSelecionado] = useState<AdminUsuario | null>(null);
	const [perfilLocal, setPerfilLocal] = useState("usuario");
	const [empresasIds, setEmpresasIds] = useState<string[]>([]);
	const [usuarioEntitlement, setUsuarioEntitlement] =
		useState<AdminUsuario | null>(null);
	const [novaSenha, setNovaSenha] = useState("");
	const [cadastrandoContabilidade, setCadastrandoContabilidade] =
		useState(false);

	const { data: empresasPlataforma } = useQuery({
		queryKey: ["admin-empresas"],
		queryFn: () => adminService.listarEmpresas(),
		enabled: !!selecionado && perfilLocal === "contabilidade",
	});

	const { data: empresasVinculadas } = useQuery({
		queryKey: ["admin-usuario-empresas", selecionado?.id],
		queryFn: () => adminService.listarEmpresasUsuario(selecionado?.id ?? ""),
		enabled: !!selecionado && perfilLocal === "contabilidade",
		refetchOnWindowFocus: false,
	});

	const idsEmpresasServidor = empresasVinculadas
		? empresasVinculadas.empresas.map((empresa) => empresa.id).join(",")
		: null;

	useEffect(() => {
		if (idsEmpresasServidor === null) return;
		setEmpresasIds(
			idsEmpresasServidor ? idsEmpresasServidor.split(",") : [],
		);
	}, [selecionado?.id, idsEmpresasServidor]);

	const { data, isLoading } = useQuery({
		queryKey: ["admin-usuarios"],
		queryFn: () => adminService.listarUsuarios({ limit: 100 }),
	});

	const atualizarMutation = useMutation({
		mutationFn: ({
			id,
			dados,
		}: {
			id: string;
			dados: Partial<{ nome: string; email: string; perfil: string }>;
		}) => adminService.atualizarUsuario(id, dados),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
			toast.success("Usuário atualizado");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao atualizar usuário");
		},
	});

	const senhaMutation = useMutation({
		mutationFn: ({ id, senha }: { id: string; senha: string }) =>
			adminService.alterarSenha(id, senha),
		onSuccess: () => {
			setNovaSenha("");
			toast.success("Senha alterada");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao alterar senha");
		},
	});

	const inativarMutation = useMutation({
		mutationFn: (id: string) => adminService.inativarUsuario(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
			toast.success("Usuário inativado");
		},
	});

	const empresasMutation = useMutation({
		mutationFn: ({
			id,
			ids,
		}: {
			id: string;
			ids: string[];
		}) => adminService.definirEmpresasUsuario(id, ids),
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: ["admin-usuario-empresas", selecionado?.id],
			});
			toast.success("Empresas do usuário atualizadas");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao salvar empresas");
		},
	});

	const ativarMutation = useMutation({
		mutationFn: (id: string) => adminService.ativarUsuario(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
			toast.success("Usuário ativado");
		},
	});

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Usuários da Plataforma</h1>
					<p className="text-muted-foreground">
						Gerencie usuários sem exclusão — apenas inativação. No perfil
						Contabilidade, escolha as empresas que o usuário pode acessar.
					</p>
				</div>
				<Button onClick={() => setCadastrandoContabilidade(true)}>
					Cadastrar contabilidade
				</Button>
			</div>

			{isLoading ? (
				<p>Carregando...</p>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Nome</TableHead>
							<TableHead>E-mail</TableHead>
							<TableHead>Perfil</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="text-right">Ações</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{data?.usuarios.map((usuario) => (
							<TableRow key={usuario.id}>
								<TableCell>{usuario.nome}</TableCell>
								<TableCell>{usuario.email}</TableCell>
								<TableCell>
									{formatarPerfilLabel(usuario.perfil?.[0])}
								</TableCell>
								<TableCell>
									{usuario.ativo === false ? "Inativo" : "Ativo"}
								</TableCell>
								<TableCell className="text-right space-x-2">
									<Button
										size="sm"
										variant="outline"
										onClick={() => {
											setSelecionado(usuario);
											setPerfilLocal(usuario.perfil?.[0] ?? "usuario");
											setEmpresasIds([]);
											setNovaSenha("");
										}}
									>
										Editar
									</Button>
									{ehProprietario(usuario) && (
										<Button
											size="sm"
											variant="outline"
											onClick={() => setUsuarioEntitlement(usuario)}
										>
											Plano e módulos
										</Button>
									)}
									{usuario.ativo === false ? (
										<Button
											size="sm"
											onClick={() => ativarMutation.mutate(usuario.id)}
										>
											Ativar
										</Button>
									) : (
										<Button
											size="sm"
											variant="destructive"
											onClick={() => inativarMutation.mutate(usuario.id)}
										>
											Inativar
										</Button>
									)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}

			<Dialog
				open={!!selecionado}
				onOpenChange={(aberto) => {
					if (!aberto) setSelecionado(null);
				}}
			>
				<DialogContent
					className={perfilLocal === "contabilidade" ? "sm:max-w-lg" : undefined}
				>
					<DialogHeader>
						<DialogTitle>Editar usuário</DialogTitle>
					</DialogHeader>
					{selecionado && (
						<div className="space-y-4">
							<div className="space-y-2">
								<Label>Nome</Label>
								<Input
									defaultValue={selecionado.nome}
									onBlur={(e) =>
										atualizarMutation.mutate({
											id: selecionado.id,
											dados: { nome: e.target.value },
										})
									}
								/>
							</div>
							<div className="space-y-2">
								<Label>E-mail</Label>
								<Input
									defaultValue={selecionado.email}
									onBlur={(e) => {
										const email = e.target.value.trim();
										if (!email || email === selecionado.email) return;
										atualizarMutation.mutate({
											id: selecionado.id,
											dados: { email },
										});
									}}
								/>
							</div>
							<div className="space-y-2">
								<Label>Perfil</Label>
								<Select
									value={perfilLocal}
									onValueChange={(perfil) => {
										setPerfilLocal(perfil);
										atualizarMutation.mutate({
											id: selecionado.id,
											dados: { perfil },
										});
									}}
								>
									<SelectTrigger>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{PERFIS.map((perfil) => (
											<SelectItem key={perfil} value={perfil}>
												{formatarPerfilLabel(perfil)}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							{perfilLocal === "contabilidade" && (
								<div className="space-y-3">
									<SeletorEmpresasContabilidade
										empresas={empresasPlataforma?.empresas ?? []}
										selecionadas={empresasIds}
										onChange={setEmpresasIds}
									/>
									<Button
										onClick={() =>
											empresasMutation.mutate({
												id: selecionado.id,
												ids: empresasIds,
											})
										}
										disabled={
											empresasMutation.isPending ||
											atualizarMutation.isPending
										}
									>
										Salvar empresas
									</Button>
								</div>
							)}
							<div className="space-y-2">
								<Label>Nova senha</Label>
								<Input
									type="password"
									value={novaSenha}
									onChange={(e) => setNovaSenha(e.target.value)}
								/>
								<Button
									onClick={() =>
										senhaMutation.mutate({
											id: selecionado.id,
											senha: novaSenha,
										})
									}
									disabled={novaSenha.length < 6}
								>
									Alterar senha
								</Button>
							</div>
						</div>
					)}
				</DialogContent>
			</Dialog>

			<DialogNovoUsuarioContabilidade
				open={cadastrandoContabilidade}
				onOpenChange={setCadastrandoContabilidade}
			/>

			<DialogEntitlementProprietario
				userId={usuarioEntitlement?.id ?? null}
				open={!!usuarioEntitlement}
				onOpenChange={(open) => {
					if (!open) setUsuarioEntitlement(null);
				}}
				tituloNome={usuarioEntitlement?.nome}
			/>
		</div>
	);
}
