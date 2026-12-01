import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/repositories/connection.js";
import {
	garantirRegrasFiscaisOperacionaisSeed,
	REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO,
} from "@/service/fiscal/garantir-regras-fiscais-seed.js";

vi.mock("@/repositories/connection.js", () => ({
	db: {
		execute: vi.fn(),
	},
}));

describe("garantir-regras-fiscais-seed", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("exporta as 5 regras estruturais nacionais padrão validadas", () => {
		const ruleIds = REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO.map((r) => r.ruleId);
		expect(ruleIds).toEqual([
			"NAC-DIFAL-EC87-NAO-CONTRIB-CRT3",
			"NAC-DIFAL-EC87-SN-STF-ADI5469",
			"NAC-ST-ANTERIOR-5405-6404",
			"NAC-ST-ANTERIOR-CSOSN-500",
			"NAC-ST-ANTERIOR-CST-60",
		]);
		for (const regra of REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO) {
			expect(regra.status).toBe("validado");
			expect(regra.condicoes.escopo).toBe("estrutural");
			expect(regra.fontes?.length).toBeGreaterThan(0);
		}
	});

	it("executa INSERT idempotente com ON CONFLICT (rule_id) DO NOTHING contendo todas as regras", async () => {
		vi.mocked(db.execute).mockResolvedValue([] as never);

		await garantirRegrasFiscaisOperacionaisSeed();

		expect(db.execute).toHaveBeenCalledTimes(1);
		const sqlQuery = vi.mocked(db.execute).mock.calls[0]?.[0] as {
			queryChunks?: Array<{ value?: string[] }>;
		};
		const textoSql = (sqlQuery?.queryChunks ?? [])
			.flatMap((chunk) => chunk.value ?? [])
			.join(" ");

		expect(textoSql).toContain('ON CONFLICT ("rule_id") DO NOTHING');
		for (const regra of REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO) {
			expect(textoSql).toContain(regra.ruleId);
		}
		expect(textoSql).toContain("MG-ICMS-ST-22084000-001");
		expect(textoSql).toContain("NAC-ICMS-ST-INTERNA-54-GENERICA");
	});
});
