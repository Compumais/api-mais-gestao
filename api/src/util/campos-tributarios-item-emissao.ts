import type { NovoNotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import { round2 } from "@/util/calcular-icms-st-item-emissao-nfe.js";
import {
	montarCofinsItemNfe,
	montarPisItemNfe,
} from "@/util/montar-grupo-pis-cofins-item-nfe.js";

export type ItemCamposTributariosEntrada = ItemPayloadNfe & {
	frete?: number | null;
	vFrete?: number | null;
	seguro?: number | null;
	vSeg?: number | null;
	outrasDespesas?: number | null;
	vOutro?: number | null;
	abaterIcmsBasePisCofins?: boolean | number | null;
	pRedBC?: number | null;
	percentualReducaoBc?: number | null;
	crt?: number | null;
};

export type OpcoesCamposTributariosItem = {
	baseLiquida?: number;
	frete?: number;
	seguro?: number;
	outrasDespesas?: number;
	descontoEfetivo?: number;
	abaterIcmsBasePisCofins?: boolean | number | null;
	valorIcms?: number;
	crt?: number;
};

function paraStringOpcional(valor?: number | null): string | null {
	if (valor == null || !Number.isFinite(valor)) return null;
	return String(valor);
}

function paraNumeroNaoNegativo(valor?: number | null): number {
	if (valor == null || !Number.isFinite(valor) || valor <= 0) return 0;
	return valor;
}

function cstSemIcmsProprio(cst?: string | null): boolean {
	const digitos = (cst ?? "").replace(/\D/g, "");
	if (!digitos) return false;
	return ["40", "41", "50", "60"].includes(digitos.slice(-2));
}

function resolverValorIcmsAbatimento(
	item: ItemCamposTributariosEntrada,
	baseLiquida: number,
	opcoes?: OpcoesCamposTributariosItem,
): number {
	const crtInformado = opcoes?.crt ?? item.crt;
	const ehRegimeNormal =
		crtInformado != null
			? Number(crtInformado) === 3
			: !item.csosn?.replace(/\D/g, "") && Boolean(item.cst?.replace(/\D/g, ""));

	if (!ehRegimeNormal || cstSemIcmsProprio(item.cst)) {
		return 0;
	}

	if (opcoes?.valorIcms != null && Number.isFinite(opcoes.valorIcms)) {
		return Math.max(0, round2(opcoes.valorIcms));
	}

	if (item.valorIcms != null && Number.isFinite(item.valorIcms)) {
		return Math.max(0, round2(item.valorIcms));
	}

	const aliquotaIcms = paraNumeroNaoNegativo(item.aliquotaIcms);
	if (aliquotaIcms <= 0) {
		return 0;
	}

	const pRedBC = paraNumeroNaoNegativo(
		item.pRedBC ?? item.percentualReducaoBc,
	);
	const fatorRed = pRedBC > 0 ? Math.max(0, 1 - pRedBC / 100) : 1;
	const baseInformada = paraNumeroNaoNegativo(item.baseIcms);
	const baseIcms =
		baseInformada > 0 ? round2(baseInformada) : round2(baseLiquida * fatorRed);

	return round2((baseIcms * aliquotaIcms) / 100);
}

/** Campos fiscais de 1ª classe para C170 / EFD, derivados do payload de emissão. */
export function camposTributariosItemEmissao(
	item: ItemCamposTributariosEntrada,
	opcoes?: OpcoesCamposTributariosItem,
): Pick<
	NovoNotaFiscalItem,
	| "basepis"
	| "basecofins"
	| "pis"
	| "cofins"
	| "baseicmsst"
	| "valoricmsst"
	| "aliquotaicmsst"
	| "valorfcpst"
	| "cest"
> {
	const vProd = round2(
		Math.max(0, item.quantidade) * Math.max(0, item.valorUnitario),
	);
	const descontoEfetivo =
		opcoes?.descontoEfetivo ??
		Math.min(vProd, paraNumeroNaoNegativo(item.desconto));
	const frete =
		opcoes?.frete ?? paraNumeroNaoNegativo(item.frete ?? item.vFrete);
	const seguro =
		opcoes?.seguro ?? paraNumeroNaoNegativo(item.seguro ?? item.vSeg);
	const outrasDespesas =
		opcoes?.outrasDespesas ??
		paraNumeroNaoNegativo(item.outrasDespesas ?? item.vOutro);

	const baseLiquida =
		opcoes?.baseLiquida != null
			? Math.max(0, round2(opcoes.baseLiquida))
			: Math.max(
					0,
					round2(
						vProd - descontoEfetivo + frete + seguro + outrasDespesas,
					),
				);

	const abaterFlag =
		opcoes?.abaterIcmsBasePisCofins ?? item.abaterIcmsBasePisCofins;
	const abaterIcms = abaterFlag === true || Number(abaterFlag) === 1;
	const valorIcmsAbater = abaterIcms
		? resolverValorIcmsAbatimento(item, baseLiquida, opcoes)
		: 0;
	const basePisCofins = Math.max(0, round2(baseLiquida - valorIcmsAbater));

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
	const cestDigitos = item.cest?.replace(/\D/g, "").slice(0, 7);

	return {
		basepis: String(pis.vBC),
		basecofins: String(cofins.vBC),
		pis: String(pis.vPIS),
		cofins: String(cofins.vCOFINS),
		baseicmsst: paraStringOpcional(item.baseIcmsSt),
		valoricmsst: paraStringOpcional(item.valorIcmsSt),
		aliquotaicmsst: paraStringOpcional(item.aliquotaIcmsSt),
		valorfcpst: paraStringOpcional(item.valorFcpSt),
		cest: cestDigitos || null,
	};
}
