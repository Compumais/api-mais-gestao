import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DashboardEstoqueResposta } from "@/repositories/dashboard-estoque-repositories.js";
import * as estoqueRepository from "@/repositories/dashboard-estoque-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import { buscarEstoqueDashboardService } from "./buscar-estoque-dashboard.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/dashboard-estoque-repositories.js");

const painel: DashboardEstoqueResposta = {
	estoqueMesPassado: { quantidade: 10, valor: 100, referencia: "2026-11-30" },
	estoqueMesAtual: { quantidade: 12, valor: 140, referencia: "2026-12-17" },
	variacaoQuantidadePct: 20,
	variacaoValorPct: 40,
	entradas: { quantidade: 4, valor: 50 },
	saidas: { quantidade: 2, valor: 10 },
	produtosMaisEntraram: [],
	agrupamento: "dia",
	linhaTempo: [],
};

describe("buscarEstoqueDashboardService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("nega quando o usuário não tem empresa", async () => {
		vi.mocked(entidadeRepository.buscarEmpresasDoUsuario).mockResolvedValue([]);

		const resultado = await buscarEstoqueDashboardService({
			idusuario: "usuario-1",
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(401);
		expect(estoqueRepository.buscarDashboardEstoque).not.toHaveBeenCalled();
	});

	it("nega empresa que não pertence ao usuário", async () => {
		vi.mocked(entidadeRepository.buscarEmpresasDoUsuario).mockResolvedValue([
			"empresa-1",
		]);

		const resultado = await buscarEstoqueDashboardService({
			idusuario: "usuario-1",
			idempresa: "empresa-2",
		});

		expect(resultado.success).toBe(false);
		expect(resultado.status).toBe(401);
	});

	it("retorna o painel da empresa do usuário", async () => {
		vi.mocked(entidadeRepository.buscarEmpresasDoUsuario).mockResolvedValue([
			"empresa-1",
		]);
		vi.mocked(estoqueRepository.buscarDashboardEstoque).mockResolvedValue(
			painel,
		);

		const resultado = await buscarEstoqueDashboardService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			agrupamento: "mes",
		});

		expect(resultado.success).toBe(true);
		expect(resultado.status).toBe(200);
		if (resultado.success) {
			expect(resultado.body).toEqual(painel);
		}
		expect(estoqueRepository.buscarDashboardEstoque).toHaveBeenCalledWith({
			idempresa: "empresa-1",
			agrupamento: "mes",
		});
	});
});
