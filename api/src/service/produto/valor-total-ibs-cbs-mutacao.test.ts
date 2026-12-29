import { beforeEach, describe, expect, it, vi } from "vitest";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as historicoRepository from "@/repositories/produto-historico-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import * as auditoriaService from "@/service/auditoria/criar-auditoria.js";
import * as unidadeService from "@/service/unidade-medida/validar-unidade-medida-empresa.js";
import * as valorTotal from "@/service/produto/valor-total-ibs-cbs-produto.js";
import { atualizarProdutoService } from "./atualizar-produto.js";
import { criarProdutoService } from "./criar-produto.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/produto-historico-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/service/auditoria/criar-auditoria.js");
vi.mock("@/service/unidade-medida/validar-unidade-medida-empresa.js");
vi.mock("@/util/validar-ncm-catalogo.js", () => ({
	validarNcmCatalogoVigente: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/service/fiscal/validar-produto-calculadora-rtc.js", () => ({
	validarProdutoNaCalculadoraRtc: vi.fn().mockResolvedValue(null),
}));
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js",
	() => ({
		empresaExigePrecoVendaProduto: vi.fn().mockResolvedValue(true),
	}),
);
vi.mock("@/service/produto/valor-total-ibs-cbs-produto.js", async () => {
	const actual = await vi.importActual<
		typeof import("@/service/produto/valor-total-ibs-cbs-produto.js")
	>("@/service/produto/valor-total-ibs-cbs-produto.js");
	return {
		...actual,
		persistirValorTotalIbsCbsProduto: vi.fn(async (produto) => ({
			...produto,
			valortotalibscbs: "111.00",
		})),
	};
});

const produto = {
	id: "produto-1",
	idempresa: "empresa-1",
	idunidademedida: "unidade-1",
	nome: "Produto",
	descricao: "Produto",
	preco: "100.00",
} as never;

describe("recálculo do valor total com IBS/CBS nas mutações", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(unidadeService.validarUnidadeMedidaParaEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(auditoriaService.criarAuditoriaService).mockResolvedValue({
			success: true,
			status: 201,
			body: {} as never,
		});
	});

	it("recalcula ao criar produto", async () => {
		vi.mocked(historicoRepository.criarProdutoComHistorico).mockResolvedValue(
			produto,
		);

		const resultado = await criarProdutoService({
			dadosProduto: produto,
			idusuario: "usuario-1",
		});

		expect(resultado.success).toBe(true);
		expect(valorTotal.persistirValorTotalIbsCbsProduto).toHaveBeenCalled();
		expect(resultado.body).toEqual(
			expect.objectContaining({ valortotalibscbs: "111.00" }),
		);
	});

	it("recalcula ao alterar o preço", async () => {
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue(produto);
		vi.mocked(
			historicoRepository.atualizarProdutoComHistorico,
		).mockResolvedValue({ ...produto, preco: "120.00" });

		const resultado = await atualizarProdutoService({
			produtoId: "produto-1",
			idusuario: "usuario-1",
			dados: { preco: "120.00" },
		});

		expect(resultado.success).toBe(true);
		expect(valorTotal.persistirValorTotalIbsCbsProduto).toHaveBeenCalled();
	});

	it("recalcula ao alterar a tributação IBS/CBS", async () => {
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue(produto);
		vi.mocked(
			historicoRepository.atualizarProdutoComHistorico,
		).mockResolvedValue({ ...produto, cstibs: "000" });

		const resultado = await atualizarProdutoService({
			produtoId: "produto-1",
			idusuario: "usuario-1",
			dados: { cstibs: "000", classtributariaibs: "000001" },
		});

		expect(resultado.success).toBe(true);
		expect(valorTotal.persistirValorTotalIbsCbsProduto).toHaveBeenCalled();
	});

	it("não recalcula quando só o nome muda", async () => {
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue(produto);
		vi.mocked(
			historicoRepository.atualizarProdutoComHistorico,
		).mockResolvedValue({ ...produto, nome: "Novo nome" });

		const resultado = await atualizarProdutoService({
			produtoId: "produto-1",
			idusuario: "usuario-1",
			dados: { nome: "Novo nome" },
		});

		expect(resultado.success).toBe(true);
		expect(valorTotal.persistirValorTotalIbsCbsProduto).not.toHaveBeenCalled();
	});
});
