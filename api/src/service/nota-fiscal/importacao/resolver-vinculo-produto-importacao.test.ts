import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolverVinculoProdutoImportacao } from "./resolver-vinculo-produto-importacao.js";

vi.mock("@/repositories/produto-fornecedor-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");

import * as produtoFornecedorRepo from "@/repositories/produto-fornecedor-repositories.js";
import * as produtosRepo from "@/repositories/produtos-repositories.js";

const produtoVinculo = {
	id: "prod-vinculo",
	idempresa: "empresa-1",
	nome: "Batata palito 2kg",
	codigo: 82,
	ean: "7891000100103",
	ncm: "20041000",
};

const produtoEan = {
	id: "prod-ean",
	idempresa: "empresa-1",
	nome: "Batata Mais Batata 2kg",
	codigo: 82,
	ean: "7891000100103",
	ncm: "20041000",
};

const produtoCodigoErrado = {
	id: "prod-tonica",
	idempresa: "empresa-1",
	nome: "TONICA ANTARCTICA LATA 350ML",
	codigo: 9,
	ean: "7891991000826",
	ncm: "22021000",
};

const produtoDescricao = {
	id: "prod-desc",
	idempresa: "empresa-1",
	nome: "Batata Mais Batata",
	codigo: 82,
	ncm: "20041000",
};

describe("resolverVinculoProdutoImportacao", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			produtoFornecedorRepo.buscarProdutoFornecedorPorCodigo,
		).mockResolvedValue(undefined);
		vi.mocked(produtosRepo.buscarProdutoPorId).mockResolvedValue(undefined);
		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([]);
		vi.mocked(produtosRepo.listarProdutosPorCodigo).mockResolvedValue([]);
		vi.mocked(produtosRepo.listarProdutosPorSimilaridadeNome).mockResolvedValue(
			[],
		);
	});

	it("prioriza o de-para memorizado do fornecedor", async () => {
		vi.mocked(
			produtoFornecedorRepo.buscarProdutoFornecedorPorCodigo,
		).mockResolvedValue({
			idproduto: produtoVinculo.id,
		} as never);
		vi.mocked(produtosRepo.buscarProdutoPorId).mockResolvedValue(
			produtoVinculo as never,
		);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			idfornecedor: "forn-1",
			codigoFornecedor: "9",
			ean: "7891000100103",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
		});

		expect(resultado.produto?.id).toBe("prod-vinculo");
		expect(resultado.motivoVinculo).toBe("vinculo-fornecedor");
		expect(resultado.confiancaVinculo).toBe("alta");
		expect(produtosRepo.listarProdutosPorEan).not.toHaveBeenCalled();
	});

	it("vincula pelo EAN exato quando o nome é coerente", async () => {
		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([
			produtoEan,
		] as never);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			ean: "7891000100103",
			codigoFornecedor: "9",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
		});

		expect(resultado.produto?.id).toBe("prod-ean");
		expect(resultado.motivoVinculo).toBe("ean");
		expect(produtosRepo.listarProdutosPorCodigo).not.toHaveBeenCalled();
	});

	it("vincula DUN-14 equivalente ao EAN-13 quando coerente", async () => {
		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([
			produtoEan,
		] as never);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			ean: "07891000100103",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
		});

		expect(resultado.produto?.id).toBe("prod-ean");
		expect(resultado.motivoVinculo).toBe("ean");
		expect(produtosRepo.listarProdutosPorEan).toHaveBeenCalledWith(
			"empresa-1",
			expect.arrayContaining(["07891000100103", "7891000100103"]),
		);
	});

	it("não vincula automático só porque cProd é igual ao código interno", async () => {
		vi.mocked(produtosRepo.listarProdutosPorCodigo).mockResolvedValue([
			produtoCodigoErrado,
		] as never);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			codigoFornecedor: "9",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
		});

		expect(resultado.produto).toBeUndefined();
		expect(resultado.produtoSugerido?.id).toBe("prod-tonica");
		expect(resultado.motivoVinculo).toBe("codigo");
		expect(resultado.confiancaVinculo).toBe("baixa");
	});

	it("não vincula sozinho por similaridade de nome e deixa como sugestão", async () => {
		vi.mocked(produtosRepo.listarProdutosPorSimilaridadeNome).mockResolvedValue([
			produtoDescricao,
		] as never);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
			unidade: "KG",
		});

		expect(resultado.produto).toBeUndefined();
		expect(resultado.produtoSugerido?.id).toBe("prod-desc");
		expect(resultado.motivoVinculo).toBe("descricao");
		expect(resultado.confiancaVinculo).toBe("baixa");
	});

	it("não vincula automaticamente quando o EAN é ambíguo", async () => {
		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([
			produtoEan,
			{ ...produtoEan, id: "prod-ean-2", nome: "Outro EAN" },
		] as never);

		const resultado = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			ean: "7891000100103",
			descricao: "BATATA MAIS BATATA 2KG",
		});

		expect(resultado.produto).toBeUndefined();
		expect(resultado.motivoVinculo).toBe("ambiguo");
		expect(resultado.produtoSugerido?.id).toBe("prod-ean");
	});

	it("com sugestões desligadas mantém de-para e EAN certos e não sugere o restante", async () => {
		vi.mocked(
			produtoFornecedorRepo.buscarProdutoFornecedorPorCodigo,
		).mockResolvedValue({
			idproduto: produtoVinculo.id,
		} as never);
		vi.mocked(produtosRepo.buscarProdutoPorId).mockResolvedValue(
			produtoVinculo as never,
		);

		const dePara = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			idfornecedor: "forn-1",
			codigoFornecedor: "9",
			ean: "7891000100103",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
			sugestoesHabilitadas: false,
		});

		expect(dePara.produto?.id).toBe("prod-vinculo");
		expect(dePara.motivoVinculo).toBe("vinculo-fornecedor");
		expect(dePara.produtoSugerido).toBeUndefined();

		vi.mocked(
			produtoFornecedorRepo.buscarProdutoFornecedorPorCodigo,
		).mockResolvedValue(undefined);
		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([
			produtoEan,
		] as never);

		const ean = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			ean: "7891000100103",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
			sugestoesHabilitadas: false,
		});

		expect(ean.produto?.id).toBe("prod-ean");
		expect(ean.motivoVinculo).toBe("ean");
		expect(ean.produtoSugerido).toBeUndefined();

		vi.mocked(produtosRepo.listarProdutosPorEan).mockResolvedValue([]);
		vi.mocked(produtosRepo.listarProdutosPorCodigo).mockResolvedValue([
			produtoCodigoErrado,
		] as never);
		vi.mocked(produtosRepo.listarProdutosPorSimilaridadeNome).mockResolvedValue([
			produtoDescricao,
		] as never);

		const semSugestao = await resolverVinculoProdutoImportacao({
			idempresa: "empresa-1",
			codigoFornecedor: "9",
			descricao: "BATATA MAIS BATATA 2KG",
			ncm: "20041000",
			unidade: "KG",
			sugestoesHabilitadas: false,
		});

		expect(semSugestao.produto).toBeUndefined();
		expect(semSugestao.produtoSugerido).toBeUndefined();
		expect(semSugestao.motivoVinculo).toBeUndefined();
		expect(produtosRepo.listarProdutosPorCodigo).not.toHaveBeenCalled();
		expect(
			produtosRepo.listarProdutosPorSimilaridadeNome,
		).not.toHaveBeenCalled();
	});
});
