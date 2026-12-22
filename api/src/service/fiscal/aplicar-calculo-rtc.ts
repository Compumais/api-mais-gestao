import { randomUUID } from "node:crypto";
import {
	calculoRtcHabilitado,
	ErroCalculadoraRtc,
	obterUrlsCalculadoraRtc,
	postJsonCalculadora,
} from "@/lib/calculadora-rtc-client.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { round2 } from "@/util/arredondar-moeda.js";
import type { IbsCbsItemPayload } from "@/util/ibs-cbs-emissao-nfe.js";
import {
	mapearIbsCbsRegimeRegular,
	mapearIbsCbsSimples,
	mensagemInconsistenciaRtc,
	type ObjetoCalculadoraRtc,
} from "@/service/fiscal/mapear-resultado-rtc.js";

export class ErroCalculoRtc extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ErroCalculoRtc";
	}
}

export type DadosSimplesRtc = {
	cativsn?: string | null;
	anexossimples?: string | null;
	fatorrsimples?: string | null;
	pibssn?: string | null;
	pcbssn?: string | null;
};

type ItemComIbs = {
	descricao?: string;
	ncm?: string;
	quantidade?: number;
	unidade?: string;
	valorUnitario?: number;
	desconto?: number;
	valorIcms?: number;
	ibsCbs?: IbsCbsItemPayload;
};

function anoFato(dhEmi?: string): number {
	const ano = Number((dhEmi ?? "").slice(0, 4));
	return Number.isInteger(ano) && ano > 2000 ? ano : new Date().getFullYear();
}

function dataFato(dhEmi?: string): string {
	const data = (dhEmi ?? "").slice(0, 10);
	return /^\d{4}-\d{2}-\d{2}$/.test(data)
		? data
		: new Date().toISOString().slice(0, 10);
}

function baseComercial(item: ItemComIbs): number {
	const bruto = (item.quantidade ?? 0) * (item.valorUnitario ?? 0);
	return Math.max(0, Number((bruto - (item.desconto ?? 0)).toFixed(2)));
}

function objetosDaResposta(corpo: unknown): ObjetoCalculadoraRtc[] {
	if (!corpo || typeof corpo !== "object") return [];
	const lista = (corpo as { objetos?: unknown }).objetos;
	if (!Array.isArray(lista)) return [];
	return lista.filter(
		(item): item is ObjetoCalculadoraRtc => !!item && typeof item === "object",
	);
}

function exigirObjetos(corpo: unknown, rotulo: string): ObjetoCalculadoraRtc[] {
	const objetos = objetosDaResposta(corpo);
	if (objetos.length === 0) {
		throw new ErroCalculoRtc(`${rotulo} não devolveu itens calculados.`);
	}
	return objetos;
}

async function baseUnificada(params: {
	caminho: string;
	ano: number;
	tipoDocumento?: number;
	natureza?: "bem" | "servico";
	vProd: number;
	vDesc: number;
	vICMS: number;
}): Promise<number> {
	const urls = obterUrlsCalculadoraRtc();
	const corpo = await postJsonCalculadora(
		urls.regimeRegular,
		params.caminho,
		{
			anoFatoGerador: params.ano,
			...(params.tipoDocumento ? { tipoDocumento: params.tipoDocumento } : {}),
			...(params.natureza ? { natureza: params.natureza } : {}),
			vProd: params.vProd,
			vFrete: 0,
			vSeg: 0,
			vOutro: 0,
			vDesc: params.vDesc,
			vIS: 0,
			vPIS: 0,
			vCOFINS: 0,
			vICMS: params.vICMS,
			vFCP: 0,
		},
		"regime regular",
	);
	const base = (corpo as { baseRG?: unknown } | null)?.baseRG;
	const numero = typeof base === "number" ? base : Number(base);
	if (!Number.isFinite(numero)) {
		throw new ErroCalculoRtc("Base de cálculo unificada sem baseRG.");
	}
	return Number(numero.toFixed(2));
}

function aliqObrigatoria(valor: number | undefined, nome: string, ano: number): number {
	if (valor == null || !Number.isFinite(valor)) {
		if (ano >= 2027) {
			throw new ErroCalculoRtc(
				`A partir de 2027 a calculadora exige alíquota nominal de ${nome}.`,
			);
		}
		return 0;
	}
	return valor;
}

