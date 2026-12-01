import {
	CSOSN_COM_ST,
	CST_COM_ST,
} from "@/service/fiscal/indicadores-st-nfe.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { distribuirDescontosEmissaoNfeLimitado } from "@/util/distribuir-descontos-emissao-nfe.js";

const CSOSN_ST_MVA = new Set(["201", "202", "203"]);

export type TotaisRateioComercialNfe = {
	frete?: number;
	seguro?: number;
	desconto?: number;
	outrasDespesas?: number;
};

export type ItemComercialOpcionalNfe = {
	quantidade: number;
	valorUnitario: number;
	desconto?: number | null;
	frete?: number | null;
	vFrete?: number | null;
	seguro?: number | null;
	vSeg?: number | null;
	outrasDespesas?: number | null;
	vOutro?: number | null;
};

export type LinhaDistribuicaoComercialNfe = {
	bruto: number;
	descontoEfetivo: number;
	frete: number;
	seguro: number;
	outrasDespesas: number;
	baseLiquida: number;
};

export type DistribuicaoValoresComerciaisNfe = {
	descontoTotal: number;
	freteTotal: number;
	seguroTotal: number;
	outrasDespesasTotal: number;
	linhas: LinhaDistribuicaoComercialNfe[];
};

export type OpcoesCalculoIcmsStItem = {
	baseLiquida?: number;
	descontoEfetivo?: number;
	frete?: number;
	seguro?: number;
	outrasDespesas?: number;
	valorIpi?: number;
	percentualReducaoBcSt?: number;
	percentualReducaoBc?: number;
	ignorarBaseManual?: boolean;
};

export type ItemEntradaIcmsSt = Pick<
	ItemPayloadNfe,
	| "quantidade"
	| "valorUnitario"
	| "percentualMvaSt"
	| "aliquotaIcmsSt"
	| "aliquotaIcms"
	| "aliquotaIcmsProprioSt"
	| "aliquotaFcpSt"
	| "baseIcmsSt"
	| "valorIcmsSt"
	| "valorFcpSt"
> & {
	desconto?: number | null;
	frete?: number | null;
	vFrete?: number | null;
	seguro?: number | null;
	vSeg?: number | null;
	outrasDespesas?: number | null;
	vOutro?: number | null;
	valorIpi?: number | null;
	valorIcms?: number | null;
	pRedBCST?: number | null;
	percentualReducaoBcSt?: number | null;
	pRedBC?: number | null;
	percentualReducaoBc?: number | null;
	cst?: string | null;
	csosn?: string | null;
};

