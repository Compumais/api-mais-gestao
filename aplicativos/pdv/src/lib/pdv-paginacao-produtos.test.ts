import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	paginaAposBuscaOuFiltro,
	paginaProdutosPdvValida,
	paginarListaLocal,
	podeIrPaginaAnterior,
	podeIrProximaPagina,
	rotuloPaginacaoProdutosPdv,
} from "./pdv-paginacao-produtos";
import {
	adicionarProdutoUnitarioNoCarrinho,
	type ItemCarrinhoLocal,
} from "./pdv-carrinho-local";

describe("paginação de produtos do PDV local", () => {
	it("na primeira página não volta e na última não avança", () => {
		assert.equal(podeIrPaginaAnterior(1), false);
		assert.equal(podeIrProximaPagina(1, 3), true);
		assert.equal(podeIrPaginaAnterior(3), true);
		assert.equal(podeIrProximaPagina(3, 3), false);
		assert.equal(paginaProdutosPdvValida(9, 3), 3);
		assert.equal(paginaProdutosPdvValida(0, 3), 1);
	});

	it("mostra total de itens e páginas", () => {
		assert.equal(
			rotuloPaginacaoProdutosPdv({
				page: 2,
				limit: 24,
				total: 50,
				totalPages: 3,
			}),
			"Página 2 de 3 (50 registros)",
		);
	});

	it("busca ou filtro volta para a página 1", () => {
		assert.equal(paginaAposBuscaOuFiltro(), 1);
		assert.equal(paginaProdutosPdvValida(paginaAposBuscaOuFiltro(), 1), 1);
		assert.equal(podeIrProximaPagina(1, 1), false);
	});

	it("pagina a lista local sem perder o restante", () => {
		const itens = Array.from({ length: 30 }, (_, i) => `p${i + 1}`);
		const pagina1 = paginarListaLocal(itens, 1, 24);
		const pagina2 = paginarListaLocal(itens, 2, 24);
		assert.equal(pagina1.produtos.length, 24);
		assert.equal(pagina1.produtos[0], "p1");
		assert.deepEqual(pagina2.produtos, ["p25", "p26", "p27", "p28", "p29", "p30"]);
		assert.equal(pagina2.paginacao.total, 30);
		assert.equal(pagina2.paginacao.totalPages, 2);
	});

	it("trocar de página preserva o carrinho", () => {
		const carrinho = adicionarProdutoUnitarioNoCarrinho(
			[],
			{
				id: "p-un",
				descricao: "Refrigerante",
				preco: 6,
				unidademedida: "UN",
			},
			() => "linha-1",
		);
		const pagina1 = paginarListaLocal(["Produto A", "Produto B"], 1, 1);
		const pagina2 = paginarListaLocal(["Produto A", "Produto B"], 2, 1);
		assert.notDeepEqual(pagina1.produtos, pagina2.produtos);
		assert.equal(carrinho.length, 1);
		assert.equal(carrinho[0]?.descricao, "Refrigerante");
		const mesmoCarrinho: ItemCarrinhoLocal[] = carrinho;
		assert.equal(mesmoCarrinho[0]?.quantidade, 1);
	});
});
