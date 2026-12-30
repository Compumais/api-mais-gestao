import { beforeEach, describe, expect, it, vi } from "vitest";
import * as cestRepositories from "@/repositories/cest-repositories.js";
import * as cfopRepositories from "@/repositories/cfop-repositories.js";
import * as produtosRepositories from "@/repositories/produtos-repositories.js";
import * as taxaufRepositories from "@/repositories/taxauf-repositories.js";
import { enriquecerItensEmissaoComProduto } from "./enriquecer-itens-emissao-produto.js";

vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cest-repositories.js");
vi.mock("@/repositories/taxauf-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");

describe("enriquecerItensEmissaoComProduto", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("preenche cest a partir de idcest do produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			codigo: 10,
			idcest: "cest-1",
			cest: 0,
			ean: "17898380412250",
			eantributavel: null,
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(cestRepositories.buscarCestPorId).mockResolvedValue({
			id: "cest-1",
			codigo: "1703200",
		} as Awaited<ReturnType<typeof cestRepositories.buscarCestPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto ST",
				ncm: "22021000",
				cest: "0000000",
				cfop: "5405",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
				cst: "10",
			},
		]);

		expect(itens[0]?.cest).toBe("1703200");
		expect(itens[0]?.ean).toBe("17898380412250");
		expect(itens[0]?.codigoProduto).toBe("10");
	});

	it("não sobrescreve cest já informado no item", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idcest: "cest-1",
			cest: null,
			ean: null,
			eantributavel: null,
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto ST",
				ncm: "22021000",
				cest: "2805900",
				cfop: "5405",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
				cst: "10",
			},
		]);

		expect(itens[0]?.cest).toBe("2805900");
		expect(cestRepositories.buscarCestPorId).not.toHaveBeenCalled();
	});

	it("preenche CST e alíquota PIS/COFINS do produto quando o item não tem", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			codigo: 10,
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			cstpis: "1.00",
			cstcofins: "1.00",
			aliquotapis: "1.65",
			aliquotacofins: "7.60",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto importado",
				ncm: "22021000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
			},
		]);

		expect(itens[0]?.cstPis).toBe("01");
		expect(itens[0]?.cstCofins).toBe("01");
		expect(itens[0]?.aliquotaPis).toBe(1.65);
		expect(itens[0]?.aliquotaCofins).toBe(7.6);
	});

	it("preenche CSOSN 202 e alíquotas de ST do produto quando o item não tem", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			codigo: 10,
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			situacaotributariasn: "202",
			percentualmva: "40.00",
			ultimaaliquotaicmsst: "18.00",
			ultimaaliquotafcpst: "2.00",
			aliquotaicmsinterna: "18.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto ST",
				ncm: "22021000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
			},
		]);

		expect(itens[0]?.csosn).toBe("202");
		expect(itens[0]?.cst).toBeUndefined();
		expect(itens[0]?.percentualMvaSt).toBe(40);
		expect(itens[0]?.aliquotaIcmsSt).toBe(18);
		expect(itens[0]?.aliquotaFcpSt).toBe(2);
		expect(itens[0]?.aliquotaIcms).toBe(18);
		expect(itens[0]?.aliquotaIcmsProprioSt).toBe(18);
	});

	it("não apaga CST do item ao injetar CSOSN do produto (CRT 3 / lucro real)", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			situacaotributariasn: "102",
			aliquotaicmsinterna: "18.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto tributado",
				ncm: "22021000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 100,
				cst: "00",
				baseIcms: 100,
				aliquotaIcms: 18,
			},
		]);

		expect(itens[0]?.cst).toBe("00");
		expect(itens[0]?.csosn).toBe("102");
		expect(itens[0]?.baseIcms).toBe(100);
		expect(itens[0]?.aliquotaIcms).toBe(18);
	});

	it("não inventa CSOSN 102 nem MVA quando o cadastro está vazio", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			situacaotributariasn: null,
			percentualmva: null,
			ultimaaliquotaicmsst: null,
			ultimaaliquotafcpst: null,
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto sem ST",
				ncm: "22021000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
			},
		]);

		expect(itens[0]?.csosn).toBeUndefined();
		expect(itens[0]?.percentualMvaSt).toBeUndefined();
		expect(itens[0]?.aliquotaIcmsSt).toBeUndefined();
	});

	it("não sobrescreve CSOSN já informado no item", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			situacaotributariasn: "202",
			percentualmva: "40.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto ST",
				ncm: "22021000",
				cfop: "5401",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
				csosn: "102",
			},
		]);

		expect(itens[0]?.csosn).toBe("102");
		expect(itens[0]?.percentualMvaSt).toBe(40);
	});

	it("copia CST/classificação/alíquotas IBS/CBS do produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			codigo: 10,
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-1",
				descricao: "Produto reforma",
				ncm: "22021000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
			},
		]);

		expect(itens[0]?.ibsCbs).toEqual({
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbs: 0.1,
			aliquotaCbs: 0.9,
		});
		expect(itens[0]?.ibsCbs?.gRed).toBeUndefined();
	});

	it("CST 200/200047 monta gRed 40% pelo catálogo mesmo com redução vazia no produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-ref",
			idempresa: "emp-1",
			codigo: 10,
			idcest: null,
			cest: null,
			ean: null,
			eantributavel: null,
			cstibs: "200",
			classtributariaibs: "200047",
			aliquotaiibs: "0.0600",
			aliquotacbs: "0.5400",
			percentualreducaoibs: null,
			percentualreducaocbs: null,
			percentualreducaoibsuf: null,
			percentualreducaoibsmun: null,
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-ref",
				descricao: "REFEIÇÃO",
				ncm: "21069090",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 25,
			},
		]);

		expect(itens[0]?.ibsCbs).toMatchObject({
			cst: "200",
			cClassTrib: "200047",
			aliquotaIbsUf: 0.1,
			aliquotaCbs: 0.9,
			gRed: {
				pRedAliqIbsUf: 40,
				pRedAliqIbsMun: 40,
				pRedAliqCbs: 40,
			},
		});
	});

	it("alinha % redução IBS/CBS do cadastro com gRed da emissão", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-ref",
			idempresa: "emp-1",
			cstibs: "200",
			classtributariaibs: "200047",
			percentualreducaoibs: "40.0000",
			percentualreducaocbs: "40.0000",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			aliquotacbsnominal: "0.9000",
			aliquotaiibs: "0.0600",
			aliquotacbs: "0.5400",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		const itens = await enriquecerItensEmissaoComProduto([
			{
				idproduto: "prod-ref",
				descricao: "REFEIÇÃO",
				ncm: "21069090",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 25,
			},
		]);

		expect(itens[0]?.ibsCbs?.gRed).toEqual({
			pRedAliqIbsUf: 40,
			pRedAliqIbsMun: 40,
			pRedAliqCbs: 40,
		});
	});

	it("taxauf interna (idDest=1): aplica alíquota da UF emitente e redução de BC em baseicms", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-002",
			aliquotaicmsinterna: "17.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-002",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Redução 58,82%",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sc: "7.0000",
			uf_sp: "7.0000",
			uf_rs: "17.0000",
			pordif: "0.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Cesta básica",
					ncm: "10063021",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			{ ufEmitente: "SC", ufDestinatario: "SC", idDest: 1, crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(7);
		expect(itens[0]?.aliquotaIcmsProprioSt).toBe(7);
		expect(itens[0]?.percentualReducaoBcIcms).toBe(58.82);
		expect(itens[0]?.pRedBC).toBe(58.82);
		expect(itens[0]?.baseIcms).toBe(41.18);
	});

	it("taxauf interestadual (idDest=2): usa alíquota UF destinatário e baseicmsfe", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-inter",
			aliquotaicmsinterna: "17.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-inter",
			idempresa: "emp-1",
			codigo: "T70",
			descricao: "Redução interestadual 30%",
			baseicms: "100.0000",
			baseicmsfe: "70.0000",
			uf_sc: "17.0000",
			uf_rs: "12.0000",
			pordif: "0.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 2,
					valorUnitario: 50,
					cst: "20",
				},
			],
			{ ufEmitente: "SC", ufDestinatario: "RS", idDest: 2, crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(12);
		expect(itens[0]?.percentualReducaoBcIcms).toBe(30);
		expect(itens[0]?.baseIcms).toBe(70);
	});

	it("retirada presencial (idDest=1 com destinatário de outra UF) usa ufEmitente e baseicms", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-pres",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-pres",
			idempresa: "emp-1",
			codigo: "T01",
			descricao: "Normal",
			baseicms: "100.0000",
			baseicmsfe: "50.0000",
			uf_sc: "17.0000",
			uf_sp: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
				},
			],
			{ ufEmitente: "SC", ufDestinatario: "SP", idDest: 1, crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(17);
		expect(itens[0]?.percentualReducaoBcIcms).toBeUndefined();
		expect(itens[0]?.baseIcms).toBeUndefined();
	});

	it("infere operação interestadual quando idDest é omitido e UFs são distintas", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-ma",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-ma",
			idempresa: "emp-1",
			codigo: "T02",
			descricao: "Interestadual MA",
			baseicms: "100.0000",
			baseicmsfe: "80.0000",
			uf_sc: "17.0000",
			uf_ma: "7.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			{ ufEmitente: "SC", ufDestinatario: "MA", crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(7);
		expect(itens[0]?.percentualReducaoBcIcms).toBe(20);
		expect(itens[0]?.baseIcms).toBe(80);
	});

	it("preserva overrides explícitos do chamador (aliquotaIcms=0, baseIcms, percentualReducaoBcIcms, percentualDiferimento)", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			idtaxauf: "taxa-ov",
			aliquotaicmsinterna: "18.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-ov",
			idempresa: "emp-1",
			codigo: "D51",
			descricao: "Diferido",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sp: "12.0000",
			pordif: "100.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Override aliquota zero e base",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
					aliquotaIcms: 0,
					aliquotaIcmsProprioSt: 4,
					baseIcms: 85,
					percentualDiferimento: 50,
				},
				{
					idproduto: "prod-1",
					descricao: "Override percentualReducaoBcIcms sem baseIcms",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
					percentualReducaoBcIcms: 25,
				},
			],
			{ ufEmitente: "MG", ufDestinatario: "SP", idDest: 2, crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(0);
		expect(itens[0]?.aliquotaIcmsProprioSt).toBe(4);
		expect(itens[0]?.baseIcms).toBe(85);
		expect(itens[0]?.percentualReducaoBcIcms).toBeUndefined();
		expect(itens[0]?.percentualDiferimento).toBe(50);

		expect(itens[1]?.percentualReducaoBcIcms).toBe(25);
		expect(itens[1]?.baseIcms).toBe(75);
		expect(itens[1]?.aliquotaIcms).toBe(12);
		expect(itens[1]?.percentualDiferimento).toBe(100);
		expect(taxaufRepositories.buscarTaxaUfPorId).toHaveBeenCalledTimes(1);
	});

	it("ignora taxauf inativa, trata células null e baseicms=0 sem gerar redução de 100%, e aplica desconto do item", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId)
			.mockResolvedValueOnce({
				id: "prod-inativo",
				idempresa: "emp-1",
				idtaxauf: "taxa-inativa",
				aliquotaicmsinterna: "18.00",
			} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>)
			.mockResolvedValueOnce({
				id: "prod-null",
				idempresa: "emp-1",
				idtaxauf: "taxa-null",
				aliquotaicmsinterna: "17.00",
			} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>)
			.mockResolvedValueOnce({
				id: "prod-desc",
				idempresa: "emp-1",
				idtaxauf: "taxa-desc",
			} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId)
			.mockResolvedValueOnce({
				id: "taxa-inativa",
				idempresa: "emp-1",
				codigo: "INA",
				descricao: "Inativa",
				baseicms: "41.1800",
				uf_sp: "7.0000",
				inativo: 1,
			} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>)
			.mockResolvedValueOnce({
				id: "taxa-null",
				idempresa: "emp-1",
				codigo: "004",
				descricao: "Isento / nulo",
				baseicms: "0.0000",
				baseicmsfe: "0.0000",
				uf_sp: null,
				pordif: "100.0000",
				inativo: 0,
			} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>)
			.mockResolvedValueOnce({
				id: "taxa-desc",
				idempresa: "emp-1",
				codigo: "002",
				descricao: "Redução com desconto",
				baseicms: "41.1800",
				baseicmsfe: "41.1800",
				uf_sp: "7.0000",
				inativo: 0,
			} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-inativo",
					descricao: "Taxa inativa",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
				},
				{
					idproduto: "prod-null",
					descricao: "Célula null e baseicms=0 no Simples",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					csosn: "400",
				},
				{
					idproduto: "prod-desc",
					descricao: "Com desconto no item",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					desconto: 10,
					cst: "20",
				},
			],
			{ ufEmitente: "SP", ufDestinatario: "SP", idDest: 1 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(18);
		expect(itens[0]?.percentualReducaoBcIcms).toBeUndefined();

		expect(itens[1]?.aliquotaIcms).toBe(17);
		expect(itens[1]?.percentualReducaoBcIcms).toBeUndefined();
		expect(itens[1]?.baseIcms).toBeUndefined();
		expect(itens[1]?.percentualDiferimento).toBeUndefined();

		expect(itens[2]?.aliquotaIcms).toBe(7);
		expect(itens[2]?.percentualReducaoBcIcms).toBe(58.82);
		expect(itens[2]?.pRedBC).toBe(58.82);
		expect(itens[2]?.baseIcms).toBe(37.06);
	});

	it("isola taxauf entre empresas diferentes (taxa.idempresa !== produto.idempresa)", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-tenant",
			idempresa: "emp-A",
			idtaxauf: "taxa-outra-emp",
			aliquotaicmsinterna: "18.00",
			percentualreducaoicms: "0.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-outra-emp",
			idempresa: "emp-B",
			codigo: "002",
			descricao: "Taxa outra empresa",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sp: "7.0000",
			pordif: "50.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-tenant",
					descricao: "Produto tenant",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			{ ufEmitente: "SP", ufDestinatario: "SP", idDest: 1, crt: 3 },
		);

		expect(itens[0]?.aliquotaIcms).toBe(18);
		expect(itens[0]?.percentualReducaoBcIcms).toBeUndefined();
		expect(itens[0]?.pRedBC).toBeUndefined();
		expect(itens[0]?.baseIcms).toBeUndefined();
		expect(itens[0]?.percentualDiferimento).toBeUndefined();
	});

	it("idDest=2 ou idDest omitido com ufDestinatario inválida ('XX') não faz fallback para ufEmitente", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-uf-inv",
			idempresa: "emp-1",
			idtaxauf: "taxa-uf",
			aliquotaicmsinterna: "12.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-uf",
			idempresa: "emp-1",
			codigo: "T18",
			descricao: "Tabela UF",
			baseicms: "100.0000",
			baseicmsfe: "100.0000",
			uf_mg: "18.0000",
			uf_rs: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const comIdDest2 = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-uf-inv",
					descricao: "Interestadual UF inválida",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
				},
			],
			{ ufEmitente: "MG", ufDestinatario: "XX", idDest: 2, crt: 3 },
		);
		expect(comIdDest2[0]?.aliquotaIcms).toBe(12);

		const semIdDest = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-uf-inv",
					descricao: "Sem idDest UF inválida",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "00",
				},
			],
			{ ufEmitente: "MG", ufDestinatario: "XX", crt: 3 },
		);
		expect(semIdDest[0]?.aliquotaIcms).toBe(12);
	});

	it("cstSemBase exclui CSTs monofásicos e ST (02, 15, 30, 53, 61) e calcula baseIcms com frete/seguro/outrasDespesas do item", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-red",
			idempresa: "emp-1",
			idtaxauf: "taxa-red",
			aliquotaicmsinterna: "18.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-red",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Redução 58,82%",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sc: "17.0000",
			uf_rs: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		for (const cst of ["02", "15", "30", "53", "61"]) {
			const resultado = await enriquecerItensEmissaoComProduto(
				[
					{
						idproduto: "prod-red",
						descricao: `CST ${cst}`,
						ncm: "27101921",
						cfop: "5656",
						unidade: "UN",
						quantidade: 1,
						valorUnitario: 100,
						cst,
					},
				],
				{ ufEmitente: "SC", ufDestinatario: "SC", idDest: 1, crt: 3 },
			);

			expect(resultado[0]?.baseIcms).toBeUndefined();
			expect(resultado[0]?.percentualReducaoBcIcms).toBeUndefined();
			expect(resultado[0]?.pRedBC).toBeUndefined();
		}

		const comFreteItem = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-red",
					descricao: "CST 20 com frete no item",
					ncm: "10063021",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					frete: 20,
					cst: "20",
				},
			],
			{ ufEmitente: "SC", ufDestinatario: "RS", idDest: 2, crt: 3 },
		);

		expect(comFreteItem[0]?.percentualReducaoBcIcms).toBe(58.82);
		expect(comFreteItem[0]?.pRedBC).toBe(58.82);
		expect(comFreteItem[0]?.baseIcms).toBe(49.42);
	});

	it("aceita pRedBC e percentualReducaoBc como override sem sobrescrever pRedBC ou percentualReducaoBcIcms do chamador", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-ov",
			idempresa: "emp-1",
			idtaxauf: "taxa-ov",
			aliquotaicmsinterna: "18.00",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);

		vi.mocked(taxaufRepositories.buscarTaxaUfPorId).mockResolvedValue({
			id: "taxa-ov",
			idempresa: "emp-1",
			codigo: "002",
			descricao: "Redução 58,82%",
			baseicms: "41.1800",
			baseicmsfe: "41.1800",
			uf_sp: "12.0000",
			inativo: 0,
		} as Awaited<ReturnType<typeof taxaufRepositories.buscarTaxaUfPorId>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-ov",
					descricao: "Com pRedBC explícito",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
					pRedBC: 20,
				},
				{
					idproduto: "prod-ov",
					descricao: "Com ambos pRedBC e percentualReducaoBcIcms",
					ncm: "61091000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
					pRedBC: 20,
					percentualReducaoBcIcms: 30,
				},
			],
			{ ufEmitente: "MG", ufDestinatario: "SP", idDest: 2, crt: 3 },
		);

		expect(itens[0]?.pRedBC).toBe(20);
		expect(itens[0]?.percentualReducaoBcIcms).toBe(20);
		expect(itens[0]?.baseIcms).toBe(80);

		expect(itens[1]?.pRedBC).toBe(20);
		expect(itens[1]?.percentualReducaoBcIcms).toBe(30);
		expect(itens[1]?.baseIcms).toBe(80);
	});

	it("natureza com CST padrão sobrescreve CST/PIS/COFINS/IPI do produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			situacaotributaria: "00",
			cstpis: "07",
			cstcofins: "07",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);
		vi.mocked(cfopRepositories.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-1",
			idempresa: "emp-1",
			codigo: "5102",
			situacaotributaria: "40",
			situacaotributariasn: "400",
			cstpis: "01",
			cstcofins: "01",
			cstipisaida: "50",
		} as Awaited<ReturnType<typeof cfopRepositories.buscarCfopPorCodigo>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 10,
					cst: "00",
					cstPis: "07",
					cstCofins: "07",
				},
			],
			{ idempresa: "emp-1", crt: 3 },
		);

		expect(itens[0]?.cst).toBe("40");
		expect(itens[0]?.cstPis).toBe("01");
		expect(itens[0]?.cstCofins).toBe("01");
		expect(itens[0]?.cstIpi).toBe("50");
	});

	it("natureza sem CST padrão mantém o CST do item/produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			situacaotributaria: "00",
			cstpis: "07",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);
		vi.mocked(cfopRepositories.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-1",
			idempresa: "emp-1",
			codigo: "5102",
			situacaotributaria: null,
			cstpis: null,
		} as Awaited<ReturnType<typeof cfopRepositories.buscarCfopPorCodigo>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 10,
					cst: "00",
					cstPis: "07",
				},
			],
			{ idempresa: "emp-1", crt: 3 },
		);

		expect(itens[0]?.cst).toBe("00");
		expect(itens[0]?.cstPis).toBe("07");
	});

	it("natureza com reforma tributária prevalece sobre IBS/CBS do produto", async () => {
		vi.mocked(produtosRepositories.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.1000",
			aliquotacbs: "0.9000",
			percentualreducaoibs: "0",
			percentualreducaocbs: "0",
		} as Awaited<ReturnType<typeof produtosRepositories.buscarProdutoPorId>>);
		vi.mocked(cfopRepositories.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-1",
			idempresa: "emp-1",
			codigo: "5102",
			cstibs: "200",
			classtributariaibs: "200047",
			aliquotibsuf: "0.1000",
			aliquotibsmun: "0.0000",
			aliquotacbs: "0.9000",
			percentualreducaoibs: "40.0000",
			percentualreducaocbs: "40.0000",
		} as Awaited<ReturnType<typeof cfopRepositories.buscarCfopPorCodigo>>);

		const itens = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 10,
				},
			],
			{ idempresa: "emp-1", crt: 3 },
		);

		expect(itens[0]?.ibsCbs).toMatchObject({
			cst: "200",
			cClassTrib: "200047",
			aliquotaIbsUf: 0.1,
			aliquotaCbs: 0.9,
			gRed: {
				pRedAliqIbsUf: 40,
				pRedAliqIbsMun: 40,
				pRedAliqCbs: 40,
			},
		});
	});
});