export function round2(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

function paraNumeroNaoNegativo(valor?: number | null): number {
	if (valor == null || !Number.isFinite(valor) || valor <= 0) return 0;
	return valor;
}

export function calcularValorProdutoItem(
	quantidade: number,
	valorUnitario: number,
): number {
	return round2(Math.max(0, quantidade) * Math.max(0, valorUnitario));
}

function ratearCampoPorPesoBruto(
	pesos: number[],
	pesoTotal: number,
	totalCampo: number,
	valoresItem: number[],
): number[] {
	const totalArredondado = round2(Math.max(0, totalCampo));
	if (totalArredondado <= 0) {
		return valoresItem.map((v) => round2(Math.max(0, v)));
	}
	if (pesos.length === 0) return [];

	// O centavo de fechamento vai para o ultimo item com peso > 0; itens com
	// peso zero nunca recebem rateio e os anteriores ficam limitados ao saldo,
	// garantindo sum(itens) === total (rejeicoes 535/536/604).
	let ultimoIndice = -1;
	pesos.forEach((peso, indice) => {
		if (peso > 0) ultimoIndice = indice;
	});
	if (ultimoIndice < 0) ultimoIndice = pesos.length - 1;
	let acumulado = 0;

	return pesos.map((peso, indice) => {
		if (indice > ultimoIndice || peso <= 0) return 0;
		const saldo = round2(Math.max(0, totalArredondado - acumulado));
		if (indice === ultimoIndice) return saldo;
		const valor = Math.min(
			saldo,
			round2(totalArredondado * (peso / pesoTotal)),
		);
		acumulado = round2(acumulado + valor);
		return valor;
	});
}

/**
 * Rateia desconto global (via `distribuirDescontosEmissaoNfe`) e frete/seguro/outras
 * despesas proporcionalmente ao valor bruto `vProd` com ajuste do centavo de
 * fechamento no último item (espelhando `NfeEmissaoService.php:1022-1083`).
 */
export function distribuirValoresComerciaisEmissaoNfe(
	itens: ItemComercialOpcionalNfe[],
	totais?: TotaisRateioComercialNfe,
): DistribuicaoValoresComerciaisNfe {
	if (itens.length === 0) {
		return {
			descontoTotal: 0,
			freteTotal: 0,
			seguroTotal: 0,
			outrasDespesasTotal: 0,
			linhas: [],
		};
	}

	const itensDesconto = itens.map((item) => ({
		quantidade: item.quantidade,
		valorUnitario: item.valorUnitario,
		desconto: item.desconto ?? 0,
	}));
	const distDesconto = distribuirDescontosEmissaoNfeLimitado(
		itensDesconto,
		totais?.desconto ?? 0,
	);

	let pesos = distDesconto.linhas.map((linha) => linha.bruto);
	let pesoTotal = round2(pesos.reduce((acc, p) => acc + p, 0));
	if (pesoTotal <= 0) {
		pesos = itens.map(() => 1);
		pesoTotal = itens.length;
	}

	const fretesItem = itens.map((item) =>
		paraNumeroNaoNegativo(item.frete ?? item.vFrete),
	);
	const segurosItem = itens.map((item) =>
		paraNumeroNaoNegativo(item.seguro ?? item.vSeg),
	);
	const outrasItem = itens.map((item) =>
		paraNumeroNaoNegativo(item.outrasDespesas ?? item.vOutro),
	);

	const fretes = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais?.frete),
		fretesItem,
	);
	const seguros = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais?.seguro),
		segurosItem,
	);
	const outras = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais?.outrasDespesas),
		outrasItem,
	);

	const linhas: LinhaDistribuicaoComercialNfe[] = itens.map((_, index) => {
		const bruto = distDesconto.linhas[index]?.bruto ?? 0;
		const descontoEfetivo = distDesconto.linhas[index]?.descontoEfetivo ?? 0;
		const frete = fretes[index] ?? 0;
		const seguro = seguros[index] ?? 0;
		const outrasDespesas = outras[index] ?? 0;
		const baseLiquida = Math.max(
			0,
			round2(bruto - descontoEfetivo + frete + seguro + outrasDespesas),
		);

		return {
			bruto,
			descontoEfetivo,
			frete,
			seguro,
			outrasDespesas,
			baseLiquida,
		};
	});

	return {
		descontoTotal: distDesconto.descontoTotal,
		freteTotal: round2(linhas.reduce((acc, l) => acc + l.frete, 0)),
		seguroTotal: round2(linhas.reduce((acc, l) => acc + l.seguro, 0)),
		outrasDespesasTotal: round2(
			linhas.reduce((acc, l) => acc + l.outrasDespesas, 0),
		),
		linhas,
	};
}

export function calcularBaseIcmsSt(
	baseLiquidaComIpi: number,
	mva: number,
	baseManual?: number | null,
	percentualReducaoBcSt?: number | null,
): number {
	if (baseManual != null && baseManual > 0) {
		return round2(baseManual);
	}
	const fatorReducao =
		percentualReducaoBcSt != null && percentualReducaoBcSt > 0
			? Math.max(0, 1 - percentualReducaoBcSt / 100)
			: 1;
	return round2(
		Math.max(0, baseLiquidaComIpi) * fatorReducao * (1 + mva / 100),
	);
}

export function calcularValorIcmsSt(params: {
	vProd: number;
	baseIcmsSt: number;
	aliquotaIcmsSt: number;
	aliquotaIcmsProprio?: number | null;
	percentualReducaoBc?: number | null;
	valorIcmsProprio?: number | null;
}): number {
	const stBruto = round2((params.baseIcmsSt * params.aliquotaIcmsSt) / 100);
	const aliquotaProprio = params.aliquotaIcmsProprio ?? 0;
	let icmsProprio = 0;

	if (params.valorIcmsProprio != null && params.valorIcmsProprio > 0) {
		icmsProprio = round2(params.valorIcmsProprio);
	} else if (aliquotaProprio > 0) {
		const fatorReducaoBc =
			params.percentualReducaoBc != null && params.percentualReducaoBc > 0
				? Math.max(0, 1 - params.percentualReducaoBc / 100)
				: 1;
		const basePropria = round2(Math.max(0, params.vProd) * fatorReducaoBc);
		icmsProprio = round2((basePropria * aliquotaProprio) / 100);
	}

	return round2(Math.max(0, stBruto - icmsProprio));
}

