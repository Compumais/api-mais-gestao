import { describe, expect, it } from "vitest";
import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import {
	ehCsosn,
	escolherItensFormularioEmissao,
	itemPrecisaAliquotaIcmsParaSt,
	itensVisiveisParaEmissao,
	mapearItemNotaReemissaoParaForm,
	mapearProdutoParaItemNfe,
	sugerirIcmsStPeloMva,
} from "./mapear-produto-item-nfe";

describe("ehCsosn", () => {
	it("reconhece CSOSN 300 e 400", () => {
		expect(ehCsosn("300")).toBe(true);
		expect(ehCsosn("400")).toBe(true);
		expect(ehCsosn("102")).toBe(true);
		expect(ehCsosn("00")).toBe(false);
	});
});

describe("sugerirIcmsStPeloMva", () => {
	it("deduz ICMS próprio no cálculo de ST (NF 54: 0,88)", () => {
		const item: ItemNfe = {
			descricao: "CACHAÇA BALSAMO 50ML",
			ncm: "22084000",
			cfop: "5401",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 8,
			csosn: "202",
			percentualMvaSt: 61.05,
			aliquotaIcmsSt: 18,
			aliquotaIcmsProprioSt: 18,
		};

		const resultado = sugerirIcmsStPeloMva(item);

		expect(resultado.baseIcmsSt).toBe(12.88);
		expect(resultado.valorIcmsSt).toBe(0.88);
	});

	it("mantém ST cheio sem alíquota interna para dedução", () => {
		const item: ItemNfe = {
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5401",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 8,
			csosn: "202",
			percentualMvaSt: 61.05,
			aliquotaIcmsSt: 18,
		};

		const resultado = sugerirIcmsStPeloMva(item);

		expect(resultado.valorIcmsSt).toBe(2.32);
	});

	it("preserva valor manual informado no item", () => {
		const item: ItemNfe = {
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5401",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 8,
			csosn: "202",
			percentualMvaSt: 61.05,
			aliquotaIcmsSt: 18,
			aliquotaIcmsProprioSt: 18,
			valorIcmsSt: 1.5,
		};

		const resultado = sugerirIcmsStPeloMva(item);

		expect(resultado.valorIcmsSt).toBeUndefined();
	});

	it("não sugere ST com MVA zerado", () => {
		expect(
			sugerirIcmsStPeloMva({
				descricao: "Produto",
				ncm: "73239300",
				cfop: "6914",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 50,
				csosn: "400",
				percentualMvaSt: 0,
				aliquotaIcmsSt: 0,
			}),
		).toEqual({});
	});
});

describe("itemPrecisaAliquotaIcmsParaSt", () => {
	it("exige alíquota interna para CSOSN 202", () => {
		expect(
			itemPrecisaAliquotaIcmsParaSt({
				csosn: "202",
				percentualMvaSt: 61.05,
				aliquotaIcmsSt: 18,
			}),
		).toBe(true);
	});

	it("não exige para CSOSN 102 sem MVA", () => {
		expect(itemPrecisaAliquotaIcmsParaSt({ csosn: "102" })).toBe(false);
	});

	it("não exige para CSOSN 400 com MVA e alíquota ST zerados", () => {
		expect(
			itemPrecisaAliquotaIcmsParaSt({
				csosn: "400",
				percentualMvaSt: 0,
				aliquotaIcmsSt: 0,
			}),
		).toBe(false);
	});
});

describe("escolherItensFormularioEmissao", () => {
	it("usa a última lista preenchida entre as fontes do formulário", () => {
		const item: ItemNfe = {
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5102",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 10,
		};
		const editado: ItemNfe = { ...item, quantidade: 4 };

		expect(escolherItensFormularioEmissao([], [item], undefined)).toEqual([
			item,
		]);
		expect(escolherItensFormularioEmissao([item, item], [editado])).toEqual([
			editado,
		]);
	});

	it("ignora valores que não são lista", () => {
		const item: ItemNfe = {
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5102",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 10,
		};

		expect(
			escolherItensFormularioEmissao("5102" as unknown as ItemNfe[], [item]),
		).toEqual([item]);
	});
});

describe("itensVisiveisParaEmissao", () => {
	it("remove o id interno do campo de lista", () => {
		const item = {
			id: "rhf-interno",
			descricao: "Produto",
			ncm: "22084000",
			cfop: "5102",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 10,
		} as ItemNfe & { id: string };

		expect(itensVisiveisParaEmissao([item])).toEqual([
			{
				descricao: "Produto",
				ncm: "22084000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 10,
			},
		]);
	});

	it("não deixa uma lista só com id interno apagar os produtos da tela", () => {
		const visivel = {
			descricao: "Cachaça",
			ncm: "22084000",
			cfop: "5102",
			unidade: "UN",
			quantidade: 2,
			valorUnitario: 8,
		};
		const fantasma = { id: "rhf-interno" } as ItemNfe & { id: string };

		expect(itensVisiveisParaEmissao([visivel], [fantasma])).toEqual([visivel]);
		expect(itensVisiveisParaEmissao([visivel], [])).toEqual([visivel]);
	});
});

describe("mapearItemNotaReemissaoParaForm", () => {
	it("resolve o CFOP pelo idcfop quando a coluna cfop veio vazia", () => {
		const mapeado = mapearItemNotaReemissaoParaForm(
			{
				descricao: "Cachaça",
				ncm: "22084000",
				quantidade: "2.000000",
				precounitario: "8.50",
				idcfop: "cfop-5405",
				cest: "0300100",
				situacaotributariasn: "102",
			},
			true,
			[{ id: "cfop-5405", codigo: "5405" }],
		);

		expect(mapeado.cfop).toBe("5405");
		expect(mapeado.cest).toBe("0300100");
		expect(mapeado.csosn).toBe("102");
		expect(mapeado.quantidade).toBe(2);
		expect(mapeado.valorUnitario).toBe(8.5);
	});

	it("preserva o CFOP gravado na coluna da nota", () => {
		const mapeado = mapearItemNotaReemissaoParaForm(
			{
				descricao: "Produto",
				ncm: "22084000",
				cfop: "5102",
				idcfop: "cfop-5405",
				precounitario: 10,
				quantidade: 1,
			},
			false,
			[{ id: "cfop-5405", codigo: "5405" }],
		);

		expect(mapeado.cfop).toBe("5102");
		expect(mapeado.cst).toBe("00");
	});
});

describe("mapearProdutoParaItemNfe preço pela natureza", () => {
	const produto = {
		id: "prod-1",
		nome: "Produto",
		preco: "20.00",
		custoaquisicao: "8.50",
		customedioinicial: "9.10",
	};

	it("natureza custo usa o custo do produto", () => {
		expect(
			mapearProdutoParaItemNfe(produto, "5102", false, 1).valorUnitario,
		).toBe(8.5);
	});

	it("natureza venda usa o preço de venda", () => {
		expect(
			mapearProdutoParaItemNfe(produto, "5102", false, 0).valorUnitario,
		).toBe(20);
	});

	it("sem natureza mantém o preço de venda", () => {
		expect(mapearProdutoParaItemNfe(produto, "5102").valorUnitario).toBe(20);
	});
});
