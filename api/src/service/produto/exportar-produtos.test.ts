import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import type { ProdutoParaExportacao } from "@/repositories/produtos-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import {
	CABECALHO_TEMPLATE_PRODUTOS,
	validarArquivoImportacaoProdutos,
} from "@/util/produtos-importacao.js";
import { exportarProdutosService } from "./exportar-produtos.js";

vi.mock("@/repositories/produtos-repositories", async (importOriginal) => {
	const original =
		await importOriginal<
			typeof import("@/repositories/produtos-repositories.js")
		>();
	return {
		...original,
		listarTodosProdutosParaExportacao: vi.fn(),
	};
});

vi.mock("@/repositories/entidade-repositories");

const produtoFiscal = {
	id: "produto-1",
	idempresa: "empresa-1",
	codigo: 7,
	ean: "00123456789012",
	nome: "=2+2",
	descricao: "Produto fiscal",
	tipo: "P",
	datacadastro: "2026-09-03T10:00:00.000Z",
	ncm: "01012100",
	preco: "9.90",
	custoaquisicao: "5.50",
	unidademedida: "UN",
	tipoproduto: "04",
	percentualmva: "40.00",
	quantidadepadrao: 10,
	aliquotapis: "1.6500",
	grupo: "BEBIDAS",
	ncmExportacao: null,
	cestExportacao: "0100203",
	cfopEntradaExportacao: "1102",
	cfopSaidaExportacao: "5102",
	cfopNfceExportacao: "5102",
	inativo: 1,
} as ProdutoParaExportacao;

describe("exportarProdutosService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("nega acesso quando o usuário não pertence à empresa", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(false);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "csv",
		});

		expect(resultado.success).toBe(false);
		if (!resultado.success) {
			expect(resultado.status).toBe(403);
		}
		expect(
			produtosRepository.listarTodosProdutosParaExportacao,
		).not.toHaveBeenCalled();
	});

	it("gera CSV com o mesmo cabeçalho do modelo de importação", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([produtoFiscal]);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "csv",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success && resultado.body) {
			const csv = resultado.body.content.toString("utf-8");
			expect(csv.startsWith("\uFEFF")).toBe(true);
			expect(csv.split(/\r?\n/)[0]?.replace("\uFEFF", "")).toBe(
				CABECALHO_TEMPLATE_PRODUTOS.join(";"),
			);
			expect(csv).toContain(";BEBIDAS;UN;9,90;5,50;");
			expect(csv).toContain(";1102;04;");
			expect(csv).toContain("1,6500");
			expect(csv).toContain(";inativo;");
			expect(csv).toContain("'=2+2");
			expect(csv).toContain(";0100203;");
			expect(resultado.body.filename).toBe("produtos-para-importacao.csv");

			const validacaoReimportacao = await validarArquivoImportacaoProdutos(
				"csv",
				csv,
			);
			expect(validacaoReimportacao.errosGerais).toEqual([]);
			expect(validacaoReimportacao.totalProdutos).toBe(1);
			expect(validacaoReimportacao.produtos[0]?.inativo).toBe(1);
		}
	});

	it("gera XLSX com colunas e ordem idênticas ao modelo de importação", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([produtoFiscal]);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "xlsx",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success && resultado.body) {
			const workbook = new ExcelJS.Workbook();
			await workbook.xlsx.load(
				resultado.body.content as unknown as ArrayBuffer,
			);
			const planilha = workbook.getWorksheet("Produtos");
			expect(planilha).toBeDefined();

			const cabecalhos = (
				planilha?.getRow(1).values as ExcelJS.CellValue[]
			).slice(1);
			expect(cabecalhos).toEqual(CABECALHO_TEMPLATE_PRODUTOS);
			const colunaCfopNfce = cabecalhos.indexOf("CFOP ECF/NFC-e") + 1;
			const colunaStatus = cabecalhos.indexOf("Status") + 1;
			expect(planilha?.getRow(2).getCell(colunaCfopNfce).value).toBe("5102");
			expect(planilha?.getRow(2).getCell(colunaStatus).value).toBe("inativo");
			expect(planilha?.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
			expect(resultado.body.filename).toBe("produtos-para-importacao.xlsx");
		}
	});

	it("exporta o CEST do cadastro (idcest) e ignora o inteiro legado defasado", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([
			{
				...produtoFiscal,
				codigo: 21,
				nome: "Produto 21",
				cest: 302100,
				cestExportacao: "0302300",
			} as ProdutoParaExportacao,
			{
				...produtoFiscal,
				id: "produto-75",
				codigo: 75,
				nome: "Produto 75",
				cest: null,
				cestExportacao: "0302300",
			} as ProdutoParaExportacao,
			{
				...produtoFiscal,
				id: "produto-80",
				codigo: 80,
				nome: "Produto 80",
				cest: 0,
				cestExportacao: "0302100",
			} as ProdutoParaExportacao,
			{
				...produtoFiscal,
				id: "produto-65",
				codigo: 65,
				nome: "Produto 65",
				cest: null,
				cestExportacao: "0100203",
			} as ProdutoParaExportacao,
		]);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "csv",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success && resultado.body) {
			const csv = resultado.body.content.toString("utf-8");
			const linhas = csv.split(/\r?\n/).filter(Boolean);
			expect(linhas[1]).toContain(";0302300;");
			expect(linhas[1]).not.toContain(";0302100;");
			expect(linhas[1]).not.toContain(";302100;");
			expect(linhas[2]).toContain(";0302300;");
			expect(linhas[3]).toContain(";0302100;");
			expect(linhas[4]).toContain(";0100203;");
		}
	});

	it("exporta CEST legado com 7 dígitos quando não há idcest", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([
			{
				...produtoFiscal,
				codigo: 21,
				cest: 302100,
				cestExportacao: null,
			} as ProdutoParaExportacao,
		]);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "csv",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success && resultado.body) {
			const csv = resultado.body.content.toString("utf-8");
			expect(csv).toContain(";0302100;");
			expect(csv).not.toContain(";302100;");
		}
	});
});

describe("exportarProdutosService filtros e serviços", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("encaminha busca e filtros da listagem para o repositório", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([]);

		await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "csv",
			tipo: "P",
			q: "coca",
			nome: "Refri",
		});

		expect(
			produtosRepository.listarTodosProdutosParaExportacao,
		).toHaveBeenCalledWith({
			idempresa: "empresa-1",
			tipo: "P",
			q: "coca",
			nome: "Refri",
		});
	});

	it("gera CSV de serviços com colunas da listagem", async () => {
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			produtosRepository.listarTodosProdutosParaExportacao,
		).mockResolvedValue([
			{
				...produtoFiscal,
				tipo: "S",
				nome: "=CMD",
				inativo: 0,
				codigolistalc11603: "1.01",
				codigonbs: "123",
			} as ProdutoParaExportacao,
		]);

		const resultado = await exportarProdutosService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			formato: "xlsx",
			tipo: "S",
		});

		expect(resultado.success).toBe(true);
		if (resultado.success && resultado.body) {
			const csv = resultado.body.content.toString("utf-8");
			expect(csv.startsWith("\uFEFF")).toBe(true);
			expect(csv).toContain("Código");
			expect(csv).toContain("LC 116");
			expect(csv).toContain("Ativo");
			expect(csv).toContain("'=CMD");
			expect(resultado.body.filename).toBe("servicos.csv");
			expect(resultado.body.contentType).toBe("text/csv; charset=utf-8");
		}
	});
});