export async function aplicarCalculoRtcNosItensNfe<T extends ItemPayloadNfe>(params: {
	crt?: number | null;
	dhEmi?: string;
	municipioIbge?: string | null;
	uf?: string | null;
	itens: T[];
	tpDoc: "55" | "65";
	simples?: DadosSimplesRtc | null;
}): Promise<T[]> {
	if (!calculoRtcHabilitado()) return params.itens;
	const crt = Number(params.crt ?? 3);
	try {
		if (crt === 1 || crt === 2 || crt === 4) {
			return (await calcularSimples(params.itens, params, crt)).itens;
		}
		return (await calcularRegimeRegular(params.itens, params)).itens;
	} catch (erro) {
		if (erro instanceof ErroCalculoRtc || erro instanceof ErroCalculadoraRtc) {
			throw new ErroCalculoRtc(erro.message);
		}
		throw erro;
	}
}

export type SimulacaoPrecoRtc = {
	precoMercadoria: number;
	baseCalculo: number;
	aliquotaIbsUf: number;
	aliquotaIbsMun: number;
	aliquotaCbs: number;
	valorIbsUf: number;
	valorIbsMun: number;
	valorIbs: number;
	valorCbs: number;
	total: number;
	simulado: boolean;
	dataFatoGerador: string;
};

function arredondarMoeda(valor: number): number {
	return Number(valor.toFixed(2));
}

export async function simularPrecoMercadoriaRtc(params: {
	crt?: number | null;
	dhEmi?: string;
	municipioIbge?: string | null;
	uf?: string | null;
	simples?: DadosSimplesRtc | null;
	preco: number;
	ncm?: string | null;
	cst?: string | null;
	cClassTrib?: string | null;
	aliquotaIbs?: number | null;
	aliquotaCbs?: number | null;
	descricao?: string | null;
}): Promise<SimulacaoPrecoRtc> {
	const preco = arredondarMoeda(params.preco);
	if (!(preco > 0)) {
		throw new ErroCalculoRtc("Informe o preço da mercadoria maior que zero.");
	}
	const crt = Number(params.crt ?? 3);
	const item: ItemComIbs = {
		descricao: params.descricao ?? "Produto",
		ncm: params.ncm ?? "",
		quantidade: 1,
		unidade: "UN",
		valorUnitario: preco,
		desconto: 0,
		valorIcms: 0,
		ibsCbs: {
			cst: (params.cst ?? "").trim(),
			cClassTrib: (params.cClassTrib ?? "").trim(),
			...(params.aliquotaIbs != null ? { aliquotaIbs: params.aliquotaIbs } : {}),
			...(params.aliquotaCbs != null ? { aliquotaCbs: params.aliquotaCbs } : {}),
		},
	};
	const calculado =
		crt === 1 || crt === 2 || crt === 4
			? await calcularSimples(
					[item],
					{ dhEmi: params.dhEmi, tpDoc: "55", simples: params.simples },
					crt,
				)
			: await calcularRegimeRegular([item], {
					dhEmi: params.dhEmi,
					municipioIbge: params.municipioIbge,
					uf: params.uf,
					tpDoc: "55",
				});
	const oficial = calculado.itens[0]?.ibsCbs?.valoresOficiais;
	if (!oficial) {
		throw new ErroCalculoRtc("A calculadora não devolveu os valores de IBS/CBS.");
	}
	const valorIbs = arredondarMoeda(oficial.vIBS);
	const valorCbs = arredondarMoeda(oficial.vCBS);
	return {
		precoMercadoria: preco,
		baseCalculo: arredondarMoeda(oficial.vBC),
		aliquotaIbsUf: oficial.pIBSUF,
		aliquotaIbsMun: oficial.pIBSMun,
		aliquotaCbs: oficial.pCBS,
		valorIbsUf: arredondarMoeda(oficial.vIBSUF),
		valorIbsMun: arredondarMoeda(oficial.vIBSMun),
		valorIbs,
		valorCbs,
		total: arredondarMoeda(preco + valorIbs + valorCbs),
		simulado: calculado.estados[0] === "CALCULO_SIMULADO",
		dataFatoGerador: dataFato(params.dhEmi),
	};
}

