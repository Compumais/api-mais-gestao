import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cn } from "@/lib/utils";
import type { NotaFiscalItemImportacao } from "@/services/nota-fiscal.service";
import { GridItensImportacao } from "./grid-itens-importacao";
import {
	GRID_IMPORTACAO_CABECALHO,
	GRID_IMPORTACAO_CANTO_CABECALHO,
	GRID_IMPORTACAO_CELULA_CABECALHO,
	GRID_IMPORTACAO_CELULA_FIXA,
	GRID_IMPORTACAO_COL_ACOES,
	GRID_IMPORTACAO_COL_CHECK,
	GRID_IMPORTACAO_COL_ESTOQUE,
	GRID_IMPORTACAO_COL_FORNECEDOR,
	GRID_IMPORTACAO_COL_NCM,
	GRID_IMPORTACAO_FUNDO_CABECALHO,
	GRID_IMPORTACAO_SCROLL,
	GRID_IMPORTACAO_TABELA,
	offsetsStickyConferemComLarguras,
} from "./grid-itens-importacao-layout";

function zIndexDaClasse(className: string): number {
	const match = className.match(/(?:^|\s)z-(\d+)(?:\s|$)/);
	return match ? Number(match[1]) : 0;
}

function fundoOpaco(className: string): boolean {
	return (
		/\bbg-muted\b/.test(className) &&
		!/\bbg-muted\//.test(className) &&
		!/\bbg-transparent\b/.test(className) &&
		!/\bdark:bg-transparent\b/.test(className)
	);
}

vi.mock("@/services/local-estoque.service", () => ({
	localEstoqueService: {
		listar: vi.fn().mockResolvedValue({
			data: [],
			paginacao: { page: 1, limit: 100, total: 0, totalPages: 0 },
		}),
	},
}));

vi.mock("@/services/cfop.service", () => ({
	cfopService: {
		listarTodos: vi.fn().mockResolvedValue([]),
	},
}));

vi.mock("@/services/fator-conversao.service", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("@/services/fator-conversao.service")>();
	return {
		...actual,
		fatorConversaoService: {
			listarTodos: vi.fn().mockResolvedValue([]),
		},
	};
});

vi.mock("@/services/nota-fiscal.service", () => ({
	notaFiscalService: {
		atualizarItemRascunhoImportacao: vi.fn(),
	},
}));

vi.mock("sonner", () => ({
	toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/ui/checkbox", () => ({
	Checkbox: ({
		id,
		checked,
		onCheckedChange,
	}: {
		id?: string;
		checked?: boolean;
		onCheckedChange?: (checked: boolean) => void;
	}) => (
		<input
			id={id}
			type="checkbox"
			checked={Boolean(checked)}
			onChange={(event) => onCheckedChange?.(event.target.checked)}
		/>
	),
}));

vi.mock("@/components/ui/label", () => ({
	Label: ({
		children,
		htmlFor,
		className,
	}: {
		children: ReactNode;
		htmlFor?: string;
		className?: string;
	}) => (
		<label htmlFor={htmlFor} className={className}>
			{children}
		</label>
	),
}));

vi.mock("@/components/ui/tooltip", () => ({
	TooltipProvider: ({ children }: { children: ReactNode }) => children,
	Tooltip: ({ children }: { children: ReactNode }) => children,
	TooltipTrigger: ({ children }: { children: ReactNode }) => children,
	TooltipContent: () => null,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
	DropdownMenu: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DropdownMenuTrigger: ({ children }: { children: ReactNode }) => children,
	DropdownMenuContent: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DropdownMenuItem: ({
		children,
		onClick,
	}: {
		children: ReactNode;
		onClick?: () => void;
	}) => (
		<button type="button" onClick={onClick}>
			{children}
		</button>
	),
	DropdownMenuSeparator: () => <hr />,
}));

vi.mock("./celula-local-estoque-importacao", () => ({
	CelulaLocalEstoqueImportacao: () => <span>Local estoque</span>,
}));

vi.mock("./celula-cfop-entrada-importacao", () => ({
	CelulaCfopEntradaImportacao: () => <span>CFOP entrada</span>,
}));

vi.mock("./celula-fator-conversao-importacao", () => ({
	CelulaFatorConversaoImportacao: () => <span>Fator</span>,
}));

vi.mock("./dialog-cadastrar-em-massa-importacao", () => ({
	DialogCadastrarEmMassaImportacao: () => null,
}));

