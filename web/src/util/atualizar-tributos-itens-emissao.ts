import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import type { Produto } from "@/services/produtos.service";
import {
	aplicarTributacaoPadraoNaturezaNoItem,
	type NaturezaTributacaoPadraoItem,
} from "@/util/aplicar-tributacao-padrao-natureza-item";
import { formatarCstProduto } from "@/util/cst-produto-util";
import {
	mapearProdutoParaItemNfe,
	prepararItemEmissaoFormulario,
	sugerirIcmsStPeloMva,
} from "@/util/mapear-produto-item-nfe";

function paraNumeroOpcional(
	valor: string | number | null | undefined,
): number | undefined {
	if (valor == null || valor === "") return undefined;
	const numero =
		typeof valor === "number" ? valor : Number(String(valor).replace(",", "."));
	return Number.isFinite(numero) ? numero : undefined;
}

export function mapearIbsCbsProdutoParaItem(
	produto: Pick<
		Produto,
		| "cstibs"
		| "classtributariaibs"
		| "aliquotaiibs"
		| "aliquotacbs"
		| "aliquotacbsnominal"
		| "aliquotibsuf"
		| "aliquotibsmun"
		| "percentualreducaoibs"
		| "percentualreducaocbs"
		| "percentualdiferimentoibs"
		| "percentualdiferimentocbs"
		| "percentualcreditopresumidoibs"
		| "percentualcreditopresumidocbs"
	>,
): ItemNfe["ibsCbs"] | undefined {
	const cstDigitos = produto.cstibs?.replace(/\D/g, "") ?? "";
	const classDigitos = produto.classtributariaibs?.replace(/\D/g, "") ?? "";
	const cst = cstDigitos ? cstDigitos.padStart(3, "0").slice(-3) : "";
	const cClassTrib = classDigitos
		? classDigitos.padStart(6, "0").slice(-6)
		: "";

	if (!cst || !cClassTrib) {
		return undefined;
	}

	const aliquotaIbsUf =
		paraNumeroOpcional(produto.aliquotibsuf) ??
		paraNumeroOpcional(produto.aliquotaiibs);
	const aliquotaIbs = aliquotaIbsUf ?? paraNumeroOpcional(produto.aliquotaiibs);
	const aliquotaCbs =
		paraNumeroOpcional(produto.aliquotacbsnominal) ??
		paraNumeroOpcional(produto.aliquotacbs);
	const aliquotaIbsMun = paraNumeroOpcional(produto.aliquotibsmun);
	const pRedAliqIbs = paraNumeroOpcional(produto.percentualreducaoibs);
	const pRedAliqCbs = paraNumeroOpcional(produto.percentualreducaocbs);
	const pDifIbs = paraNumeroOpcional(produto.percentualdiferimentoibs);
	const pDifCbs = paraNumeroOpcional(produto.percentualdiferimentocbs);
	const pCredPresIbs = paraNumeroOpcional(
		produto.percentualcreditopresumidoibs,
	);
	const pCredPresCbs = paraNumeroOpcional(
		produto.percentualcreditopresumidocbs,
	);

	return {
		cst,
		cClassTrib,
		...(aliquotaIbs != null ? { aliquotaIbs } : {}),
		...(aliquotaCbs != null ? { aliquotaCbs } : {}),
		...(aliquotaIbsUf != null ? { aliquotaIbsUf } : {}),
		...(aliquotaIbsMun != null ? { aliquotaIbsMun } : {}),
		...(pRedAliqIbs != null || pRedAliqCbs != null
			? {
					gRed: {
						...(pRedAliqIbs != null
							? { pRedAliqIbsUf: pRedAliqIbs, pRedAliqIbsMun: pRedAliqIbs }
							: {}),
						...(pRedAliqCbs != null ? { pRedAliqCbs } : {}),
					},
				}
			: {}),
		...(pDifIbs != null || pDifCbs != null
			? {
					gDif: {
						...(pDifIbs != null
							? { pDifIbsUf: pDifIbs, pDifIbsMun: pDifIbs }
							: {}),
						...(pDifCbs != null ? { pDifCbs } : {}),
					},
				}
			: {}),
		...(pCredPresIbs != null || pCredPresCbs != null
			? {
					gCredPres: {
						...(pCredPresIbs != null ? { pCredPresIbs } : {}),
						...(pCredPresCbs != null ? { pCredPresCbs } : {}),
					},
				}
			: {}),
	};
}

/**
 * Recarrega no item da NF os tributos atuais do cadastro do produto.
 * Quantidade, preço, desconto, descrição e CFOP da operação permanecem.
 */
export function aplicarTributosAtuaisDoProdutoNoItem(params: {
	item: ItemNfe;
	produto: Produto;
	usaCsosn: boolean;
	natureza?: NaturezaTributacaoPadraoItem;
	cestCodigo?: string | null;
}): ItemNfe {
	const { item, produto, usaCsosn, natureza, cestCodigo } = params;
	const doCadastro = mapearProdutoParaItemNfe(
		{
			...produto,
			cestCodigo: cestCodigo ?? produto.cestCodigo,
		},
		item.cfop,
		usaCsosn,
	);
	const cstIpi = formatarCstProduto(produto.cstipisaida, 2) || undefined;

	const atualizado: ItemNfe = {
		...item,
		ncm: doCadastro.ncm || item.ncm,
		cest: doCadastro.cest ?? item.cest,
		orig: doCadastro.orig ?? item.orig,
		cst: doCadastro.cst,
		csosn: doCadastro.csosn,
		cstPis: doCadastro.cstPis,
		cstCofins: doCadastro.cstCofins,
		cstIpi,
		aliquotaPis: doCadastro.aliquotaPis,
		aliquotaCofins: doCadastro.aliquotaCofins,
		aliquotaIcms: doCadastro.aliquotaIcms,
		aliquotaIcmsProprioSt: doCadastro.aliquotaIcmsProprioSt,
		percentualMvaSt: doCadastro.percentualMvaSt,
		aliquotaIcmsSt: doCadastro.aliquotaIcmsSt,
		aliquotaFcpSt: doCadastro.aliquotaFcpSt,
		ibsCbs: mapearIbsCbsProdutoParaItem(produto),
		baseIcms: undefined,
		valorIcms: undefined,
		baseIcmsSt: undefined,
		valorIcmsSt: undefined,
		valorFcpSt: undefined,
	};

	const comNatureza = aplicarTributacaoPadraoNaturezaNoItem(
		atualizado,
		natureza,
		usaCsosn,
	);

	return prepararItemEmissaoFormulario(
		{
			...comNatureza,
			...sugerirIcmsStPeloMva({
				...comNatureza,
				baseIcmsSt: undefined,
				valorIcmsSt: undefined,
			}),
		},
		usaCsosn,
	);
}
