import { beforeEach, describe, expect, it, vi } from "vitest";
import * as empresaFiscalRepositories from "@/repositories/empresa-fiscal-repositories.js";
import * as entidadeRepositories from "@/repositories/entidade-repositories.js";
import * as produtosRepositories from "@/repositories/produtos-repositories.js";
import * as taxaufRepositories from "@/repositories/taxauf-repositories.js";
import {
	aplicarTributacaoItensEmissaoNfe,
	calcularTributosItensEmissaoNfeService,
} from "./calcular-tributos-itens-emissao-nfe.js";

vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cest-repositories.js");
vi.mock("@/repositories/taxauf-repositories.js");
vi.mock("@/repositories/empresa-fiscal-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");

describe("aplicarTributacaoItensEmissaoNfe — integração com taxauf", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("encaminha contexto UF para enriquecerItensEmissaoComProduto e calcula totais com redução de BC e desconto global", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-002",
			aliquotaicmsinterna: "18.00",
			cstpis: "01",
			cstcofins: "01",
			aliquotapis: "1.65",
			aliquotacofins: "7.60",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-002",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Reduzido 58,82%",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sc: "17.0000",
			uf_rs: "12.0000",
			pordif: "0.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const resultado = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Reduzido",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			totais: { desconto: 10 },
			contexto: {
				ufEmitente: "SC",
				ufDestinatario: "RS",
				idDest: 2,
			},
		});

		expect(resultado.pendencias).toEqual([]);
		expect(resultado.itens[0]?.aliquotaIcms).toBe(12);
		expect(resultado.itens[0]?.percentualReducaoBcIcms).toBe(58.82);
		// Líquido após desconto global = 90.00; 90 * 41.18% = 37.06
		expect(resultado.itens[0]?.baseIcms).toBe(37.06);
		expect(resultado.totaisFiscais.baseIcms).toBe(37.06);
		// 37.06 * 12% = 4.4472 -> 4.45
		expect(resultado.totaisFiscais.valorIcms).toBe(4.45);
	});

	it("mantém compatibilidade quando contexto é omitido", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			aliquotaicmsinterna: "18.00",
			cstpis: "01",
			cstcofins: "01",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const resultado = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Padrão",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 2,
					valorUnitario: 50,
					cst: "00",
				},
			],
		});

		expect(resultado.pendencias).toEqual([]);
		expect(resultado.itens[0]?.aliquotaIcms).toBe(18);
		expect(resultado.totaisFiscais.baseIcms).toBe(100);
		expect(resultado.totaisFiscais.valorIcms).toBe(18);
	});

	it("não sobrescreve baseIcms explícita do chamador mesmo com desconto global", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-002",
			cstpis: "01",
			cstcofins: "01",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-002",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Reduzido",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sp: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const resultado = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Manual",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
					baseIcms: 50,
				},
			],
			totais: { desconto: 10 },
			contexto: {
				ufEmitente: "MG",
				ufDestinatario: "SP",
				idDest: 2,
			},
		});

		expect(resultado.itens[0]?.baseIcms).toBe(50);
		expect(resultado.itens[0]?.aliquotaIcms).toBe(12);
		expect(resultado.totaisFiscais.baseIcms).toBe(50);
		expect(resultado.totaisFiscais.valorIcms).toBe(6);
	});

	it("calcularTributosItensEmissaoNfeService usa uf da empresa como ufEmitente padrão", async () => {
		vi.mocked(
			entidadeRepositories.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(
			empresaFiscalRepositories.buscarEmpresaFiscalPorEmpresa,
		).mockResolvedValue({
			idempresa: "emp-1",
			crt: 3,
			uf: "MG",
		} as Awaited<
			ReturnType<typeof empresaFiscalRepositories.buscarEmpresaFiscalPorEmpresa>
		>);
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-1",
			cstpis: "01",
			cstcofins: "01",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);
		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-1",
			idempresa: "emp-1",
			codigo: "T18",
			descricao: "Tributado",
			baseicms: "100.0000",
			baseicmsfe: "100.0000",
			uf_mg: "18.0000",
			uf_sp: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const resposta = await calcularTributosItensEmissaoNfeService({
			idusuario: "user-1",
			idempresa: "emp-1",
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
				},
			],
			contexto: {
				ufDestinatario: "SP",
				idDest: 2,
			},
		});

		expect(resposta.status).toBe(200);
		expect(resposta.success).toBe(true);
		if (resposta.success) {
			expect(resposta.body?.itens[0]?.aliquotaIcms).toBe(12);
		}
	});

	it("recalcula baseIcms reduzida via taxauf considerando frete, seguro, outrasDespesas e desconto nos totais", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-002",
			aliquotaicmsinterna: "18.00",
			cstpis: "01",
			cstcofins: "01",
			aliquotapis: "1.65",
			aliquotacofins: "7.60",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-002",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Reduzido 58,82%",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sc: "17.0000",
			uf_rs: "12.0000",
			pordif: "0.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const comFrete = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Reduzido com Frete",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			totais: { frete: 20 },
			contexto: {
				ufEmitente: "SC",
				ufDestinatario: "RS",
				idDest: 2,
			},
		});

		expect(comFrete.itens[0]?.pRedBC).toBe(58.82);
		expect(comFrete.itens[0]?.percentualReducaoBcIcms).toBe(58.82);
		// Base comercial líquida = 100 + 20 = 120; 120 * 41.18% = 49.416 -> 49.42
		expect(comFrete.itens[0]?.baseIcms).toBe(49.42);
		expect(comFrete.totaisFiscais.baseIcms).toBe(49.42);
		// 49.42 * 12% = 5.9304 -> 5.93
		expect(comFrete.totaisFiscais.valorIcms).toBe(5.93);

		const comDescontoEFrete = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Reduzido com Desconto e Frete",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			totais: { desconto: 10, frete: 20 },
			contexto: {
				ufEmitente: "SC",
				ufDestinatario: "RS",
				idDest: 2,
			},
		});

		// Base comercial líquida = 100 - 10 + 20 = 110; 110 * 41.18% = 45.298 -> 45.30
		expect(comDescontoEFrete.itens[0]?.baseIcms).toBe(45.3);
		expect(comDescontoEFrete.totaisFiscais.baseIcms).toBe(45.3);
		// 45.30 * 12% = 5.436 -> 5.44
		expect(comDescontoEFrete.totaisFiscais.valorIcms).toBe(5.44);

		const comSeguroEOutras = await aplicarTributacaoItensEmissaoNfe({
			crt: 3,
			itens: [
				{
					idproduto: "prod-1",
					descricao: "Produto Reduzido com Seguro e Outras",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			totais: { seguro: 10, outrasDespesas: 10 },
			contexto: {
				ufEmitente: "SC",
				ufDestinatario: "RS",
				idDest: 2,
			},
		});

		expect(comSeguroEOutras.itens[0]?.baseIcms).toBe(49.42);
		expect(comSeguroEOutras.totaisFiscais.baseIcms).toBe(49.42);
		expect(comSeguroEOutras.totaisFiscais.valorIcms).toBe(5.93);
	});
});
