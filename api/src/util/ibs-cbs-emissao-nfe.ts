import {
	ALIQUOTA_PADRAO_TRANSICAO_CBS,
	ALIQUOTA_PADRAO_TRANSICAO_IBS,
	buscarClassificacaoIbsCbs,
	cstIbsCbsExigeGrupoReducao,
	normalizarClassTribIbsCbs,
	normalizarCstIbsCbs,
	validarCstEClassificacaoIbsCbs,
	type DocumentoIbsCbs,
} from "@/util/catalogo-ibs-cbs.js";

export type ValoresOficiaisIbsCbs = {
	vBC: number;
	pIBSUF: number;
	pIBSMun: number;
	pCBS: number;
	pAliqEfetIbsUf?: number;
	pAliqEfetIbsMun?: number;
	pAliqEfetCbs?: number;
	pRedAliqIbsUf?: number;
	pRedAliqIbsMun?: number;
	pRedAliqCbs?: number;
	vIBSUF: number;
	vIBSMun: number;
	vIBS: number;
	vCBS: number;
};

export type IbsCbsItemPayload = {
	cst: string;
	cClassTrib: string;
	aliquotaIbs?: number;
	aliquotaIbsUf?: number;
	aliquotaIbsMun?: number;
	aliquotaCbs?: number;
	gRed?: {
		pRedAliqIbsUf?: number;
		pRedAliqIbsMun?: number;
		pRedAliqCbs?: number;
	};
	valoresOficiais?: ValoresOficiaisIbsCbs;
};

export type CamposReducaoProdutoIbsCbs = {
	cstibs?: string | null;
	classtributariaibs?: string | null;
	percentualreducaoibsuf?: string | number | null;
	percentualreducaoibsmun?: string | number | null;
	percentualreducaoibs?: string | number | null;
	percentualreducaocbs?: string | number | null;
	aliquotibsuf?: string | number | null;
	aliquotaibsuf?: string | number | null;
	aliquotibsmun?: string | number | null;
	aliquotaibsmun?: string | number | null;
	aliquotacbsnominal?: string | number | null;
	aliquotacbs?: string | number | null;
	aliquotaiibs?: string | number | null;
};

/** CRT 1/2/4 = Simples Nacional (piloto IBS/CBS não envia o grupo). */
export function crtOmiteIbsCbs(crt?: number | string | null): boolean {
	if (crt == null || crt === "") return false;
	const codigo = typeof crt === "number" ? crt : Number(String(crt).trim());
	return codigo === 1 || codigo === 2 || codigo === 4;
}

export function montarIbsCbsItemPayload(params: {
	cst?: string | null;
	cClassTrib?: string | null;
	aliquotaIbs?: number | null;
	aliquotaCbs?: number | null;
}): IbsCbsItemPayload | undefined {
	const cst = normalizarCstIbsCbs(params.cst);
	const cClassTrib = normalizarClassTribIbsCbs(params.cClassTrib);
	if (!cst || !cClassTrib) {
		return undefined;
	}

	const resultado: IbsCbsItemPayload = { cst, cClassTrib };
	if (params.aliquotaIbs != null && Number.isFinite(params.aliquotaIbs)) {
		resultado.aliquotaIbs = params.aliquotaIbs;
	}
	if (params.aliquotaCbs != null && Number.isFinite(params.aliquotaCbs)) {
		resultado.aliquotaCbs = params.aliquotaCbs;
	}
	return resultado;
}

function paraNumeroOpcional(
	valor?: string | number | null,
): number | undefined {
	if (valor == null || valor === "") {
		return undefined;
	}
	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : undefined;
	}
	const texto = String(valor).trim();
	if (!texto) {
		return undefined;
	}
	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : undefined;
}

function percentualReducaoUtil(
	valor?: string | number | null,
): number | undefined {
	const numero = paraNumeroOpcional(valor);
	if (numero == null || numero < 0) {
		return undefined;
	}
	return Math.min(numero, 100);
}

function primeiroPercentualPositivo(
	...valores: Array<string | number | null | undefined>
): number | undefined {
	for (const valor of valores) {
		const percentual = percentualReducaoUtil(valor);
		if (percentual != null && percentual > 0) {
			return percentual;
		}
	}
	return undefined;
}

function quaseIgual(a: number, b: number): boolean {
	return Math.abs(a - b) < 0.00015;
}

function round4(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 10_000) / 10_000;
}

function resolverAliquotaNominal(params: {
	nominalInformada?: number;
	aliquotaInformada?: number;
	nominalCatalogo?: number;
	efetivaCatalogo?: number;
}): number | undefined {
	if (params.nominalInformada != null) {
		return params.nominalInformada;
	}
	const informada = params.aliquotaInformada;
	if (informada == null) {
		return params.nominalCatalogo;
	}
	if (
		params.nominalCatalogo != null &&
		params.efetivaCatalogo != null &&
		quaseIgual(informada, params.efetivaCatalogo)
	) {
		return params.nominalCatalogo;
	}
	if (
		params.nominalCatalogo != null &&
		quaseIgual(informada, params.nominalCatalogo)
	) {
		return params.nominalCatalogo;
	}
	return informada;
}

/**
 * Completa gRed (pRedAliq) quando o CST exige redução de alíquota.
 * Usa campos do cadastro (% redução IBS/CBS) e, se vazios, o catálogo da cClassTrib.
 * pIBSUF/pCBS ficam nominais para o gateway calcular pAliqEfet sem reduzir duas vezes.
 */
