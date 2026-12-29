import { beforeEach, describe, expect, it, vi } from "vitest";
import { buscarRascunhoImportacaoNfService } from "./buscar-rascunho-importacao-nf.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("./reidratar-tributos-xml-importacao.js");

import * as entidadeRepositories from "@/repositories/entidade-repositories.js";
import * as notaFiscalRepositories from "@/repositories/nota-fiscal-repositories.js";

const parametros = {
	idusuario: "usuario-1",
	idempresa: "empresa-1",
	idRascunho: "rascunho-1",
};

describe("buscarRascunhoImportacaoNfService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			entidadeRepositories.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			chavenfe: "35261212345678000190550010000001231000001234",
			numero: "123",
			numeronotafiscal: "123",
			serie: "1",
			cnpjemissor: "12345678000190",
			identidade: null,
			arquivoxmlnotaoriginal: null,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([]);
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).mockResolvedValue(undefined);
	});

	it("não aponta nota existente quando só o próprio rascunho casa", async () => {
		const resultado = await buscarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.notaExistenteConfirmada).toBeNull();
		expect(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				excluirId: parametros.idRascunho,
				apenasConfirmadas: true,
			}),
		);
	});

	it("ao abrir rascunho duplicado devolve aviso e link da nota confirmada", async () => {
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).mockResolvedValue({
			id: "nota-confirmada-1",
			status: 1,
			chavenfe: "35261212345678000190550010000001231000001234",
			numero: "123",
			numeronotafiscal: "123",
			serie: "1",
		} as never);

		const resultado = await buscarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.notaExistenteConfirmada).toMatchObject({
			id: "nota-confirmada-1",
			url: "/nota-fiscal-compra/nota-confirmada-1/editar",
			mensagem: expect.stringContaining("já está no sistema"),
		});
	});
});
