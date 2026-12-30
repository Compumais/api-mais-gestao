import {
	buscarCfopPorCodigo,
	buscarCfopPorId,
} from "@/repositories/cfop-repositories.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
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
