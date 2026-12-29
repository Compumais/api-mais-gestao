import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
	CLASSE_CABECALHO_ACOES_PRODUTOS,
	CLASSE_CELULA_ACOES_PRODUTOS,
	hrefEdicaoProduto,
	type MetaColunaProduto,
	montarDefinicoesColunasProdutos,
	restaurarVisibilidadePadraoColunasProdutos,
	visibilidadePadraoColunasProdutos,
} from "./produtos-colunas";

const pasta = path.resolve(__dirname);

function meta(id: string, visivelPadrao: boolean): MetaColunaProduto {
	return {
		id,
		label: id,
		origem: "banco",
		visivelPadrao,
		filtravel: true,
		ordenavel: true,
	};
}

describe("grade padrão de colunas de produtos", () => {
	const metaColunas = [
		meta("codigo", true),
		meta("nome", true),
		meta("preco", true),
		meta("ncm", false),
		meta("cest", false),
		meta("observacoes", false),
	];

	it("pré-seleciona só os campos essenciais", () => {
		const padrao = visibilidadePadraoColunasProdutos(metaColunas);

		expect(padrao.codigo).toBe(true);
		expect(padrao.nome).toBe(true);
		expect(padrao.preco).toBe(true);
		expect(padrao.ncm).toBe(false);
		expect(padrao.cest).toBe(false);
		expect(padrao.observacoes).toBe(false);
	});

	it("ao retornar ao padrão desmarca as colunas extras e recoloca as essenciais", () => {
		const padrao = visibilidadePadraoColunasProdutos(metaColunas);
		const personalizada = {
			...padrao,
			codigo: false,
			ncm: true,
			cest: true,
			colunaAvulsa: true,
			acoes: true,
			select: true,
		};

		const restaurada = restaurarVisibilidadePadraoColunasProdutos(
			personalizada,
			padrao,
		);

		expect(restaurada.codigo).toBe(true);
		expect(restaurada.nome).toBe(true);
		expect(restaurada.preco).toBe(true);
		expect(restaurada.ncm).toBe(false);
		expect(restaurada.cest).toBe(false);
		expect(restaurada.observacoes).toBe(false);
		expect(restaurada.colunaAvulsa).toBe(false);
		expect(restaurada.acoes).toBeUndefined();
		expect(restaurada.select).toBeUndefined();
	});

	it("expõe Retornar ao padrão na grade de produtos", () => {
		const pagina = readFileSync(path.join(pasta, "page.tsx"), "utf8");
		const dropdown = readFileSync(
			path.resolve(
				pasta,
				"../../../components/personalizar-colunas-dropdown.tsx",
			),
			"utf8",
		);

		expect(pagina).toContain("onRetornarPadrao={retornarColunasAoPadrao}");
		expect(pagina).toContain("restaurarVisibilidadePadraoColunasProdutos");
		expect(dropdown).toContain("Retornar ao padrão");
	});
});

describe("coluna Ações fixa e nome editável na grade de produtos", () => {
	const metaColunas = [
		meta("codigo", true),
		meta("nome", true),
		meta("preco", true),
		meta("ncm", false),
	];

	it("mantém Ações sempre visível e fora da seleção de colunas", () => {
		const defs = montarDefinicoesColunasProdutos(metaColunas);
		const acoes = defs.find((def) => def.id === "acoes");
		const padrao = visibilidadePadraoColunasProdutos(metaColunas);

		expect(acoes?.enableHiding).toBe(false);
		expect(padrao.acoes).toBeUndefined();
	});

	it("fixa Ações à direita com fundo e sombra, sem depender da rolagem", () => {
		const pagina = readFileSync(path.join(pasta, "page.tsx"), "utf8");

		expect(CLASSE_CABECALHO_ACOES_PRODUTOS).toContain("sticky");
		expect(CLASSE_CABECALHO_ACOES_PRODUTOS).toContain("right-0");
		expect(CLASSE_CABECALHO_ACOES_PRODUTOS).toContain("shadow-");
		expect(CLASSE_CELULA_ACOES_PRODUTOS).toContain("sticky");
		expect(CLASSE_CELULA_ACOES_PRODUTOS).toContain("right-0");
		expect(CLASSE_CELULA_ACOES_PRODUTOS).toContain("bg-background");
		expect(pagina).toContain("CLASSE_CABECALHO_ACOES_PRODUTOS");
		expect(pagina).toContain("CLASSE_CELULA_ACOES_PRODUTOS");
		expect(pagina).toContain('className="group"');
	});

	it("abre a edição ao clicar no nome do produto", () => {
		const colunas = readFileSync(
			path.join(pasta, "produtos-colunas.tsx"),
			"utf8",
		);
		const pagina = readFileSync(path.join(pasta, "page.tsx"), "utf8");

		expect(hrefEdicaoProduto("abc-123")).toBe("/produtos/abc-123/editar");
		expect(colunas).toContain("href={hrefEdicaoProduto(row.original.id)}");
		expect(colunas).toContain("{row.original.nome}");
		expect(pagina).toContain("router.push(hrefEdicaoProduto(produto.id))");
	});
});
