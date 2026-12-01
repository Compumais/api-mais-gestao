import { distribuirValoresComerciaisEmissaoNfe } from "@/util/calcular-icms-st-item-emissao-nfe.js";
import {
	montarCofinsItemNfe,
	montarPisItemNfe,
} from "@/util/montar-grupo-pis-cofins-item-nfe.js";

export type ItemTributacaoEmissaoNfe = {
	quantidade: number;
	valorUnitario: number;
	desconto?: number;
	cfop?: string;
	frete?: number;
	vFrete?: number;
	seguro?: number;
	vSeg?: number;
	outrasDespesas?: number;
	vOutro?: number;
	cst?: string;
	csosn?: string;
	cstPis?: string;
	cstCofins?: string;
	aliquotaPis?: number;
	aliquotaCofins?: number;
	baseIcms?: number;
	aliquotaIcms?: number;
	pRedBC?: number;
	percentualReducaoBc?: number;
	valorIcms?: number;
	valorIpi?: number;
	valorIpiDevol?: number;
	baseIcmsSt?: number;
	valorIcmsSt?: number;
	valorFcpSt?: number;
	valorFcpStRet?: number;
	valorIcmsDesonerado?: number;
	valorIcmsMonoRet?: number;
	valorIcmsMonoReten?: number;
	abaterIcmsBasePisCofins?: boolean | number;
};

export type TotaisComerciaisEmissaoNfe = {
	frete?: number;
	seguro?: number;
	desconto?: number;
	outrasDespesas?: number;
};

export type OpcoesTotaisFiscaisEmissaoNfe = {
	abaterIcmsBasePisCofins?: boolean | number;
	abaterIcmsBasePorCfop?:
		| ReadonlyMap<string, boolean>
		| ReadonlySet<string>
		| Record<string, boolean>;
};

export type TotaisFiscaisEmissaoNfe = {
	baseIcms: number;
	valorIcms: number;
	baseIcmsSt: number;
	valorIcmsSt: number;
	valorIcmsDesonerado: number;
	desconto: number;
	totalProdutos: number;
	frete: number;
	seguro: number;
	outrasDespesas: number;
	valorIpi: number;
	valorIpiDevol: number;
	baseIss: number;
	valorIss: number;
	totalServicos: number;
	valorFcpSt: number;
	valorFcpStRet: number;
	valorIcmsMonoRet: number;
	valorIcmsMonoReten: number;
	valorPis: number;
	valorCofins: number;
	totalNota: number;
};

