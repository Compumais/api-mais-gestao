import { beforeEach, describe, expect, it, vi } from "vitest";
import * as configuracaoRepository from "@/repositories/configuracao-nota-entrada-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import { buscarConfiguracaoNotaEntradaService } from "./buscar-configuracao-nota-entrada.js";
import { empresaExigeLoteNotaEntrada } from "./empresa-exige-lote-nota-entrada.js";
import { empresaExigePrecoVendaProduto } from "./empresa-exige-preco-venda-produto.js";
import { empresaUsaSugestoesVinculoProdutoImportacao } from "./empresa-usa-sugestoes-vinculo-produto-importacao.js";
import { salvarConfiguracaoNotaEntradaService } from "./salvar-configuracao-nota-entrada.js";

vi.mock("@/repositories/configuracao-nota-entrada-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");

describe("configuracao nota entrada", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("recusa quem não pertence à empresa", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(false);

		const resultado = await buscarConfiguracaoNotaEntradaService({
			idusuario: "usuario",
			idempresa: "empresa",
		});

		expect(resultado.success).toBe(false);
		if (!resultado.success) {
			expect(resultado.status).toBe(403);
		}
	});

	it("devolve sugestões ligadas quando a empresa ainda não configurou", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockResolvedValue(undefined);

		const resultado = await buscarConfiguracaoNotaEntradaService({
			idusuario: "usuario",
			idempresa: "empresa-1",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success) {
			expect(resultado.body).toEqual({
				sugestoes_vinculo_produto: "1",
				obrigatoriedade_preco_venda: "1",
				layout_alternativo_entrada: "0",
				exigir_lote_entrada: "1",
			});
		}
		await expect(
			empresaUsaSugestoesVinculoProdutoImportacao("empresa-1"),
		).resolves.toBe(true);
		await expect(empresaExigePrecoVendaProduto("empresa-1")).resolves.toBe(
			true,
		);
		await expect(empresaExigeLoteNotaEntrada("empresa-1")).resolves.toBe(true);
	});

	it("persiste a flag desligada só na empresa informada", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockImplementation(async (idempresa) => {
			if (idempresa === "empresa-1") {
				return {
					id: "cfg-1",
					idempresa: "empresa-1",
					sugestoesvinculoproduto: 1,
					obrigatoriedadeprecovenda: 1,
					layoutalternativoentrada: 0,
					atualizadoem: "2026-01-01T00:00:00.000Z",
				};
			}
			return undefined;
		});
		vi.mocked(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).mockImplementation(async (dados) => dados);

		const resultado = await salvarConfiguracaoNotaEntradaService({
			idusuario: "usuario",
			idempresa: "empresa-1",
			dados: { sugestoes_vinculo_produto: "0" },
		});

		expect(resultado.success).toBe(true);
		if (resultado.success) {
			expect(resultado.body?.sugestoes_vinculo_produto).toBe("0");
		}
		expect(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				idempresa: "empresa-1",
				sugestoesvinculoproduto: 0,
				obrigatoriedadeprecovenda: 1,
				layoutalternativoentrada: 0,
			}),
		);

		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockImplementation(async (idempresa) => {
			if (idempresa === "empresa-1") {
				return {
					id: "cfg-1",
					idempresa: "empresa-1",
					sugestoesvinculoproduto: 0,
					obrigatoriedadeprecovenda: 1,
					layoutalternativoentrada: 0,
					atualizadoem: "2026-01-01T00:00:00.000Z",
				};
			}
			return undefined;
		});

		await expect(
			empresaUsaSugestoesVinculoProdutoImportacao("empresa-1"),
		).resolves.toBe(false);
		await expect(
			empresaUsaSugestoesVinculoProdutoImportacao("empresa-2"),
		).resolves.toBe(true);
	});

	it("persiste a obrigatoriedade de preço desligada só na empresa informada", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockResolvedValue({
			id: "cfg-1",
			idempresa: "empresa-1",
			sugestoesvinculoproduto: 1,
			obrigatoriedadeprecovenda: 1,
			layoutalternativoentrada: 0,
			atualizadoem: "2026-01-01T00:00:00.000Z",
		});
		vi.mocked(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).mockImplementation(async (dados) => dados);

		const resultado = await salvarConfiguracaoNotaEntradaService({
			idusuario: "usuario",
			idempresa: "empresa-1",
			dados: { obrigatoriedade_preco_venda: "0" },
		});

		expect(resultado.success).toBe(true);
		if (resultado.success) {
			expect(resultado.body?.obrigatoriedade_preco_venda).toBe("0");
			expect(resultado.body?.sugestoes_vinculo_produto).toBe("1");
		}
		expect(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				idempresa: "empresa-1",
				obrigatoriedadeprecovenda: 0,
				sugestoesvinculoproduto: 1,
				layoutalternativoentrada: 0,
			}),
		);

		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockImplementation(async (idempresa) => {
			if (idempresa === "empresa-1") {
				return {
					id: "cfg-1",
					idempresa: "empresa-1",
					sugestoesvinculoproduto: 1,
					obrigatoriedadeprecovenda: 0,
					layoutalternativoentrada: 0,
					atualizadoem: "2026-01-01T00:00:00.000Z",
				};
			}
			return undefined;
		});

		await expect(empresaExigePrecoVendaProduto("empresa-1")).resolves.toBe(
			false,
		);
		await expect(empresaExigePrecoVendaProduto("empresa-2")).resolves.toBe(
			true,
		);
	});

	it("persiste a exigência de lote desligada só na empresa informada", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockResolvedValue({
			id: "cfg-1",
			idempresa: "empresa-1",
			sugestoesvinculoproduto: 1,
			obrigatoriedadeprecovenda: 1,
			layoutalternativoentrada: 0,
			exigirloteentrada: 1,
			atualizadoem: "2026-01-01T00:00:00.000Z",
		});
		vi.mocked(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).mockImplementation(async (dados) => dados);

		const resultado = await salvarConfiguracaoNotaEntradaService({
			idusuario: "usuario",
			idempresa: "empresa-1",
			dados: { exigir_lote_entrada: "0" },
		});

		expect(resultado.success).toBe(true);
		if (resultado.success) {
			expect(resultado.body?.exigir_lote_entrada).toBe("0");
		}
		expect(
			configuracaoRepository.salvarConfiguracaoNotaEntrada,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				idempresa: "empresa-1",
				exigirloteentrada: 0,
			}),
		);

		vi.mocked(
			configuracaoRepository.buscarConfiguracaoNotaEntradaPorEmpresa,
		).mockImplementation(async (idempresa) => {
			if (idempresa === "empresa-1") {
				return {
					id: "cfg-1",
					idempresa: "empresa-1",
					sugestoesvinculoproduto: 1,
					obrigatoriedadeprecovenda: 1,
					layoutalternativoentrada: 0,
					exigirloteentrada: 0,
					atualizadoem: "2026-01-01T00:00:00.000Z",
				};
			}
			return undefined;
		});

		await expect(empresaExigeLoteNotaEntrada("empresa-1")).resolves.toBe(false);
		await expect(empresaExigeLoteNotaEntrada("empresa-2")).resolves.toBe(true);
	});
});
