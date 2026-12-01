import { describe, expect, it } from "vitest";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { avaliarEmissaoFiscal } from "./avaliar-emissao-fiscal.js";
import { REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO } from "./garantir-regras-fiscais-seed.js";
import type { RegraFiscalResolvida } from "./resolver-regras-fiscais.js";

const REGRAS_NACIONAIS: RegraFiscalResolvida[] = [
	{
		ruleId: "NAC-CFOP-IDDEST-001",
		prioridade: 10,
		vigenciaInicio: "2006-01-01",
		status: "validado",
		condicoes: { escopo: "estrutural", tipo: "cfop_vs_id_dest" },
		resultado: {},
		fontes: [
			{
				orgao: "CONFAZ",
				url: "https://www.confaz.fazenda.gov.br/",
				tipo: "Ajuste SINIEF",
			},
		],
	},
	{
		ruleId: "NAC-CRT-CSOSN-001",
		prioridade: 10,
		vigenciaInicio: "2006-01-01",
		status: "validado",
		condicoes: { escopo: "estrutural", tipo: "crt_csosn" },
		resultado: {},
	},
];

function itemBase(parcial: Partial<ItemPayloadNfe> = {}): ItemPayloadNfe {
	return {
		descricao: "CACHAÇA CARVALHO PET 1 LITRO",
		ncm: "22084000",
		cest: "0200400",
		cfop: "5401",
		unidade: "UN",
		quantidade: 3,
		valorUnitario: 25,
		csosn: "102",
		orig: 0,
		...parcial,
	};
}

