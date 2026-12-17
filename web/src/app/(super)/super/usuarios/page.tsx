"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutGrid, List } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BotaoExportarGrade } from "@/components/botao-exportar-grade";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
	coletarTodasAsPaginas,
	montarGrade,
} from "@/lib/exportar-grade";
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
		if (!selecionado?.id || idsEmpresasServidor === null) return;
		setEmpresasIds(idsEmpresasServidor ? idsEmpresasServidor.split(",") : []);
	}, [selecionado?.id, idsEmpresasServidor]);

	const [modo, setModo] = useState("tabela");
	const [nome, setNome] = useState("");
	const [email, setEmail] = useState("");
	const [status, setStatus] = useState("ativos");
	const [page, setPage] = useState(1);
	const [limit, setLimit] = useState(20);
	const [busca, setBusca] = useState({ nome: "", email: "" });
	useEffect(() => {
		if (localStorage.getItem("super-usuarios-modo") === "cards")
			setModo("cards");
	}, []);
	useEffect(() => {
		if (nome.trim() === busca.nome && email.trim() === busca.email) return;
		const timer = setTimeout(() => {
			setBusca({ nome: nome.trim(), email: email.trim() });
			setPage(1);
		}, 300);
		return () => clearTimeout(timer);
	}, [nome, email, busca]);
	const filtros = {
		...busca,
		ativo: status === "todos" ? undefined : status === "ativos",
		page,
		limit,
	};
	const { data, isLoading, isError, refetch } = useQuery({
		queryKey: ["admin-usuarios", filtros],
		queryFn: () => adminService.listarUsuarios(filtros),
	});
	const paginas = Math.max(1, Math.ceil((data?.total ?? 0) / limit));
	useEffect(() => {
		if (data && page > paginas) setPage(paginas);
	}, [data, page, paginas]);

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
		mutationFn: ({ id, ids }: { id: string; ids: string[] }) =>
			adminService.definirEmpresasUsuario(id, ids),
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

	const gradeUsuarios = useCallback(
		(lista: AdminUsuario[]) =>
			montarGrade(
				["Nome", "E-mail", "Perfil", "Status"],
				lista.map((usuario) => [
					usuario.nome ?? "",
					usuario.email ?? "",
					formatarPerfilLabel(usuario.perfil?.[0]),
					usuario.ativo === false ? "Inativo" : "Ativo",
				]),
			),
		[],
	);

	const buscarFiltrados = useCallback(async () => {
		return coletarTodasAsPaginas(async (pageBusca, limitBusca) => {
			const resposta = await adminService.listarUsuarios({
				nome: busca.nome,
				email: busca.email,
				ativo: status === "todos" ? undefined : status === "ativos",
				page: pageBusca,
				limit: limitBusca,
			});
			return {
				registros: resposta.usuarios,
				totalPages: Math.max(
					1,
					Math.ceil(resposta.total / limitBusca),
				),
			};
		});
	}, [busca, status]);

	function acoes(usuario: AdminUsuario) {
		return (
			<div className="flex flex-wrap justify-end gap-2">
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
					<Button size="sm" onClick={() => ativarMutation.mutate(usuario.id)}>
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
			</div>
		);
	}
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
				<div className="flex flex-wrap items-center gap-2">
					<BotaoExportarGrade
						nomeArquivo="usuarios-plataforma"
						obterGrade={async (escopo) =>
							escopo === "visualizada"
								? gradeUsuarios(data?.usuarios ?? [])
								: gradeUsuarios(await buscarFiltrados())
						}
					/>
					<Button onClick={() => setCadastrandoContabilidade(true)}>
						Cadastrar contabilidade
					</Button>
				</div>
			</div>

			<div className="flex flex-wrap gap-3 items-center">
				<Input
					aria-label="Nome"
					placeholder="Buscar por nome"
					className="flex-1 min-w-44"
					value={nome}
					onChange={(e) => setNome(e.target.value)}
				/>
				<Input
					aria-label="E-mail"
					placeholder="Buscar por e-mail"
					className="flex-1 min-w-44"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
				/>
				<Select
					value={status}
					onValueChange={(v) => {
						setStatus(v);
						setPage(1);
					}}
				>
					<SelectTrigger aria-label="Status">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="ativos">Ativos</SelectItem>
						<SelectItem value="inativos">Inativos</SelectItem>
						<SelectItem value="todos">Todos</SelectItem>
					</SelectContent>
				</Select>
				<Button
					variant="outline"
					onClick={() => {
						setNome("");
						setEmail("");
						setBusca({ nome: "", email: "" });
						setStatus("ativos");
						setPage(1);
					}}
				>
					Limpar filtros
				</Button>
				<ToggleGroup
					type="single"
					variant="outline"
					value={modo}
					onValueChange={(v) => {
						if (v) {
							setModo(v);
							localStorage.setItem("super-usuarios-modo", v);
						}
					}}
				>
					<ToggleGroupItem value="tabela" aria-label="Tabela">
						<List />
					</ToggleGroupItem>
					<ToggleGroupItem value="cards" aria-label="Cards">
						<LayoutGrid />
					</ToggleGroupItem>
				</ToggleGroup>
			</div>
			{isError ? (
				<div role="alert">
					Falha ao carregar usuários.{" "}
					<Button variant="outline" onClick={() => refetch()}>
						Tentar novamente
					</Button>
				</div>
			) : isLoading ? (
				<p>Carregando...</p>
			) : !data?.usuarios.length ? (
				<p>Nenhum usuário encontrado.</p>
			) : modo === "cards" ? (
				<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{data.usuarios.map((usuario) => (
						<article
							key={usuario.id}
							className="rounded-xl border p-4 flex flex-col gap-3 min-w-0"
						>
							<div className="flex justify-between gap-2">
								<h2 className="font-semibold break-all">{usuario.nome}</h2>
								<span className="text-sm">
									{usuario.ativo === false ? "Inativo" : "Ativo"}
								</span>
							</div>
							<p className="break-all text-sm text-muted-foreground">
								{usuario.email}
							</p>
							<p className="text-sm flex-1">
								{formatarPerfilLabel(usuario.perfil?.[0])}
							</p>
							{acoes(usuario)}
						</article>
					))}
				</div>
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
								<TableCell>{acoes(usuario)}</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}

			{data && (
				<div className="flex flex-wrap items-center justify-end gap-3 text-sm">
					<span className="mr-auto">Total de usuários: {data.total}</span>
					<Select
						value={String(limit)}
						onValueChange={(v) => {
							setLimit(Number(v));
							setPage(1);
						}}
					>
						<SelectTrigger aria-label="Usuários por página">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{[10, 20, 50, 100].map((n) => (
								<SelectItem key={n} value={String(n)}>
									{n} por página
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button
						variant="outline"
						disabled={page <= 1}
						onClick={() => setPage(page - 1)}
					>
						Anterior
					</Button>
					Página {page} de {paginas}
					<Button
						variant="outline"
						disabled={page >= paginas}
						onClick={() => setPage(page + 1)}
					>
						Próxima
					</Button>
				</div>
			)}
			<Dialog
				open={!!selecionado}
				onOpenChange={(aberto) => {
					if (!aberto) setSelecionado(null);
				}}
			>
				<DialogContent
					className={
						perfilLocal === "contabilidade" ? "sm:max-w-lg" : undefined
					}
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
											empresasMutation.isPending || atualizarMutation.isPending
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
