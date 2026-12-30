import { beforeEach, describe, expect, it, vi } from "vitest";
import * as ncmRepo from "@/repositories/ncm-repositories.js";
import { validarNcmCatalogoVigente } from "./validar-ncm-catalogo.js";

vi.mock("@/repositories/ncm-repositories.js");
vi.mock("@/util/ncm-globais.js", async () => {
	const actual = await vi.importActual<typeof import("./ncm-globais.js")>(
		"./ncm-globais.js",
	);
	return {
		...actual,
		garantirNcmsGlobais: vi.fn().mockResolvedValue(undefined),
	};
});

describe("validarNcmCatalogoVigente", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("aceita NCM vazio", async () => {
		await expect(
			validarNcmCatalogoVigente("emp-1", null),
		).resolves.toBeNull();
	});

	it("recusa NCM fora da tabela vigente", async () => {
		vi.mocked(ncmRepo.buscarNcmPorCodigo).mockResolvedValue(undefined);

		await expect(
			validarNcmCatalogoVigente("emp-1", "99999999"),
		).resolves.toContain("não encontrado na tabela oficial vigente");
	});

	it("aceita NCM vigente com ou sem ponto", async () => {
		vi.mocked(ncmRepo.buscarNcmPorCodigo).mockResolvedValue({
			id: "ncm-1",
			codigo: "22021000",
		} as never);

		await expect(
			validarNcmCatalogoVigente("emp-1", "2202.10.00"),
		).resolves.toBeNull();
		expect(ncmRepo.buscarNcmPorCodigo).toHaveBeenCalledWith(
			"emp-1",
			"22021000",
		);
	});
});
