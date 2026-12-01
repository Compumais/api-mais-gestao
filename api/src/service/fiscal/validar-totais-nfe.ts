import type { ValidacaoFiscalItem } from "@/model/regra-fiscal-model.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { calcularTotaisFiscaisEmissaoNfe } from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import {
	montarCofinsItemNfe,
	montarPisItemNfe,
} from "@/util/montar-grupo-pis-cofins-item-nfe.js";

export type ItemValidacaoTotaisNfe = ItemPayloadNfe & {
	vProd?: number;
	vFrete?: number;
	frete?: number;
	vSeg?: number;
	seguro?: number;
	vDesc?: number;
	vOutro?: number;
	outrasDespesas?: number;
	indTot?: 0 | 1;
	vBC?: number;
	pICMS?: number;
	vICMS?: number;
	vICMSDeson?: number;
	indDeduzDeson?: 0 | 1 | "0" | "1" | boolean;
	vFCP?: number;
	valorFcp?: number;
	vBCST?: number;
	vST?: number;
	vICMSST?: number;
	vFCPST?: number;
	vFCPSTRet?: number;
	vII?: number;
	valorIi?: number;
	vIPI?: number;
	vIPIDevol?: number;
	vPIS?: number;
	valorPis?: number;
	vCOFINS?: number;
	valorCofins?: number;
	vICMSMono?: number;
	valorIcmsMono?: number;
	vICMSMonoReten?: number;
	vTotTrib?: number;
	indSomaPISST?: 0 | 1;
	indSomaCOFINSST?: 0 | 1;
	vPISST?: number;
	vCOFINSST?: number;
	issqn?:
		| {
				vBC?: number;
				vAliq?: number;
				vISSQN?: number;
				vPIS?: number;
				vCOFINS?: number;
		  }
		| boolean;
};

export type IcmsTotInformadoNfe = {
	vBC?: number;
	vICMS?: number;
	vICMSDeson?: number;
	vFCP?: number;
	vBCST?: number;
	vST?: number;
	vFCPST?: number;
	vFCPSTRet?: number;
	vProd?: number;
	vFrete?: number;
	vSeg?: number;
	vDesc?: number;
	vII?: number;
	vIPI?: number;
	vIPIDevol?: number;
	vPIS?: number;
	vCOFINS?: number;
	vOutro?: number;
	vNF?: number;
	vTotTrib?: number;
	vServ?: number;
	vICMSMono?: number;
	vICMSMonoReten?: number;
};

export type IssqnTotInformadoNfe = {
	vServ?: number;
	vBC?: number;
	vISS?: number;
	vPIS?: number;
	vCOFINS?: number;
};

export type PagamentoValidacaoTotaisNfe = {
	formas?: Array<{ tPag: string; vPag?: number }>;
	detPag?: Array<{ tPag: string; vPag?: number }>;
	vTroco?: number;
};

export type CobrancaValidacaoTotaisNfe = {
	fat?: {
		nFat?: string;
		vOrig?: number;
		vDesc?: number;
		vLiq?: number;
	};
	duplicatas?: Array<{ nDup?: string; dVenc?: string; vDup: number }>;
	dup?: Array<{ nDup?: string; dVenc?: string; vDup: number }>;
};

export type ValidacaoTotaisItem = ValidacaoFiscalItem & {
	cStat?: string;
	itemIndex?: number;
};

export type ValidarTotaisNfeParams = {
	crt: number;
	modelo?: "55" | "65" | number;
	versao?: "3.10" | "4.00";
	finNFe?: number;
	tolerancia?: number;
	itens: ItemValidacaoTotaisNfe[];
	totalProdutos?: number;
	totais?: {
		frete?: number;
		seguro?: number;
		desconto?: number;
		outrasDespesas?: number;
	};
	totaisInformados?: {
		vProd?: number;
		vNF?: number;
		vDesc?: number;
		vFrete?: number;
		vSeg?: number;
		vOutro?: number;
	};
	icmsTotInformado?: IcmsTotInformadoNfe;
	issqnTotInformado?: IssqnTotInformadoNfe;
	cobranca?: CobrancaValidacaoTotaisNfe;
	pagamento?: PagamentoValidacaoTotaisNfe;
	validarVetorCompleto?: boolean;
};

