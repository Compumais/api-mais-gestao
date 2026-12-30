import { beforeEach, describe, expect, it, vi } from "vitest";
import { finalizarRascunhoImportacaoNfService } from "./finalizar-rascunho-importacao-nf.js";

vi.mock("@/repositories/empresa-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/local-estoque-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/repositories/produto-fornecedor-repositories.js");
vi.mock("@/service/nota-fiscal/importacao/resolver-referencias-importacao.js");
vi.mock("@/service/nota-fiscal/vincular-ou-criar-fornecedor-nf.js");
vi.mock("@/service/nota-fiscal/registrar-movimentos-estoque-nf.js");
vi.mock("@/service/nota-fiscal/arquivar-xml-nota-fiscal.js");
vi.mock("@/service/auditoria/criar-auditoria.js");
vi.mock(
	"@/service/parametrizacao-tributos/aplicar-parametrizacao-tributos-produto.js",
);
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js",
);
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-exige-lote-nota-entrada.js",
);
vi.mock(
	"@/service/configuracao-nota-entrada/empresa-usa-layout-alternativo-entrada.js",
);
vi.mock("@/service/lote/persistir-lotes-entrada-item-nf.js");
vi.mock("@/service/produto/valor-total-ibs-cbs-produto.js", async () => {
	const actual = await vi.importActual<
		typeof import("@/service/produto/valor-total-ibs-cbs-produto.js")
	>("@/service/produto/valor-total-ibs-cbs-produto.js");
	return {
		...actual,
		persistirValorTotalIbsCbsPorId: vi.fn(async () => null),
	};
});

import * as empresaRepositories from "@/repositories/empresa-repositories.js";
import * as entidadeRepositories from "@/repositories/entidade-repositories.js";
import * as localEstoqueRepositories from "@/repositories/local-estoque-repositories.js";
import * as notaFiscalRepositories from "@/repositories/nota-fiscal-repositories.js";
import * as produtosRepositories from "@/repositories/produtos-repositories.js";
import * as precoVendaFlag from "@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js";
import * as loteFlag from "@/service/configuracao-nota-entrada/empresa-exige-lote-nota-entrada.js";
import * as layoutFlag from "@/service/configuracao-nota-entrada/empresa-usa-layout-alternativo-entrada.js";
import * as persistirLotes from "@/service/lote/persistir-lotes-entrada-item-nf.js";
import * as arquivarXml from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import * as resolverReferencias from "@/service/nota-fiscal/importacao/resolver-referencias-importacao.js";
import * as movimentosEstoqueNf from "@/service/nota-fiscal/registrar-movimentos-estoque-nf.js";
import * as fornecedorService from "@/service/nota-fiscal/vincular-ou-criar-fornecedor-nf.js";
import * as parametrizacaoService from "@/service/parametrizacao-tributos/aplicar-parametrizacao-tributos-produto.js";

const parametros = {
	idusuario: "usuario-1",
	idempresa: "empresa-1",
	idRascunho: "rascunho-1",
	gerarCustos: true,
	gerarFinanceiro: false,
};

const xmlDestinatarioEmpresa = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe>
      <ide><nNF>1</nNF></ide>
      <emit><CNPJ>12345678000190</CNPJ><xNome>FORNECEDOR</xNome></emit>
      <dest><CNPJ>98765432000111</CNPJ></dest>
      <det nItem="1"><prod><xProd>ITEM</xProd></prod></det>
    </infNFe>
  </NFe>
