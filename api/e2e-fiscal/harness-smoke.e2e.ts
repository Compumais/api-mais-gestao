import {
	calcularTotaisFiscaisEmissaoNfe,
	emissaoNfeFormSchema,
} from "@mais-gestao/nfe-emissao-shared";
import { describe, expect, it } from "vitest";
import { parseNFeXml } from "@/util/nfe-xml-parser.js";
import { createFiscalTestApp } from "./helpers/create-test-app.js";
import {
	buildEmitirNfeBody,
	E2E_IDS,
	seedBaselineStore,
} from "./helpers/fiscal-fixtures.js";
import { createGatewayFetchMock } from "./helpers/gateway-fetch-mock.js";
import { buildPurchaseNfeXml } from "./helpers/xml-fixtures.js";

describe("E2E-M1 Harness Smoke", () => {
	it("enforces 401 when unauthenticated and 403 when feature is denied", async () => {
		const store = seedBaselineStore();
		const gateway = createGatewayFetchMock();
		const { app, close } = await createFiscalTestApp(store, gateway);

		try {
			const resUnauth = await app.inject({
				method: "GET",
				url: `/nfe/emissao?idempresa=${E2E_IDS.empresa}`,
				headers: { "x-test-unauthenticated": "1" },
			});
			expect(resUnauth.statusCode).toBe(401);

			const resDenied = await app.inject({
				method: "GET",
				url: `/nfe/emissao?idempresa=${E2E_IDS.empresa}`,
				headers: { "x-test-deny-feature": "*" },
			});
			expect(resDenied.statusCode).toBe(403);
		} finally {
			await close();
		}
	});

	it("returns 400 VALIDATION_ERROR on invalid POST /nfe/emissao body without burning series number", async () => {
		const store = seedBaselineStore();
		const gateway = createGatewayFetchMock();
		const { app, close } = await createFiscalTestApp(store, gateway);

		try {
			expect(store.getSerieProximoNumero(E2E_IDS.serie55)).toBe(100);

			const res = await app.inject({
				method: "POST",
				url: "/nfe/emissao",
				payload: { idempresa: E2E_IDS.empresa, itens: [] },
			});

			expect(res.statusCode).toBe(400);
			const body = res.json();
			expect(body.code).toBe("VALIDATION_ERROR");
			expect(store.getSerieProximoNumero(E2E_IDS.serie55)).toBe(100);
			expect(gateway.calls).toHaveLength(0);
		} finally {
			await close();
		}
	});

	it("emits NF-e end-to-end via app.inject(), records gateway payload, persists nota and advances series", async () => {
		const store = seedBaselineStore({ crt: 3, uf: "SP", ambiente: 2 });
		const gateway = createGatewayFetchMock();
		const { app, close } = await createFiscalTestApp(store, gateway);

		try {
			const res = await app.inject({
				method: "POST",
				url: "/nfe/emissao",
				payload: buildEmitirNfeBody(),
			});

			expect(res.statusCode, JSON.stringify(res.json())).toBe(200);
			const body = res.json();
			expect(body.idnotafiscal).toBeTruthy();
			expect(body.cStat).toBe("100");

			const emissionCalls = gateway.getCallsFor("/nfe/emissao");
			expect(emissionCalls).toHaveLength(1);
			const lastSent = gateway.lastPayload<{
				payloadNfe?: { ide?: { nNF?: number }; itens?: unknown[] };
			}>("/nfe/emissao");
			expect(lastSent?.payloadNfe?.ide?.nNF).toBe(100);
			expect(lastSent?.payloadNfe?.itens).toHaveLength(1);

			const nota = store.getNotaById(body.idnotafiscal);
			expect(nota).toBeDefined();
			expect(nota?.status).toBe(100);
			expect(store.getNotaItens(body.idnotafiscal)).toHaveLength(1);
			expect(store.getSerieProximoNumero(E2E_IDS.serie55)).toBe(101);
		} finally {
			await close();
		}
	});

	it("mounts nfceRotas, davsRotas, and notasFiscaisRotas cleanly", async () => {
		const store = seedBaselineStore();
		const gateway = createGatewayFetchMock();
		const { app, close } = await createFiscalTestApp(store, gateway);

		try {
			const resNfce = await app.inject({
				method: "GET",
				url: `/nfce/pendentes?idempresa=${E2E_IDS.empresa}`,
			});
			expect(resNfce.statusCode).not.toBe(404);

			const resDav = await app.inject({
				method: "POST",
				url: `/davs/00000000-0000-4000-8000-999999999999/faturar-nfe`,
				payload: { idempresa: E2E_IDS.empresa },
			});
			expect(resDav.statusCode).toBe(404);

			const resNota = await app.inject({
				method: "POST",
				url: `/notas-fiscais/rascunhos/00000000-0000-4000-8000-999999999999/finalizar`,
				payload: { idempresa: E2E_IDS.empresa },
			});
			expect(resNota.statusCode).toBe(404);
		} finally {
			await close();
		}
	});

	it("resolves @mais-gestao/nfe-emissao-shared and parses ICMS60 / ICMSSN500 purchase XML fixtures", () => {
		const parsedSchema = emissaoNfeFormSchema.safeParse({
			idempresa: E2E_IDS.empresa,
			itens: [
				{
					descricao: "ITEM SHARED",
					ncm: "61091000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 2,
					valorUnitario: 50,
				},
			],
		});
		expect(parsedSchema.success).toBe(true);

		const totais = calcularTotaisFiscaisEmissaoNfe(
			3,
			[
				{
					quantidade: 2,
					valorUnitario: 50,
					baseIcms: 100,
					valorIcms: 18,
				},
			],
			{ frete: 10, seguro: 0, desconto: 5, outrasDespesas: 0 },
		);
		expect(totais.totalProdutos).toBe(100);
		expect(totais.totalNota).toBe(105);

		const xml60 = buildPurchaseNfeXml({
			icmsMode: "ICMS60",
			vBCSTRet: 120,
			pST: 18,
			vICMSSubstituto: 14.4,
			vICMSSTRet: 7.2,
		});
		const parsed60 = parseNFeXml(xml60);
		expect(parsed60.itens[0]?.situacaotributaria).toBe("60");

		const xml500 = buildPurchaseNfeXml({
			icmsMode: "ICMSSN500",
			vBCSTRet: 80,
			pST: 18,
			vICMSSubstituto: 9.6,
			vICMSSTRet: 4.8,
		});
		const parsed500 = parseNFeXml(xml500);
		expect(parsed500.itens[0]?.situacaotributaria).toBe("500");
	});
});
