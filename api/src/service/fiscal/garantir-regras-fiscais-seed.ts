import { sql } from "drizzle-orm";
import { db } from "@/repositories/connection.js";
import type { RegraFiscalResolvida } from "@/service/fiscal/resolver-regras-fiscais.js";

export type RegraEstruturalNacionalSeed = RegraFiscalResolvida & {
	id: string;
	descricao: string;
};

export const REGRAS_ESTRUTURAIS_NACIONAIS_PADRAO: RegraEstruturalNacionalSeed[] =
	[
		{
			id: "00000000-0000-4000-8000-000000000030",
			ruleId: "NAC-DIFAL-EC87-NAO-CONTRIB-CRT3",
			descricao:
				"Nacional: DIFAL e FCP aplicáveis em operação interestadual a consumidor final não contribuinte no Regime Normal (EC 87/2015)",
			prioridade: 100,
			vigenciaInicio: "2016-01-01 00:00:00",
			vigenciaFim: null,
			status: "validado",
			condicoes: {
				escopo: "estrutural",
				id_dest: 2,
				consumidor_final: true,
				contribuinte_icms: false,
				regime_tributario: "NORMAL",
			},
			resultado: {
				difal_aplicavel: true,
				fcp_aplicavel: true,
			},
			fontes: [
				{
					tipo: "EC 87/2015 / Convênio ICMS 93/2015",
					orgao: "CONFAZ",
					url: "https://www.confaz.fazenda.gov.br/",
					vigencia_inicio: "2016-01-01",
				},
			],
		},
		{
			id: "00000000-0000-4000-8000-000000000031",
			ruleId: "NAC-DIFAL-EC87-SN-STF-ADI5469",
			descricao:
				"Nacional: isenção de DIFAL e FCP para Simples Nacional em operação interestadual a consumidor final não contribuinte (STF ADI 5469)",
			prioridade: 100,
			vigenciaInicio: "2016-01-01 00:00:00",
			vigenciaFim: null,
			status: "validado",
			condicoes: {
				escopo: "estrutural",
				id_dest: 2,
				consumidor_final: true,
				contribuinte_icms: false,
				regime_tributario: "SN",
			},
			resultado: {
				difal_aplicavel: false,
				fcp_aplicavel: false,
			},
			fontes: [
				{
					tipo: "STF ADI 5469 / Tema 517",
					orgao: "STF",
					url: "https://portal.stf.jus.br/",
					vigencia_inicio: "2016-01-01",
				},
			],
		},
		{
			id: "00000000-0000-4000-8000-000000000032",
			ruleId: "NAC-ST-ANTERIOR-5405-6404",
			descricao:
				"Nacional: mercadoria com ICMS ST cobrado anteriormente por substituição (CFOP 5405/6404) não gera nova cobrança de ST/FCP na saída",
			prioridade: 150,
			vigenciaInicio: "2016-01-01 00:00:00",
			vigenciaFim: null,
			status: "validado",
			condicoes: {
				escopo: "estrutural",
				cfop_lista: ["5405", "6404"],
			},
			resultado: {
				st_aplicavel: false,
				fcp_aplicavel: false,
			},
			fontes: [
				{
					tipo: "Ajuste SINIEF / Convênio ICMS 142/2018",
					orgao: "CONFAZ",
					url: "https://www.confaz.fazenda.gov.br/",
					vigencia_inicio: "2016-01-01",
				},
			],
		},
		{
			id: "00000000-0000-4000-8000-000000000033",
			ruleId: "NAC-ST-ANTERIOR-CSOSN-500",
			descricao:
				"Nacional: CSOSN 500 indica ICMS cobrado anteriormente por substituição tributária (sem destaque próprio de ST/FCP)",
			prioridade: 150,
			vigenciaInicio: "2016-01-01 00:00:00",
			vigenciaFim: null,
			status: "validado",
			condicoes: {
				escopo: "estrutural",
				csosn: "500",
			},
			resultado: {
				st_aplicavel: false,
				fcp_aplicavel: false,
			},
			fontes: [
				{
					tipo: "Ajuste SINIEF 07/2005 / CGSN",
					orgao: "CONFAZ / CGSN",
					url: "https://www.confaz.fazenda.gov.br/",
					vigencia_inicio: "2016-01-01",
				},
			],
		},
		{
			id: "00000000-0000-4000-8000-000000000034",
			ruleId: "NAC-ST-ANTERIOR-CST-60",
			descricao:
				"Nacional: CST 60 indica ICMS cobrado anteriormente por substituição tributária (sem destaque próprio de ST/FCP)",
			prioridade: 150,
			vigenciaInicio: "2016-01-01 00:00:00",
			vigenciaFim: null,
			status: "validado",
			condicoes: {
				escopo: "estrutural",
				cst: "60",
			},
			resultado: {
				st_aplicavel: false,
				fcp_aplicavel: false,
			},
			fontes: [
				{
					tipo: "Ajuste SINIEF 07/2005 / Convênio SINIEF s/n 1970",
					orgao: "CONFAZ",
					url: "https://www.confaz.fazenda.gov.br/",
					vigencia_inicio: "2016-01-01",
				},
			],
		},
	];

