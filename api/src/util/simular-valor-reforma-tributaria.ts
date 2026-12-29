function numero(valor: number | null | undefined): number {
	return Number.isFinite(valor) ? Number(valor) : 0;
}

function percentual(valor: number | null | undefined): number {
	return Math.min(Math.max(numero(valor), 0), 100);
}

function arredondar(valor: number, casas: number): number {
	const fator = 10 ** casas;
	return Math.round(valor * fator) / fator;
}

/** Efetiva = nominal × (1 − redução/100). A emissão continua lendo as efetivas. */
export function aliquotaEfetivaReforma(
	aliquotaNominal: number,
	percentualReducao: number,
): number {
	const reducao = percentual(percentualReducao);
	if (reducao <= 0) {
		return arredondar(numero(aliquotaNominal), 4);
	}
	return arredondar(numero(aliquotaNominal) * (1 - reducao / 100), 4);
}

export function aliquotasEfetivasParaEmissao(params: {
	aliquotaCbs: number;
	aliquotaIbsUf: number;
	aliquotaIbsMun: number;
	percentualReducaoCbs?: number;
	percentualReducaoIbs?: number;
}): { aliquotacbs: string; aliquotaiibs: string } {
	const cbs = aliquotaEfetivaReforma(
		params.aliquotaCbs,
		params.percentualReducaoCbs ?? 0,
	);
	const ibs =
		aliquotaEfetivaReforma(
			params.aliquotaIbsUf,
			params.percentualReducaoIbs ?? 0,
		) +
		aliquotaEfetivaReforma(
			params.aliquotaIbsMun,
			params.percentualReducaoIbs ?? 0,
		);
	return {
		aliquotacbs: cbs.toFixed(4),
		aliquotaiibs: arredondar(ibs, 4).toFixed(4),
	};
}
