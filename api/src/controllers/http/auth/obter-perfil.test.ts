import type { FastifyReply, FastifyRequest } from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLimit, mockVerificarAcesso } = vi.hoisted(() => ({
	mockLimit: vi.fn(),
	mockVerificarAcesso: vi.fn(),
}));

vi.mock("../../../repositories/connection.js", () => ({
	db: {
		select: vi.fn(() => ({
			from: vi.fn(() => ({
				where: vi.fn(() => ({
					limit: mockLimit,
				})),
			})),
		})),
	},
}));

vi.mock("../../../util/verificar-acesso-plataforma.js", () => ({
	verificarUsuarioPodeAcessarPlataforma: mockVerificarAcesso,
}));

import { obterPerfil } from "./obter-perfil.js";

function criarReplyMock() {
	const send = vi.fn().mockReturnThis();
	const status = vi.fn().mockReturnValue({ send });
	return {
		reply: { status, send } as unknown as FastifyReply,
		status,
		send,
	};
}

describe("obterPerfil", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("retorna 403 USER_INACTIVE quando o usuário está inativo", async () => {
		mockLimit.mockResolvedValue([
			{
				id: "user-1",
				nome: "Cascalheira",
				email: "cascalheira@maisgestao.com",
				perfil: ["proprietario"],
				plano: "BASIC",
			},
		]);
		mockVerificarAcesso.mockResolvedValue({
			permitido: false,
			motivo: "Usuário inativo",
			code: "USER_INACTIVE",
		});

		const { reply, status, send } = criarReplyMock();
		const request = { user: { id: "user-1" } } as unknown as FastifyRequest;

		await obterPerfil(request, reply);

		expect(mockVerificarAcesso).toHaveBeenCalledWith("user-1", [
			"proprietario",
		]);
		expect(status).toHaveBeenCalledWith(403);
		expect(send).toHaveBeenCalledWith({
			error: "Usuário inativo",
			code: "USER_INACTIVE",
		});
	});

	it("retorna 200 com dados do perfil quando o usuário pode acessar a plataforma", async () => {
		mockLimit.mockResolvedValue([
			{
				id: "user-2",
				nome: "Ativo",
				email: "ativo@maisgestao.com",
				perfil: ["admin"],
				plano: "PREMIUM",
			},
		]);
		mockVerificarAcesso.mockResolvedValue({ permitido: true });

		const { reply, status, send } = criarReplyMock();
		const request = { user: { id: "user-2" } } as unknown as FastifyRequest;

		await obterPerfil(request, reply);

		expect(status).not.toHaveBeenCalled();
		expect(send).toHaveBeenCalledWith({
			id: "user-2",
			nome: "Ativo",
			email: "ativo@maisgestao.com",
			perfil: ["admin"],
			plano: "PREMIUM",
		});
	});
});
