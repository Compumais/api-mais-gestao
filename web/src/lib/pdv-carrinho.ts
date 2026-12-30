import type { CarrinhoLocalItem } from "@/lib/gourmet-utils";
import {
	devePedirPeso,
	quantidadeParaCarrinho,
	type UnidadeProduto,
} from "@/lib/produto-kg";

export type ProdutoCarrinhoPdv = UnidadeProduto & {
	id: string;
	nome: string;
	preco: string | null;
	codigo?: number | null;
};

export function montarItemCarrinhoPdv(params: {
	produto: ProdutoCarrinhoPdv;
	quantidade: number;
	precounitario: string;
}): CarrinhoLocalItem {
	const pesado = devePedirPeso(params.produto);
	return {
		idproduto: params.produto.id,
		nomeproduto: params.produto.nome.slice(0, 120),
		quantidade: quantidadeParaCarrinho(params.quantidade),
		precounitario: params.precounitario,
		unidademedida:
			params.produto.unidademedida?.trim() ||
			params.produto.idunidademedida ||
			"",
		codigo: params.produto.codigo,
		pesado,
	};
}

export function adicionarProdutoUnitarioNoCarrinho(
	carrinho: CarrinhoLocalItem[],
	item: CarrinhoLocalItem,
): CarrinhoLocalItem[] {
	const existente = carrinho.findIndex(
		(atual) => atual.idproduto === item.idproduto && !atual.pesado,
	);
	if (existente < 0) return [...carrinho, item];

	const atualizado = [...carrinho];
	const qty = Number.parseFloat(atualizado[existente].quantidade) + 1;
	atualizado[existente] = {
		...atualizado[existente],
		quantidade: quantidadeParaCarrinho(qty),
	};
	return atualizado;
}

export function adicionarProdutoPesadoNoCarrinho(
	carrinho: CarrinhoLocalItem[],
	item: CarrinhoLocalItem,
): CarrinhoLocalItem[] {
	return [...carrinho, item];
}

export function atualizarQuantidadeCarrinho(
	carrinho: CarrinhoLocalItem[],
	index: number,
	quantidade: number,
): CarrinhoLocalItem[] {
	if (index < 0 || index >= carrinho.length) return carrinho;
	const atualizado = [...carrinho];
	atualizado[index] = {
		...atualizado[index],
		quantidade: quantidadeParaCarrinho(quantidade),
	};
	return atualizado;
}

export function calcularTotalVendaCarrinho(itens: CarrinhoLocalItem[]): number {
	const subtotal = itens.reduce((acc, item) => {
		const qty = Number.parseFloat(item.quantidade);
		const preco = Number.parseFloat(item.precounitario);
		if (!Number.isFinite(qty) || !Number.isFinite(preco)) return acc;
		return acc + qty * preco;
	}, 0);
	return Math.round(subtotal * 100) / 100;
}
