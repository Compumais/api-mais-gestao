import { describe, expect, it } from "vitest";
import {
	destinoAposFormulario,
	fecharAbaAberta,
	lerAbasAbertas,
	montarHrefAba,
	registrarAbaAberta,
	resolverTituloAba,
} from "./nav-abas-abertas";

describe("nav-abas-abertas", () => {
	it("monta href com e sem search", () => {
		expect(montarHrefAba("/produtos", "")).toBe("/produtos");
		expect(montarHrefAba("/produtos", "q=1")).toBe("/produtos?q=1");
		expect(montarHrefAba("/produtos", "?q=1")).toBe("/produtos?q=1");
	});

	it("abre rota nova e atualiza a mesma pathname", () => {
		const abertas = registrarAbaAberta([], "/produtos", "", "Produtos");
		expect(abertas).toEqual([
			{ id: "/produtos", href: "/produtos", title: "Produtos" },
		]);

		const atualizadas = registrarAbaAberta(
			abertas,
			"/produtos",
			"page=2",
			"Produtos",
		);
		expect(atualizadas).toEqual([
			{ id: "/produtos", href: "/produtos?page=2", title: "Produtos" },
		]);
	});

	it("remove a mais antiga ao atingir o limite", () => {
		const base = [
			{ id: "/a", href: "/a", title: "A" },
			{ id: "/b", href: "/b", title: "B" },
		];
		const resultado = registrarAbaAberta(base, "/c", "", "C", 2);
		expect(resultado.map((a) => a.id)).toEqual(["/b", "/c"]);
	});

	it("ao fechar a aba ativa navega para a vizinha", () => {
		const abas = [
			{ id: "/a", href: "/a", title: "A" },
			{ id: "/b", href: "/b", title: "B" },
			{ id: "/c", href: "/c", title: "C" },
		];
		expect(fecharAbaAberta(abas, "/b", "/b")).toEqual({
			abas: [
				{ id: "/a", href: "/a", title: "A" },
				{ id: "/c", href: "/c", title: "C" },
			],
			navegarPara: "/a",
		});
		expect(fecharAbaAberta(abas, "/a", "/b").navegarPara).toBeNull();
	});

	it("ao fechar única aba de criação vai para a listagem pai", () => {
		const abas = [
			{ id: "/centros-custo/novo", href: "/centros-custo/novo", title: "Novo" },
		];
		expect(
			fecharAbaAberta(abas, "/centros-custo/novo", "/centros-custo/novo"),
		).toMatchObject({
			abas: [],
			navegarPara: "/centros-custo",
		});
	});

	it("ao fechar aba ativa com destino explícito navega para o destino informado", () => {
		const abas = [
			{ id: "/dashboard", href: "/dashboard", title: "Dashboard" },
			{ id: "/bancos/novo", href: "/bancos/novo", title: "Novo Banco" },
		];
		expect(
			fecharAbaAberta(abas, "/bancos/novo", "/bancos/novo", "/bancos"),
		).toEqual({
			abas: [{ id: "/dashboard", href: "/dashboard", title: "Dashboard" }],
			navegarPara: "/bancos",
		});
	});

	it("ao fechar aba inativa com destino explícito não altera a navegação atual", () => {
		const abas = [
			{ id: "/dashboard", href: "/dashboard", title: "Dashboard" },
			{ id: "/bancos/novo", href: "/bancos/novo", title: "Novo Banco" },
		];
		expect(
			fecharAbaAberta(abas, "/bancos/novo", "/dashboard", "/bancos"),
		).toEqual({
			abas: [{ id: "/dashboard", href: "/dashboard", title: "Dashboard" }],
			navegarPara: null,
		});
	});

	it("mantém redirecionamento quando aba ativa não está na lista mas há destino explícito", () => {
		expect(
			fecharAbaAberta([], "/bancos/novo", "/bancos/novo", "/bancos"),
		).toEqual({
			abas: [],
			navegarPara: "/bancos",
		});
	});

	it("resolve título pelo item de nav mais específico", () => {
		const titulo = resolverTituloAba("/produtos/relatorios/estoque", "", [
			{ url: "/produtos", title: "Produtos" },
			{ url: "/produtos/relatorios", title: "Relatórios" },
		]);
		expect(titulo).toBe("Relatórios");
	});

	it("usa título de criação em /novo e /nova", () => {
		const itens = [
			{ url: "/produtos", title: "Produtos" },
			{ url: "/clientes", title: "Clientes" },
			{ url: "/ordens-servico", title: "Ordens de serviço" },
		];
		expect(resolverTituloAba("/produtos/novo", "", itens)).toBe("Novo Produto");
		expect(resolverTituloAba("/produtos/novo", "clonar=abc", itens)).toBe(
			"Clonar Produto",
		);
		expect(resolverTituloAba("/clientes/novo", "", itens)).toBe("Novo Cliente");
		expect(resolverTituloAba("/ordens-servico/nova", "", itens)).toBe(
			"Nova ordem de serviço",
		);
	});

	it("usa título provisório em edição e detalhe", () => {
		const itens = [{ url: "/produtos", title: "Produtos" }];
		const id = "a1b2c3d4-e5f6-4789-a012-3456789abcde";
		expect(resolverTituloAba(`/produtos/${id}/editar`, "", itens)).toBe(
			"Editar · Produtos",
		);
		expect(resolverTituloAba(`/produtos/${id}`, "", itens)).toBe("Produtos");
	});

	it("usa mapa de criação mesmo fora do menu", () => {
		expect(resolverTituloAba("/cfop/novo", "", [])).toBe("Novo CFOP");
	});

	it("ignora JSON inválido no storage", () => {
		expect(lerAbasAbertas("nao-json")).toEqual([]);
		expect(lerAbasAbertas('[{"id":"/a","href":"/a","title":"A"},1]')).toEqual([
			{ id: "/a", href: "/a", title: "A" },
		]);
	});
});

describe("Retorno após salvar formulários", () => {
	it("preserva página e filtros da aba de listagem e remove o detalhe salvo", () => {
		const abas = registrarAbaAberta(
			registrarAbaAberta([], "/pedidos", "origem=POS&page=4", "Pedidos"),
			"/pedidos/123",
			"",
			"Editar",
		);
		const destino = destinoAposFormulario(abas, "/pedidos?origem=POS");
		const resultado = fecharAbaAberta(
			abas,
			"/pedidos/123",
			"/pedidos/123",
			destino,
		);
		expect(resultado.navegarPara).toBe("/pedidos?origem=POS&page=4");
		expect(lerAbasAbertas(JSON.stringify(resultado.abas))).toEqual(
			abas.slice(0, 1),
		);
	});
	it("respeita a seção solicitada ao voltar das configurações", () => {
		const abas = registrarAbaAberta(
			[],
			"/configuracoes",
			"tab=nfe",
			"Configurações",
		);
		expect(
			destinoAposFormulario(abas, "/configuracoes?tab=modelos-impressao"),
		).toBe("/configuracoes?tab=modelos-impressao");
		expect(destinoAposFormulario(abas, "/ordens-servico")).toBe(
			"/ordens-servico",
		);
	});
	it("ignora href incompatível restaurado do armazenamento", () => {
		expect(
			destinoAposFormulario(
				[{ id: "/produtos", href: "/outra", title: "Produtos" }],
				"/produtos",
			),
		).toBe("/produtos");
	});
});