/**
 * Garante regras operacionais e estruturais nacionais e estaduais no banco.
 * Idempotente — executado na inicialização da avaliação fiscal.
 */
export async function garantirRegrasFiscaisOperacionaisSeed(): Promise<void> {
	await db.execute(sql`
		INSERT INTO "regrafiscal" (
			"id", "rule_id", "descricao", "prioridade", "vigencia_inicio", "vigencia_fim",
			"condicoes", "resultado", "fontes", "status", "versao"
		) VALUES
		(
			'00000000-0000-4000-8000-000000000010',
			'MG-ICMS-ST-22084000-001',
			'MG interna: ST para aguardente/cachaça (NCM 22084000) com CFOP 54xx',
			200,
			'2020-01-01 00:00:00',
			NULL,
			'{"escopo":"operacao","uf_emitente":"MG","uf_destinatario":"MG","ncm":"22084000","cfop_prefixo":"54","regime_tributario":"SN"}'::jsonb,
			'{"st_aplicavel":true,"fcp_aplicavel":false,"difal_aplicavel":false}'::jsonb,
			'[{"tipo":"RICMS/MG","orgao":"SEF/MG","url":"https://www.fazenda.mg.gov.br/","vigencia_inicio":"2020-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000011',
			'MG-ICMS-ST-SN-INTERNA-540-001',
			'MG interna: ST genérica para CFOP 54xx no Simples Nacional',
			100,
			'2020-01-01 00:00:00',
			NULL,
			'{"escopo":"operacao","uf_emitente":"MG","uf_destinatario":"MG","cfop_prefixo":"54","regime_tributario":"SN"}'::jsonb,
			'{"st_aplicavel":true,"fcp_aplicavel":false,"difal_aplicavel":false}'::jsonb,
			'[{"tipo":"RICMS/MG","orgao":"SEF/MG","url":"https://www.fazenda.mg.gov.br/","vigencia_inicio":"2020-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000020',
			'NAC-ICMS-ST-INTERNA-54-GENERICA',
			'Nacional: ST para operação interna com CFOP 54xx (qualquer UF e regime)',
			50,
			'2020-01-01 00:00:00',
			NULL,
			'{"escopo":"operacao","cfop_prefixo":"54"}'::jsonb,
			'{"st_aplicavel":true,"fcp_aplicavel":false,"difal_aplicavel":false}'::jsonb,
			'[{"tipo":"Ajuste SINIEF / RICMS","orgao":"CONFAZ / SEFAZ","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2020-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000021',
			'NAC-ICMS-ST-INTERESTADUAL-64-GENERICA',
			'Nacional: ST para operação interestadual com CFOP 64xx (qualquer UF e regime)',
			50,
			'2020-01-01 00:00:00',
			NULL,
			'{"escopo":"operacao","cfop_prefixo":"64"}'::jsonb,
			'{"st_aplicavel":true,"fcp_aplicavel":false,"difal_aplicavel":false}'::jsonb,
			'[{"tipo":"Convenio ICMS / Ajuste SINIEF","orgao":"CONFAZ","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2020-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000030',
			'NAC-DIFAL-EC87-NAO-CONTRIB-CRT3',
			'Nacional: DIFAL e FCP aplicáveis em operação interestadual a consumidor final não contribuinte no Regime Normal (EC 87/2015)',
			100,
			'2016-01-01 00:00:00',
			NULL,
			'{"escopo":"estrutural","id_dest":2,"consumidor_final":true,"contribuinte_icms":false,"regime_tributario":"NORMAL"}'::jsonb,
			'{"difal_aplicavel":true,"fcp_aplicavel":true}'::jsonb,
			'[{"tipo":"EC 87/2015 / Convênio ICMS 93/2015","orgao":"CONFAZ","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2016-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000031',
			'NAC-DIFAL-EC87-SN-STF-ADI5469',
			'Nacional: isenção de DIFAL e FCP para Simples Nacional em operação interestadual a consumidor final não contribuinte (STF ADI 5469)',
			100,
			'2016-01-01 00:00:00',
			NULL,
			'{"escopo":"estrutural","id_dest":2,"consumidor_final":true,"contribuinte_icms":false,"regime_tributario":"SN"}'::jsonb,
			'{"difal_aplicavel":false,"fcp_aplicavel":false}'::jsonb,
			'[{"tipo":"STF ADI 5469 / Tema 517","orgao":"STF","url":"https://portal.stf.jus.br/","vigencia_inicio":"2016-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000032',
			'NAC-ST-ANTERIOR-5405-6404',
			'Nacional: mercadoria com ICMS ST cobrado anteriormente por substituição (CFOP 5405/6404) não gera nova cobrança de ST/FCP na saída',
			150,
			'2016-01-01 00:00:00',
			NULL,
			'{"escopo":"estrutural","cfop_lista":["5405","6404"]}'::jsonb,
			'{"st_aplicavel":false,"fcp_aplicavel":false}'::jsonb,
			'[{"tipo":"Ajuste SINIEF / Convênio ICMS 142/2018","orgao":"CONFAZ","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2016-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000033',
			'NAC-ST-ANTERIOR-CSOSN-500',
			'Nacional: CSOSN 500 indica ICMS cobrado anteriormente por substituição tributária (sem destaque próprio de ST/FCP)',
			150,
			'2016-01-01 00:00:00',
			NULL,
			'{"escopo":"estrutural","csosn":"500"}'::jsonb,
			'{"st_aplicavel":false,"fcp_aplicavel":false}'::jsonb,
			'[{"tipo":"Ajuste SINIEF 07/2005 / CGSN","orgao":"CONFAZ / CGSN","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2016-01-01"}]'::jsonb,
			'validado',
			1
		),
		(
			'00000000-0000-4000-8000-000000000034',
			'NAC-ST-ANTERIOR-CST-60',
			'Nacional: CST 60 indica ICMS cobrado anteriormente por substituição tributária (sem destaque próprio de ST/FCP)',
			150,
			'2016-01-01 00:00:00',
			NULL,
			'{"escopo":"estrutural","cst":"60"}'::jsonb,
			'{"st_aplicavel":false,"fcp_aplicavel":false}'::jsonb,
			'[{"tipo":"Ajuste SINIEF 07/2005 / Convênio SINIEF s/n 1970","orgao":"CONFAZ","url":"https://www.confaz.fazenda.gov.br/","vigencia_inicio":"2016-01-01"}]'::jsonb,
			'validado',
			1
		)
		ON CONFLICT ("rule_id") DO NOTHING
	`);
}
