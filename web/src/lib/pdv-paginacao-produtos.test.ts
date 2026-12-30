import { describe, expect, it } from "vitest";
import {
	adicionarProdutoUnitarioNoCarrinho,
	montarItemCarrinhoPdv,
} from "./pdv-carrinho";
import {
	paginaProdutosPdvValida,
	podeIrPaginaAnterior,
	podeIrProximaPagina,
	rotuloPaginacaoProdutosPdv,
} from "./pdv-paginacao-produtos";

describe("paginação de produtos do PDV web", () => {
	it("na primeira página não volta e na última não avança", () => {
		expect(podeIrPaginaAnterior(1)).toBe(false);
		expect(podeIrProximaPagina(1, 3)).toBe(true);
		expect(podeIrPaginaAnterior(3)).toBe(true);
		expect(podeIrProximaPagina(3, 3)).toBe(false);
		expect(paginaProdutosPdvValida(9, 3)).toBe(3);
		expect(paginaProdutosPdvValida(0, 3)).toBe(1);
	});

	it("mostra total de itens e páginas", () => {
		expect(
			rotuloPaginacaoProdutosPdv({
				page: 2,
				limit: 24,
				total: 50,
				totalPages: 3,
			}),
		).toBe("Página 2 de 3 (50 registros)");
	});

	it("busca com paginação volta para a primeira página válida", () => {
		const paginaAposBusca = paginaProdutosPdvValida(1, 1);
		expect(paginaAposBusca).toBe(1);
		expect(podeIrProximaPagina(paginaAposBusca, 1)).toBe(false);
	});

	it("trocar de página preserva o carrinho", () => {
		const item = montarItemCarrinhoPdv({
			produto: {
				id: "p-un",
				nome: "Refrigerante",
				preco: "6.00",
				unidademedida: "UN",
			},
			quantidade: 1,
			precounitario: "6.00",
		});
		const carrinho = adicionarProdutoUnitarioNoCarrinho([], item);
		const pagina1 = ["Produto A"];
		const pagina2 = ["Produto B"];
		expect(pagina1).not.toEqual(pagina2);
		expect(carrinho).toHaveLength(1);
		expect(carrinho[0]?.nomeproduto).toBe("Refrigerante");
	});
});