vi.mock("./localizar-produto-dialog", () => ({
	LocalizarProdutoDialog: () => null,
}));

vi.mock("./modal-composicao-preco-importacao", () => ({
	ModalComposicaoPrecoImportacao: () => null,
}));

vi.mock("./modal-item-importacao", () => ({
	ModalItemImportacao: () => null,
}));

const DESCRICAO_LONGA =
	"PARAFUSO SEXTAVADO ACO INOX 304 ROSCA TOTAL 1/4 X 2 POLEGADAS COM ARRUELA E PORCA";
const PRODUTO_ESTOQUE_LONGO =
	"Parafuso sextavado inox 304 para estoque interno com descricao longa de cadastro";

function itemFixture(): NotaFiscalItemImportacao {
	return {
		id: "item-1",
		idnotafiscal: "rascunho-1",
		idproduto: "prod-1",
		descricao: DESCRICAO_LONGA,
		quantidade: "10",
		precounitario: "12.50",
		total: "125.00",
		cfop: "1102",
		ncm: "73181500",
		unidade: "UN",
		contador: 1,
		valoribs: "1.10",
		valorcbs: "2.20",
		classtributariaibs: "000001",
		dadosimportacao: {
			codigoFornecedor: "FORN-998877",
			descricaoFornecedor: DESCRICAO_LONGA,
			eanXml: "7891234567890",
			statusVinculo: "vinculado",
			idproduto: "prod-1",
			produtoEncontrado: {
				id: "prod-1",
				nome: PRODUTO_ESTOQUE_LONGO,
				codigo: 42,
			},
			confirmarCadastro: false,
			idcfop: "cfop-1",
			fatorConversao: "1",
			quantidadeXml: "10",
			quantidadeEstoque: "10",
			precounitarioXml: "12.50",
			precounitarioEstoque: "12.50",
			ncmXml: "73181500",
			tributacao: {
				classtributariaibs: "000001",
				valoribs: "1.10",
				valorcbs: "2.20",
			},
		},
	};
}

function renderGrid() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	return render(
		<GridItensImportacao
			idempresa="empresa-1"
			idRascunho="rascunho-1"
			itens={[itemFixture()]}
		/>,
		{ wrapper },
	);
}

