import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarRascunhoImportacaoNfService } from "./criar-rascunho-importacao-nf.js";

vi.mock("@/repositories/empresa-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/local-estoque-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/service/nota-fiscal/importacao/resolver-vinculo-produto-importacao.js");
vi.mock("@/service/nota-fiscal/montar-dados-produto-nf-importacao.js");
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-usa-sugestoes-vinculo-produto-importacao.js",
);
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-usa-layout-alternativo-entrada.js",
);
vi.mock("@/repositories/produto-fornecedor-repositories.js");
vi.mock("./resolver-referencias-importacao.js");

import * as empresaRepo from "@/repositories/empresa-repositories.js";
import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as localEstoqueRepo from "@/repositories/local-estoque-repositories.js";
import * as notaFiscalRepo from "@/repositories/nota-fiscal-repositories.js";
import * as produtoFornecedorRepo from "@/repositories/produto-fornecedor-repositories.js";
import * as layoutFlag from "@/service/configuracao-nota-entrada/empresa-usa-layout-alternativo-entrada.js";
import * as sugestoesFlag from "@/service/configuracao-nota-entrada/empresa-usa-sugestoes-vinculo-produto-importacao.js";
import * as vinculoProduto from "@/service/nota-fiscal/importacao/resolver-vinculo-produto-importacao.js";
import * as tipoProduto from "@/service/nota-fiscal/montar-dados-produto-nf-importacao.js";
import * as referencias from "./resolver-referencias-importacao.js";

const xmlIbsCbs = readFileSync(
	join(
		dirname(fileURLToPath(import.meta.url)),
		"../../../util/__fixtures__/nfe-entrada-ibscbs.xml",
	),
	"utf8",
);