async function calcularRegimeRegular<T extends ItemComIbs>(
	itens: T[],
	params: {
		dhEmi?: string;
		municipioIbge?: string | null;
		uf?: string | null;
		tpDoc: "55" | "65";
	},
): Promise<{ itens: T[]; estados: string[] }> {
	const municipio = Number(String(params.municipioIbge ?? "").replace(/\D/g, ""));
	const uf = (params.uf ?? "").trim().toUpperCase();
	if (!Number.isInteger(municipio) || municipio <= 0 || uf.length !== 2) {
		throw new ErroCalculoRtc(
			"UF e município IBGE da empresa são obrigatórios para o cálculo RTC.",
		);
	}
	const ano = anoFato(params.dhEmi);
	const itensCalculadora = [];
	for (const [indice, item] of itens.entries()) {
		const ibs = item.ibsCbs;
		if (!ibs?.cst || !ibs.cClassTrib) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: informe CST e classificação tributária IBS/CBS.`,
			);
		}
		const ncm = (item.ncm ?? "").replace(/\D/g, "");
		if (ncm.length !== 8) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: NCM de 8 dígitos é obrigatória no cálculo RTC.`,
			);
		}
		const vProd = round2((item.quantidade ?? 0) * (item.valorUnitario ?? 0));
		const vDesc = round2(item.desconto ?? 0);
		const base = await baseUnificada({
			caminho: "/api/calculadora/base-calculo/base-calculo-unificada",
			ano,
			tipoDocumento: Number(params.tpDoc),
			natureza: "bem",
			vProd,
			vDesc,
			vICMS: Number(item.valorIcms ?? 0),
		});
		const aliquotas = {
			cbs: aliqObrigatoria(ibs.aliquotaCbs, "CBS", ano),
			ibsEstadual: aliqObrigatoria(ibs.aliquotaIbsUf ?? ibs.aliquotaIbs, "IBS estadual", ano),
			ibsMunicipal: aliqObrigatoria(ibs.aliquotaIbsMun ?? 0, "IBS municipal", ano),
		};
		itensCalculadora.push({
			numero: indice + 1,
			ncm,
			cst: ibs.cst,
			cClassTrib: ibs.cClassTrib,
			baseCalculo: base,
			quantidade: item.quantidade ?? 1,
			unidade: (item.unidade ?? "UN").slice(0, 6),
			...(ano >= 2027 ? { aliquotasNominais: aliquotas } : {}),
		});
	}

	const urls = obterUrlsCalculadoraRtc();
	const corpo = await postJsonCalculadora(
		urls.regimeRegular,
		"/api/calculadora/observabilidade/regime-geral",
		{
			id: randomUUID().replace(/-/g, ""),
			versao: "1.0.0",
			dhFatoGerador: params.dhEmi || `${dataFato(params.dhEmi)}T12:00:00-03:00`,
			municipio,
			uf,
			itens: itensCalculadora,
		},
		"regime regular",
	);
	const objetos = exigirObjetos(corpo, "Regime regular");
	const estados: string[] = [];
	const calculados = itens.map((item, indice) => {
		const objeto = objetos[indice];
		if (!objeto) {
			throw new ErroCalculoRtc(`Regime regular não devolveu o item ${indice + 1}.`);
		}
		const inconsistencia = mensagemInconsistenciaRtc(objeto);
		if (inconsistencia) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: ${inconsistencia}`,
			);
		}
		const mapeado = mapearIbsCbsRegimeRegular(objeto.tribCalc, item.ibsCbs);
		if (!mapeado) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: resposta RTC sem grupo IBSCBS.`,
			);
		}
		estados[indice] = objeto.estadoItem ?? "";
		return { ...item, ibsCbs: mapeado };
	});
	return { itens: calculados, estados };
}

