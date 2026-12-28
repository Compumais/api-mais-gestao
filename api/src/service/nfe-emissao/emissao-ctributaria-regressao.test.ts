import { beforeEach, describe, expect, it, vi } from "vitest";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import { buscarTaxaUfPorId } from "@/repositories/taxauf-repositories.js";
import { enriquecerItensEmissaoComProduto } from "./enriquecer-itens-emissao-produto.js";

vi.mock("@/repositories/produtos-repositories.js", () => ({
	buscarProdutoPorId: vi.fn(),
}));

vi.mock("@/repositories/taxauf-repositories.js", () => ({
	buscarTaxaUfPorId: vi.fn(),
}));

vi.mock("@/repositories/cest-repositories.js", () => ({
	buscarCestPorId: vi.fn().mockResolvedValue(null),
}));

const buscarProdutoMock = vi.mocked(buscarProdutoPorId);
const buscarTaxaUfMock = vi.mocked(buscarTaxaUfPorId);

describe("emissao-ctributaria-regressao", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("prioriza CTRIВUTARIA sobre taxauf em operação interna (idDest = 1)", async () => {
		buscarProdutoMock.mockResolvedValue({
			id: "prod-1",
			idempresa: "emp-1",
			origemtributacao: "CTRIBUTARIA",
			aliquotaicmsinterna: "12.00",
			percentualreducaoicms: "41.67",
			idtaxauf: "taxa-1",
		} as never);

		buscarTaxaUfMock.mockResolvedValue({
			id: "taxa-1",
			idempresa: "emp-1",
			inativo: 0,
			uf_sp: "18.00",
			baseicms: "100.00",
		} as never);

		const [item] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-1",
					descricao: "Produto Teste",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			{
				crt: 3,
				idDest: 1,
				ufEmitente: "SP",
				ufDestinatario: "SP",
			},
		);

		expect(item?.aliquotaIcms).toBe(12);
		expect(item?.pRedBC).toBe(41.67);
		expect(item?.baseIcms).toBe(58.33);
	});

	it("mantém taxauf em operação interestadual (idDest = 2)", async () => {
		buscarProdutoMock.mockResolvedValue({
			id: "prod-2",
			idempresa: "emp-1",
			origemtributacao: "CTRIBUTARIA",
			aliquotaicmsinterna: "18.00",
			percentualreducaoicms: "40.00",
			idtaxauf: "taxa-2",
		} as never);

		buscarTaxaUfMock.mockResolvedValue({
			id: "taxa-2",
			idempresa: "emp-1",
			inativo: 0,
			uf_rj: "12.00",
			baseicmsfe: "80.00",
		} as never);

		const [item] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-2",
					descricao: "Produto Interestadual",
					ncm: "22021000",
					cfop: "6102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "20",
				},
			],
			{
				crt: 3,
				idDest: 2,
				ufEmitente: "SP",
				ufDestinatario: "RJ",
			},
		);

		expect(item?.aliquotaIcms).toBe(12);
		expect(item?.baseIcms).toBe(80);
	});

	it("normaliza CST 3 dígitos com origem 1 e 2 corretamente", async () => {
		buscarProdutoMock.mockResolvedValue({
			id: "prod-3",
			idempresa: "emp-1",
			origemtributacao: "CTRIBUTARIA",
			aliquotaicmsinterna: "18.00",
			percentualreducaoicms: "33.33",
		} as never);

		const [itemSt, itemRed] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-3",
					descricao: "Importado ST",
					ncm: "22021000",
					cfop: "5405",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "160",
				},
				{
					idproduto: "prod-3",
					descricao: "Importado Reducao",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "220",
				},
			],
			{ crt: 3, idDest: 1, ufEmitente: "SP", ufDestinatario: "SP" },
		);

		expect(itemSt?.baseIcms).toBeUndefined();
		expect(itemRed?.pRedBC).toBe(33.33);
		expect(itemRed?.baseIcms).toBe(66.67);
	});

	it("propaga cBenef, motDesICMS, aliquotaFcp e campos detalhados de IBS/CBS", async () => {
		buscarProdutoMock.mockResolvedValue({
			id: "prod-4",
			idempresa: "emp-1",
			origemtributacao: "CTRIBUTARIA",
			aliquotafcpnf: "2.00",
			motivodesoneracaoicms: 9,
			codigobeneficiofiscal: "SP000123",
			cstibs: "000",
			classtributariaibs: "000001",
			aliquotaiibs: "0.10",
			aliquotacbs: "0.90",
			aliquotaibsuf: "0.05",
			aliquotaibsmun: "0.05",
			percentualreducaoibsuf: "60.00",
			percentualreducaoibsmun: "60.00",
			percentualreducaocbs: "60.00",
		} as never);

		const [item] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-4",
					descricao: "Produto Beneficio",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 100,
					cst: "40",
				},
			],
			{ crt: 3, idDest: 1, ufEmitente: "SP", ufDestinatario: "SP" },
		);

		expect(item?.aliquotaFcp).toBe(2);
		expect(item?.motDesICMS).toBe(9);
		expect(item?.cBenef).toBe("SP000123");
		expect(item?.codigoBeneficioFiscal).toBe("SP000123");
		expect(item?.ibsCbs).toMatchObject({
			cst: "000",
			cClassTrib: "000001",
			aliquotaIbsUf: 0.05,
			aliquotaIbsMun: 0.05,
			percentualReducaoIbsUf: 60,
			percentualReducaoIbsMun: 60,
			percentualReducaoCbs: 60,
		});
	});
});