</nfeProc>`;

describe("finalizarRascunhoImportacaoNfService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			entidadeRepositories.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(precoVendaFlag.empresaExigePrecoVendaProduto).mockResolvedValue(
			false,
		);
		vi.mocked(loteFlag.empresaExigeLoteNotaEntrada).mockResolvedValue(true);
		vi.mocked(persistirLotes.persistirLotesEntradaItemNf).mockResolvedValue([]);
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).mockResolvedValue(undefined);
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			dadosimportacao: {},
			chavenfe: null,
			cnpjemissor: null,
			totalproduto: "263.18",
			valortotalnota: "302.71",
			arquivoxmlnotaoriginal: xmlDestinatarioEmpresa,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "263.18",
				dadosimportacao: {
					descricaoFornecedor: "REFRIGERANTE",
					statusVinculo: "vinculado",
					idproduto: "produto-excluido",
					idcfop: "cfop-entrada-1",
					cfopXml: "5102",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "263.18",
					precounitarioEstoque: "263.18",
					tributacao: {},
				},
			},
		] as never);
		vi.mocked(fornecedorService.vincularOuCriarFornecedorNf).mockResolvedValue(
			null,
		);
		vi.mocked(
			fornecedorService.vincularOuCriarTransportadoraNf,
		).mockResolvedValue(null);
		vi.mocked(layoutFlag.empresaUsaLayoutAlternativoEntrada).mockResolvedValue(
			false,
		);
		vi.mocked(empresaRepositories.buscarEmpresaPorId).mockResolvedValue({
			id: parametros.idempresa,
			cnpj: "98765432000111",
		} as never);
		vi.mocked(arquivarXml.arquivarXmlNotaFiscal).mockResolvedValue(null);
		vi.mocked(
			localEstoqueRepositories.garantirLocalEstoqueEmpresa,
		).mockResolvedValue(undefined);
		vi.mocked(
			parametrizacaoService.aplicarParametrizacaoTributosProduto,
		).mockResolvedValue(undefined);
		vi.mocked(resolverReferencias.resolverCfopSaidaDeEntrada).mockResolvedValue(
			null,
		);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue(
			undefined,
		);
	});

	it("não bloqueia a finalização quando o pendente já foi cadastrado, mesmo com sugestão antiga", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.criarProduto).mockImplementation(
			async (dados) =>
				({
					id: "produto-novo",
					idempresa: dados.idempresa,
					codigo: dados.codigo,
					nome: dados.nome,
					controlalote: 0,
					tipoproduto: "00",
				}) as never,
		);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockImplementation(
			async (id) => {
				if (id !== "produto-novo") return undefined;
				return {
					id: "produto-novo",
					idempresa: parametros.idempresa,
					codigo: 15,
					nome: "BATATA MAIS BATATA 2KG",
					controlalote: 0,
					tipoproduto: "00",
				} as never;
			},
		);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10.00",
				dadosimportacao: {
					descricaoFornecedor: "BATATA MAIS BATATA 2KG",
					statusVinculo: "novo",
					codigoProduto: 15,
					idcfop: "cfop-entrada-1",
					idgrupo: "grupo-1",
					idunidademedida: "un-1",
					confiancaVinculo: "baixa",
					vinculoRevisado: false,
					produtoSugerido: {
						id: "prod-tonica",
						nome: "TONICA ANTARCTICA LATA 350ML",
						codigo: 9,
					},
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10.00",
					precounitarioEstoque: "10.00",
					fatorConversao: "1",
					tributacao: {},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
	});

	it("bloqueia a finalização quando há sugestão de baixa confiança não revisada", async () => {
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10.00",
				dadosimportacao: {
					descricaoFornecedor: "BATATA MAIS BATATA 2KG",
					statusVinculo: "pendente",
					confiancaVinculo: "baixa",
					vinculoRevisado: false,
					produtoSugerido: {
						id: "prod-tonica",
						nome: "TONICA ANTARCTICA LATA 350ML",
						codigo: 9,
					},
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10.00",
					precounitarioEstoque: "10.00",
					tributacao: {},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("pendente"),
		});
	});

	it("bloqueia a finalização sem preço de venda quando a obrigatoriedade está ligada", async () => {
		vi.mocked(precoVendaFlag.empresaExigePrecoVendaProduto).mockResolvedValue(
			true,
		);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("preço de venda"),
		});
	});

	it("permite finalizar sem preço de venda quando a obrigatoriedade está desligada", async () => {
		vi.mocked(precoVendaFlag.empresaExigePrecoVendaProduto).mockResolvedValue(
			false,
		);
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-excluido",
			idempresa: parametros.idempresa,
			nome: "Refrigerante",
		} as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
	});

	it("bloqueia a finalização de item pendente sem vínculo mesmo sem sugestão", async () => {
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10.00",
				dadosimportacao: {
					descricaoFornecedor: "BATATA MAIS BATATA 2KG",
					statusVinculo: "pendente",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10.00",
					precounitarioEstoque: "10.00",
					tributacao: {},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("pendente"),
		});
	});

	it("bloqueia a finalização quando o destinatário da nota é de outra empresa", async () => {
		vi.mocked(empresaRepositories.buscarEmpresaPorId).mockResolvedValue({
			id: parametros.idempresa,
			cnpj: "12345678000190",
		} as never);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado).toMatchObject({
			success: false,
			status: 400,
			error: expect.stringContaining("98.765.432/0001-11"),
		});
		expect(resultado).toMatchObject({
			error: expect.stringContaining("12.345.678/0001-90"),
		});
		expect(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).not.toHaveBeenCalled();
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).not.toHaveBeenCalled();
	});

	it("retorna 400 quando o vínculo aponta para produto inexistente", async () => {
		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado).toMatchObject({
			success: false,
			status: 400,
			error: expect.stringContaining("Vincule o item novamente"),
		});
		expect(produtosRepositories.atualizarProduto).not.toHaveBeenCalled();
		expect(
			fornecedorService.vincularOuCriarFornecedorNf,
		).not.toHaveBeenCalled();
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).not.toHaveBeenCalled();
	});

	it("retorna 400 quando o produto vinculado pertence a outra empresa", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-outra-empresa",
			idempresa: "empresa-2",
		} as never);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado).toMatchObject({
			success: false,
			status: 400,
			error: expect.stringContaining("não pertence à empresa"),
		});
		expect(produtosRepositories.atualizarProduto).not.toHaveBeenCalled();
	});

	function prepararFinalizacao() {
		vi.mocked(
			localEstoqueRepositories.garantirLocalEstoqueEmpresa,
		).mockResolvedValue({
			local: { id: "local-1" },
			criado: false,
		} as never);
		vi.mocked(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).mockResolvedValue({
			notaFiscal: { id: parametros.idRascunho, numero: "55" },
			itens: [],
		} as never);
		vi.mocked(
			movimentosEstoqueNf.registrarMovimentosEstoqueNf,
		).mockResolvedValue({
			movimentosCriados: 1,
			avisos: [],
		});
	}

	it("atualiza NCM, CEST e CFOP do produto vinculado e lança estoque fracionário sem somar quantidadepadrao", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-1",
			idempresa: parametros.idempresa,
			codigo: 10,
			nome: "Refrigerante",
			tipoproduto: "00",
			quantidadepadrao: 4,
			situacaotributaria: "60",
			cstpis: "01",
			cstcofins: "01",
			idcfopsaida: "cfop-saida-existente",
			controlalote: 0,
			ncm: "00000000",
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "25.00",
				dadosimportacao: {
					descricaoFornecedor: "REFRIGERANTE",
					statusVinculo: "vinculado",
					idproduto: "produto-1",
					idcfop: "cfop-entrada-1",
					cfopXml: "5102",
					quantidadeXml: "2.5",
					quantidadeEstoque: "2,5",
					precounitarioXml: "10",
					precounitarioEstoque: "10",
					fatorConversao: "1",
					ncmXml: "22021000",
					idncm: "ncm-1",
					idcest: "cest-1",
					eanXml: "7891234567895",
					idunidademedida: "un-1",
					unidadeEstoque: "UN",
					tributacao: {
						situacaotributaria: "00",
						cstpis: "50",
						cstcofins: "50",
					},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(produtosRepositories.atualizarProduto).toHaveBeenCalledWith(
			"produto-1",
			expect.objectContaining({
				ncm: "22021000",
				idncm: "ncm-1",
				idcest: "cest-1",
				idcfopentrada: "cfop-entrada-1",
				ean: "7891234567895",
				idunidademedida: "un-1",
				unidademedida: "UN",
				situacaotributariasnentrada: "00",
				cstpisentrada: "50",
				custoaquisicao: "10.00",
				precoultimacompra: "10.00",
			}),
		);
		const patch = vi.mocked(produtosRepositories.atualizarProduto).mock
			.calls[0]?.[1] as Record<string, unknown>;
		expect(patch).not.toHaveProperty("quantidadepadrao");
		expect(patch?.situacaotributaria).toBeUndefined();
		expect(patch?.idcfopsaida).toBeUndefined();
		expect(
			movimentosEstoqueNf.registrarMovimentosEstoqueNf,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				idlocalestoque: "local-1",
				sentido: "entrada",
				itens: [
					expect.objectContaining({
						idproduto: "produto-1",
						quantidade: "2.500000",
					}),
				],
			}),
		);
	});

	it("cadastra produto novo com dados fiscais da nota e entra estoque sem quantidadepadrao", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.criarProduto).mockImplementation(
			async (dados) =>
				({
					id: "produto-novo",
					idempresa: dados.idempresa,
					codigo: dados.codigo,
					nome: dados.nome,
					controlalote: 0,
					tipoproduto: "00",
				}) as never,
		);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockImplementation(
			async (id) => {
				if (id !== "produto-novo") return undefined;
				return {
					id: "produto-novo",
					idempresa: parametros.idempresa,
					codigo: 15,
					nome: "Produto novo",
					controlalote: 0,
					tipoproduto: "00",
				} as never;
			},
		);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-novo",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "15.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO NOVO",
					statusVinculo: "novo",
					codigoProduto: 15,
					idcfop: "cfop-entrada-1",
					cfopXml: "5102",
					quantidadeXml: "1.5",
					quantidadeEstoque: "1.5",
					precounitarioXml: "10",
					precounitarioEstoque: "10",
					fatorConversao: "1",
					ncmXml: "19059090",
					idncm: "ncm-2",
					idcest: "cest-2",
					eanXml: "7890000000001",
					idunidademedida: "un-1",
					unidadeEstoque: "UN",
					idgrupo: "grupo-1",
					tributacao: { situacaotributaria: "00" },
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(produtosRepositories.criarProduto).toHaveBeenCalledWith(
			expect.objectContaining({
				ncm: "19059090",
				idncm: "ncm-2",
				idcest: "cest-2",
				idcfopentrada: "cfop-entrada-1",
				ean: "7890000000001",
				idunidademedida: "un-1",
				quantidadepadrao: null,
				custoaquisicao: "10.00",
				precoultimacompra: "10.00",
			}),
		);
		expect(produtosRepositories.atualizarProduto).not.toHaveBeenCalled();
		expect(
			movimentosEstoqueNf.registrarMovimentosEstoqueNf,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				itens: [
					expect.objectContaining({
						idproduto: "produto-novo",
						quantidade: "1.500000",
					}),
				],
			}),
		);
	});

	it("inclui na observacao do produto novo o numero da nf de origem", async () => {
		prepararFinalizacao();
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			numero: "98765",
			dadosimportacao: {},
			chavenfe: null,
			cnpjemissor: null,
			totalproduto: "10.00",
			valortotalnota: "10.00",
			arquivoxmlnotaoriginal: xmlDestinatarioEmpresa,
		} as never);
		vi.mocked(produtosRepositories.criarProduto).mockResolvedValue({
			id: "produto-obs-teste",
			idempresa: parametros.idempresa,
			nome: "Produto Obs Teste",
			controlalote: 0,
			tipoproduto: "00",
		} as never);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-obs-teste",
			idempresa: parametros.idempresa,
			nome: "Produto Obs Teste",
			controlalote: 0,
			tipoproduto: "00",
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-obs",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO OBS TESTE",
					statusVinculo: "novo",
					codigoProduto: 99,
					idcfop: "cfop-entrada-1",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10",
					precounitarioEstoque: "10",
					fatorConversao: "1",
					idunidademedida: "un-1",
					idgrupo: "grupo-1",
					tributacao: { situacaotributaria: "00" },
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(produtosRepositories.criarProduto).toHaveBeenCalledWith(
			expect.objectContaining({
				observacoes: "cadastro incluido automaticamente atraves da nf n° 98765",
			}),
		);
	});

	it("usa numeronotafiscal quando numero da nota for string vazia", async () => {
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			numero: "",
			numeronotafiscal: "54321",
			dadosimportacao: {},
			chavenfe: null,
			cnpjemissor: null,
			totalproduto: "10.00",
			valortotalnota: "10.00",
			arquivoxmlnotaoriginal: xmlDestinatarioEmpresa,
		} as never);
		vi.mocked(produtosRepositories.criarProduto).mockResolvedValue({
			id: "produto-obs-teste-2",
			idempresa: parametros.idempresa,
			nome: "Produto Obs Teste 2",
			controlalote: 0,
			tipoproduto: "00",
		} as never);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-obs-teste-2",
			idempresa: parametros.idempresa,
			nome: "Produto Obs Teste 2",
			controlalote: 0,
			tipoproduto: "00",
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-obs-2",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO OBS TESTE 2",
					statusVinculo: "novo",
					codigoProduto: 999,
					idcfop: "cfop-entrada-1",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10",
					precounitarioEstoque: "10",
					fatorConversao: "1",
					idunidademedida: "un-1",
					idgrupo: "grupo-1",
					tributacao: { situacaotributaria: "00" },
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(produtosRepositories.criarProduto).toHaveBeenCalledWith(
			expect.objectContaining({
				observacoes: "cadastro incluido automaticamente atraves da nf n° 54321",
			}),
		);
	});

	it("devolve aviso quando o estoque não é lançado", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-1",
			idempresa: parametros.idempresa,
			codigo: 10,
			nome: "Refrigerante",
			tipoproduto: "00",
			situacaotributaria: "00",
			controlalote: 0,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-1",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "10",
				dadosimportacao: {
					descricaoFornecedor: "REFRIGERANTE",
					statusVinculo: "vinculado",
					idproduto: "produto-1",
					idcfop: "cfop-entrada-1",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "10",
					precounitarioEstoque: "10",
					fatorConversao: "1",
					tributacao: {},
				},
			},
		] as never);
		vi.mocked(
			movimentosEstoqueNf.registrarMovimentosEstoqueNf,
		).mockResolvedValue({
			movimentosCriados: 0,
			avisos: [
				"Entrada de estoque não registrada: a empresa não tem local de estoque ativo.",
			],
		});

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body?.avisos[0]).toMatch(/local de estoque/i);
	});

	it("permite finalizar nota com item ST usando CFOP tributado e devolve alerta em avisos", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-st",
			idempresa: parametros.idempresa,
			codigo: 20,
			nome: "Produto ST",
			tipoproduto: "00",
			situacaotributaria: "60",
			controlalote: 0,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-st",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "50.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO COM ST",
					statusVinculo: "vinculado",
					idproduto: "produto-st",
					idcfop: "cfop-1102",
					quantidadeXml: "2",
					quantidadeEstoque: "2",
					precounitarioXml: "25",
					precounitarioEstoque: "25",
					fatorConversao: "1",
					tributacao: {
						situacaotributaria: "60",
						icmsst: "12.50",
					},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body?.avisos).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/PRODUTO COM ST.*Alerta:.*CFOP tributado/i),
			]),
		);
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).toHaveBeenCalled();
	});

	it("continua bloqueando item tributado sem ST usando CFOP ST", async () => {
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-trib",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1403",
				total: "50.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO TRIBUTADO",
					statusVinculo: "vinculado",
					idproduto: "produto-trib",
					idcfop: "cfop-1403",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "50",
					precounitarioEstoque: "50",
					fatorConversao: "1",
					tributacao: {
						situacaotributaria: "00",
						icms: "9.00",
					},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado).toMatchObject({
			success: false,
			status: 400,
			error: expect.stringMatching(/não deve usar CFOP de entrada ST/i),
		});
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).not.toHaveBeenCalled();
	});

	it("grava IBS, CBS e cClassTrib do item ao finalizar o rascunho", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-ibs",
			idempresa: parametros.idempresa,
			codigo: 30,
			nome: "Produto IBS",
			tipoproduto: "00",
			situacaotributaria: "00",
			controlalote: 0,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue([
			{
				id: "item-ibs",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "100.00",
				dadosimportacao: {
					descricaoFornecedor: "PRODUTO COM IBS CBS",
					statusVinculo: "vinculado",
					idproduto: "produto-ibs",
					idcfop: "cfop-1102",
					quantidadeXml: "2",
					quantidadeEstoque: "2",
					precounitarioXml: "50",
					precounitarioEstoque: "50",
					fatorConversao: "1",
					tributacao: {
						situacaotributaria: "00",
						cstibs: "000",
						classtributariaibs: "000001",
						baseibscbs: "100.00",
						aliquotibsuf: "0.1000",
						valoribsuf: "0.10",
						aliquotibsmun: "0.0000",
						valoribsmun: "0.00",
						valoribs: "0.10",
						aliquotacbs: "0.9000",
						valorcbs: "0.90",
					},
				},
			},
		] as never);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).toHaveBeenCalledWith(
			parametros.idRascunho,
			expect.any(Object),
			expect.arrayContaining([
				expect.objectContaining({
					id: "item-ibs",
					cstibs: "000",
					classtributariaibs: "000001",
					valoribs: "0.10",
					valorcbs: "0.90",
				}),
			]),
		);
	});

	it("bloqueia a finalização quando a chave já existe em nota confirmada", async () => {
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			dadosimportacao: {},
			chavenfe: "35261212345678000190550010000001231000001234",
			numero: "123",
			numeronotafiscal: "123",
			serie: "1",
			cnpjemissor: "12345678000190",
			totalproduto: "263.18",
			valortotalnota: "302.71",
			arquivoxmlnotaoriginal: xmlDestinatarioEmpresa,
		} as never);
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

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("já está no sistema"),
			codigoErro: "NOTA_DUPLICADA",
			notaExistente: {
				id: "nota-confirmada-1",
				url: "/nota-fiscal-compra/nota-confirmada-1/editar",
			},
		});
		expect(
			notaFiscalRepositories.finalizarRascunhoNotaFiscal,
		).not.toHaveBeenCalled();
	});

	it("bloqueia a finalização quando emitente, número e série já existem confirmados", async () => {
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalRascunhoPorId,
		).mockResolvedValue({
			id: parametros.idRascunho,
			idempresa: parametros.idempresa,
			status: 99,
			dadosimportacao: {},
			chavenfe: null,
			numero: "456",
			numeronotafiscal: "456",
			serie: "2",
			cnpjemissor: "12345678000190",
			totalproduto: "263.18",
			valortotalnota: "302.71",
			arquivoxmlnotaoriginal: xmlDestinatarioEmpresa,
		} as never);
		vi.mocked(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).mockResolvedValue({
			id: "nota-confirmada-2",
			status: 1,
			chavenfe: null,
			numero: "456",
			numeronotafiscal: "456",
			serie: "2",
		} as never);

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining("já está no sistema"),
			notaExistente: {
				id: "nota-confirmada-2",
				url: "/nota-fiscal-compra/nota-confirmada-2/editar",
			},
		});
		expect(
			notaFiscalRepositories.buscarNotaFiscalEntradaDuplicada,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				excluirId: parametros.idRascunho,
				apenasConfirmadas: true,
				numero: "456",
				serie: "2",
				cnpjemissor: "12345678000190",
			}),
		);
	});

	function itemPresuntoSemLote(rastrosXml?: Array<{ numeroLote?: string }>) {
		return [
			{
				id: "item-presunto",
				idnotafiscal: parametros.idRascunho,
				contador: 1,
				cfop: "1102",
				total: "40.00",
				dadosimportacao: {
					descricaoFornecedor: "PRESUNTO FAT VACUO PT 200G PERD CX 4,0KG",
					statusVinculo: "vinculado",
					idproduto: "produto-presunto",
					idcfop: "cfop-entrada-1",
					quantidadeXml: "1",
					quantidadeEstoque: "1",
					precounitarioXml: "40.00",
					precounitarioEstoque: "40.00",
					fatorConversao: "1",
					tributacao: {},
					...(rastrosXml ? { rastrosXml } : {}),
				},
			},
		] as never;
	}

	it("confirma produto que controla lote sem nLote no XML quando o lote foi informado no item", async () => {
		prepararFinalizacao();
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-presunto",
			idempresa: parametros.idempresa,
			codigo: 88,
			nome: "PRESUNTO FAT VACUO PT 200G PERD CX 4,0KG",
			tipoproduto: "00",
			controlalote: 1,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue(
			itemPresuntoSemLote([
				{
					numeroLote: "L2026-01",
					quantidadeLote: "1",
					dataValidade: "2026-12-31",
				},
			]),
		);
		vi.mocked(persistirLotes.persistirLotesEntradaItemNf).mockResolvedValue([
			{
				idlote: "lote-1",
				numero: "L2026-01",
				quantidade: "1",
				datafabricacao: null,
				datavalidade: "2026-12-31",
				codigoagregacao: null,
			},
		]);

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(persistirLotes.persistirLotesEntradaItemNf).toHaveBeenCalledWith(
			expect.objectContaining({
				idproduto: "produto-presunto",
				controlaLote: true,
				rastros: [
					expect.objectContaining({
						numeroLote: "L2026-01",
					}),
				],
			}),
		);
	});

	it("confirma produto que controla lote sem lote quando a exigência está desligada", async () => {
		prepararFinalizacao();
		vi.mocked(loteFlag.empresaExigeLoteNotaEntrada).mockResolvedValue(false);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-presunto",
			idempresa: parametros.idempresa,
			codigo: 88,
			nome: "PRESUNTO FAT VACUO PT 200G PERD CX 4,0KG",
			tipoproduto: "00",
			controlalote: 1,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue(itemPresuntoSemLote());

		const resultado = await finalizarRascunhoImportacaoNfService({
			...parametros,
			gerarCustos: false,
		});

		expect(resultado.success).toBe(true);
		expect(
			movimentosEstoqueNf.registrarMovimentosEstoqueNf,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				permitirSemLote: true,
			}),
		);
	});

	it("bloqueia produto que controla lote sem nLote e aponta onde informar o lote", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "produto-presunto",
			idempresa: parametros.idempresa,
			codigo: 88,
			nome: "PRESUNTO FAT VACUO PT 200G PERD CX 4,0KG",
			tipoproduto: "00",
			controlalote: 1,
		} as never);
		vi.mocked(
			notaFiscalRepositories.listarItensPorNotaFiscal,
		).mockResolvedValue(itemPresuntoSemLote());

		const resultado = await finalizarRascunhoImportacaoNfService(parametros);

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(400);
		expect(resultado).toMatchObject({
			error: expect.stringContaining(
				'Produto "PRESUNTO FAT VACUO PT 200G PERD CX 4,0KG" controla lote e o XML não informou rastro (nLote).',
			),
		});
		expect(resultado).toMatchObject({
			error: expect.stringContaining("Informe o número do lote no item da nota"),
		});
		expect(resultado).toMatchObject({
			error: expect.stringContaining(
				"Configurações → Configurações de nota de entrada",
			),
		});
	});
});