function round2(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

function paraNumero(valor?: number | string | null): number {
	if (valor == null || valor === "") return 0;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : 0;
}

function valorProdutoItem(item: ItemTributacaoEmissaoNfe): number {
	return round2(Math.max(0, item.quantidade) * Math.max(0, item.valorUnitario));
}

/** CSTs sem ICMS próprio no leiaute (sem vBC/pICMS/vICMS no item → ICMSTot/vBC). */
function cstSemIcmsProprio(cst?: string): boolean {
	const digitos = (cst ?? "").replace(/\D/g, "");
	if (!digitos) return false;
	// 40/41/50 = ICMS40; 60 = ICMS60 (ST cobrado anteriormente).
	return ["40", "41", "50", "60"].includes(digitos.slice(-2));
}

function calcularIcmsItem(
	crt: number,
	item: ItemTributacaoEmissaoNfe,
	baseLiquida: number,
): { base: number; valor: number } {
	const crtNumero = Number(crt);

	// Simples Nacional (CRT 1/2/4): ICMS próprio não é destacado (vBC/vICMS = 0).
	// Crédito SN e ST usam campos próprios e não passam por este cálculo.
	if ([1, 2, 4].includes(crtNumero)) {
		return { base: 0, valor: 0 };
	}

	// Grupo ICMS40/ICMS60: isenta / ST cobrado ant. — sem base nem valor próprio.
	if (cstSemIcmsProprio(item.cst)) {
		return { base: 0, valor: 0 };
	}

	const pRedBC = paraNumero(item.pRedBC ?? item.percentualReducaoBc);
	const fatorRed = pRedBC > 0 ? Math.max(0, 1 - pRedBC / 100) : 1;
	const baseInformada = round2(paraNumero(item.baseIcms));
	const base = round2(
		baseInformada > 0 ? baseInformada : round2(baseLiquida * fatorRed),
	);
	const valor =
		item.valorIcms !== undefined
			? round2(paraNumero(item.valorIcms))
			: round2((base * paraNumero(item.aliquotaIcms)) / 100);
	return { base, valor };
}

function resolverAbaterIcmsItem(
	item: ItemTributacaoEmissaoNfe,
	opcoes?: OpcoesTotaisFiscaisEmissaoNfe,
): boolean {
	if (item.abaterIcmsBasePisCofins !== undefined) {
		return (
			item.abaterIcmsBasePisCofins === true ||
			Number(item.abaterIcmsBasePisCofins) === 1
		);
	}

	if (opcoes?.abaterIcmsBasePorCfop && item.cfop) {
		const codigoCfop = item.cfop.replace(/\D/g, "");
		if (codigoCfop) {
			const mapa = opcoes.abaterIcmsBasePorCfop;
			if (mapa instanceof Map) {
				return mapa.get(codigoCfop) === true;
			}
			if (mapa instanceof Set) {
				return mapa.has(codigoCfop);
			}
			return (mapa as Record<string, boolean>)[codigoCfop] === true;
		}
	}

	if (opcoes?.abaterIcmsBasePisCofins !== undefined) {
		return (
			opcoes.abaterIcmsBasePisCofins === true ||
			Number(opcoes.abaterIcmsBasePisCofins) === 1
		);
	}

	return false;
}

function calcularPisCofinsItem(
	item: ItemTributacaoEmissaoNfe,
	basePisCofins: number,
): {
	pis: number;
	cofins: number;
} {
	const pis = montarPisItemNfe({
		cstPis: item.cstPis,
		aliquotaPis: item.aliquotaPis,
		valorProduto: basePisCofins,
		quantidade: item.quantidade,
	});
	const cofins = montarCofinsItemNfe({
		cstCofins: item.cstCofins,
		aliquotaCofins: item.aliquotaCofins,
		valorProduto: basePisCofins,
		quantidade: item.quantidade,
	});

	return { pis: pis.vPIS, cofins: cofins.vCOFINS };
}

export function calcularTotaisFiscaisEmissaoNfe(
	crt: number,
	itens: ItemTributacaoEmissaoNfe[],
	totais: TotaisComerciaisEmissaoNfe = {},
	opcoes?: OpcoesTotaisFiscaisEmissaoNfe,
): TotaisFiscaisEmissaoNfe {
	let baseIcms = 0;
	let valorIcms = 0;
	let baseIcmsSt = 0;
	let valorIcmsSt = 0;
	let valorIcmsDesonerado = 0;
	let valorIpi = 0;
	let valorIpiDevol = 0;
	let valorFcpSt = 0;
	let valorFcpStRet = 0;
	let valorIcmsMonoRet = 0;
	let valorIcmsMonoReten = 0;
	let valorPis = 0;
	let valorCofins = 0;
	let totalProdutos = 0;
	const distribuicao = distribuirValoresComerciaisEmissaoNfe(itens, totais);
	const ehRegimeNormal = Number(crt) === 3;

	for (const [index, item] of itens.entries()) {
		const linha = distribuicao.linhas[index];
		const vProd = linha?.bruto ?? valorProdutoItem(item);
		const baseLiquida = linha?.baseLiquida ?? vProd;
		totalProdutos += vProd;

		const icms = calcularIcmsItem(crt, item, baseLiquida);
		// Arredonda por item antes de acumular (alinha ICMSTot à Σ dos itens).
		baseIcms = round2(baseIcms + icms.base);
		valorIcms = round2(valorIcms + icms.valor);

		baseIcmsSt += paraNumero(item.baseIcmsSt);
		valorIcmsSt += paraNumero(item.valorIcmsSt);
		valorIcmsDesonerado += paraNumero(item.valorIcmsDesonerado);
		valorIpi += paraNumero(item.valorIpi);
		valorIpiDevol += paraNumero(item.valorIpiDevol);
		valorFcpSt += paraNumero(item.valorFcpSt);
		valorFcpStRet += paraNumero(item.valorFcpStRet);
		valorIcmsMonoRet += paraNumero(item.valorIcmsMonoRet);
		valorIcmsMonoReten += paraNumero(item.valorIcmsMonoReten);

		const abaterIcms =
			ehRegimeNormal && resolverAbaterIcmsItem(item, opcoes);
		const basePisCofins = abaterIcms
			? Math.max(0, round2(baseLiquida - icms.valor))
			: baseLiquida;

		const pisCofins = calcularPisCofinsItem(item, basePisCofins);
		valorPis = round2(valorPis + pisCofins.pis);
		valorCofins = round2(valorCofins + pisCofins.cofins);
	}

	const frete = distribuicao.freteTotal;
	const seguro = distribuicao.seguroTotal;
	const desconto = distribuicao.descontoTotal;
	const outrasDespesas = distribuicao.outrasDespesasTotal;

	const totalNota = round2(
		totalProdutos +
			frete +
			seguro +
			outrasDespesas -
			desconto +
			valorIpi +
			valorIpiDevol +
			valorIcmsSt +
			valorFcpSt,
	);

	return {
		baseIcms: round2(baseIcms),
		valorIcms: round2(valorIcms),
		baseIcmsSt: round2(baseIcmsSt),
		valorIcmsSt: round2(valorIcmsSt),
		valorIcmsDesonerado: round2(valorIcmsDesonerado),
		desconto: round2(desconto),
		totalProdutos: round2(totalProdutos),
		frete: round2(frete),
		seguro: round2(seguro),
		outrasDespesas: round2(outrasDespesas),
		valorIpi: round2(valorIpi),
		valorIpiDevol: round2(valorIpiDevol),
		baseIss: 0,
		valorIss: 0,
		totalServicos: 0,
		valorFcpSt: round2(valorFcpSt),
		valorFcpStRet: round2(valorFcpStRet),
		valorIcmsMonoRet: round2(valorIcmsMonoRet),
		valorIcmsMonoReten: round2(valorIcmsMonoReten),
		valorPis: round2(valorPis),
		valorCofins: round2(valorCofins),
		totalNota,
	};
}
