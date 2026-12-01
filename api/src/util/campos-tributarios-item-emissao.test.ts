import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { camposTributariosItemEmissao } from "@/util/campos-tributarios-item-emissao.js";

const mockTxInsertValues = vi.fn();

vi.mock("@/repositories/connection", () => ({
	db: {
		transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => {
			const tx = {
				insert: vi.fn(() => ({
					values: vi.fn((val: unknown) => {
						mockTxInsertValues(val);
						return {
							returning: vi.fn(async () => [val]),
						};
					}),
				})),
				delete: vi.fn(() => ({
					where: vi.fn(async () => undefined),
				})),
			};
			return callback(tx);
		}),
	},
}));

import {
	criarNotaFiscalComItens,
	substituirItensNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";

function itemBase(parcial: Partial<ItemPayloadNfe> = {}): ItemPayloadNfe {
	return {
		descricao: "Produto Teste",
		ncm: "22084000",
		cfop: "5102",
		unidade: "UN",
		quantidade: 2,
		valorUnitario: 100,
		cstPis: "01",
		cstCofins: "01",
		aliquotaPis: 1.65,
		aliquotaCofins: 7.6,
		...parcial,
	};
}

describe("camposTributariosItemEmissao", () => {
	beforeEach(() => {
		mockTxInsertValues.mockClear();
	});

	it("calcula basepis/pis/basecofins/cofins sobre base líquida pós-desconto e despesas rateadas", () => {
		const campos = camposTributariosItemEmissao(
			itemBase({
				desconto: 20,
				cest: "02.004-00",
				baseIcmsSt: 280,
				valorIcmsSt: 20,
				aliquotaIcmsSt: 18,
				valorFcpSt: 5.6,
			}),
			{
				frete: 10,
				seguro: 5,
				outrasDespesas: 5,
			},
		);

		// BaseLiquida = 200 - 20 + 10 + 5 + 5 = 200
		expect(campos.basepis).toBe("200");
		expect(campos.basecofins).toBe("200");
		expect(campos.pis).toBe("3.3");
		expect(campos.cofins).toBe("15.2");
		expect(campos.baseicmsst).toBe("280");
		expect(campos.valoricmsst).toBe("20");
		expect(campos.aliquotaicmsst).toBe("18");
		expect(campos.valorfcpst).toBe("5.6");
		expect(campos.cest).toBe("0200400");
	});

	it("abate vICMS da base de PIS/COFINS quando abaterIcmsBasePisCofins=true no CRT 3", () => {
		const campos = camposTributariosItemEmissao(
			itemBase({
				quantidade: 1,
				valorUnitario: 100,
				desconto: 10,
				cst: "00",
				aliquotaIcms: 18,
			}),
			{
				crt: 3,
				frete: 10,
				abaterIcmsBasePisCofins: true,
			},
		);

		// BaseLiquida = 100 - 10 + 10 = 100; vICMS = 18; Base PIS/COFINS = 82
		expect(campos.basepis).toBe("82");
		expect(campos.basecofins).toBe("82");
		expect(campos.pis).toBe("1.35");
		expect(campos.cofins).toBe("6.23");
	});

	it("mantém compatibilidade de 1 argumento lendo abaterIcmsBasePisCofins no próprio item", () => {
		const campos = camposTributariosItemEmissao({
			...itemBase({
				quantidade: 1,
				valorUnitario: 100,
				cst: "00",
				valorIcms: 18,
			}),
			abaterIcmsBasePisCofins: 1,
		});

		expect(campos.basepis).toBe("82");
		expect(campos.basecofins).toBe("82");
	});

	it("não abate ICMS no Simples Nacional (CRT 1) mesmo com abaterIcmsBasePisCofins=true", () => {
		const campos = camposTributariosItemEmissao(
			itemBase({
				quantidade: 1,
				valorUnitario: 100,
				csosn: "102",
				aliquotaIcms: 18,
			}),
			{
				crt: 1,
				abaterIcmsBasePisCofins: true,
			},
		);

		expect(campos.basepis).toBe("100");
		expect(campos.basecofins).toBe("100");
		expect(campos.pis).toBe("1.65");
		expect(campos.cofins).toBe("7.6");
	});

	it("zera basepis/basecofins quando valorIcms supera ou iguala base líquida", () => {
		const campos = camposTributariosItemEmissao(
			itemBase({
				quantidade: 1,
				valorUnitario: 50,
				cst: "00",
				valorIcms: 80,
			}),
			{ crt: 3, abaterIcmsBasePisCofins: true },
		);

		expect(campos.basepis).toBe("0");
		expect(campos.pis).toBe("0");
		expect(campos.basecofins).toBe("0");
		expect(campos.cofins).toBe("0");
	});

	it("persiste as 7 colunas fiscais via COLUNAS_ITEM_NF em criarNotaFiscalComItens e substituirItensNotaFiscal", async () => {
		const campos = camposTributariosItemEmissao(
			itemBase({
				cest: "0200400",
				baseIcmsSt: 140,
				valorIcmsSt: 7.2,
				aliquotaIcmsSt: 18,
				valorFcpSt: 2.8,
			}),
		);

		const itemInsert = {
			id: "item-1",
			idnotafiscal: "nf-1",
			descricao: "Produto",
			quantidade: "2",
			precounitario: "100",
			total: "200",
			...campos,
		};

		await criarNotaFiscalComItens(
			{
				id: "nf-1",
				idempresa: "emp-1",
				idusuarioinclusao: "usr-1",
				emissao: "2026-11-26",
			} as never,
			[itemInsert as never],
		);

		const payloadItemCriado = mockTxInsertValues.mock.calls[1]?.[0] as Record<
			string,
			unknown
		>;
		expect(payloadItemCriado).toMatchObject({
			basepis: "200",
			basecofins: "200",
			baseicmsst: "140",
			valoricmsst: "7.2",
			aliquotaicmsst: "18",
			valorfcpst: "2.8",
			cest: "0200400",
		});

		mockTxInsertValues.mockClear();
		await substituirItensNotaFiscal("nf-1", [itemInsert as never]);
		const payloadItemSubstituido = mockTxInsertValues.mock
			.calls[0]?.[0] as Record<string, unknown>;
		expect(payloadItemSubstituido).toMatchObject({
			basepis: "200",
			basecofins: "200",
			baseicmsst: "140",
			valoricmsst: "7.2",
			aliquotaicmsst: "18",
			valorfcpst: "2.8",
			cest: "0200400",
		});
	});
});
