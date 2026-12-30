import { beforeEach, describe, expect, it, vi } from "vitest";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as historicoRepository from "@/repositories/produto-historico-repositories.js";
import * as auditoriaService from "@/service/auditoria/criar-auditoria.js";
import * as precoVendaFlag from "@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js";
import * as unidadeService from "@/service/unidade-medida/validar-unidade-medida-empresa.js";
import { criarProdutoService } from "./criar-produto.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/produto-historico-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/local-estoque-repositories.js");
vi.mock("@/service/auditoria/criar-auditoria.js");
vi.mock("@/service/unidade-medida/validar-unidade-medida-empresa.js");
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js",
);
vi.mock("@/util/validar-ncm-catalogo.js", () => ({
	validarNcmCatalogoVigente: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/service/fiscal/validar-produto-calculadora-rtc.js", () => ({
	validarProdutoNaCalculadoraRtc: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/service/produto/valor-total-ibs-cbs-produto.js", async () => {
	const actual = await vi.importActual<
		typeof import("@/service/produto/valor-total-ibs-cbs-produto.js")
	>("@/service/produto/valor-total-ibs-cbs-produto.js");
	return {
		...actual,
		persistirValorTotalIbsCbsProduto: vi.fn(async (produto) => produto),
	};
});

const produtoSemPreco = {
	id: "produto-1",
	idempresa: "empresa-1",
	idunidademedida: "unidade-1",
	nome: "Produto",
	descricao: "Produto",
	preco: null,
} as never;

describe("obrigatoriedade de preço de venda no cadastro", () => {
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
		vi.mocked(historicoRepository.criarProdutoComHistorico).mockResolvedValue(
			produtoSemPreco,
		);
	});

	it("recusa cadastro sem preço quando a obrigatoriedade está ligada", async () => {
		vi.mocked(precoVendaFlag.empresaExigePrecoVendaProduto).mockResolvedValue(
			true,
		);

		const resultado = await criarProdutoService({
			dadosProduto: produtoSemPreco,
			idusuario: "usuario-1",
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("Preço é obrigatório"),
		});
		expect(historicoRepository.criarProdutoComHistorico).not.toHaveBeenCalled();
	});

	it("cadastra produto sem preço quando a obrigatoriedade está desligada", async () => {
		vi.mocked(precoVendaFlag.empresaExigePrecoVendaProduto).mockResolvedValue(
			false,
		);

		const resultado = await criarProdutoService({
			dadosProduto: produtoSemPreco,
			idusuario: "usuario-1",
		});

		expect(resultado.success).toBe(true);
		expect(historicoRepository.criarProdutoComHistorico).toHaveBeenCalled();
	});
});
