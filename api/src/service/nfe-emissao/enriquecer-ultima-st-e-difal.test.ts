import { describe, expect, it, vi } from "vitest";

const mockBuscarProdutoPorId = vi.fn();

vi.mock("@/repositories/produtos-repositories.js", () => ({
	buscarProdutoPorId: (...args: unknown[]) => mockBuscarProdutoPorId(...args),
}));

vi.mock("@/repositories/cest-repositories.js", () => ({
	buscarCestPorId: vi.fn(async () => undefined),
}));

vi.mock("@/repositories/taxauf-repositories.js", () => ({
	buscarTaxaUfPorId: vi.fn(async () => undefined),
}));

import { enriquecerItensEmissaoComProduto } from "@/service/nfe-emissao/enriquecer-itens-emissao-produto.js";

describe("enriquecerItensEmissaoComProduto — UltimaST (CST 60/CSOSN 500) e DIFAL (M4)", () => {
	it("auto-preenche vBCSTRet/vICMSSTRet/pST/vICMSSubstituto e FCP-ST Retido do produto para CST 60 e CSOSN 500", async () => {
		mockBuscarProdutoPorId.mockResolvedValue({
			id: "prod-st-1",
			codigo: "101",
			ultimaaliquotaicmsst: "18.00",
			ultimovaloricmsst: "9.00",
			ultimovaloricmssubstituto: "4.50",
			ultimabasefcpst: "50.00",
			ultimaaliquotafcpst: "2.00",
			ultimovalorfcpst: "1.00",
		});

		const [itemCst60, itemCsosn500] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-st-1",
					descricao: "Produto ST Retido Normal",
					ncm: "22084000",
					cfop: "5405",
					unidade: "UN",
					quantidade: 2,
					valorUnitario: 60,
					cst: "60",
				},
				{
					idproduto: "prod-st-1",
					descricao: "Produto ST Retido SN",
					ncm: "22084000",
					cfop: "5405",
					unidade: "UN",
					quantidade: 3,
					valorUnitario: 60,
					csosn: "500",
				},
			],
			{ crt: 3 },
		);

		expect(itemCst60?.percentualSt).toBe(18);
		expect(itemCst60?.valorIcmsStRet).toBe(18);
		expect(itemCst60?.valorIcmsSubstituto).toBe(9);
		expect(itemCst60?.baseIcmsStRet).toBe(100);
		expect(itemCst60?.valorFcpStRet).toBe(2);

		expect(itemCsosn500?.valorIcmsStRet).toBe(27);
		expect(itemCsosn500?.baseIcmsStRet).toBe(150);
		expect(itemCsosn500?.valorFcpStRet).toBe(3);
	});

	it("calcula icmsUfDest (DIFAL) automaticamente em venda interestadual CRT=3 consumidor final não contribuinte", async () => {
		mockBuscarProdutoPorId.mockResolvedValue({
			id: "prod-difal-1",
			codigo: "202",
			aliquotafcpnf: "2.00",
		});

		const [item] = await enriquecerItensEmissaoComProduto(
			[
				{
					idproduto: "prod-difal-1",
					descricao: "Produto Interestadual",
					ncm: "84713019",
					cfop: "6108",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 1000,
					cst: "00",
					orig: 0,
				},
			],
			{
				crt: 3,
				ufEmitente: "SP",
				ufDestinatario: "RJ",
				idDest: 2,
				indFinal: 1,
				indIEDest: 9,
			},
		);

		// SP -> RJ: inter 12%, interna RJ 20% => difal 8% = 80.00; FCP 2% = 20.00
		expect(item?.icmsUfDest).toMatchObject({
			vBCUFDest: 1000,
			pICMSInter: 12,
			pICMSUFDest: 20,
			pICMSInterPart: 100,
			vICMSUFDest: 80,
			vICMSUFRemet: 0,
			pFCPUFDest: 2,
			vFCPUFDest: 20,
		});
	});
});