describe("criarRascunhoImportacaoNfService IBS/CBS", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepo.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(empresaRepo.buscarEmpresaPorId).mockResolvedValue({
			id: "empresa-1",
			cnpj: "98765432000111",
		} as never);
		vi.mocked(entidadeRepo.buscarEntidadePorCnpj).mockResolvedValue(undefined);
		vi.mocked(
			localEstoqueRepo.buscarPrimeiroLocalEstoqueEmpresa,
		).mockResolvedValue(undefined);
		vi.mocked(notaFiscalRepo.buscarNotaFiscalEntradaDuplicada).mockResolvedValue(
			undefined,
		);
		vi.mocked(vinculoProduto.resolverVinculoProdutoImportacao).mockResolvedValue(
			{},
		);
		vi.mocked(
			sugestoesFlag.empresaUsaSugestoesVinculoProdutoImportacao,
		).mockResolvedValue(true);
		vi.mocked(layoutFlag.empresaUsaLayoutAlternativoEntrada).mockResolvedValue(
			false,
		);
		vi.mocked(
			produtoFornecedorRepo.buscarProdutoFornecedorPorCodigo,
		).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverNcmImportacao).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverCestImportacao).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverUnidadeImportacao).mockResolvedValue(
			undefined,
		);
		vi.mocked(referencias.resolverCfopEntradaPorCfopXml).mockResolvedValue(
			undefined,
		);
		vi.mocked(tipoProduto.resolverTipoprodutoPorCfopEntrada).mockResolvedValue(
			"00",
		);
		vi.mocked(vinculoProduto.resolverVinculoProdutoImportacao).mockResolvedValue(
			{},
		);
		vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mockImplementation(
			async (nota, itens) =>
				({
					notaFiscal: nota,
					itens,
				}) as never,
		);
	});

	it("grava IBS, CBS e cClassTrib no cabeçalho e no item ao importar o XML", async () => {
		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);

		const [nota, itens] = vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mock
			.calls[0] as [
			{
				baseibscbs?: string | null;
				valoribs?: string | null;
				valorcbs?: string | null;
			},
			Array<{
				cstibs?: string | null;
				classtributariaibs?: string | null;
				valoribs?: string | null;
				valorcbs?: string | null;
				dadosimportacao?: {
					tributacao?: {
						classtributariaibs?: string;
						valoribs?: string;
						valorcbs?: string;
					};
				};
			}>,
		];

		expect(nota.baseibscbs).toBe("100.00");
		expect(nota.valoribs).toBe("0.10");
		expect(nota.valorcbs).toBe("0.90");
		expect(itens[0]?.cstibs).toBe("000");
		expect(itens[0]?.classtributariaibs).toBe("000001");
		expect(itens[0]?.valoribs).toBe("0.10");
		expect(itens[0]?.valorcbs).toBe("0.90");
		expect(itens[0]?.dadosimportacao?.tributacao?.classtributariaibs).toBe(
			"000001",
		);
		expect(itens[0]?.dadosimportacao?.tributacao?.valoribs).toBe("0.10");
		expect(itens[0]?.dadosimportacao?.tributacao?.valorcbs).toBe("0.90");
	});

	it("segue a importação quando o CNPJ do destinatário é igual ao da empresa", async () => {
		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);
	});

	it("aceita máscara diferente quando os dígitos do destinatário coincidem", async () => {
		vi.mocked(empresaRepo.buscarEmpresaPorId).mockResolvedValue({
			id: "empresa-1",
			cnpj: "98.765.432/0001-11",
		} as never);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);
	});

	it("bloqueia e não grava rascunho quando o CNPJ do destinatário é diferente", async () => {
		vi.mocked(empresaRepo.buscarEmpresaPorId).mockResolvedValue({
			id: "empresa-1",
			cnpj: "12345678000190",
		} as never);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("98.765.432/0001-11"),
		});
		expect(resultado).toMatchObject({
			error: expect.stringContaining("12.345.678/0001-90"),
		});
		expect(notaFiscalRepo.criarNotaFiscalComItens).not.toHaveBeenCalled();
	});

	it("bloqueia quando o XML não informa CNPJ nem CPF do destinatário", async () => {
		const xmlSemDestinatario = xmlIbsCbs.replace(
			/<dest>[\s\S]*?<\/dest>/,
			"",
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlSemDestinatario,
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("não informa o CNPJ nem o CPF"),
		});
		expect(notaFiscalRepo.criarNotaFiscalComItens).not.toHaveBeenCalled();
	});

	it("aceita CPF do destinatário quando a empresa é pessoa física", async () => {
		vi.mocked(empresaRepo.buscarEmpresaPorId).mockResolvedValue({
			id: "empresa-1",
			cnpj: "52998224725",
		} as never);

		const xmlCpf = xmlIbsCbs.replace(
			"<CNPJ>98765432000111</CNPJ>",
			"<CPF>52998224725</CPF>",
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlCpf,
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);
	});

	it("bloqueia no início quando já existe nota com a mesma chave", async () => {
		vi.mocked(notaFiscalRepo.buscarNotaFiscalEntradaDuplicada).mockResolvedValue(
			{
				id: "nf-existente",
				status: 1,
				chavenfe: "35251212345678000190550010000001231000001234",
				numeronotafiscal: "123",
				serie: "1",
			} as never,
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("já foi lançada"),
		});
		expect(notaFiscalRepo.criarNotaFiscalComItens).not.toHaveBeenCalled();
		expect(
			vinculoProduto.resolverVinculoProdutoImportacao,
		).not.toHaveBeenCalled();
	});

	it("bloqueia no início quando já existe nota com mesmo número, série e emitente", async () => {
		vi.mocked(notaFiscalRepo.buscarNotaFiscalEntradaDuplicada).mockResolvedValue(
			{
				id: "nf-existente",
				status: 1,
				chavenfe: null,
				numeronotafiscal: "123",
				numero: "123",
				serie: "1",
			} as never,
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("mesmo número, série e emitente"),
		});
		expect(notaFiscalRepo.criarNotaFiscalComItens).not.toHaveBeenCalled();
		expect(
			vinculoProduto.resolverVinculoProdutoImportacao,
		).not.toHaveBeenCalled();
	});

	it("com sugestões ligadas grava o produto sugerido no rascunho", async () => {
		vi.mocked(vinculoProduto.resolverVinculoProdutoImportacao).mockResolvedValue(
			{
				produtoSugerido: {
					id: "prod-desc",
					nome: "Batata Mais Batata",
					codigo: 82,
				},
				motivoVinculo: "descricao",
				motivoTexto: "Nome parecido encontrado.",
				confiancaVinculo: "baixa",
			},
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(
			vinculoProduto.resolverVinculoProdutoImportacao,
		).toHaveBeenCalledWith(
			expect.objectContaining({ sugestoesHabilitadas: true }),
		);
		const [, itens] = vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mock
			.calls[0] as [
			unknown,
			Array<{
				dadosimportacao?: {
					produtoSugerido?: { id: string };
					statusVinculo?: string;
				};
			}>,
		];
		expect(itens[0]?.dadosimportacao?.produtoSugerido?.id).toBe("prod-desc");
		expect(itens[0]?.dadosimportacao?.statusVinculo).toBe("pendente");
	});

	it("no layout alternativo deixa o auto-localizado pendente de conferência", async () => {
		vi.mocked(layoutFlag.empresaUsaLayoutAlternativoEntrada).mockResolvedValue(
			true,
		);
		vi.mocked(vinculoProduto.resolverVinculoProdutoImportacao).mockResolvedValue(
			{
				produto: {
					id: "prod-ean",
					nome: "Produto EAN",
					codigo: 10,
					idempresa: "empresa-1",
				} as never,
				motivoVinculo: "ean",
				motivoTexto: "EAN exato.",
				confiancaVinculo: "alta",
			},
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		const [, itens] = vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mock
			.calls[0] as [
			unknown,
			Array<{
				dadosimportacao?: {
					produtoSugerido?: { id: string };
					statusVinculo?: string;
					vinculoRevisado?: boolean;
					idproduto?: string;
				};
			}>,
		];
		expect(itens[0]?.dadosimportacao?.statusVinculo).toBe("pendente");
		expect(itens[0]?.dadosimportacao?.produtoSugerido?.id).toBe("prod-ean");
		expect(itens[0]?.dadosimportacao?.vinculoRevisado).toBe(false);
		expect(itens[0]?.dadosimportacao?.idproduto).toBeUndefined();
	});

	it("com sugestões desligadas não grava produto sugerido e deixa o item pendente", async () => {
		vi.mocked(
			sugestoesFlag.empresaUsaSugestoesVinculoProdutoImportacao,
		).mockResolvedValue(false);
		vi.mocked(vinculoProduto.resolverVinculoProdutoImportacao).mockResolvedValue(
			{
				produtoSugerido: {
					id: "prod-desc",
					nome: "Batata Mais Batata",
					codigo: 82,
				},
				motivoVinculo: "descricao",
				motivoTexto: "Nome parecido encontrado.",
				confiancaVinculo: "baixa",
			},
		);

		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(
			vinculoProduto.resolverVinculoProdutoImportacao,
		).toHaveBeenCalledWith(
			expect.objectContaining({ sugestoesHabilitadas: false }),
		);
		const [, itens] = vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mock
			.calls[0] as [
			unknown,
			Array<{
				dadosimportacao?: {
					produtoSugerido?: { id: string };
					statusVinculo?: string;
				};
			}>,
		];
		expect(itens[0]?.dadosimportacao?.produtoSugerido).toBeUndefined();
		expect(itens[0]?.dadosimportacao?.statusVinculo).toBe("pendente");
	});
});
