import { distribuirDescontosEmissaoNfeLimitado } from "./distribuir-descontos-emissao-nfe";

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

const CST_PIS_COFINS_ALIQ = new Set(["01", "02"]);
const CST_PIS_COFINS_QTDE = new Set(["03"]);
const CST_PIS_COFINS_OUTR = new Set([
	"49",
	"50",
	"51",
	"52",
	"53",
	"54",
	"55",
	"56",
	"60",
	"61",
	"62",
	"63",
	"64",
	"65",
	"66",
	"67",
	"70",
	"71",
	"72",
	"73",
	"74",
	"75",
	"98",
	"99",
]);

function round2(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

function paraNumero(valor?: number | string | null): number {
	if (valor == null || valor === "") return 0;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : 0;
}

function paraNumeroNaoNegativo(valor?: number | null): number {
	if (valor == null || !Number.isFinite(valor) || valor <= 0) return 0;
	return valor;
}

function valorProdutoItem(item: ItemTributacaoEmissaoNfe): number {
	return round2(Math.max(0, item.quantidade) * Math.max(0, item.valorUnitario));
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

function distribuirValoresComerciais(
	itens: ItemTributacaoEmissaoNfe[],
	totais: TotaisComerciaisEmissaoNfe = {},
) {
	const distDesconto = distribuirDescontosEmissaoNfeLimitado(
		itens,
		totais.desconto,
	);
	if (itens.length === 0) {
		return {
			descontoTotal: distDesconto.descontoTotal,
			freteTotal: 0,
			seguroTotal: 0,
			outrasDespesasTotal: 0,
			linhas: [] as Array<{
				bruto: number;
				descontoEfetivo: number;
				frete: number;
				seguro: number;
				outrasDespesas: number;
				baseLiquida: number;
			}>,
		};
	}

	let pesos = distDesconto.linhas.map((linha) => linha.bruto);
	let pesoTotal = round2(pesos.reduce((acc, p) => acc + p, 0));
	if (pesoTotal <= 0) {
		pesos = itens.map(() => 1);
		pesoTotal = itens.length;
	}

	const fretes = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais.frete),
		itens.map((item) => paraNumeroNaoNegativo(item.frete ?? item.vFrete)),
	);
	const seguros = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais.seguro),
		itens.map((item) => paraNumeroNaoNegativo(item.seguro ?? item.vSeg)),
	);
	const outras = ratearCampoPorPesoBruto(
		pesos,
		pesoTotal,
		paraNumeroNaoNegativo(totais.outrasDespesas),
		itens.map((item) =>
			paraNumeroNaoNegativo(item.outrasDespesas ?? item.vOutro),
		),
	);

	const linhas = itens.map((_, index) => {
		const bruto = distDesconto.linhas[index]?.bruto ?? 0;
		const descontoEfetivo = distDesconto.linhas[index]?.descontoEfetivo ?? 0;
		const frete = fretes[index] ?? 0;
		const seguro = seguros[index] ?? 0;
		const outrasDespesas = outras[index] ?? 0;
		return {
			bruto,
			descontoEfetivo,
			frete,
			seguro,
			outrasDespesas,
			baseLiquida: Math.max(
				0,
				round2(bruto - descontoEfetivo + frete + seguro + outrasDespesas),
			),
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

function normalizarCstPisCofins(
	valor?: string | number | null,
): string | undefined {
	if (valor == null || valor === "") return undefined;
	if (typeof valor === "number") {
		if (!Number.isFinite(valor) || valor < 0 || valor > 99) return undefined;
		return String(Math.trunc(valor)).padStart(2, "0");
	}
	const texto = String(valor).trim();
	if (!texto) return undefined;
	const comPonto = texto.replace(",", ".");
	if (/^-?\d+(\.\d+)?$/.test(comPonto)) {
		const numero = Number(comPonto);
		if (!Number.isFinite(numero) || numero < 0 || numero > 99) return undefined;
		return String(Math.trunc(numero)).padStart(2, "0");
	}
	const digitos = texto.replace(/\D/g, "");
	if (!digitos) return undefined;
	if (digitos.length === 1) return digitos.padStart(2, "0");
	return digitos.slice(-2);
}

/** CSTs sem ICMS próprio no leiaute (sem vBC/pICMS/vICMS no item → ICMSTot/vBC). */
export function cstSemIcmsProprio(cst?: string): boolean {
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

export function calcularIcmsItemEmissao(
	crt: number,
	item: ItemTributacaoEmissaoNfe,
	liquido?: number,
): { base: number; valor: number } {
	return calcularIcmsItem(crt, item, liquido ?? valorProdutoItem(item));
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

function calcularValorPisCofinsPorCst(
	cstBruto: string | undefined,
	aliquotaBruta: number | undefined,
	basePisCofins: number,
	quantidadeBruta: number,
): number {
	const cst = normalizarCstPisCofins(cstBruto) ?? "07";
	const aliquota = paraNumero(aliquotaBruta);
	const base = round2(Math.max(0, basePisCofins));
	const quantidade = quantidadeBruta > 0 ? quantidadeBruta : 0;

	if (CST_PIS_COFINS_ALIQ.has(cst) || CST_PIS_COFINS_OUTR.has(cst)) {
		return round2((base * aliquota) / 100);
	}
	if (CST_PIS_COFINS_QTDE.has(cst)) {
		return round2(quantidade * aliquota);
	}
	return 0;
}

function calcularPisCofinsItem(
	item: ItemTributacaoEmissaoNfe,
	basePisCofins: number,
): { pis: number; cofins: number } {
	return {
		pis: calcularValorPisCofinsPorCst(
			item.cstPis,
			item.aliquotaPis,
			basePisCofins,
			item.quantidade,
		),
		cofins: calcularValorPisCofinsPorCst(
			item.cstCofins,
			item.aliquotaCofins,
			basePisCofins,
			item.quantidade,
		),
	};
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
	const distribuicao = distribuirValoresComerciais(itens, totais);
	const ehRegimeNormal = Number(crt) === 3;

	for (const [index, item] of itens.entries()) {
		const linha = distribuicao.linhas[index];
		const vProd = linha?.bruto ?? valorProdutoItem(item);
		const baseLiquida = linha?.baseLiquida ?? vProd;
		totalProdutos += vProd;

		const icms = calcularIcmsItem(crt, item, baseLiquida);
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