describe("avaliarEmissaoFiscal", () => {
	it("XML homologação MG: totais OK, 5401+102+vST0 não confirma ST e bloqueia", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "nfe-homolog-mg",
			dataOperacao: "2026-08-19T18:17:06-03:00",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({ quantidade: 3, valorUnitario: 25 }),
				itemBase({
					descricao: "CACHAÇA BALSAMO 750ML",
					quantidade: 2,
					valorUnitario: 45,
				}),
				itemBase({
					descricao: "CACHAÇA CARVALHO 750 ML",
					quantidade: 3,
					valorUnitario: 45,
				}),
				itemBase({
					descricao: "KIT 175ML",
					quantidade: 1,
					valorUnitario: 70,
				}),
				itemBase({
					descricao: "KIT 50ML",
					quantidade: 1,
					valorUnitario: 60,
				}),
			],
			totaisInformados: { vProd: 430, vNF: 430 },
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some(
				(item) => item.code === "TOTAIS_OK" && item.status === "VALIDO",
			),
		).toBe(true);
		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_ST_SEM_VALOR"),
		).toBe(true);
		expect(relatorio.classificacao_final).toBe("REGRA_FISCAL_NAO_CONFIRMADA");
		expect(relatorio.permitir_transmissao).toBe(false);
		expect(relatorio.decisao.st).toBe("INDETERMINADA");
	});

	it("venda interna com CFOP 6xxx é inconsistência confirmada", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "cfop-uf",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase({ cfop: "6102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(true);
		expect(relatorio.classificacao_final).toBe("ERRO_DE_CONFIGURACAO");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("venda interna com CFOP 6xxx liberada por interestadualdestmesmauf", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "cfop-uf-liberado",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase({ cfop: "6914", csosn: "102", cest: undefined })],
			cfopsInterestadualMesmaUf: new Set(["6914"]),
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(false);
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("idDest=1 + contribuinte outra UF sem pickup presencial bloqueia (521)", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "iddest-521-internet",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 1,
			indPres: 2,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		const bloqueio521 = relatorio.validacoes.find(
			(item) => item.code === "IDDEST_521",
		);
		expect(bloqueio521).toBeDefined();
		expect(bloqueio521?.message).toContain("6102");
		expect(bloqueio521?.message).toContain("modFrete=9");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("retirada presencial sem frete + contribuinte outra UF + 5102 não bloqueia 521", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "retirada-sem-frete",
			dataOperacao: "2026-09-05",
			crt: 1,
			ufEmitente: "SP",
			ufDestinatario: "MG",
			idDest: 1,
			indPres: 1,
			modFrete: 9,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "IDDEST_521"),
		).toBe(false);
		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(false);
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("presencial consumidor final outra UF com 5102 e idDest=1 não bloqueia por 521", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "iddest-5102-presencial",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 1,
			indPres: 1,
			indIEDest: 9,
			consumidorFinal: true,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "IDDEST_521"),
		).toBe(false);
		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(false);
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("presencial isento outra UF com 5102 e idDest=1 não bloqueia por 521", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "iddest-5102-isento",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 1,
			indPres: 1,
			indIEDest: 2,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "IDDEST_521"),
		).toBe(false);
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("nota 12408: presencial + frete emitente + contribuinte outra UF + 5102 bloqueia 521", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "nfe-12408",
			dataOperacao: "2026-10-08",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 1,
			indPres: 1,
			modFrete: 0,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			totais: { frete: 1400 },
			regras: REGRAS_NACIONAIS,
		});

		const bloqueio521 = relatorio.validacoes.find(
			(item) => item.code === "IDDEST_521",
		);
		expect(bloqueio521).toBeDefined();
		expect(bloqueio521?.message).toContain("6102");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("presencial com entrega outra UF + idDest=1 + contribuinte bloqueia 521", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "iddest-521-entrega",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			ufLocalEntrega: "SP",
			idDest: 1,
			indPres: 1,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "IDDEST_521"),
		).toBe(true);
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("contribuinte outra UF com CFOP 5102 e idDest interestadual bloqueia pedindo 6xxx", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "cfop-521",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 2,
			indPres: 2,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		const cfopIdDest = relatorio.validacoes.find(
			(item) => item.code === "CFOP_IDDEST",
		);
		expect(cfopIdDest).toBeDefined();
		expect(cfopIdDest?.message).toContain("CFOP 6xxx");
		expect(cfopIdDest?.message).toContain("6102");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("override idDest=2 com CFOP 5102 bloqueia por CFOP_IDDEST", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "override-iddest-2",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 2,
			indPres: 1,
			indIEDest: 1,
			itens: [itemBase({ cfop: "5102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(true);
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("CFOP 6102 com idDest interestadual é aceito", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "cfop-6102",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 2,
			indIEDest: 1,
			itens: [itemBase({ cfop: "6102", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "CFOP_IDDEST"),
		).toBe(false);
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("CRT 1 com CST 00 é inconsistência", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "crt-cst",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [
				itemBase({
					cfop: "5102",
					cst: "00",
					csosn: "102",
					cest: undefined,
				}),
			],
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "CRT_CST_CSOSN"),
		).toBe(true);
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("regra de ST validada vigente libera 5401+102+vST0", () => {
		const regraSt: RegraFiscalResolvida = {
			ruleId: "MG-ICMS-ST-22084000-001",
			prioridade: 200,
			vigenciaInicio: "2020-01-01",
			status: "validado",
			condicoes: {
				escopo: "operacao",
				uf_emitente: "MG",
				uf_destinatario: "MG",
				ncm: "22084000",
				cfop_prefixo: "54",
			},
			resultado: {
				st_aplicavel: true,
				fcp_aplicavel: false,
			},
			fontes: [{ orgao: "SEF/MG", url: "https://www.fazenda.mg.gov.br/" }],
		};

		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "st-confirmada",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase()],
			regras: [...REGRAS_NACIONAIS, regraSt],
		});

		expect(relatorio.decisao.st).toBe("CONFIRMADA");
		expect(relatorio.permitir_transmissao).toBe(true);
	});

	it("regra com vigencia_fim anterior à dhEmi não confirma ST", () => {
		const regraExpirada: RegraFiscalResolvida = {
			ruleId: "MG-ICMS-ST-22084000-OLD",
			prioridade: 200,
			vigenciaInicio: "2010-01-01",
			vigenciaFim: "2020-12-31",
			status: "validado",
			condicoes: {
				escopo: "operacao",
				ncm: "22084000",
				uf_emitente: "MG",
			},
			resultado: { st_aplicavel: true, fcp_aplicavel: false },
		};

		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "st-expirada",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase()],
			regras: [...REGRAS_NACIONAIS, regraExpirada],
		});

		expect(relatorio.classificacao_final).toBe("REGRA_FISCAL_NAO_CONFIRMADA");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("totais divergentes são bug de sistema e bloqueiam", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "totais",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase({ cfop: "5102", cest: undefined, ncm: "61091000" })],
			totaisInformados: { vNF: 1 },
			regras: REGRAS_NACIONAIS,
		});

		expect(
			relatorio.validacoes.some((item) => item.code === "TOTAL_DIVERGENTE"),
		).toBe(true);
		expect(relatorio.classificacao_final).toBe("BUG_DE_SISTEMA");
		expect(relatorio.permitir_transmissao).toBe(false);
	});

	it("venda interna 5102+102 sem ST segue sem bloqueio", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "venda-simples",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [
				itemBase({
					cfop: "5102",
					cest: undefined,
					ncm: "61091000",
					descricao: "Camiseta",
				}),
			],
			regras: REGRAS_NACIONAIS,
		});

		expect(relatorio.permitir_transmissao).toBe(true);
		expect(relatorio.decisao.st).toBe("NAO_APLICAVEL");
	});

	it("R4.2: CRT 3 interestadual a consumidor final não contribuinte confirma DIFAL/FCP via NAC-DIFAL-EC87-NAO-CONTRIB-CRT3", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "difal-crt3",
			dataOperacao: "2026-08-19",
			crt: 3,
			ufEmitente: "SC",
			ufDestinatario: "RS",
			idDest: 2,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({
					cfop: "6102",
					csosn: undefined,
					cst: "00",
					cest: undefined,
					ncm: "61091000",
					aliquotaIcms: 12,
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});

		expect(relatorio.permitir_transmissao).toBe(true);
		expect(relatorio.classificacao_final).toBe("VALIDADO");
		expect(relatorio.decisao.difal).toBe("CONFIRMADA");
		expect(relatorio.decisao.fcp).toBe("CONFIRMADA");
		expect(relatorio.regras_aplicadas).toContain(
			"NAC-DIFAL-EC87-NAO-CONTRIB-CRT3",
		);
		expect(relatorio.regras_aplicadas).not.toContain(
			"NAC-DIFAL-EC87-SN-STF-ADI5469",
		);
	});

	it("R4.2: Simples Nacional interestadual não contribuinte confirma isenção DIFAL via ADI 5469 sem erro", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "difal-sn-adi5469",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "SC",
			ufDestinatario: "RS",
			idDest: 2,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({
					cfop: "6102",
					csosn: "102",
					cest: undefined,
					ncm: "61091000",
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});

		expect(relatorio.permitir_transmissao).toBe(true);
		expect(relatorio.classificacao_final).toBe("VALIDADO");
		expect(relatorio.decisao.difal).toBe("CONFIRMADA");
		expect(relatorio.regras_aplicadas).toContain(
			"NAC-DIFAL-EC87-SN-STF-ADI5469",
		);
		expect(relatorio.regras_aplicadas).not.toContain(
			"NAC-DIFAL-EC87-NAO-CONTRIB-CRT3",
		);
	});

	it("R4.2: 5405 + CSOSN 500 e 6404 + CST 60 confirmam ST anterior via regras estruturais sem CFOP_ST_SEM_VALOR", () => {
		const relatorioSn = avaliarEmissaoFiscal({
			operacaoId: "st-anterior-5405",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "SC",
			ufDestinatario: "SC",
			idDest: 1,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({
					cfop: "5405",
					csosn: "500",
					cest: "0200400",
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});

		expect(relatorioSn.permitir_transmissao).toBe(true);
		expect(relatorioSn.decisao.st).toBe("CONFIRMADA");
		expect(relatorioSn.decisao.fcp).toBe("CONFIRMADA");
		expect(relatorioSn.regras_aplicadas).toContain("NAC-ST-ANTERIOR-5405-6404");
		expect(relatorioSn.regras_aplicadas).toContain(
			"NAC-ST-ANTERIOR-CSOSN-500",
		);
		expect(
			relatorioSn.validacoes.some((v) => v.code === "CFOP_ST_SEM_VALOR"),
		).toBe(false);

		const relatorioNormal = avaliarEmissaoFiscal({
			operacaoId: "st-anterior-6404",
			dataOperacao: "2026-08-19",
			crt: 3,
			ufEmitente: "SC",
			ufDestinatario: "PR",
			idDest: 2,
			consumidorFinal: false,
			indIEDest: 1,
			itens: [
				itemBase({
					cfop: "6404",
					csosn: undefined,
					cst: "60",
					cest: "0200400",
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});

		expect(relatorioNormal.permitir_transmissao).toBe(true);
		expect(relatorioNormal.regras_aplicadas).toContain(
			"NAC-ST-ANTERIOR-5405-6404",
		);
		expect(relatorioNormal.regras_aplicadas).toContain(
			"NAC-ST-ANTERIOR-CST-60",
		);
	});

	it("R4.2: deduplica fontes quando múltiplos itens casam a mesma regra", () => {
		const relatorio = avaliarEmissaoFiscal({
			operacaoId: "dedup-fontes",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [
				itemBase({ cfop: "5102", csosn: "102", cest: undefined }),
				itemBase({ cfop: "5102", csosn: "102", cest: undefined }),
				itemBase({ cfop: "5102", csosn: "102", cest: undefined }),
			],
			regras: REGRAS_NACIONAIS,
		});

		expect(relatorio.fontes).toHaveLength(1);
		expect(relatorio.regras_aplicadas).toEqual([
			"NAC-CFOP-IDDEST-001",
			"NAC-CRT-CSOSN-001",
		]);
	});

	it("R4.1: encaminha modelo=65 (Rej. 725) e indIEDest=9 (Rej. 508/600) para validarCoerenciaFiscalNfe", () => {
		const nfceInvalida = avaliarEmissaoFiscal({
			operacaoId: "nfce-725",
			dataOperacao: "2026-08-19",
			crt: 1,
			modelo: "65",
			ufEmitente: "MG",
			ufDestinatario: "MG",
			idDest: 1,
			itens: [itemBase({ cfop: "5401", csosn: "102", cest: undefined })],
			regras: REGRAS_NACIONAIS,
		});
		expect(nfceInvalida.permitir_transmissao).toBe(false);
		expect(nfceInvalida.classificacao_final).toBe("ERRO_DE_CONFIGURACAO");
		expect(
			nfceInvalida.validacoes.some((v) => v.code === "CFOP_NFCE_INVALIDO"),
		).toBe(true);

		const rej600 = avaliarEmissaoFiscal({
			operacaoId: "rej-600",
			dataOperacao: "2026-08-19",
			crt: 1,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 2,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({
					cfop: "6102",
					csosn: "101",
					cest: undefined,
					pCredSN: 2,
					vCredICMSSN: 1.5,
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});
		expect(rej600.permitir_transmissao).toBe(false);
		expect(
			rej600.validacoes.some((v) => v.code === "CSOSN_NAO_CONTRIBUINTE"),
		).toBe(true);

		const rej508 = avaliarEmissaoFiscal({
			operacaoId: "rej-508",
			dataOperacao: "2026-08-19",
			crt: 3,
			ufEmitente: "MG",
			ufDestinatario: "SP",
			idDest: 2,
			consumidorFinal: true,
			indIEDest: 9,
			itens: [
				itemBase({
					cfop: "6102",
					csosn: undefined,
					cst: "10",
					cest: "0200400",
					aliquotaIcms: 12,
					baseIcmsSt: 100,
					aliquotaIcmsSt: 18,
					valorIcmsSt: 6,
				}),
			],
			regras: [...REGRAS_NACIONAIS, ...REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO],
		});
		expect(rej508.permitir_transmissao).toBe(false);
		expect(
			rej508.validacoes.some((v) => v.code === "CST_NAO_CONTRIBUINTE"),
		).toBe(true);
	});
});
