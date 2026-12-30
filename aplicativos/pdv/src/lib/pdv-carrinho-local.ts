import { devePedirPeso, type UnidadeProduto } from "./produto-kg";

export type ItemCarrinhoLocal = {
	chave: string;
	idproduto: string;
	idprodutomeio?: string | null;
	descricao: string;
	quantidade: number;
	precounitario: number;
	precototal: number;
	pesado?: boolean;
	observacao?: string | null;
};

export type ProdutoCarrinhoLocal = UnidadeProduto & {
	id: string;
	descricao: string;
	preco: number;
	espizza?: number | null;
};

export function produtoPedePeso(produto: UnidadeProduto): boolean {
	return devePedirPeso(produto);
}

export function adicionarProdutoUnitarioNoCarrinho(
	carrinho: ItemCarrinhoLocal[],
	produto: ProdutoCarrinhoLocal,
	novaChave: () => string,
): ItemCarrinhoLocal[] {
	const existente = carrinho.find(
		(item) =>
			item.idproduto === produto.id &&
			!item.idprodutomeio &&
			!item.pesado &&
			!item.observacao?.trim(),
	);
	if (existente) {
		return carrinho.map((item) =>
			item.chave === existente.chave
				? {
						...item,
						quantidade: item.quantidade + 1,
						precototal: (item.quantidade + 1) * item.precounitario,
					}
				: item,
		);
	}
	return [
		...carrinho,
		{
			chave: novaChave(),
			idproduto: produto.id,
			descricao: produto.descricao,
			quantidade: 1,
			precounitario: produto.preco,
			precototal: produto.preco,
		},
	];
}

export function adicionarProdutoPesadoNoCarrinho(
	carrinho: ItemCarrinhoLocal[],
	produto: ProdutoCarrinhoLocal,
	quantidadeKg: number,
	novaChave: () => string,
): ItemCarrinhoLocal[] {
	const quantidade = Math.round(quantidadeKg * 1000) / 1000;
	return [
		...carrinho,
		{
			chave: novaChave(),
			idproduto: produto.id,
			descricao: produto.descricao,
			quantidade,
			precounitario: produto.preco,
			precototal: Math.round(quantidade * produto.preco * 100) / 100,
			pesado: true,
		},
	];
}

export function atualizarPesoItemCarrinho(
	carrinho: ItemCarrinhoLocal[],
	chave: string,
	quantidadeKg: number,
): ItemCarrinhoLocal[] {
	const quantidade = Math.round(quantidadeKg * 1000) / 1000;
	if (quantidade <= 0) return carrinho;
	return carrinho.map((item) =>
		item.chave === chave
			? {
					...item,
					quantidade,
					precototal: Math.round(quantidade * item.precounitario * 100) / 100,
					pesado: true,
				}
			: item,
	);
}

export function calcularTotalCarrinho(itens: ItemCarrinhoLocal[]): number {
	const subtotal = itens.reduce((acc, item) => acc + item.precototal, 0);
	return Math.round(subtotal * 100) / 100;
}

export function quantidadeParaVenda(quantidade: number): number {
	return Math.round(quantidade * 1000) / 1000;
}
