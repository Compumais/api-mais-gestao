import { beforeEach, describe, expect, it, vi } from "vitest";
import * as cfopRepository from "@/repositories/cfop-repositories.js";
import * as davItemLoteRepository from "@/repositories/dav-item-lote-repositories.js";
import * as davItemRepository from "@/repositories/dav-item-repositories.js";
import * as davRepository from "@/repositories/dav-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import { faturarDavNfeService } from "@/service/dav/faturar-dav-nfe.js";
import * as emitirNfe from "@/service/nfe-emissao/emitir-nfe-venda.js";

vi.mock("@/repositories/dav-repositories.js");
vi.mock("@/repositories/dav-item-repositories.js");
vi.mock("@/repositories/dav-item-lote-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/tipo-documento-financeiro-repositories.js", () => ({
	buscarTipoDocumentoFinanceiroPorId: vi.fn(),
}));
vi.mock("@/service/nfe-emissao/emitir-nfe-venda.js");

function prepararMocksDavValido() {
	vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
		id: "dav-1",
		idempresa: "emp-1",
		idcliente: "cli-1",
		idnotafiscal: null,
	} as never);
	vi.mocked(davItemRepository.listarItensPorDav).mockResolvedValue([
		{
			id: "item-1",
			idproduto: "prod-1",
			quantidade: "2",
			preco: "50",
		},
	] as never);
	vi.mocked(davItemLoteRepository.listarLotesPorDavItens).mockResolvedValue([]);
	vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue({
		id: "prod-1",
		descricao: "Produto teste",
		ncm: "12345678",
		idcfopsaidaexterna: "cfop-1",
		unidademedida: "UN",
		codigo: 1,
		origem: 0,
	} as never);
	vi.mocked(cfopRepository.buscarCfopPorId).mockResolvedValue({
		codigo: "5102",
	} as never);
	vi.mocked(davRepository.atualizarDav).mockResolvedValue({} as never);
}

describe("faturarDavNfeService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepository.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
	});

	it("deve bloquear pedido já faturado", async () => {
		vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
			id: "dav-1",
			idempresa: "emp-1",
			idnotafiscal: "nf-existente",
			idcliente: "cli-1",
		} as never);

		const resultado = await faturarDavNfeService({
			idusuario: "user-1",
			iddav: "dav-1",
			idempresa: "emp-1",
		});

		expect(resultado.success).toBe(false);
	});

	it("deve faturar pedido válido e atualizar DAV para status 4 apenas quando cStat === 100", async () => {
		prepararMocksDavValido();
		vi.mocked(emitirNfe.emitirNfeVendaService).mockResolvedValue({
			success: true,
			status: 200,
			body: { idnotafiscal: "nf-nova", cStat: "100" },
		});

		const resultado = await faturarDavNfeService({
			idusuario: "user-1",
			iddav: "dav-1",
			idempresa: "emp-1",
		});

		expect(resultado.success).toBe(true);
		expect(emitirNfe.emitirNfeVendaService).toHaveBeenCalled();
		expect(davRepository.atualizarDav).toHaveBeenCalledWith(
			"dav-1",
			expect.objectContaining({ idnotafiscal: "nf-nova", status: 4 }),
		);
	});

	it("não atualiza DAV para status 4 quando NF-e retorna rejeição (cStat 110/539) ou timeout sem cStat", async () => {
		prepararMocksDavValido();

		for (const body of [
			{ idnotafiscal: "nf-rej", cStat: "539", xMotivo: "Duplicidade" },
			{ idnotafiscal: "nf-rej-2", cStat: "110", xMotivo: "Denegada" },
			{ idnotafiscal: "nf-timeout", xMotivo: "Tempo esgotado" },
			{
				idnotafiscal: "",
				pendencias: [{ codigo: "CERT", mensagem: "Sem certificado" }],
			},
		]) {
			vi.mocked(davRepository.atualizarDav).mockClear();
			vi.mocked(emitirNfe.emitirNfeVendaService).mockResolvedValue({
				success: true,
				status: 200,
				body,
			});

			const resultado = await faturarDavNfeService({
				idusuario: "user-1",
				iddav: "dav-1",
				idempresa: "emp-1",
			});

			expect(resultado.success).toBe(true);
			expect(davRepository.atualizarDav).not.toHaveBeenCalled();
		}
	});
});