export function calcularValorFcpSt(params: {
	baseIcmsSt: number;
	aliquotaFcpSt?: number | null;
	valorFcpStManual?: number | null;
}): number | undefined {
	const aliquota = params.aliquotaFcpSt;
	if (aliquota == null || aliquota <= 0 || params.baseIcmsSt <= 0) {
		return params.valorFcpStManual != null
			? round2(params.valorFcpStManual)
			: undefined;
	}
	return round2((params.baseIcmsSt * aliquota) / 100);
}

export function resolverAliquotaIcmsProprioSt(item: {
	aliquotaIcmsProprioSt?: number | null;
	aliquotaIcms?: number | null;
}): number | null {
	if (item.aliquotaIcmsProprioSt != null && item.aliquotaIcmsProprioSt > 0) {
		return item.aliquotaIcmsProprioSt;
	}
	if (item.aliquotaIcms != null && item.aliquotaIcms > 0) {
		return item.aliquotaIcms;
	}
	return null;
}

export function itemExigeCalculoSt(item: {
	cst?: string | null;
	csosn?: string | null;
	percentualMvaSt?: number | null;
	aliquotaIcmsSt?: number | null;
}): boolean {
	const cst = item.cst?.replace(/\D/g, "") ?? "";
	const csosn = item.csosn?.replace(/\D/g, "") ?? "";

	if (CSOSN_ST_MVA.has(csosn) || CST_COM_ST.has(cst)) {
		return true;
	}

	return (
		item.percentualMvaSt != null &&
		item.percentualMvaSt > 0 &&
		item.aliquotaIcmsSt != null &&
		item.aliquotaIcmsSt > 0
	);
}

export function calcularIcmsStItemEmissao(
	item: ItemEntradaIcmsSt,
	opcoes?: OpcoesCalculoIcmsStItem,
): {
	baseIcmsSt?: number;
	valorIcmsSt?: number;
	valorFcpSt?: number;
} {
	if (!itemExigeCalculoSt(item)) {
		return {};
	}

	const mva = item.percentualMvaSt;
	const aliquotaSt = item.aliquotaIcmsSt;
	if (mva == null || mva < 0 || aliquotaSt == null) {
		return {};
	}

	const vProd = calcularValorProdutoItem(item.quantidade, item.valorUnitario);
	if (vProd <= 0) {
		return {};
	}

	const descontoEfetivo =
		opcoes?.descontoEfetivo ??
		Math.min(vProd, paraNumeroNaoNegativo(item.desconto));
	const freteItem =
		opcoes?.frete ?? paraNumeroNaoNegativo(item.frete ?? item.vFrete);
	const seguroItem =
		opcoes?.seguro ?? paraNumeroNaoNegativo(item.seguro ?? item.vSeg);
	const outrasItem =
		opcoes?.outrasDespesas ??
		paraNumeroNaoNegativo(item.outrasDespesas ?? item.vOutro);

	const baseLiquida =
		opcoes?.baseLiquida != null
			? Math.max(0, round2(opcoes.baseLiquida))
			: Math.max(
					0,
					round2(
						vProd - descontoEfetivo + freteItem + seguroItem + outrasItem,
					),
				);

	const valorIpi = paraNumeroNaoNegativo(opcoes?.valorIpi ?? item.valorIpi);
	const baseLiquidaComIpi = round2(baseLiquida + valorIpi);
	const pRedBCST =
		opcoes?.percentualReducaoBcSt ??
		item.pRedBCST ??
		item.percentualReducaoBcSt ??
		null;
	const pRedBC =
		opcoes?.percentualReducaoBc ??
		item.pRedBC ??
		item.percentualReducaoBc ??
		null;

	const temAjusteBase =
		opcoes?.baseLiquida != null ||
		descontoEfetivo > 0 ||
		freteItem > 0 ||
		seguroItem > 0 ||
		outrasItem > 0 ||
		valorIpi > 0 ||
		(pRedBCST != null && pRedBCST > 0);

	const baseManual = opcoes?.ignorarBaseManual ? undefined : item.baseIcmsSt;

	const baseIcmsSt = calcularBaseIcmsSt(
		baseLiquidaComIpi,
		mva,
		baseManual,
		pRedBCST,
	);
	const ehSimples = Boolean(item.csosn?.replace(/\D/g, "")) && !item.cst;
	const valorIcmsProprioExplicito =
		!temAjusteBase &&
		!ehSimples &&
		item.valorIcms != null &&
		item.valorIcms > 0 &&
		(pRedBC == null || pRedBC <= 0)
			? item.valorIcms
			: undefined;

	const valorIcmsSt = calcularValorIcmsSt({
		vProd: baseLiquida,
		baseIcmsSt,
		aliquotaIcmsSt: aliquotaSt,
		aliquotaIcmsProprio: resolverAliquotaIcmsProprioSt(item),
		percentualReducaoBc: pRedBC,
		valorIcmsProprio: valorIcmsProprioExplicito,
	});
	const valorFcpSt = calcularValorFcpSt({
		baseIcmsSt,
		aliquotaFcpSt: item.aliquotaFcpSt,
		valorFcpStManual: opcoes?.ignorarBaseManual ? undefined : item.valorFcpSt,
	});

	return {
		baseIcmsSt,
		valorIcmsSt,
		...(valorFcpSt != null ? { valorFcpSt } : {}),
	};
}

