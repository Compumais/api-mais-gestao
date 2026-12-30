import { describe, expect, it } from "vitest";
import { criarProdutoFormSchema } from "./produtos.schema";

const produtoBase = {
	codigo: 1,
	nome: "Produto teste",
	idunidademedida: "unidade-1",
	idgrupo: "grupo-1",
	preco: "",
	tipo: "P" as const,
	ippt: "P" as const,
};

describe("criarProdutoFormSchema", () => {
	it("exige preço de venda quando a obrigatoriedade está ligada", () => {
		const resultado = criarProdutoFormSchema(true).safeParse(produtoBase);

		expect(resultado.success).toBe(false);
		if (!resultado.success) {
			expect(resultado.error.issues[0]?.message).toBe("Preço é obrigatório");
		}
	});

	it("aceita cadastro sem preço quando a obrigatoriedade está desligada", () => {
		const resultado = criarProdutoFormSchema(false).safeParse(produtoBase);

		expect(resultado.success).toBe(true);
	});
});
