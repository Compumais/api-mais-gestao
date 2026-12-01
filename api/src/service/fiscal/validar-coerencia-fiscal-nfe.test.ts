import { describe, expect, it } from "vitest";
import {
	type ItemCoerenciaFiscalNfe,
	validarCoerenciaFiscalNfe,
} from "@/service/fiscal/validar-coerencia-fiscal-nfe.js";

function itemBase(
	parcial: Partial<ItemCoerenciaFiscalNfe> = {},
): ItemCoerenciaFiscalNfe {
	return {
		descricao: "PRODUTO TESTE",
		ncm: "61091000",
		cfop: "5102",
		unidade: "UN",
		quantidade: 1,
		valorUnitario: 100,
		csosn: "102",
		orig: 0,
		...parcial,
	};
}

describe("validarCoerenciaFiscalNfe — matriz de compatibilidade fiscal", () => {
	describe("NFC-e (modelo 65) — Rej. 725", () => {
		const cfopsPermitidos = [
			"5101",
			"5102",
			"5103",
			"5104",
			"5115",
			"5405",
			"5656",
			"5667",
			"5933",
			"5949",
		];

		it.each(
			cfopsPermitidos,
		)("aceita CFOP permitido na NFC-e: %s", (cfopPermitido) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				modelo: "65",
				itens: [
					itemBase({
						cfop: cfopPermitido,
						csosn: cfopPermitido === "5405" ? "500" : "102",
						cest: cfopPermitido === "5405" ? "0200400" : undefined,
					}),
				],
			});

			expect(validacoes.some((v) => v.code === "CFOP_NFCE_INVALIDO")).toBe(
				false,
			);
		});

		it.each([
			"5105",
			"5401",
			"6102",
		])("bloqueia CFOP não permitido na NFC-e (%s) com CFOP_NFCE_INVALIDO", (cfopProibido) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				modelo: "65",
				itens: [itemBase({ cfop: cfopProibido })],
			});

			const erro = validacoes.find((v) => v.code === "CFOP_NFCE_INVALIDO");
			expect(erro).toBeDefined();
			expect(erro?.status).toBe("INCONSISTENCIA");
			expect(erro?.actual).toBe(cfopProibido);
		});

		it("não dispara CFOP_NFCE_INVALIDO na NF-e modelo 55 (padrão)", () => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [itemBase({ cfop: "5401" })],
			});

			expect(validacoes.some((v) => v.code === "CFOP_NFCE_INVALIDO")).toBe(
				false,
			);
		});
	});

	describe("indIEDest = 9 (não contribuinte) — Rej. 600 e Rej. 508", () => {
		it.each([
			"102",
			"103",
			"300",
			"400",
			"500",
		])("aceita CSOSN %s para não contribuinte (Rej. 600)", (csosn) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6102",
						csosn,
						cest: csosn === "500" ? "0200400" : undefined,
					}),
				],
			});

			expect(validacoes.some((v) => v.code === "CSOSN_NAO_CONTRIBUINTE")).toBe(
				false,
			);
		});

		it.each([
			"101",
			"201",
			"202",
			"203",
			"900",
		])("bloqueia CSOSN %s para não contribuinte com CSOSN_NAO_CONTRIBUINTE (Rej. 600)", (csosn) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6102",
						csosn,
						cest: ["201", "202", "203"].includes(csosn) ? "0200400" : undefined,
					}),
				],
			});

			const erro = validacoes.find((v) => v.code === "CSOSN_NAO_CONTRIBUINTE");
			expect(erro).toBeDefined();
			expect(erro?.status).toBe("INCONSISTENCIA");
		});

		it.each([
			"00",
			"20",
			"40",
			"41",
			"60",
			"61",
		])("aceita CST %s para não contribuinte (Rej. 508)", (cst) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6102",
						csosn: undefined,
						cst,
						cest: cst === "60" ? "0200400" : undefined,
					}),
				],
			});

			expect(validacoes.some((v) => v.code === "CST_NAO_CONTRIBUINTE")).toBe(
				false,
			);
		});

		it.each([
			"10",
			"30",
			"50",
			"51",
			"70",
			"90",
		])("bloqueia CST %s para não contribuinte com CST_NAO_CONTRIBUINTE (Rej. 508)", (cst) => {
			const validacoes = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6102",
						csosn: undefined,
						cst,
						cest: ["10", "30", "70"].includes(cst) ? "0200400" : undefined,
					}),
				],
			});

			const erro = validacoes.find((v) => v.code === "CST_NAO_CONTRIBUINTE");
			expect(erro).toBeDefined();
			expect(erro?.status).toBe("INCONSISTENCIA");
		});

		it("não dispara Rej. 508/600 quando indIEDest é 1 ou omitido", () => {
			const comIe = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 2,
				indIEDest: 1,
				itens: [
					itemBase({
						cfop: "6102",
						csosn: "101",
						pCredSN: 2.5,
						vCredICMSSN: 2.5,
					}),
				],
			});
			const omitido = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 2,
				itens: [
					itemBase({
						cfop: "6102",
						csosn: undefined,
						cst: "51",
						pDif: 100,
					}),
				],
			});

			expect(comIe.some((v) => v.code === "CSOSN_NAO_CONTRIBUINTE")).toBe(
				false,
			);
			expect(omitido.some((v) => v.code === "CST_NAO_CONTRIBUINTE")).toBe(
				false,
			);
		});
	});

	describe("campos obrigatórios por CST e CSOSN", () => {
		it("CST 20 sem pRedBC falha; com percentualReducaoBcIcms e aliquotaIcms passa", () => {
			const semReducao = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "20",
						aliquotaIcms: 18,
					}),
				],
			});
			expect(
				semReducao.some(
					(v) =>
						v.code === "CST_CAMPO_OBRIGATORIO" &&
						v.field === "itens[0].pRedBC" &&
						v.status === "INCONSISTENCIA",
				),
			).toBe(true);

			const completo = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "20",
						percentualReducaoBcIcms: 58.82,
						aliquotaIcms: 18,
					}),
				],
			});
			expect(completo.some((v) => v.code === "CST_CAMPO_OBRIGATORIO")).toBe(
				false,
			);
		});

		it("CST 51 exige pDif / percentualDiferimento", () => {
			const faltando = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [itemBase({ csosn: undefined, cst: "51" })],
			});
			expect(
				faltando.some(
					(v) =>
						v.code === "CST_CAMPO_OBRIGATORIO" && v.field === "itens[0].pDif",
				),
			).toBe(true);

			const ok = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "51",
						percentualDiferimento: 100,
					}),
				],
			});
			expect(ok.some((v) => v.code === "CST_CAMPO_OBRIGATORIO")).toBe(false);
		});

		it("CST 10, 30 e 70 exigem campos de ST e pRedBC (para 70), sem duplicar erro de CEST", () => {
			const cst70Incompleto = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5401",
						csosn: undefined,
						cst: "70",
						aliquotaIcms: 18,
					}),
				],
			});
			const camposCest = cst70Incompleto.filter(
				(v) => v.field === "itens[0].cest",
			);
			expect(camposCest).toHaveLength(1);
			expect(camposCest[0]?.code).toBe("CEST_OBRIGATORIO");
			expect(
				cst70Incompleto.some(
					(v) =>
						v.code === "CST_CAMPO_OBRIGATORIO" && v.field === "itens[0].pRedBC",
				),
			).toBe(true);

			const cst10Completo = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5401",
						csosn: undefined,
						cst: "10",
						cest: "0200400",
						aliquotaIcms: 18,
						aliquotaIcmsProprioSt: 18,
						percentualMvaSt: 40,
						baseIcmsSt: 140,
						aliquotaIcmsSt: 18,
						valorIcmsSt: 7.2,
					}),
				],
			});
			expect(cst10Completo.some((v) => v.status === "INCONSISTENCIA")).toBe(
				false,
			);
		});

		it("CSTs monofásicos (02, 15, 53, 61) exigem seus campos obrigatórios", () => {
			const faltando02 = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [itemBase({ csosn: undefined, cst: "02" })],
			});
			expect(
				faltando02.filter((v) => v.code === "CST_CAMPO_OBRIGATORIO"),
			).toHaveLength(3);

			const completo15 = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "15",
						qBCMono: 100,
						adRemICMS: 1.2,
						vICMSMono: 120,
						qBCMonoReten: 100,
						adRemICMSReten: 0.5,
						valorIcmsMonoReten: 50,
					}),
				],
			});
			expect(completo15.some((v) => v.code === "CST_CAMPO_OBRIGATORIO")).toBe(
				false,
			);

			const faltando53 = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [itemBase({ csosn: undefined, cst: "53" })],
			});
			expect(
				faltando53.filter((v) => v.code === "CST_CAMPO_OBRIGATORIO"),
			).toHaveLength(3);

			const completo61 = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "61",
						qBCMonoRet: 50,
						adRemICMSRet: 1.1,
						valorIcmsMonoRet: 55,
					}),
				],
			});
			expect(completo61.some((v) => v.code === "CST_CAMPO_OBRIGATORIO")).toBe(
				false,
			);
		});

		it("CSOSN 101, 201, 202, 203 e 900 seguem a matriz", () => {
			const csosn101SemCredito = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [itemBase({ csosn: "101" })],
			});
			expect(
				csosn101SemCredito.some(
					(v) =>
						v.code === "CSOSN_CAMPO_OBRIGATORIO" &&
						v.field === "itens[0].pCredSN",
				),
			).toBe(true);

			const csosn201SemCredito = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5401",
						csosn: "201",
						cest: "0200400",
						aliquotaIcmsProprioSt: 18,
						percentualMvaSt: 40,
						baseIcmsSt: 140,
						aliquotaIcmsSt: 18,
						valorIcmsSt: 7.2,
					}),
				],
			});
			expect(
				csosn201SemCredito.filter((v) => v.code === "CSOSN_CAMPO_OBRIGATORIO"),
			).toHaveLength(2);

			const csosn900 = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [itemBase({ csosn: "900" })],
			});
			expect(csosn900).toHaveLength(0);
		});

		it.each([
			"201",
			"202",
			"203",
		])("CSOSN %s sem vBCST/pICMSST/vICMSST bloqueia antes do XML (evita erro N10c)", (csosn) => {
			const semSt = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5401",
						csosn,
						cest: "0200400",
						...(csosn === "201" ? { pCredSN: 2.5, vCredICMSSN: 2.5 } : {}),
					}),
				],
			});

			const camposFaltantes = semSt
				.filter(
					(v) =>
						v.code === "CSOSN_CAMPO_OBRIGATORIO" &&
						v.status === "INCONSISTENCIA",
				)
				.map((v) => v.field);

			expect(camposFaltantes).toContain("itens[0].baseIcmsSt");
			expect(camposFaltantes).toContain("itens[0].aliquotaIcmsSt");
			expect(camposFaltantes).toContain("itens[0].valorIcmsSt");

			const completo = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5401",
						csosn,
						cest: "0200400",
						...(csosn === "201" ? { pCredSN: 2.5, vCredICMSSN: 2.5 } : {}),
						aliquotaIcmsProprioSt: 18,
						percentualMvaSt: 40,
						baseIcmsSt: 140,
						aliquotaIcmsSt: 18,
						valorIcmsSt: 7.2,
					}),
				],
			});

			expect(
				completo.some(
					(v) =>
						v.code === "CSOSN_CAMPO_OBRIGATORIO" &&
						v.status === "INCONSISTENCIA",
				),
			).toBe(false);
		});

		it("CST 60 e CSOSN 500 geram ATENCAO (não bloqueante) para vBCSTRet/vICMSSTRet ausentes e ignoram CFOP_ST_SEM_VALOR", () => {
			const csosn500SemRet = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5405",
						csosn: "500",
						cest: "0200400",
					}),
				],
			});
			expect(csosn500SemRet.some((v) => v.status === "INCONSISTENCIA")).toBe(
				false,
			);
			expect(csosn500SemRet.some((v) => v.code === "CFOP_ST_SEM_VALOR")).toBe(
				false,
			);
			expect(
				csosn500SemRet.filter(
					(v) => v.code === "CSOSN_CAMPO_OBRIGATORIO" && v.status === "ATENCAO",
				),
			).toHaveLength(2);

			const cst60ComRet = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6404",
						csosn: undefined,
						cst: "60",
						cest: "0200400",
						vBCSTRet: 100,
						vICMSSTRet: 18,
					}),
				],
			});
			expect(cst60ComRet).toHaveLength(0);
		});
	});

	describe("validação cruzada CST/CSOSN por regime e normalização de 4 dígitos", () => {
		it("CRT 3 rejeita CST de 3 dígitos (ex.: cst '102') e CST inválido com CRT_CST_CSOSN mesmo sem indIEDest=9", () => {
			const cst102 = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						csosn: undefined,
						cst: "102",
					}),
				],
			});
			expect(
				cst102.some(
					(v) =>
						v.code === "CRT_CST_CSOSN" &&
						v.status === "INCONSISTENCIA" &&
						v.field === "itens[0].cst",
				),
			).toBe(true);

			const cst102NaoContrib = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 2,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "6102",
						csosn: undefined,
						cst: "102",
					}),
				],
			});
			expect(
				cst102NaoContrib.some(
					(v) => v.code === "CRT_CST_CSOSN" && v.status === "INCONSISTENCIA",
				),
			).toBe(true);

			const cst060Normalizado = validarCoerenciaFiscalNfe({
				crt: 3,
				idDest: 1,
				itens: [
					itemBase({
						cfop: "5405",
						csosn: undefined,
						cst: "060",
						cest: "0200400",
						vBCSTRet: 100,
						vICMSSTRet: 18,
					}),
				],
			});
			expect(cst060Normalizado).toHaveLength(0);
		});

		it("CRT 1 rejeita CSOSN de 2 dígitos ou inválido (ex.: '00', '99') com CRT_CST_CSOSN", () => {
			for (const csosnInvalido of ["00", "99", "999"]) {
				const resultado = validarCoerenciaFiscalNfe({
					crt: 1,
					idDest: 1,
					itens: [itemBase({ csosn: csosnInvalido })],
				});
				expect(
					resultado.some(
						(v) =>
							v.code === "CRT_CST_CSOSN" &&
							v.status === "INCONSISTENCIA" &&
							v.field === "itens[0].csosn",
					),
				).toBe(true);
			}
		});

		it("CRT 1 normaliza CSOSN '0500' para '500' inclusive com indIEDest=9", () => {
			const resultado = validarCoerenciaFiscalNfe({
				crt: 1,
				idDest: 1,
				indIEDest: 9,
				itens: [
					itemBase({
						cfop: "5405",
						csosn: "0500",
						cest: "0200400",
						vBCSTRet: 100,
						vICMSSTRet: 18,
					}),
				],
			});
			expect(resultado).toHaveLength(0);
		});
	});
});
