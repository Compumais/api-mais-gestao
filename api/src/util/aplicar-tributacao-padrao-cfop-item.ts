import {
	buscarCfopPorCodigo,
	buscarCfopPorId,
} from "@/repositories/cfop-repositories.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { buscarClassificacaoIbsCbs } from "@/util/catalogo-ibs-cbs.js";
import {
	aplicarGRedIbsCbsNoPayload,
	montarIbsCbsItemPayload,
} from "@/util/ibs-cbs-emissao-nfe.js";
import { normalizarCstPisCofins } from "@/util/montar-grupo-pis-cofins-item-nfe.js";
import { empresaUsaCsosn } from "@/util/normalizar-tributacao-item-emissao-nfe.js";

export type CfopTributacaoPadrao = {
	id: string;
	idempresa: string;
	codigo?: string | null;
	situacaotributaria?: string | null;
	situacaotributariasn?: string | null;
	cstpis?: string | null;
	cstcofins?: string | null;
	cstipisaida?: string | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
	aliquotacbs?: string | number | null;
	aliquotacbsnominal?: string | number | null;
	aliquotibsuf?: string | number | null;
	aliquotibsmun?: string | number | null;
	aliquotaiibs?: string | number | null;
	percentualreducaoibs?: string | number | null;
	percentualreducaocbs?: string | number | null;
	percentualdiferimentoibs?: string | number | null;
	percentualdiferimentocbs?: string | number | null;
	percentualcreditopresumidoibs?: string | number | null;
	percentualcreditopresumidocbs?: string | number | null;
};

export type ContextoTributacaoPadraoCfop = {
	idempresa?: string | undefined;
	crt?: number | undefined;
	regimeTributario?: string | undefined;
};

type ItemComTributacaoPadrao = ItemPayloadNfe & {
	idcfop?: string;
	cstIpi?: string;
};

function textoPreenchido(valor?: string | null): string | undefined {
	const texto = valor?.trim();
	return texto ? texto : undefined;
}

function paraNumeroOpcional(
	valor?: string | number | null,
): number | undefined {
	if (valor == null || valor === "") return undefined;
	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : undefined;
	}
	const texto = valor.trim();
	if (!texto) return undefined;
	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : undefined;
}

function round4(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 10_000) / 10_000;
}

export function montarIbsCbsPadraoCfop(
	cfop?: CfopTributacaoPadrao | null,
): ItemPayloadNfe["ibsCbs"] | undefined {
	if (!cfop?.cstibs || !cfop?.classtributariaibs) {
		return undefined;
	}

	const classificacao = buscarClassificacaoIbsCbs(cfop.classtributariaibs);
	const aliquotaIbsUf = paraNumeroOpcional(cfop.aliquotibsuf);
	const aliquotaIbsMun = paraNumeroOpcional(cfop.aliquotibsmun);
	const aliquotaIbsBase =
		aliquotaIbsUf != null
			? round4(aliquotaIbsUf + (aliquotaIbsMun ?? 0))
			: (paraNumeroOpcional(cfop.aliquotaiibs) ??
				(classificacao
					? paraNumeroOpcional(classificacao.aliquotaiibs)
					: undefined));
	const aliquotaCbsBase =
		paraNumeroOpcional(cfop.aliquotacbs) ??
		paraNumeroOpcional(cfop.aliquotacbsnominal) ??
		(classificacao ? paraNumeroOpcional(classificacao.aliquotacbs) : undefined);

	const base = montarIbsCbsItemPayload({
		cst: cfop.cstibs,
		cClassTrib: cfop.classtributariaibs,
		aliquotaIbs: aliquotaIbsBase,
		aliquotaCbs: aliquotaCbsBase,
	});
	if (!base) {
		return undefined;
	}

	const comAliquotas = {
		...base,
		...(aliquotaIbsUf != null ? { aliquotaIbsUf } : {}),
		...(aliquotaIbsMun != null ? { aliquotaIbsMun } : {}),
	};

	const comGRed = aplicarGRedIbsCbsNoPayload(comAliquotas, cfop);
	const pDifIbs = paraNumeroOpcional(cfop.percentualdiferimentoibs);
	const pDifCbs = paraNumeroOpcional(cfop.percentualdiferimentocbs);
	const pCredPresIbs = paraNumeroOpcional(cfop.percentualcreditopresumidoibs);
	const pCredPresCbs = paraNumeroOpcional(cfop.percentualcreditopresumidocbs);

	return {
		...comGRed,
		...((pDifIbs != null && pDifIbs > 0) || (pDifCbs != null && pDifCbs > 0)
			? {
					gDif: {
						...(pDifIbs != null && pDifIbs > 0
							? { pDifIbsUf: pDifIbs, pDifIbsMun: pDifIbs }
							: {}),
						...(pDifCbs != null && pDifCbs > 0 ? { pDifCbs } : {}),
					},
				}
			: {}),
		...((pCredPresIbs != null && pCredPresIbs > 0) ||
		(pCredPresCbs != null && pCredPresCbs > 0)
			? {
					gCredPres: {
						...(pCredPresIbs != null && pCredPresIbs > 0
							? { pCredPresIbs }
							: {}),
						...(pCredPresCbs != null && pCredPresCbs > 0
							? { pCredPresCbs }
							: {}),
					},
				}
			: {}),
	};
}

