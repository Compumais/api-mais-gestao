import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import { sugerirIcmsStPeloMva } from "@/util/mapear-produto-item-nfe";
import {
	type ProdutoPrecosNatureza,
	precisaInformarPrecoInsercaoNatureza,
	resolverValorUnitarioProdutoNatureza,
} from "@/util/resolver-valor-unitario-natureza";

function round2(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function aplicarValorUnitarioRecalculadoItemNfe(
	item: ItemNfe,
	valorUnitario: number,
): ItemNfe {
	const quantidade = item.quantidade || 0;
	const bruto = round2(quantidade * valorUnitario);
	const descontoInformado =
		item.desconto == null ? undefined : Math.max(0, item.desconto);
	const desconto =
		descontoInformado == null ? undefined : Math.min(descontoInformado, bruto);

	const atualizado: ItemNfe = {
		...item,
		quantidade,
		valorUnitario,
		...(desconto == null
			? {}
			: {
					desconto:
						desconto > 0 ? desconto : item.desconto === 0 ? 0 : undefined,
				}),
	};

	return {
		...atualizado,
		...sugerirIcmsStPeloMva({
			...atualizado,
			baseIcmsSt: undefined,
			valorIcmsSt: undefined,
		}),
	};
}

export function recalcularItemNotaPorTipoValorPreco(params: {
	item: ItemNfe;
	produto?: (ProdutoPrecosNatureza & { id?: string }) | null;
	tipovalorpreco?: number | null;
}): { item: ItemNfe; precisaPrecoInsercao: boolean } {
	if (!params.item.idproduto || !params.produto) {
		return { item: params.item, precisaPrecoInsercao: false };
	}

	const valorUnitario = resolverValorUnitarioProdutoNatureza(
		params.produto,
		params.tipovalorpreco,
	);

	if (
		precisaInformarPrecoInsercaoNatureza(params.tipovalorpreco, valorUnitario)
	) {
		return { item: params.item, precisaPrecoInsercao: true };
	}

	return {
		item: aplicarValorUnitarioRecalculadoItemNfe(params.item, valorUnitario),
		precisaPrecoInsercao: false,
	};
}
