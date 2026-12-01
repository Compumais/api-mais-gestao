import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";

/**
 * Alíquotas internas modais de ICMS por UF (fallback quando não há `taxauf` específica).
 */
export const ALIQUOTA_INTERNA_MODAL_UF: Record<string, number> = {
	AC: 19,
	AL: 19,
	AM: 20,
	AP: 18,
	BA: 20.5,
	CE: 20,
	DF: 20,
	ES: 17,
	GO: 19,
	MA: 22,
	MG: 18,
	MS: 17,
	MT: 17,
	PA: 19,
	PB: 20,
	PE: 20.5,
	PI: 21,
	PR: 19.5,
	RJ: 20,
	RN: 18,
	RO: 19.5,
	RR: 20,
	RS: 17,
	SC: 17,
	SE: 19,
	SP: 18,
	TO: 20,
};

const UFS_SUL_SUDESTE_EXCETO_ES = new Set([
	"MG",
	"PR",
	"RJ",
	"RS",
	"SC",
	"SP",
]);

const ORIGENS_IMPORTADAS_4_PORCENTO = new Set([1, 2, 3, 8]);

const CSTS_SEM_DIFAL = new Set([
	"02",
	"15",
	"40",
	"41",
	"50",
	"53",
	"60",
	"61",
]);

function round2(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function resolverAliquotaInterestadualIcms(params: {
	ufEmitente: string;
	ufDestinatario: string;
	orig?: number | null;
}): number {
	const ufOrig = params.ufEmitente.trim().toUpperCase();
	const ufDest = params.ufDestinatario.trim().toUpperCase();
	if (
		params.orig != null &&
		ORIGENS_IMPORTADAS_4_PORCENTO.has(Number(params.orig))
	) {
		return 4;
	}
	if (
		UFS_SUL_SUDESTE_EXCETO_ES.has(ufOrig) &&
		!UFS_SUL_SUDESTE_EXCETO_ES.has(ufDest)
	) {
		return 7;
	}
	return 12;
}

export type CalcularDifalItemParams = {
	crt: number;
	ufEmitente?: string | null;
	ufDestinatario?: string | null;
	idDest?: number | null;
	indFinal?: number | null;
	indIEDest?: number | null;
	cst?: string | null;
	orig?: number | null;
	baseCalculo: number;
	aliquotaInterestadual?: number | null;
	aliquotaInternaUfDest?: number | null;
	aliquotaFcpUfDest?: number | null;
	percentualPartilha?: number | null;
};

/**
 * Calcula o grupo `<ICMSUFDest>` (DIFAL — EC 87/2015) para operação interestadual
 * destinada a consumidor final não contribuinte em Regime Normal (CRT = 3).
 *
 * Simples Nacional (CRT 1/2/4) é dispensado do DIFAL por decisão do STF (ADI 5469).
 */
export function calcularDifalItemEmissaoNfe(
	params: CalcularDifalItemParams,
): ItemPayloadNfe["icmsUfDest"] | undefined {
	// ADI 5469: Simples Nacional não recolhe DIFAL
	if (Number(params.crt) !== 3) {
		return undefined;
	}

	const ufOrig = params.ufEmitente?.trim().toUpperCase() ?? "";
	const ufDest = params.ufDestinatario?.trim().toUpperCase() ?? "";
	const ehInterestadual =
		params.idDest === 2 ||
		(ufOrig.length === 2 && ufDest.length === 2 && ufOrig !== ufDest);
	if (!ehInterestadual) {
		return undefined;
	}

	// Obrigatório apenas para consumidor final (indFinal=1) não contribuinte (indIEDest=9)
	if (Number(params.indFinal) !== 1 || Number(params.indIEDest) !== 9) {
		return undefined;
	}

	const cstDigitos = (params.cst ?? "").replace(/\D/g, "").slice(-2);
	if (cstDigitos && CSTS_SEM_DIFAL.has(cstDigitos)) {
		return undefined;
	}

	const vBCUFDest = round2(Math.max(0, params.baseCalculo));
	if (vBCUFDest <= 0) {
		return undefined;
	}

	const pICMSInter =
		params.aliquotaInterestadual != null &&
		[4, 7, 12].includes(Number(params.aliquotaInterestadual))
			? Number(params.aliquotaInterestadual)
			: ufOrig.length === 2 && ufDest.length === 2
				? resolverAliquotaInterestadualIcms({
						ufEmitente: ufOrig,
						ufDestinatario: ufDest,
						orig: params.orig,
					})
				: 12;

	const pICMSUFDest =
		params.aliquotaInternaUfDest != null && params.aliquotaInternaUfDest > 0
			? Number(params.aliquotaInternaUfDest)
			: (ALIQUOTA_INTERNA_MODAL_UF[ufDest] ?? 18);

	const pICMSInterPart =
		params.percentualPartilha != null && params.percentualPartilha >= 0
			? Number(params.percentualPartilha)
			: 100;

	const pFCPUFDest =
		params.aliquotaFcpUfDest != null && params.aliquotaFcpUfDest > 0
			? Number(params.aliquotaFcpUfDest)
			: 0;

	const diferencial = Math.max(0, pICMSUFDest - pICMSInter);
	const vDifalTotal = round2((vBCUFDest * diferencial) / 100);
	const vICMSUFDest = round2((vDifalTotal * pICMSInterPart) / 100);
	const vICMSUFRemet = round2(Math.max(0, vDifalTotal - vICMSUFDest));
	const vFCPUFDest =
		pFCPUFDest > 0 ? round2((vBCUFDest * pFCPUFDest) / 100) : 0;

	return {
		vBCUFDest,
		...(pFCPUFDest > 0 ? { vBCFCPUFDest: vBCUFDest } : {}),
		pFCPUFDest,
		pICMSUFDest,
		pICMSInter,
		pICMSInterPart,
		vFCPUFDest,
		vICMSUFDest,
		vICMSUFRemet,
	};
}