export function temReformaPadraoCfop(
	cfop?: CfopTributacaoPadrao | null,
): boolean {
	return Boolean(montarIbsCbsPadraoCfop(cfop));
}

function empresaEmSimples(contexto?: ContextoTributacaoPadraoCfop): boolean {
	if (contexto?.regimeTributario === "SN") return true;
	if (contexto?.regimeTributario === "NORMAL") return false;
	return empresaUsaCsosn(contexto?.crt);
}

/**
 * Precedência de CST/CSOSN na emissão NF-e/NFC-e:
 *
 * 1. Natureza/CFOP da nota, quando o campo padrão correspondente está preenchido.
 *    - CRT Simples (1/2/4) ou regime SN: usa só `situacaotributariasn` (CSOSN).
 *    - Regime normal: usa só `situacaotributaria` (CST ICMS).
 *    - Nunca mistura CST de regime normal com CSOSN do Simples.
 * 2. Sem padrão na natureza: permanece o CST/CSOSN já resolvido do produto/item
 *    (comportamento anterior).
 *
 * PIS, COFINS e IPI seguem a mesma regra: CST da natureza prevalece quando
 * preenchido; vazio mantém o valor do produto/item.
 *
 * O opt-in é o próprio campo preenchido. Natureza sem padrão = fluxo antigo.
 */
export function aplicarTributacaoPadraoCfopNoItem(
	item: ItemComTributacaoPadrao,
	cfop: CfopTributacaoPadrao | undefined,
	contexto?: ContextoTributacaoPadraoCfop,
): ItemComTributacaoPadrao {
	if (!cfop) return item;

	const resultado: ItemComTributacaoPadrao = { ...item };
	const usaCsosn = empresaEmSimples(contexto);

	if (usaCsosn) {
		const csosnNatureza = textoPreenchido(cfop.situacaotributariasn);
		if (csosnNatureza) {
			resultado.csosn = csosnNatureza.replace(/\D/g, "");
			resultado.cst = undefined;
		}
	} else {
		const cstNatureza = textoPreenchido(cfop.situacaotributaria);
		if (cstNatureza) {
			const digitos = cstNatureza.replace(/\D/g, "");
			resultado.cst = digitos.length === 1 ? digitos.padStart(2, "0") : digitos;
			resultado.csosn = undefined;
		}
	}

	const cstPisNatureza = normalizarCstPisCofins(cfop.cstpis);
	if (cstPisNatureza) {
		resultado.cstPis = cstPisNatureza;
	}

	const cstCofinsNatureza = normalizarCstPisCofins(cfop.cstcofins);
	if (cstCofinsNatureza) {
		resultado.cstCofins = cstCofinsNatureza;
	}

	const cstIpiNatureza = textoPreenchido(cfop.cstipisaida);
	if (cstIpiNatureza) {
		resultado.cstIpi = cstIpiNatureza.replace(/\D/g, "");
	}

	const ibsCbsNatureza = montarIbsCbsPadraoCfop(cfop);
	if (ibsCbsNatureza) {
		resultado.ibsCbs = ibsCbsNatureza;
	}

	return resultado;
}

export async function resolverCfopTributacaoPadraoItem(
	item: ItemComTributacaoPadrao,
	contexto: ContextoTributacaoPadraoCfop | undefined,
	cachePorId: Map<string, Promise<CfopTributacaoPadrao | undefined>>,
	cachePorCodigo: Map<string, Promise<CfopTributacaoPadrao | undefined>>,
): Promise<CfopTributacaoPadrao | undefined> {
	const idempresa = contexto?.idempresa?.trim();

	if (item.idcfop?.trim()) {
		const id = item.idcfop.trim();
		let promessa = cachePorId.get(id);
		if (!promessa) {
			promessa = buscarCfopPorId(id).then((registro) => registro ?? undefined);
			cachePorId.set(id, promessa);
		}
		const porId = await promessa;
		if (porId && (!idempresa || porId.idempresa === idempresa)) {
			return porId;
		}
	}

	const codigo = item.cfop?.replace(/\D/g, "");
	if (!codigo || !idempresa) return undefined;

	const chave = `${idempresa}:${codigo}`;
	let promessa = cachePorCodigo.get(chave);
	if (!promessa) {
		promessa = buscarCfopPorCodigo(idempresa, codigo).then(
			(registro) => registro ?? undefined,
		);
		cachePorCodigo.set(chave, promessa);
	}
	return promessa;
}