export function aplicarGRedIbsCbsNoPayload(
	ibsCbs: IbsCbsItemPayload,
	produto?: CamposReducaoProdutoIbsCbs | null,
): IbsCbsItemPayload {
	if (ibsCbs.valoresOficiais) {
		return ibsCbs;
	}

	const classificacao = buscarClassificacaoIbsCbs(ibsCbs.cClassTrib);
	const exigeGRed =
		cstIbsCbsExigeGrupoReducao(ibsCbs.cst) ||
		cstIbsCbsExigeGrupoReducao(classificacao?.cst);

	if (!exigeGRed) {
		if (!ibsCbs.gRed) {
			return ibsCbs;
		}
		const { gRed: _omitido, ...resto } = ibsCbs;
		return resto;
	}

	if (
		ibsCbs.gRed &&
		(ibsCbs.gRed.pRedAliqIbsUf != null ||
			ibsCbs.gRed.pRedAliqIbsMun != null ||
			ibsCbs.gRed.pRedAliqCbs != null)
	) {
		return ibsCbs;
	}

	const pRedAliqIbsUf =
		primeiroPercentualPositivo(
			produto?.percentualreducaoibsuf,
			produto?.percentualreducaoibs,
			classificacao?.percentualreducaoibs,
		) ?? 0;
	const pRedAliqIbsMun =
		primeiroPercentualPositivo(
			produto?.percentualreducaoibsmun,
			produto?.percentualreducaoibs,
			classificacao?.percentualreducaoibs,
		) ?? 0;
	const pRedAliqCbs =
		primeiroPercentualPositivo(
			produto?.percentualreducaocbs,
			classificacao?.percentualreducaocbs,
		) ?? 0;

	const aliquotaZero = classificacao?.tipoaliquota === 3;
	const nominalCatalogoIbs = aliquotaZero
		? 0
		: ALIQUOTA_PADRAO_TRANSICAO_IBS;
	const nominalCatalogoCbs = aliquotaZero
		? 0
		: ALIQUOTA_PADRAO_TRANSICAO_CBS;
	const efetivaCatalogoIbs = classificacao
		? paraNumeroOpcional(classificacao.aliquotaiibs)
		: undefined;
	const efetivaCatalogoCbs = classificacao
		? paraNumeroOpcional(classificacao.aliquotacbs)
		: undefined;

	const aliquotaIbsUf = resolverAliquotaNominal({
		nominalInformada:
			paraNumeroOpcional(produto?.aliquotibsuf) ??
			paraNumeroOpcional(produto?.aliquotaibsuf),
		aliquotaInformada:
			ibsCbs.aliquotaIbsUf ??
			ibsCbs.aliquotaIbs ??
			paraNumeroOpcional(produto?.aliquotaiibs),
		nominalCatalogo: classificacao ? nominalCatalogoIbs : undefined,
		efetivaCatalogo: efetivaCatalogoIbs,
	});
	const aliquotaIbsMun =
		paraNumeroOpcional(produto?.aliquotibsmun) ??
		paraNumeroOpcional(produto?.aliquotaibsmun) ??
		ibsCbs.aliquotaIbsMun ??
		0;
	const aliquotaCbs = resolverAliquotaNominal({
		nominalInformada: paraNumeroOpcional(produto?.aliquotacbsnominal),
		aliquotaInformada:
			ibsCbs.aliquotaCbs ?? paraNumeroOpcional(produto?.aliquotacbs),
		nominalCatalogo: classificacao ? nominalCatalogoCbs : undefined,
		efetivaCatalogo: efetivaCatalogoCbs,
	});

	return {
		...ibsCbs,
		...(aliquotaIbsUf != null
			? {
					aliquotaIbsUf: round4(aliquotaIbsUf),
					aliquotaIbs: round4(aliquotaIbsUf + aliquotaIbsMun),
				}
			: {}),
		aliquotaIbsMun: round4(aliquotaIbsMun),
		...(aliquotaCbs != null ? { aliquotaCbs: round4(aliquotaCbs) } : {}),
		gRed: {
			pRedAliqIbsUf,
			pRedAliqIbsMun,
			pRedAliqCbs,
		},
	};
}

export function aplicarIbsCbsPorRegimeCrt<T extends { ibsCbs?: IbsCbsItemPayload }>(
	itens: T[],
	crt?: number | string | null,
): T[] {
	if (!crtOmiteIbsCbs(crt)) {
		return itens;
	}
	return itens.map((item) => {
		if (!item.ibsCbs) return item;
		if (item.ibsCbs.valoresOficiais) return item;
		const { ibsCbs: _omitido, ...resto } = item;
		return resto as T;
	});
}

export function validarIbsCbsItensEmissao(
	itens: Array<{ ibsCbs?: IbsCbsItemPayload; descricao?: string }>,
	documento: DocumentoIbsCbs,
	crt?: number | string | null,
): string[] {
	if (crtOmiteIbsCbs(crt)) {
		return [];
	}

	const pendencias: string[] = [];
	for (const [indice, item] of itens.entries()) {
		const rotulo = item.descricao?.trim() || `item ${indice + 1}`;
		const ibs = item.ibsCbs;
		if (!ibs?.cst || !ibs?.cClassTrib) {
			pendencias.push(
				`${rotulo}: informe CST e classificação tributária IBS/CBS no produto`,
			);
			continue;
		}
		const validacao = validarCstEClassificacaoIbsCbs(
			ibs.cst,
			ibs.cClassTrib,
			documento,
		);
		if (!validacao.ok) {
			pendencias.push(`${rotulo}: ${validacao.message}`);
		}
	}
	return pendencias;
}
