import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import type { Produto } from "@/services/produtos.service";
import {
	aplicarTributacaoPadraoNaturezaNoItem,
	mapearIbsCbsParaItem,
	type NaturezaTributacaoPadraoItem,
} from "@/util/aplicar-tributacao-padrao-natureza-item";
import { formatarCstProduto } from "@/util/cst-produto-util";
import {
	mapearProdutoParaItemNfe,
	prepararItemEmissaoFormulario,
	sugerirIcmsStPeloMva,
} from "@/util/mapear-produto-item-nfe";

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
	return mapearIbsCbsParaItem(produto, { priorizarNominal: true });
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
