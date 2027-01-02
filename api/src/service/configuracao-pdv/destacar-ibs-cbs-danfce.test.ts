import { beforeEach, describe, expect, it, vi } from "vitest";
import * as configuracaoRepository from "@/repositories/configuracao-pdv-repositories.js";
import { empresaDestacaIbsCbsDanfce } from "./destacar-ibs-cbs-danfce.js";

vi.mock("@/repositories/configuracao-pdv-repositories.js");

describe("empresaDestacaIbsCbsDanfce", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("fica ligada quando a empresa ainda não tem configuração", async () => {
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoPdvPorEmpresa,
		).mockResolvedValue(undefined);

		await expect(empresaDestacaIbsCbsDanfce("emp-1")).resolves.toBe(true);
	});

	it("fica ligada quando o valor persistido é 1", async () => {
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoPdvPorEmpresa,
		).mockResolvedValue({ destacaribscbsdannfce: 1 } as never);

		await expect(empresaDestacaIbsCbsDanfce("emp-1")).resolves.toBe(true);
	});

	it("desliga só quando o valor persistido é 0", async () => {
		vi.mocked(
			configuracaoRepository.buscarConfiguracaoPdvPorEmpresa,
		).mockResolvedValue({ destacaribscbsdannfce: 0 } as never);

		await expect(empresaDestacaIbsCbsDanfce("emp-1")).resolves.toBe(false);
	});
});