async function calcularSimples<T extends ItemComIbs>(
	itens: T[],
	params: {
		dhEmi?: string;
		tpDoc: "55" | "65";
	simples?: DadosSimplesRtc | null;
},
crt: number,
): Promise<{ itens: T[]; estados: string[] }> {
	const atividade = (params.simples?.cativsn ?? "").trim();
	const pIbs = (params.simples?.pibssn ?? "").trim();
	const pCbs = (params.simples?.pcbssn ?? "").trim();
	if (!atividade) {
		throw new ErroCalculoRtc(
			"Informe a atividade do Simples Nacional nos dados fiscais da empresa.",
		);
	}
	if (!pIbs || !pCbs) {
		throw new ErroCalculoRtc(
			"Informe as alíquotas efetivas de IBS e CBS do Simples Nacional nos dados fiscais da empresa.",
		);
	}
	const itensCalculadora = itens.map((item, indice) => {
		const cClassTrib = item.ibsCbs?.cClassTrib ?? "000001";
		const ncm = (item.ncm ?? "").replace(/\D/g, "");
		return {
			numero: indice + 1,
			cAtivSN: atividade.padStart(2, "0").slice(-2),
			cClassTrib,
			...(ncm ? { ncm } : {}),
			baseCalculo: baseComercial(item).toFixed(2),
			valorImpostoSeletivo: "0.00",
			pIBSSN: pIbs,
			pCBSSN: pCbs,
		};
	});
	const urls = obterUrlsCalculadoraRtc();
	const corpo = await postJsonCalculadora(
		urls.simplesNacional,
		"/api/calculadora/observabilidade/simples-nacional",
		{
			id: randomUUID().replace(/-/g, ""),
			versao: "2.0.0",
			data: dataFato(params.dhEmi),
			tpDoc: params.tpDoc,
			CRT: String(crt),
			itens: itensCalculadora,
		},
		"Simples Nacional",
	);
	const objetos = exigirObjetos(corpo, "Simples Nacional");
	const estados: string[] = [];
	const calculados = itens.map((item, indice) => {
		const objeto = objetos[indice];
		if (!objeto) {
			throw new ErroCalculoRtc(`Simples Nacional não devolveu o item ${indice + 1}.`);
		}
		const inconsistencia = mensagemInconsistenciaRtc(objeto);
		if (inconsistencia) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: ${inconsistencia}`,
			);
		}
		const mapeado = mapearIbsCbsSimples(
			objeto.tribCalc,
			{
				cst: item.ibsCbs?.cst ?? "000",
				cClassTrib: item.ibsCbs?.cClassTrib ?? "000001",
			},
			baseComercial(item),
		);
		if (!mapeado) {
			throw new ErroCalculoRtc(
				`${item.descricao || `item ${indice + 1}`}: a atividade do Simples não foi calculada para este documento.`,
			);
		}
		estados[indice] = objeto.estadoItem ?? "";
		return { ...item, ibsCbs: mapeado };
	});
	return { itens: calculados, estados };
}

async function calcularRegimeRegularServico(params: {
	dataEmissao?: string;
	municipioIbge?: string | null;
	uf?: string | null;
	nbs?: string | null;
	cst: string;
	cClassTrib: string;
	valor: number;
}): Promise<{ cst: string; cClassTrib: string }> {
	const nbs = (params.nbs ?? "").replace(/\D/g, "");
	if (nbs.length !== 9) {
		throw new ErroCalculoRtc(
			"Código NBS de 9 dígitos é obrigatório para o cálculo RTC da NFS-e.",
		);
	}
	const municipio = Number(String(params.municipioIbge ?? "").replace(/\D/g, ""));
	const uf = (params.uf ?? "").trim().toUpperCase();
	if (!Number.isInteger(municipio) || municipio <= 0 || uf.length !== 2) {
		throw new ErroCalculoRtc(
			"UF e município IBGE da empresa são obrigatórios para o cálculo RTC.",
		);
	}
	const ano = anoFato(params.dataEmissao);
	const base = await baseUnificada({
		caminho: "/api/calculadora/base-calculo/base-calculo-unificada-nfse",
		ano,
		vProd: params.valor,
		vDesc: 0,
		vICMS: 0,
	});
	const urls = obterUrlsCalculadoraRtc();
	const corpo = await postJsonCalculadora(
		urls.regimeRegular,
		"/api/calculadora/observabilidade/regime-geral",
		{
			id: randomUUID().replace(/-/g, ""),
			versao: "1.0.0",
			dhFatoGerador: `${dataFato(params.dataEmissao)}T12:00:00-03:00`,
			municipio,
			uf,
			itens: [
				{
					numero: 1,
					nbs,
					cst: params.cst,
					cClassTrib: params.cClassTrib,
					baseCalculo: base,
					...(ano >= 2027
						? {
								aliquotasNominais: {
									cbs: 0,
									ibsEstadual: 0,
									ibsMunicipal: 0,
								},
							}
						: {}),
				},
			],
		},
		"regime regular",
	);
	const [objeto] = exigirObjetos(corpo, "Regime regular");
	if (!objeto) throw new ErroCalculoRtc("Regime regular não devolveu o serviço.");
	const inconsistencia = mensagemInconsistenciaRtc(objeto);
	if (inconsistencia) throw new ErroCalculoRtc(inconsistencia);
	const mapeado = mapearIbsCbsRegimeRegular(objeto.tribCalc, {
		cst: params.cst,
		cClassTrib: params.cClassTrib,
	});
	if (!mapeado) {
		throw new ErroCalculoRtc("Resposta RTC da NFS-e sem grupo IBSCBS.");
	}
	return { cst: mapeado.cst, cClassTrib: mapeado.cClassTrib };
}

export async function resolverClassificacaoNfseRtc(params: {
	crt?: number | null;
	dataEmissao?: string;
	municipioIbge?: string | null;
	uf?: string | null;
	nbs?: string | null;
	cst?: string | null;
	cClassTrib?: string | null;
	valor: number;
	simples?: DadosSimplesRtc | null;
}): Promise<{ cst: string; cClassTrib: string } | null> {
	if (!calculoRtcHabilitado()) return null;
	const crt = Number(params.crt ?? 3);
	const cst = params.cst?.trim() || "000";
	const cClassTrib = params.cClassTrib?.trim() || "000001";
	try {
		if (crt === 1 || crt === 2 || crt === 4) {
			const item = await calcularSimplesNfse(params, crt, cst, cClassTrib);
			return { cst: item.cst, cClassTrib: item.cClassTrib };
		}
		const calculado = await calcularRegimeRegularServico({
			...params,
			cst,
			cClassTrib,
		});
		return calculado;
	} catch (erro) {
		if (erro instanceof ErroCalculoRtc || erro instanceof ErroCalculadoraRtc) {
			throw new ErroCalculoRtc(erro.message);
		}
		throw erro;
	}
}

async function calcularSimplesNfse(
	params: {
		dataEmissao?: string;
		nbs?: string | null;
		valor: number;
		simples?: DadosSimplesRtc | null;
		crt?: number | null;
	},
	crt: number,
	cst: string,
	cClassTrib: string,
): Promise<{ cst: string; cClassTrib: string }> {
	const atividade = (params.simples?.cativsn ?? "").trim();
	const pIbs = (params.simples?.pibssn ?? "").trim();
	const pCbs = (params.simples?.pcbssn ?? "").trim();
	if (!atividade || !pIbs || !pCbs) {
		throw new ErroCalculoRtc(
			"Informe atividade e alíquotas efetivas do Simples Nacional nos dados fiscais da empresa.",
		);
	}
	const nbs = (params.nbs ?? "").replace(/\D/g, "");
	const anexos = (params.simples?.anexossimples ?? "")
		.split(/[,;\s]+/)
		.map((anexo) => anexo.trim().toUpperCase())
		.filter((anexo) => ["I", "II", "III", "IV", "V"].includes(anexo));
	const par = { pCBSSN: pCbs, pIBSSN: pIbs };
	const aliquotasEfetivas: Record<string, unknown> = {
		fatorR: params.simples?.fatorrsimples === "true",
	};
	for (const anexo of anexos.length > 0 ? anexos : ["III"]) {
		const chave = `anexo${anexo}`;
		aliquotasEfetivas[chave] =
			anexo === "I" || anexo === "II" ? par : { ...par };
	}
	const urls = obterUrlsCalculadoraRtc();
	const corpo = await postJsonCalculadora(
		urls.simplesNacional,
		"/api/calculadora/observabilidade/simples-nacional/nao-assistido",
		{
			id: "nfse-1",
			versao: "3.0.0",
			data: dataFato(params.dataEmissao),
			tpDoc: "91",
			opSimpNac: crt === 4 ? "2" : "3",
			regApIBSCBSSN: "1",
			regApTribSN: "1",
			aliquotasEfetivas,
			itens: [
				{
					numero: 1,
					cAtivSN: atividade.padStart(2, "0").slice(-2),
					cClassTrib,
					...(nbs ? { nbs } : {}),
					baseCalculo: params.valor.toFixed(2),
				},
			],
		},
		"Simples Nacional",
	);
	const [objeto] = exigirObjetos(corpo, "Simples Nacional");
	if (!objeto) {
		throw new ErroCalculoRtc("Simples Nacional não devolveu o serviço.");
	}
	const inconsistencia = mensagemInconsistenciaRtc(objeto);
	if (inconsistencia) throw new ErroCalculoRtc(inconsistencia);
	const mapeado = mapearIbsCbsSimples(objeto.tribCalc, { cst, cClassTrib }, params.valor);
	if (!mapeado) {
		throw new ErroCalculoRtc(
			"A atividade do Simples Nacional não é admitida nesta NFS-e.",
		);
	}
	return { cst: mapeado.cst, cClassTrib: mapeado.cClassTrib };
}