describe("layout da grade de revisão da NF de compra", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("mantém offsets sticky alinhados às larguras das colunas fixas", () => {
		expect(offsetsStickyConferemComLarguras()).toBe(true);
		expect(GRID_IMPORTACAO_COL_FORNECEDOR).toContain("left-20");
		expect(GRID_IMPORTACAO_COL_FORNECEDOR).toContain("w-60");
		expect(GRID_IMPORTACAO_COL_ESTOQUE).toContain("left-80");
		expect(GRID_IMPORTACAO_COL_ESTOQUE).toContain("w-60");
		expect(GRID_IMPORTACAO_COL_ACOES).toContain("sticky");
		expect(GRID_IMPORTACAO_COL_ACOES).toContain("right-0");
		expect(GRID_IMPORTACAO_SCROLL).toContain("overflow-auto");
		expect(GRID_IMPORTACAO_SCROLL).toContain(
			"[&_[data-slot=table-container]]:overflow-visible",
		);
		expect(GRID_IMPORTACAO_TABELA).toContain("min-w-max");
	});

	it("mantém cabeçalho sticky no topo, fundo sólido e hierarquia de z-index", () => {
		const cabecalhoThead = cn(
			"bg-muted/40 [&_tr]:border-b dark:bg-transparent",
			GRID_IMPORTACAO_CABECALHO,
		);
		const cabecalhoNcm = cn(
			GRID_IMPORTACAO_COL_NCM,
			GRID_IMPORTACAO_CELULA_CABECALHO,
		);
		const cantoFornecedor = cn(
			GRID_IMPORTACAO_COL_FORNECEDOR,
			GRID_IMPORTACAO_CELULA_CABECALHO,
			GRID_IMPORTACAO_FUNDO_CABECALHO,
			GRID_IMPORTACAO_CANTO_CABECALHO,
		);
		const cantoAcoes = cn(
			GRID_IMPORTACAO_COL_ACOES,
			GRID_IMPORTACAO_CELULA_CABECALHO,
			GRID_IMPORTACAO_FUNDO_CABECALHO,
			GRID_IMPORTACAO_CANTO_CABECALHO,
		);
		const colunaFixaCorpo = cn(
			GRID_IMPORTACAO_COL_CHECK,
			GRID_IMPORTACAO_CELULA_FIXA,
			"bg-green-50 dark:bg-green-950",
		);

		expect(GRID_IMPORTACAO_CABECALHO).toContain("sticky");
		expect(GRID_IMPORTACAO_CABECALHO).toContain("top-0");
		expect(cabecalhoThead).toContain("sticky");
		expect(cabecalhoThead).toContain("top-0");
		expect(cabecalhoThead).not.toContain("dark:bg-transparent");
		expect(fundoOpaco(cabecalhoThead)).toBe(true);
		expect(cabecalhoNcm).toContain("sticky");
		expect(cabecalhoNcm).toContain("top-0");
		expect(fundoOpaco(cabecalhoNcm)).toBe(true);
		expect(fundoOpaco(cantoFornecedor)).toBe(true);
		expect(fundoOpaco(cantoAcoes)).toBe(true);
		expect(colunaFixaCorpo).toContain("z-30");
		expect(colunaFixaCorpo).not.toContain("z-20");

		const zCelulaRolavel = 0;
		const zColunaFixa = zIndexDaClasse(colunaFixaCorpo);
		const zCabecalho = zIndexDaClasse(cabecalhoNcm);
		const zCantoEsquerdo = zIndexDaClasse(cantoFornecedor);
		const zCantoDireito = zIndexDaClasse(cantoAcoes);

		expect(zColunaFixa).toBe(30);
		expect(zCabecalho).toBeGreaterThan(zColunaFixa);
		expect(zColunaFixa).toBeGreaterThan(zCelulaRolavel);
		expect(zCantoEsquerdo).toBeGreaterThan(zCabecalho);
		expect(zCantoDireito).toBeGreaterThan(zCabecalho);
		expect(zCantoEsquerdo).toBeGreaterThan(zColunaFixa);
	});

	it("renderiza colunas fixas, texto truncado e rolagem sem sobrepor produto e valores", () => {
		renderGrid();

		const scroll = screen.getByTestId("grid-itens-importacao-scroll");
		expect(scroll.className).toContain("overflow-auto");

		const tabela = scroll.querySelector("[data-slot=table]");
		expect(tabela?.className).toContain("min-w-max");

		const cabecalhoFornecedor = screen.getByText("Produto (fornecedor)");
		const cabecalhoEstoque = screen.getByText("Produto estoque");
		const cabecalhoAcoes = screen.getByText("Ações");
		const cabecalhoNcm = screen.getByText("NCM");
		const cabecalhoThead = scroll.querySelector("[data-slot=table-header]");
		expect(cabecalhoThead?.className).toContain("sticky");
		expect(cabecalhoThead?.className).toContain("top-0");
		expect(cabecalhoThead?.className).not.toContain("dark:bg-transparent");
		expect(cabecalhoNcm.className).toContain("sticky");
		expect(cabecalhoNcm.className).toContain("top-0");
		expect(cabecalhoNcm.className).toContain("bg-muted");
		expect(cabecalhoNcm.className).toContain("z-40");
		expect(cabecalhoFornecedor.className).toContain("sticky");
		expect(cabecalhoFornecedor.className).toContain("left-20");
		expect(cabecalhoFornecedor.className).toContain("max-w-60");
		expect(cabecalhoFornecedor.className).toContain("z-50");
		expect(cabecalhoFornecedor.className).toContain("bg-muted");
		expect(cabecalhoEstoque.className).toContain("left-80");
		expect(cabecalhoEstoque.className).toContain("z-50");
		expect(cabecalhoAcoes.className).toContain("right-0");
		expect(cabecalhoAcoes.className).toContain("z-50");

		const celulaFornecedor = screen.getByText(DESCRICAO_LONGA).closest("td");
		expect(celulaFornecedor?.className).toContain("z-30");
		expect(celulaFornecedor?.className).not.toContain("z-20");

		const nomeFornecedor = screen.getByText(DESCRICAO_LONGA);
		const nomeEstoque = screen.getByText(PRODUTO_ESTOQUE_LONGO);
		expect(nomeFornecedor.className).toContain("truncate");
		expect(nomeEstoque.className).toContain("truncate");
		expect(screen.getByText("R$ 125,00")).toBeTruthy();
		expect(screen.getByText("Vinculado")).toBeTruthy();
		expect(
			screen.getAllByRole("button", { name: /Trocar vínculo/i }).length,
		).toBeGreaterThan(0);
	});
});
