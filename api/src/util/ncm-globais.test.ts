import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NCM } from "@/model/ncm-model.js";
import * as ncmRepo from "@/repositories/ncm-repositories.js";
import {
	carregarNcmsGlobaisJson,
	montarNcmsGlobais,
	normalizarCodigoNcm,
	sincronizarNcmsGlobais,
	TOTAL_NCM_OITO_DIGITOS,
	TOTAL_NCM_OFICIAL,
} from "./ncm-globais.js";

vi.mock("@/repositories/ncm-repositories.js");

function registroGlobal(
	parcial: Partial<NCM> & Pick<NCM, "id" | "codigo">,
): NCM {
	return {
		idempresa: null,
		codigoexcecao: null,
		currenttimemillis: null,
		descricao: "antiga",
		idnaturezaoperacaoestado: null,
		idtabelamva: null,
		inativo: 0,
		modalidadebcicmsst: null,
		percentualimpostoaproximado: null,
		percentualmva: null,
		percentualreducaomva: null,
		percimpostoaproximportacao: null,
		tipo: null,
		datainicio: null,
		datafim: null,
		ato: null,
		...parcial,
	};
}

describe("ncm-globais", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("valida o JSON oficial com 15.157 registros e 10.516 códigos de 8 dígitos", () => {
		const dados = carregarNcmsGlobaisJson();
		const registros = montarNcmsGlobais();

		expect(dados.Nomenclaturas).toHaveLength(TOTAL_NCM_OFICIAL);
		expect(registros).toHaveLength(TOTAL_NCM_OFICIAL);
		expect(registros.filter((item) => item.codigo.length === 8)).toHaveLength(
			TOTAL_NCM_OITO_DIGITOS,
		);
		expect(dados.Ato).toContain("948/2026");
	});

	it("normaliza código com e sem ponto para o mesmo valor", () => {
		expect(normalizarCodigoNcm("2202.10.00")).toBe("22021000");
		expect(normalizarCodigoNcm("22021000")).toBe("22021000");
		expect(
			montarNcmsGlobais().some((item) => item.codigo === "22021000"),
		).toBe(true);
	});

	it("preserva o id do código global já existente", async () => {
		const idAntigo = "ncm-existente-22021000";
		vi.mocked(ncmRepo.listarNcmsGlobais).mockResolvedValue([
			registroGlobal({
				id: idAntigo,
				codigo: "22021000",
				descricao: "antiga",
			}),
		]);
		vi.mocked(ncmRepo.atualizarNcm).mockResolvedValue(
			registroGlobal({ id: idAntigo, codigo: "22021000" }),
		);
		vi.mocked(ncmRepo.criarNcmsEmLote).mockResolvedValue([]);

		await sincronizarNcmsGlobais();

		expect(ncmRepo.atualizarNcm).toHaveBeenCalledWith(
			idAntigo,
			expect.objectContaining({
				codigo: "22021000",
			}),
		);

		const loteNovo = vi.mocked(ncmRepo.criarNcmsEmLote).mock.calls[0]?.[0] ?? [];
		expect(loteNovo.some((item) => item.codigo === "22021000")).toBe(false);
		expect(loteNovo.length).toBe(TOTAL_NCM_OFICIAL - 1);
	});
});
