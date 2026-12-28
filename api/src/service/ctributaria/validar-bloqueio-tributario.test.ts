import { describe, expect, it, vi } from "vitest";
import type { CtributariaConfiguracao } from "@/model/ctributaria-model.js";
import {
	calcularProximoReenvioPeriodico,
	mascararConfiguracaoCtributaria,
} from "./configuracao-ctributaria.js";
import {
	desbloquearTributacaoProdutoCtributariaService,
	verificarBloqueioTributarioProduto,
} from "./validar-bloqueio-tributario.js";

vi.mock("@/repositories/entidade-repositories.js", () => ({
	verificarUsuarioPertenceEmpresa: vi.fn().mockResolvedValue(true),
}));

describe("validar-bloqueio-tributario", () => {
	it("retorna lista vazia quando produto não está bloqueado", () => {
		const campos = verificarBloqueioTributarioProduto(
			{ tributacaobloqueada: false, ncm: "22021000" },
			{ ncm: "22029900", situacaotributaria: "060" },
		);
		expect(campos).toEqual([]);
	});

	it("permite alterar campos não tributários em produto bloqueado", () => {
		const campos = verificarBloqueioTributarioProduto(
			{ tributacaobloqueada: true, ncm: "22021000" },
			{ nome: "Novo nome", precovenda: "15.90" },
		);
		expect(campos).toEqual([]);
	});

	it("bloqueia alteração de campos tributários em produto bloqueado", () => {
		const campos = verificarBloqueioTributarioProduto(
			{
				tributacaobloqueada: true,
				ncm: "22021000",
				situacaotributaria: "000",
				aliquotaicmsinterna: "18.00",
				cstibs: "000",
			},
			{
				ncm: "22029900",
				situacaotributaria: "060",
				aliquotaicmsinterna: "18", // mesmo valor numérico: não bloqueia
				cstibs: "200",
			},
		);

		expect(campos).toEqual(["ncm", "situacaotributaria", "cstibs"]);
	});

	it("recusa desbloqueio para perfil não autorizado", async () => {
		const res = await desbloquearTributacaoProdutoCtributariaService(
			"emp-1",
			"user-1",
			"vendedor",
			"prod-1",
			"Ajuste manual",
		);
		expect(res.success).toBe(false);
		expect(res.status).toBe(403);
	});

	it("recusa desbloqueio sem motivo", async () => {
		const res = await desbloquearTributacaoProdutoCtributariaService(
			"emp-1",
			"user-1",
			"admin",
			"prod-1",
			"   ",
		);
		expect(res.success).toBe(false);
		expect(res.status).toBe(400);
	});
});

describe("configuracao-ctributaria helpers", () => {
	it("mascara segredos e calcula flags corretamente", () => {
		const futuro = new Date(Date.now() + 3_600_000).toISOString();
		const config = {
			id: "cfg-1",
			idempresa: "emp-1",
			habilitado: true,
			ambiente: "homologacao",
			aud: "empresa-aud",
			login: "user@test.com",
			secretcriptografado: "enc:secret",
			jwtsecretcriptografado: "enc:jwt",
			formatoauthheader: "raw",
			tokenjwtcriptografado: "enc:token",
			tokenexpiraem: futuro,
			bloquearalteracaomanual: true,
			desvincularidtaxaufnaaprovacao: false,
			habilitarclassificacaomercadologica: false,
			frequenciareenvioperiodico: "mensal",
			modoenvionovos: "diario",
			horariobuscalotes: "05:00",
			cargainicialconcluida: false,
			ultimacargainicialem: null,
			ultimoreenvioperiodicoem: null,
			proximoreenvioperiodicoem: null,
			ultimoenviodiarioem: null,
			ultimabuscalotesem: null,
			ultimoerro: null,
			criadoem: futuro,
			atualizadoem: futuro,
		} as CtributariaConfiguracao;

		const mascarada = mascararConfiguracaoCtributaria(config);
		expect(mascarada.possuiSecret).toBe(true);
		expect(mascarada.possuiJwtSecret).toBe(true);
		expect(mascarada.tokenValido).toBe(true);
		expect("secretcriptografado" in mascarada).toBe(false);
		expect("jwtsecretcriptografado" in mascarada).toBe(false);
		expect("tokenjwtcriptografado" in mascarada).toBe(false);
	});

	it("calcula próximo reenvio periódico corretamente", () => {
		const base = new Date("2026-01-01T10:00:00.000Z");
		expect(calcularProximoReenvioPeriodico("semanal", base)).toBe(
			"2026-01-08T10:00:00.000Z",
		);
		expect(calcularProximoReenvioPeriodico("quinzenal", base)).toBe(
			"2026-01-16T10:00:00.000Z",
		);
		expect(calcularProximoReenvioPeriodico("mensal", base)).toBe(
			"2026-01-31T10:00:00.000Z",
		);
	});
});
