import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CEST } from "@/model/cest-mode.js";
import * as cestRepo from "@/repositories/cest-repositories.js";
import {
	carregarCestsGlobaisJson,
	montarCestsGlobais,
	sincronizarCestsGlobais,
} from "./cest-globais.js";

vi.mock("@/repositories/cest-repositories.js");

function registroGlobal(
	parcial: Partial<CEST> & Pick<CEST, "id" | "codigo">,
): CEST {
	return {
		idempresa: null,
		inativo: 0,
		descricao: "antiga",
		descricaoncm: "0000",
		...parcial,
	};
}

describe("cest-globais", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("carrega a tabela oficial com os códigos de bebida vigentes", () => {
		const dados = carregarCestsGlobaisJson();
		const registros = montarCestsGlobais();
		const porCodigo = new Map(registros.map((item) => [item.codigo, item]));

		expect(dados.fonte).toContain("Convênio ICMS 142/2018");
		expect(dados.atualizadoAte).toContain("107/26");
		expect(registros.length).toBeGreaterThanOrEqual(1046);
		expect(porCodigo.get("0301002")?.descricao).toBe("Refrigerante em lata");
		expect(porCodigo.get("0302101")?.descricao).toBe(
			"Cerveja em garrafa de vidro descartável",
		);
		expect(porCodigo.get("0302103")?.descricao).toBe("Cerveja em lata");
		expect(porCodigo.get("0302201")?.descricao).toBe(
			"Cerveja sem álcool em garrafa de vidro descartável",
		);
		expect(porCodigo.get("0302100")).toMatchObject({
			descricao: "Cerveja em garrafa de vidro retornável",
			inativo: 0,
		});
		expect(porCodigo.get("0301100")?.inativo).toBe(0);
		expect(porCodigo.get("0302200")?.inativo).toBe(0);
	});

	it("mantém no arquivo os códigos que saíram da tabela oficial como inativos", () => {
		const porCodigo = new Map(
			montarCestsGlobais().map((item) => [item.codigo, item]),
		);

		expect(porCodigo.get("0300100")?.inativo).toBe(1);
		expect(porCodigo.get("1702201")?.inativo).toBe(1);
	});

	it("preserva o id do código já existente e insere código novo com UUID", async () => {
		const idAntigo = "c0000001-0000-4000-8000-000000000123";
		vi.mocked(cestRepo.listarCestsGlobais).mockResolvedValue([
			registroGlobal({
				id: idAntigo,
				codigo: "0302100",
				descricao: "Cerveja",
				descricaoncm: "22030000",
			}),
		]);
		vi.mocked(cestRepo.atualizarCest).mockResolvedValue(
			registroGlobal({ id: idAntigo, codigo: "0302100" }),
		);
		vi.mocked(cestRepo.criarCestsEmLote).mockResolvedValue([]);

		await sincronizarCestsGlobais();

		expect(cestRepo.atualizarCest).toHaveBeenCalledWith(
			idAntigo,
			expect.objectContaining({
				descricao: "Cerveja em garrafa de vidro retornável",
				inativo: 0,
			}),
		);

		const loteNovo = vi.mocked(cestRepo.criarCestsEmLote).mock.calls[0]?.[0] ?? [];
		const novo2103 = loteNovo.find((item) => item.codigo === "0302103");
		expect(novo2103).toBeDefined();
		expect(novo2103?.id).not.toBe(idAntigo);
		expect(novo2103?.id).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
		);
		expect(loteNovo.some((item) => item.codigo === "0302100")).toBe(false);
	});

	it("inativa código global que não está no arquivo oficial", async () => {
		vi.mocked(cestRepo.listarCestsGlobais).mockResolvedValue([
			registroGlobal({
				id: "id-sumiu",
				codigo: "9999999",
				descricao: "Código inexistente",
				inativo: 0,
			}),
		]);
		vi.mocked(cestRepo.atualizarCest).mockResolvedValue(
			registroGlobal({ id: "id-sumiu", codigo: "9999999", inativo: 1 }),
		);
		vi.mocked(cestRepo.criarCestsEmLote).mockResolvedValue([]);

		await sincronizarCestsGlobais();

		expect(cestRepo.atualizarCest).toHaveBeenCalledWith("id-sumiu", {
			inativo: 1,
		});
	});
});