export function recalcularIcmsStItemEmissao<T extends ItemPayloadNfe>(
	item: T,
	opcoes?: OpcoesCalculoIcmsStItem,
): T {
	const csosn = item.csosn?.replace(/\D/g, "") ?? "";
	if (csosn === "500" || !itemExigeCalculoSt(item)) {
		return item;
	}

	const itemComerciais = item as T & ItemEntradaIcmsSt;
	const temAjusteComercialOuIpi =
		opcoes?.baseLiquida != null ||
		paraNumeroNaoNegativo(itemComerciais.desconto) > 0 ||
		paraNumeroNaoNegativo(itemComerciais.frete ?? itemComerciais.vFrete) > 0 ||
		paraNumeroNaoNegativo(itemComerciais.seguro ?? itemComerciais.vSeg) > 0 ||
		paraNumeroNaoNegativo(
			itemComerciais.outrasDespesas ?? itemComerciais.vOutro,
		) > 0 ||
		paraNumeroNaoNegativo(itemComerciais.valorIpi) > 0 ||
		paraNumeroNaoNegativo(
			itemComerciais.pRedBCST ?? itemComerciais.percentualReducaoBcSt,
		) > 0;

	const calculado = calcularIcmsStItemEmissao(itemComerciais, {
		...opcoes,
		ignorarBaseManual: opcoes?.ignorarBaseManual ?? temAjusteComercialOuIpi,
	});
	if (calculado.baseIcmsSt == null || calculado.valorIcmsSt == null) {
		return item;
	}

	const aliquotaProprio = resolverAliquotaIcmsProprioSt(item);
	const semAliquotaInterna = aliquotaProprio == null;

	// Sem alíquota interna: recalcula a base/FCP, mas preserva o vST já informado
	// (evita divergência painel × DANFE quando o payload veio sem dedução).
	if (semAliquotaInterna && item.valorIcmsSt != null) {
		return {
			...item,
			baseIcmsSt: calculado.baseIcmsSt,
			valorIcmsSt: item.valorIcmsSt,
			...(calculado.valorFcpSt != null
				? { valorFcpSt: calculado.valorFcpSt }
				: {}),
		};
	}

	return {
		...item,
		baseIcmsSt: calculado.baseIcmsSt,
		valorIcmsSt: calculado.valorIcmsSt,
		...(calculado.valorFcpSt != null
			? { valorFcpSt: calculado.valorFcpSt }
			: {}),
	};
}

export function recalcularIcmsStItensEmissao<T extends ItemPayloadNfe>(
	itens: T[],
	totais?: TotaisRateioComercialNfe,
): T[] {
	if (!totais) {
		return itens.map((item) => recalcularIcmsStItemEmissao(item));
	}

	const temRateioCabecalho =
		paraNumeroNaoNegativo(totais.frete) > 0 ||
		paraNumeroNaoNegativo(totais.seguro) > 0 ||
		paraNumeroNaoNegativo(totais.desconto) > 0 ||
		paraNumeroNaoNegativo(totais.outrasDespesas) > 0;

	if (!temRateioCabecalho) {
		return itens.map((item) => recalcularIcmsStItemEmissao(item));
	}

	const distribuicao = distribuirValoresComerciaisEmissaoNfe(
		itens as Array<T & ItemComercialOpcionalNfe>,
		totais,
	);

	return itens.map((item, index) => {
		const linha = distribuicao.linhas[index];
		if (!linha) {
			return recalcularIcmsStItemEmissao(item);
		}
		return recalcularIcmsStItemEmissao(item, {
			baseLiquida: linha.baseLiquida,
			descontoEfetivo: linha.descontoEfetivo,
			frete: linha.frete,
			seguro: linha.seguro,
			outrasDespesas: linha.outrasDespesas,
			ignorarBaseManual: true,
		});
	});
}

export function itemCsosnComStMva(csosn?: string | null): boolean {
	const codigo = csosn?.replace(/\D/g, "") ?? "";
	return CSOSN_ST_MVA.has(codigo) || CSOSN_COM_ST.has(codigo);
}