const CST_SEM_ICMS_PROPRIO = new Set([
	"40",
	"41",
	"50",
	"60",
	"02",
	"15",
	"53",
	"61",
]);

const CST_VALIDA_528 = new Set(["00", "10", "20", "70"]);

function round2(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

function excedeTolerancia(
	actual: number,
	expected: number,
	tolerancia: number,
): boolean {
	// Compara a diferença real (sem arredondar a centavos) para não esconder
	// violações de fração de centavo (ex.: 0,014 > 0,01); o arredondamento a
	// 4 casas só elimina o ruído binário de ponto flutuante.
	const diferenca = Math.round(Math.abs(actual - expected) * 10000) / 10000;
	return diferenca > tolerancia + Number.EPSILON;
}

function paraNumero(valor?: number | string | null): number {
	if (valor == null || valor === "") return 0;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : 0;
}

function cstSemIcmsProprio(cst?: string | null): boolean {
	const digitos = (cst ?? "").replace(/\D/g, "");
	if (!digitos) return false;
	return CST_SEM_ICMS_PROPRIO.has(digitos.slice(-2));
}

function isIssqnItem(item: ItemValidacaoTotaisNfe): boolean {
	return Boolean(item.issqn);
}

function criarRejeicaoVetor(params: {
	cStat: string;
	field: string;
	expected: number | string;
	actual: number | string;
	message: string;
	code?: string;
	itemIndex?: number;
}): ValidacaoTotaisItem {
	return {
		status: "INCONSISTENCIA",
		code: params.code ?? `REJEICAO_${params.cStat}`,
		cStat: params.cStat,
		...(params.itemIndex != null ? { itemIndex: params.itemIndex } : {}),
		field: params.field,
		expected: params.expected,
		actual: params.actual,
		message: params.message,
		tipoInconsistencia: "BUG_DE_SISTEMA",
	};
}

export function validarTotaisNfe(
	params: ValidarTotaisNfeParams,
): ValidacaoTotaisItem[] {
	const tolerancia = params.tolerancia ?? 0.01;
	const calculado = calcularTotaisFiscaisEmissaoNfe(
		params.crt,
		params.itens,
		params.totais ?? {},
	);

	let somaItensBruto = 0;
	let somaVProd = 0;
	let somaVBC = 0;
	let somaVICMS = 0;
	let somaVICMSDeson = 0;
	let somaVICMSDesonDeduzido = 0;
	let somaVFCP = 0;
	let somaVBCST = 0;
	let somaVST = 0;
	let somaVFCPST = 0;
	let somaVFCPSTRet = 0;
	let somaVFrete = 0;
	let somaVSeg = 0;
	let somaVDesc = 0;
	let somaVOutro = 0;
	let somaVII = 0;
	let somaVIPI = 0;
	let somaVIPIDevol = 0;
	let somaVPisIcms = 0;
	let somaVCofinsIcms = 0;
	let somaVPisIssqn = 0;
	let somaVCofinsIssqn = 0;
	let somaVTotTrib = 0;
	let somaVServ = 0;
	let somaVICMSMono = 0;
	let somaVICMSMonoReten = 0;
	let somaVPISST = 0;
	let somaVCOFINSST = 0;

	const validacoes: ValidacaoTotaisItem[] = [];
	const ehRegimeNormal = Number(params.crt) === 3;
	const finNFeIsenta528 = params.finNFe === 3 || params.finNFe === 4;

	for (const [index, item] of params.itens.entries()) {
		const nItem = index + 1;
		const brutoPadrao = round2(
			Math.max(0, item.quantidade) * Math.max(0, item.valorUnitario),
		);
		somaItensBruto = round2(somaItensBruto + brutoPadrao);

		const isIssqn = isIssqnItem(item);
		const indTot = item.indTot ?? 1;
		const vProdItem =
			item.vProd != null ? round2(paraNumero(item.vProd)) : brutoPadrao;
		if (indTot !== 0 && !isIssqn) {
			somaVProd = round2(somaVProd + vProdItem);
		}
		if (isIssqn) {
			const vServItem =
				typeof item.issqn === "object" &&
				item.issqn != null &&
				item.issqn.vBC != null
					? round2(paraNumero(item.issqn.vBC))
					: vProdItem;
			somaVServ = round2(somaVServ + vServItem);
		}

		const vFreteItem = round2(paraNumero(item.vFrete ?? item.frete));
		const vSegItem = round2(paraNumero(item.vSeg ?? item.seguro));
		const vDescItem = round2(paraNumero(item.vDesc ?? item.desconto));
		const vOutroItem = round2(paraNumero(item.vOutro ?? item.outrasDespesas));

		somaVFrete = round2(somaVFrete + vFreteItem);
		somaVSeg = round2(somaVSeg + vSegItem);
		somaVDesc = round2(somaVDesc + vDescItem);
		somaVOutro = round2(somaVOutro + vOutroItem);

		const cstDigitos = (item.cst ?? "").replace(/\D/g, "").slice(-2);
		const semIcmsProprio = cstSemIcmsProprio(item.cst);

		// CSOSN 900 (SN – outros) destaca vBC/vICMS próprios que compõem ICMSTot.
		const csosn900ComIcmsProprio =
			!ehRegimeNormal && (item.csosn ?? "").replace(/\D/g, "") === "900";

		if ((ehRegimeNormal || csosn900ComIcmsProprio) && !semIcmsProprio) {
			const vBCItem = round2(paraNumero(item.vBC ?? item.baseIcms));
			const pICMSItem = paraNumero(item.pICMS ?? item.aliquotaIcms);
			const vICMSInformado = item.vICMS ?? item.valorIcms;
			const vICMSInformadoNum = paraNumero(vICMSInformado);
			const vICMSItem = round2(vICMSInformadoNum);

			somaVBC = round2(somaVBC + vBCItem);
			somaVICMS = round2(somaVICMS + vICMSItem);

			if (
				!finNFeIsenta528 &&
				CST_VALIDA_528.has(cstDigitos) &&
				(vICMSInformado != null || params.validarVetorCompleto === true)
			) {
				const icmsEsperado = round2((vBCItem * pICMSItem) / 100);
				if (excedeTolerancia(vICMSInformadoNum, icmsEsperado, tolerancia)) {
					validacoes.push(
						criarRejeicaoVetor({
							cStat: "528",
							itemIndex: nItem,
							field: `itens[${index}].vICMS`,
							expected: icmsEsperado,
							actual: vICMSInformadoNum,
							message: `528-Rejeição: Valor do ICMS difere do produto BC e Alíquota [nItem: ${nItem}]`,
						}),
					);
				}
			}
		}

		const vICMSDesonItem = round2(
			paraNumero(item.vICMSDeson ?? item.valorIcmsDesonerado),
		);
		somaVICMSDeson = round2(somaVICMSDeson + vICMSDesonItem);
		if (
			Number(item.indDeduzDeson) === 1 ||
			(item.indDeduzDeson as unknown) === true
		) {
			somaVICMSDesonDeduzido = round2(somaVICMSDesonDeduzido + vICMSDesonItem);
		}

		somaVFCP = round2(somaVFCP + paraNumero(item.vFCP ?? item.valorFcp));
		somaVBCST = round2(somaVBCST + paraNumero(item.vBCST ?? item.baseIcmsSt));
		somaVST = round2(
			somaVST + paraNumero(item.vST ?? item.vICMSST ?? item.valorIcmsSt),
		);
		somaVFCPST = round2(
			somaVFCPST + paraNumero(item.vFCPST ?? item.valorFcpSt),
		);
		somaVFCPSTRet = round2(
			somaVFCPSTRet + paraNumero(item.vFCPSTRet ?? item.valorFcpStRet),
		);
		somaVII = round2(somaVII + paraNumero(item.vII ?? item.valorIi));
		somaVIPI = round2(somaVIPI + paraNumero(item.vIPI ?? item.valorIpi));
		somaVIPIDevol = round2(
			somaVIPIDevol + paraNumero(item.vIPIDevol ?? item.valorIpiDevol),
		);
		somaVTotTrib = round2(
			somaVTotTrib + paraNumero(item.vTotTrib ?? item.valorTributosAproximados),
		);
		somaVICMSMono = round2(
			somaVICMSMono + paraNumero(item.vICMSMono ?? item.valorIcmsMono),
		);
		somaVICMSMonoReten = round2(
			somaVICMSMonoReten +
				paraNumero(item.vICMSMonoReten ?? item.valorIcmsMonoReten),
		);
		if (item.indSomaPISST === 1) {
			somaVPISST = round2(somaVPISST + paraNumero(item.vPISST));
		}
		if (item.indSomaCOFINSST === 1) {
			somaVCOFINSST = round2(somaVCOFINSST + paraNumero(item.vCOFINSST));
		}

		const baseLiquidaItem = Math.max(
			0,
			round2(vProdItem - vDescItem + vFreteItem + vSegItem + vOutroItem),
		);
		const issqnObj =
			typeof item.issqn === "object" && item.issqn != null
				? item.issqn
				: undefined;
		const vPisInformado = isIssqn
			? (issqnObj?.vPIS ?? item.vPIS ?? item.valorPis)
			: (item.vPIS ?? item.valorPis);
		const vCofinsInformado = isIssqn
			? (issqnObj?.vCOFINS ?? item.vCOFINS ?? item.valorCofins)
			: (item.vCOFINS ?? item.valorCofins);

		const vPisItem =
			vPisInformado != null
				? round2(paraNumero(vPisInformado))
				: montarPisItemNfe({
						cstPis: item.cstPis,
						aliquotaPis: item.aliquotaPis,
						valorProduto: baseLiquidaItem,
						quantidade: item.quantidade,
					}).vPIS;
		const vCofinsItem =
			vCofinsInformado != null
				? round2(paraNumero(vCofinsInformado))
				: montarCofinsItemNfe({
						cstCofins: item.cstCofins,
						aliquotaCofins: item.aliquotaCofins,
						valorProduto: baseLiquidaItem,
						quantidade: item.quantidade,
					}).vCOFINS;

		if (isIssqn) {
			somaVPisIssqn = round2(somaVPisIssqn + vPisItem);
			somaVCofinsIssqn = round2(somaVCofinsIssqn + vCofinsItem);
		} else {
			somaVPisIcms = round2(somaVPisIcms + vPisItem);
			somaVCofinsIcms = round2(somaVCofinsIcms + vCofinsItem);
		}
	}

	if (somaItensBruto !== calculado.totalProdutos) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "564",
				code: "TOTAL_DIVERGENTE",
				field: "vProd",
				expected: somaItensBruto,
				actual: calculado.totalProdutos,
				message: "Soma de vProd dos itens diverge do total de produtos",
			}),
		);
	}

	if (
		params.totalProdutos != null &&
		excedeTolerancia(round2(params.totalProdutos), somaVProd, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "564",
				code: "TOTAL_DIVERGENTE",
				field: "vProd",
				expected: somaVProd,
				actual: round2(params.totalProdutos),
				message: "564-Rejeição: Total do Produto / Serviço difere do somatório dos itens",
			}),
		);
	}

	const informados = params.totaisInformados;
	if (
		informados?.vProd != null &&
		excedeTolerancia(round2(informados.vProd), calculado.totalProdutos, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "564",
				code: "TOTAL_DIVERGENTE",
				field: "vProd",
				expected: calculado.totalProdutos,
				actual: informados.vProd,
				message: "vProd informado diverge da soma dos itens",
			}),
		);
	}

	if (
		informados?.vNF != null &&
		excedeTolerancia(round2(informados.vNF), calculado.totalNota, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "610",
				code: "TOTAL_DIVERGENTE",
				field: "vNF",
				expected: calculado.totalNota,
				actual: informados.vNF,
				message: "vNF informado diverge do total calculado",
			}),
		);
	}

	if (
		informados?.vDesc != null &&
		excedeTolerancia(round2(informados.vDesc), calculado.desconto, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "537",
				code: "TOTAL_DIVERGENTE",
				field: "vDesc",
				expected: calculado.desconto,
				actual: informados.vDesc,
				message: "vDesc informado diverge do desconto calculado",
			}),
		);
	}

	if (
		informados?.vFrete != null &&
		excedeTolerancia(round2(informados.vFrete), calculado.frete, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "535",
				code: "TOTAL_DIVERGENTE",
				field: "vFrete",
				expected: calculado.frete,
				actual: informados.vFrete,
				message: "vFrete informado diverge do frete calculado",
			}),
		);
	}

	if (
		informados?.vSeg != null &&
		excedeTolerancia(round2(informados.vSeg), calculado.seguro, tolerancia)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "536",
				code: "TOTAL_DIVERGENTE",
				field: "vSeg",
				expected: calculado.seguro,
				actual: informados.vSeg,
				message: "vSeg informado diverge do seguro calculado",
			}),
		);
	}

	if (
		informados?.vOutro != null &&
		excedeTolerancia(
			round2(informados.vOutro),
			calculado.outrasDespesas,
			tolerancia,
		)
	) {
		validacoes.push(
			criarRejeicaoVetor({
				cStat: "604",
				code: "TOTAL_DIVERGENTE",
				field: "vOutro",
				expected: calculado.outrasDespesas,
				actual: informados.vOutro,
				message: "vOutro informado diverge das outras despesas calculadas",
			}),
		);
	}

	const icmsTot = params.icmsTotInformado;
	const issqnTot = params.issqnTotInformado;
	const vServEfetivo = round2(
		icmsTot?.vServ ?? issqnTot?.vServ ?? somaVServ,
	);
	const vICMSMonoEfetivo = round2(icmsTot?.vICMSMono ?? somaVICMSMono);
	const vICMSMonoRetenEfetivo = round2(
		icmsTot?.vICMSMonoReten ?? somaVICMSMonoReten,
	);

	// Regra W16-10 (Rej. 610): vFCP (861) e vFCPSTRet (859) não compõem vNF.
	const vNFEsperado = round2(
		somaVProd -
			somaVDesc -
			somaVICMSDesonDeduzido +
			somaVST +
			somaVFCPST +
			somaVFrete +
			somaVSeg +
			somaVOutro +
			somaVII +
			somaVIPI +
			somaVIPIDevol +
			vServEfetivo +
			vICMSMonoEfetivo +
			vICMSMonoRetenEfetivo +
			somaVPISST +
			somaVCOFINSST,
	);

	if (icmsTot) {
		const checagensVerticais: Array<{
			cStat: string;
			field: string;
			informado: number | undefined;
			esperado: number;
			message: string;
		}> = [
			{
				cStat: "531",
				field: "ICMSTot.vBC",
				informado: icmsTot.vBC,
				esperado: somaVBC,
				message: "531-Rejeição: Total da BC ICMS difere do somatório dos itens",
			},
			{
				cStat: "532",
				field: "ICMSTot.vICMS",
				informado: icmsTot.vICMS,
				esperado: somaVICMS,
				message: "532-Rejeição: Total do ICMS difere do somatório dos itens",
			},
			{
				cStat: "795",
				field: "ICMSTot.vICMSDeson",
				informado: icmsTot.vICMSDeson,
				esperado: somaVICMSDeson,
				message:
					"795-Rejeição: Total do ICMS desonerado difere do somatório dos itens",
			},
			{
				cStat: "533",
				field: "ICMSTot.vBCST",
				informado: icmsTot.vBCST,
				esperado: somaVBCST,
				message:
					"533-Rejeição: Total da BC ICMS-ST difere do somatório dos itens",
			},
			{
				cStat: "534",
				field: "ICMSTot.vST",
				informado: icmsTot.vST,
				esperado: somaVST,
				message: "534-Rejeição: Total do ICMS-ST difere do somatório dos itens",
			},
			{
				cStat: "564",
				field: "ICMSTot.vProd",
				informado: icmsTot.vProd,
				esperado: somaVProd,
				message:
					"564-Rejeição: Total do Produto / Serviço difere do somatório dos itens",
			},
			{
				cStat: "535",
				field: "ICMSTot.vFrete",
				informado: icmsTot.vFrete,
				esperado: somaVFrete,
				message: "535-Rejeição: Total do Frete difere do somatório dos itens",
			},
			{
				cStat: "536",
				field: "ICMSTot.vSeg",
				informado: icmsTot.vSeg,
				esperado: somaVSeg,
				message: "536-Rejeição: Total do Seguro difere do somatório dos itens",
			},
			{
				cStat: "537",
				field: "ICMSTot.vDesc",
				informado: icmsTot.vDesc,
				esperado: somaVDesc,
				message: "537-Rejeição: Total do Desconto difere do somatório dos itens",
			},
			{
				cStat: "601",
				field: "ICMSTot.vII",
				informado: icmsTot.vII,
				esperado: somaVII,
				message: "601-Rejeição: Total do II difere do somatório dos itens",
			},
			{
				cStat: "538",
				field: "ICMSTot.vIPI",
				informado: icmsTot.vIPI,
				esperado: somaVIPI,
				message: "538-Rejeição: Total do IPI difere do somatório dos itens",
			},
			{
				cStat: "602",
				field: "ICMSTot.vPIS",
				informado: icmsTot.vPIS,
				esperado: somaVPisIcms,
				message:
					"602-Rejeição: Total do PIS difere do somatório dos itens sujeitos ao ICMS",
			},
			{
				cStat: "603",
				field: "ICMSTot.vCOFINS",
				informado: icmsTot.vCOFINS,
				esperado: somaVCofinsIcms,
				message:
					"603-Rejeição: Total da COFINS difere do somatório dos itens sujeitos ao ICMS",
			},
			{
				cStat: "604",
				field: "ICMSTot.vOutro",
				informado: icmsTot.vOutro,
				esperado: somaVOutro,
				message: "604-Rejeição: Total do vOutro difere do somatório dos itens",
			},
			{
				cStat: "861",
				field: "ICMSTot.vFCP",
				informado: icmsTot.vFCP,
				esperado: somaVFCP,
				message: "861-Rejeição: Total do FCP difere do somatório dos itens",
			},
			{
				cStat: "862",
				field: "ICMSTot.vFCPST",
				informado: icmsTot.vFCPST,
				esperado: somaVFCPST,
				message: "862-Rejeição: Total do FCP ST difere do somatório dos itens",
			},
			{
				cStat: "859",
				field: "ICMSTot.vFCPSTRet",
				informado: icmsTot.vFCPSTRet,
				esperado: somaVFCPSTRet,
				message:
					"859-Rejeição: Total do FCP retido anteriormente por Substituição Tributária difere do somatório dos itens",
			},
			{
				cStat: "863",
				field: "ICMSTot.vIPIDevol",
				informado: icmsTot.vIPIDevol,
				esperado: somaVIPIDevol,
				message:
					"863-Rejeição: Total do IPI devolvido difere do somatório dos itens",
			},
			{
				cStat: "610",
				field: "ICMSTot.vNF",
				informado: icmsTot.vNF,
				esperado: vNFEsperado,
				message:
					"610-Rejeição: Total da NF difere do somatório dos Valores compõe o valor Total da NF.",
			},
			{
				cStat: "685",
				field: "ICMSTot.vTotTrib",
				informado: icmsTot.vTotTrib,
				esperado: somaVTotTrib,
				message:
					"685-Rejeição: Total do Valor Aproximado dos Tributos difere do somatório dos itens",
			},
		];

		for (const check of checagensVerticais) {
			if (check.informado == null) continue;
			const actual = round2(paraNumero(check.informado));
			if (excedeTolerancia(actual, check.esperado, tolerancia)) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: check.cStat,
						field: check.field,
						expected: check.esperado,
						actual,
						message: check.message,
					}),
				);
			}
		}
	}

	if (issqnTot) {
		if (issqnTot.vPIS != null) {
			const actual = round2(paraNumero(issqnTot.vPIS));
			if (excedeTolerancia(actual, somaVPisIssqn, tolerancia)) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: "608",
						field: "ISSQNtot.vPIS",
						expected: somaVPisIssqn,
						actual,
						message:
							"608-Rejeição: Total do PIS difere do somatório dos itens sujeitos ao ISSQN",
					}),
				);
			}
		}
		if (issqnTot.vCOFINS != null) {
			const actual = round2(paraNumero(issqnTot.vCOFINS));
			if (excedeTolerancia(actual, somaVCofinsIssqn, tolerancia)) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: "609",
						field: "ISSQNtot.vCOFINS",
						expected: somaVCofinsIssqn,
						actual,
						message:
							"609-Rejeição: Total da COFINS difere do somatório dos itens sujeitos ao ISSQN",
					}),
				);
			}
		}
	}

	const duplicatas =
		params.cobranca?.duplicatas ?? params.cobranca?.dup ?? [];
	if (params.cobranca?.fat?.vLiq != null && duplicatas.length > 0) {
		const vLiq = round2(paraNumero(params.cobranca.fat.vLiq));
		const somaDup = round2(
			duplicatas.reduce((acc, dup) => acc + paraNumero(dup.vDup), 0),
		);
		if (excedeTolerancia(somaDup, vLiq, tolerancia)) {
			validacoes.push(
				criarRejeicaoVetor({
					cStat: "851",
					field: "cobr.dup",
					expected: vLiq,
					actual: somaDup,
					message:
						"851-Rejeição: Soma do valor das parcelas difere do Valor Líquido da Fatura",
				}),
			);
		}
	}

	const formasPagamento =
		params.pagamento?.formas ?? params.pagamento?.detPag ?? [];
	const ehSemPagamento =
		formasPagamento.length > 0 &&
		formasPagamento.every((forma) => String(forma.tPag).trim() === "90");

	if (
		params.pagamento &&
		formasPagamento.length > 0 &&
		!finNFeIsenta528 &&
		!ehSemPagamento
	) {
		const vNFRef =
			icmsTot?.vNF ??
			informados?.vNF ??
			(icmsTot ? vNFEsperado : calculado.totalNota);
		const somaPag = round2(
			formasPagamento.reduce((acc, forma) => acc + paraNumero(forma.vPag), 0),
		);
		const vTroco = params.pagamento.vTroco;

		if (String(params.modelo) === "65" && params.versao === "3.10") {
			if (excedeTolerancia(somaPag, vNFRef, tolerancia)) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: "767",
						field: "pag.detPag",
						expected: vNFRef,
						actual: somaPag,
						message:
							"767-Rejeição: NFC-e com somatório dos pagamentos diferente do total da Nota Fiscal",
					}),
				);
			}
		} else {
			if (round2(vNFRef - somaPag) > tolerancia + Number.EPSILON) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: "865",
						field: "pag.detPag",
						expected: vNFRef,
						actual: somaPag,
						message:
							"865-Rejeição: Total dos pagamentos menor que o total da nota",
					}),
				);
			}

			if (
				round2(somaPag - vNFRef) > tolerancia + Number.EPSILON &&
				(vTroco == null || vTroco <= 0)
			) {
				validacoes.push(
					criarRejeicaoVetor({
						cStat: "866",
						field: "pag.vTroco",
						expected: round2(somaPag - vNFRef),
						actual: vTroco ?? 0,
						message:
							"866-Rejeição: Ausência de troco quando o valor dos pagamentos informados for maior que o total da nota",
					}),
				);
			}

			if (vTroco != null && vTroco !== 0) {
				const trocoEsperado = round2(Math.max(0, somaPag - vNFRef));
				const trocoInformado = round2(paraNumero(vTroco));
				if (
					vTroco < 0 ||
					excedeTolerancia(trocoInformado, trocoEsperado, tolerancia)
				) {
					validacoes.push(
						criarRejeicaoVetor({
							cStat: "869",
							field: "pag.vTroco",
							expected: trocoEsperado,
							actual: trocoInformado,
							message: "869-Rejeição: Valor do troco incorreto",
						}),
					);
				}
			}
		}
	}

	if (validacoes.length === 0) {
		validacoes.push({
			status: "VALIDO",
			code: "TOTAIS_OK",
			message: `Σ vProd = ${(icmsTot ? somaVProd : calculado.totalProdutos).toFixed(2)}; vNF = ${(icmsTot ? vNFEsperado : calculado.totalNota).toFixed(2)}`,
		});
	}

	return validacoes;
}
