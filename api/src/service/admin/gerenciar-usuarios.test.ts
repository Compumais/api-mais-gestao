import { beforeEach, describe, expect, it, vi } from "vitest";
import * as usuariosRepositories from "@/repositories/usuarios-repositories.js";
import {
	alterarSenhaUsuarioAdminService,
	atualizarUsuarioAdminService,
	definirEmpresasUsuarioContabilidadeService,
} from "./gerenciar-usuarios.js";

vi.mock("@/lib/auth.js", () => ({
	auth: { api: { signUpEmail: vi.fn() } },
}));
vi.mock("@/repositories/usuarios-repositories.js");
vi.mock("@/repositories/controle-acesso-contexto.js", () => ({
	executarComControleAcessoPrivilegiado: vi.fn(
		async (callback: (tx: unknown) => Promise<unknown>) => callback({}),
	),
}));
vi.mock("@/util/hash-senha.js", () => ({
	hashSenha: vi.fn(async (senha: string) => `hash:${senha}`),
}));

describe("atualizarUsuarioAdminService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(usuariosRepositories.buscarUsuarioPorId).mockResolvedValue({
			id: "user-1",
			nome: "Ana",
			email: "ana@empresa.com",
			perfil: ["usuario"],
		} as never);
		vi.mocked(usuariosRepositories.emailJaUtilizado).mockResolvedValue(false);
		vi.mocked(usuariosRepositories.atualizarUsuarioAdmin).mockResolvedValue({
			id: "user-1",
			nome: "Ana Atualizada",
			email: "ana@empresa.com",
			perfil: ["admin"],
		} as never);
	});

	it("atualiza perfil convertendo para array", async () => {
		const resultado = await atualizarUsuarioAdminService({
			id: "user-1",
			perfil: "admin",
		});

		expect(resultado.success).toBe(true);
		expect(usuariosRepositories.atualizarUsuarioAdmin).toHaveBeenCalledWith(
			"user-1",
			{ perfil: ["admin"] },
		);
	});

	it("retorna erro interno quando o banco recusa a alteração de perfil", async () => {
		vi.mocked(usuariosRepositories.atualizarUsuarioAdmin).mockRejectedValue(
			new Error("CONTROLE_ACESSO_NAO_AUTORIZADO"),
		);

		const resultado = await atualizarUsuarioAdminService({
			id: "user-1",
			perfil: "admin",
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(500);
	});
});

describe("definirEmpresasUsuarioContabilidadeService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("retorna 404 quando o usuário não existe", async () => {
		vi.mocked(usuariosRepositories.buscarUsuarioPorId).mockResolvedValue(
			null as never,
		);

		const resultado = await definirEmpresasUsuarioContabilidadeService({
			idusuario: "ausente",
			empresasIds: [],
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(404);
	});

	it("recusa vínculo quando o perfil não é contabilidade", async () => {
		vi.mocked(usuariosRepositories.buscarUsuarioPorId).mockResolvedValue({
			id: "user-1",
			perfil: ["financeiro"],
		} as never);

		const resultado = await definirEmpresasUsuarioContabilidadeService({
			idusuario: "user-1",
			empresasIds: ["11111111-1111-4111-8111-111111111111"],
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(
			usuariosRepositories.substituirEmpresasVinculadasUsuario,
		).not.toHaveBeenCalled();
	});

	it("substitui as empresas do perfil contabilidade", async () => {
		vi.mocked(usuariosRepositories.buscarUsuarioPorId).mockResolvedValue({
			id: "user-1",
			perfil: ["contabilidade"],
		} as never);
		vi.mocked(
			usuariosRepositories.substituirEmpresasVinculadasUsuario,
		).mockResolvedValue("ok");
		vi.mocked(
			usuariosRepositories.listarEmpresasVinculadasUsuario,
		).mockResolvedValue([
			{
				id: "11111111-1111-4111-8111-111111111111",
				nome: "Cliente A",
				cnpj: "00000000000191",
				ativo: true,
			},
		]);

		const resultado = await definirEmpresasUsuarioContabilidadeService({
			idusuario: "user-1",
			empresasIds: ["11111111-1111-4111-8111-111111111111"],
		});

		expect(resultado.success).toBe(true);
		expect(
			usuariosRepositories.substituirEmpresasVinculadasUsuario,
		).toHaveBeenCalledWith("user-1", [
			"11111111-1111-4111-8111-111111111111",
		]);
	});
});

describe("alterarSenhaUsuarioAdminService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(usuariosRepositories.buscarUsuarioPorId).mockResolvedValue({
			id: "user-1",
			nome: "Ana",
			email: "ana@empresa.com",
			perfil: ["usuario"],
		} as never);
		vi.mocked(
			usuariosRepositories.atualizarOuCriarSenhaContaUsuario,
		).mockResolvedValue(undefined);
		vi.mocked(usuariosRepositories.inativarSessoesUsuario).mockResolvedValue(
			undefined,
		);
	});

	it("altera senha de usuário com id do Better Auth", async () => {
		const resultado = await alterarSenhaUsuarioAdminService({
			id: "gXou73QSz8QlfgtwnmlFwzeJ5EIvPBmn",
			novaSenha: "senhaNova1",
		});

		expect(resultado.success).toBe(true);
		expect(
			usuariosRepositories.atualizarOuCriarSenhaContaUsuario,
		).toHaveBeenCalled();
	});
});
