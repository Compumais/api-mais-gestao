import { beforeEach, describe, expect, it, vi } from "vitest";
import * as configuracaoPlataformaRepository from "@/repositories/configuracao-plataforma-repositories.js";
import {
	buscarChaveGoogleMapsService,
	salvarChaveGoogleMapsService,
} from "./gerenciar-chave-google-maps.js";

vi.mock("@/repositories/configuracao-plataforma-repositories.js");

const chaveValida = "AIzaSyTesteChaveGoogleMaps123456";

describe("gerenciar chave google maps", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("informa que não há chave quando a plataforma ainda não foi configurada", async () => {
		vi.mocked(
			configuracaoPlataformaRepository.buscarConfiguracaoPlataforma,
		).mockResolvedValue(undefined);

		const resultado = await buscarChaveGoogleMapsService();

		expect(resultado).toEqual({
			success: true,
			status: 200,
			body: {
				chave: null,
				configurada: false,
				atualizadoem: null,
			},
		});
	});

	it("devolve a chave salva", async () => {
		vi.mocked(
			configuracaoPlataformaRepository.buscarConfiguracaoPlataforma,
		).mockResolvedValue({
			id: "plataforma",
			chavegooglemaps: chaveValida,
			atualizadoem: "2026-12-17T12:00:00.000Z",
		});

		const resultado = await buscarChaveGoogleMapsService();

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body).toEqual({
			chave: chaveValida,
			configurada: true,
			atualizadoem: "2026-12-17T12:00:00.000Z",
		});
	});

	it("grava a chave sem espaços nas pontas", async () => {
		vi.mocked(
			configuracaoPlataformaRepository.salvarChaveGoogleMaps,
		).mockResolvedValue({
			id: "plataforma",
			chavegooglemaps: chaveValida,
			atualizadoem: "2026-12-17T12:00:00.000Z",
		});

		const resultado = await salvarChaveGoogleMapsService(`  ${chaveValida}  `);

		expect(
			configuracaoPlataformaRepository.salvarChaveGoogleMaps,
		).toHaveBeenCalledWith(chaveValida);
		expect(resultado.success).toBe(true);
	});

	it("remove a chave quando o valor vem vazio", async () => {
		vi.mocked(
			configuracaoPlataformaRepository.salvarChaveGoogleMaps,
		).mockResolvedValue({
			id: "plataforma",
			chavegooglemaps: null,
			atualizadoem: "2026-12-17T12:00:00.000Z",
		});

		const resultado = await salvarChaveGoogleMapsService("   ");

		expect(
			configuracaoPlataformaRepository.salvarChaveGoogleMaps,
		).toHaveBeenCalledWith(null);
		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body?.configurada).toBe(false);
	});

	it("retorna erro interno quando o banco não confirma a gravação", async () => {
		vi.mocked(
			configuracaoPlataformaRepository.salvarChaveGoogleMaps,
		).mockResolvedValue(undefined);

		const resultado = await salvarChaveGoogleMapsService(chaveValida);

		expect(resultado).toMatchObject({
			success: false,
			status: 500,
		});
	});
});
