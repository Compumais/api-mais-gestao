import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Produto } from "@/services/produtos.service";
import { ModalItemEmissao } from "./modal-item-emissao";

const listarMock = vi.fn();
const buscarMock = vi.fn();

vi.mock("@/services/produtos.service", () => ({
	produtosService: {
		listar: (...args: unknown[]) => listarMock(...args),
		buscar: (...args: unknown[]) => buscarMock(...args),
		tributacaoPorCfop: vi.fn(),
	},
}));

vi.mock("@/services/cest.service", () => ({
	cestService: {
		buscar: vi.fn(),
	},
}));

vi.mock("@/services/taxauf.service", () => ({
	taxaUfService: {
		buscar: vi.fn(),
	},
}));

vi.mock("@/lib/auth-token", () => ({
	getSessionToken: () => "token-teste",
}));

vi.mock("@/components/ui/dialog", () => ({
	Dialog: ({ open, children }: { open?: boolean; children: ReactNode }) =>
		open ? <div>{children}</div> : null,
	DialogContent: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DialogFooter: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DialogHeader: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
	DialogDescription: ({ children }: { children: ReactNode }) => (
		<p>{children}</p>
	),
}));

vi.mock("@/components/ui/button", () => ({
	Button: ({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
		<button type="button" {...props}>
			{children}
		</button>
	),
}));

vi.mock("@/components/ui/combobox", () => ({
	Combobox: ({ value }: { value?: string }) => (
		<div data-testid="cfop-combobox">{value}</div>
	),
}));

vi.mock("@/components/ui/select", () => ({
	Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
	SelectContent: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
	SelectTrigger: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	SelectValue: () => null,
}));

vi.mock("@/components/ui/money-input", () => ({
	MoneyInput: ({
		id,
		value,
		onChange,
	}: {
		id?: string;
		value?: string;
		onChange: (value: string) => void;
	}) => (
		<input
			id={id}
			value={value ?? ""}
			onChange={(event) => onChange(event.target.value)}
		/>
	),
}));

vi.mock("@/components/ui/collapsible", () => ({
	Collapsible: ({ children }: { children: ReactNode }) => <div>{children}</div>,
	CollapsibleContent: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	CollapsibleTrigger: ({ children }: { children: ReactNode }) => (
		<button type="button">{children}</button>
	),
}));

const CFOPS_REFERENCIA: Array<{ id: string; codigo: string }> = [];
const CFOP_OPCOES = [{ value: "5102", label: "5102" }];

function produtoFixture(
	parcial: Partial<Produto> & Pick<Produto, "id" | "nome">,
): Produto {
	return {
		idempresa: "empresa-1",
		codigo: 10,
		ean: null,
		referencia: null,
		descricao: parcial.nome,
		idunidademedida: "un-1",
		fornecedor: null,
		idgrupo: null,
		preco: "12.50",
		tipo: "P",
		iat: null,
		ippt: null,
		origem: 0,
		ncm: "10063021",
		observacoes: null,
		inativo: 0,
		datacadastro: "2026-01-01",
		unidademedida: "UN",
		situacaotributaria: "00",
		aliquotaicmsinterna: "18",
		...parcial,
	};
}

function renderModal(props?: Partial<ComponentProps<typeof ModalItemEmissao>>) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	function Wrapper({ children }: { children: ReactNode }) {
		return (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		);
	}

	return render(
		<ModalItemEmissao
			open
			onClose={() => undefined}
			onConfirmar={() => undefined}
			idempresa="empresa-1"
			crt={3}
			cfopSaidaPadrao="5102"
			cfopOpcoes={CFOP_OPCOES}
			cfopsReferencia={CFOPS_REFERENCIA}
			idlocalestoque="local-1"
			{...props}
		/>,
		{ wrapper: Wrapper },
	);
}

describe("ModalItemEmissao estoque", () => {
	beforeEach(() => {
		listarMock.mockReset();
		buscarMock.mockReset();
	});

	it("mostra o saldo ao lado da quantidade depois de selecionar o produto", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			estoque: 123,
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal();

		expect(screen.queryByTestId("estoque-item-emissao")).toBeNull();

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);

		const opcao = await screen.findByRole("button", { name: /Arroz Tipo 1/ });
		await usuario.click(opcao);

		await waitFor(() => {
			expect(screen.getByTestId("estoque-item-emissao").textContent).toBe(
				"(em estoque 123)",
			);
		});
		expect(screen.getByLabelText(/Quantidade/)).toBeTruthy();
	});

	it("atualiza o saldo ao trocar de produto e mostra 0 sem controle", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			estoque: 123,
		});
		const feijao = produtoFixture({
			id: "prod-feijao",
			nome: "Feijão Carioca",
			codigo: 11,
			estoque: null,
		});
		listarMock.mockImplementation(async ({ q }: { q?: string }) => ({
			data: q?.toLowerCase().includes("feij") ? [feijao] : [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		}));
		buscarMock.mockImplementation(async (id: string) =>
			id === feijao.id ? feijao : arroz,
		);

		renderModal();

		const busca = screen.getByPlaceholderText(
			"Buscar por nome, código ou código de barras...",
		);
		await usuario.type(busca, "Arroz");
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);
		await waitFor(() => {
			expect(screen.getByTestId("estoque-item-emissao").textContent).toBe(
				"(em estoque 123)",
			);
		});

		await usuario.clear(busca);
		await usuario.type(busca, "Feijao");
		await usuario.click(
			await screen.findByRole("button", { name: /Feijão Carioca/ }),
		);

		await waitFor(() => {
			expect(screen.getByTestId("estoque-item-emissao").textContent).toBe(
				"(em estoque 0)",
			);
		});
	});

	it("não bloqueia adicionar item quando a quantidade passa do estoque", async () => {
		const usuario = userEvent.setup();
		const onConfirmar = vi.fn();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			estoque: 2,
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ onConfirmar });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);
		await waitFor(() => {
			expect(screen.getByTestId("estoque-item-emissao").textContent).toBe(
				"(em estoque 2)",
			);
		});

		const quantidade = screen.getByLabelText(/Quantidade/);
		await usuario.clear(quantidade);
		await usuario.type(quantidade, "10");

		const adicionar = screen.getByRole("button", { name: "Adicionar item" });
		expect((adicionar as HTMLButtonElement).disabled).toBe(false);
		await usuario.click(adicionar);
		expect(onConfirmar).toHaveBeenCalled();
	});
});

const CFOP_CUSTO = [{ id: "cfop-custo", codigo: "5102", tipovalorpreco: 1 }];

describe("ModalItemEmissao preço de custo ausente", () => {
	beforeEach(() => {
		listarMock.mockReset();
		buscarMock.mockReset();
	});

	it("abre o modal de preço quando a natureza é de custo e o produto não tem custo", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			custoaquisicao: null,
			customedioinicial: null,
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ cfopsReferencia: CFOP_CUSTO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);

		expect(await screen.findByText("Informe o preço de inserção")).toBeTruthy();
		expect(
			(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
		).toBe("0");
	});

	it("confirma o preço informado e preenche o unitário", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			custoaquisicao: "0",
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ cfopsReferencia: CFOP_CUSTO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);
		await screen.findByText("Informe o preço de inserção");

		await usuario.type(screen.getByLabelText("Preço de inserção"), "7.40");
		await usuario.click(screen.getByRole("button", { name: "Confirmar" }));

		await waitFor(() => {
			expect(
				(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
			).toBe("7.4");
		});
	});

	it("cancelar o modal de preço não insere o produto", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			custoaquisicao: null,
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ cfopsReferencia: CFOP_CUSTO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);
		await screen.findByText("Informe o preço de inserção");
		const cancelar = screen.getAllByRole("button", { name: "Cancelar" });
		await usuario.click(cancelar[0] as HTMLButtonElement);

		await waitFor(() => {
			expect(screen.queryByText("Informe o preço de inserção")).toBeNull();
		});
		expect(
			(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
		).toBe("0");
		expect(screen.getByRole("button", { name: /Arroz Tipo 1/ })).toBeTruthy();
	});

	it("não confirma preço de inserção zerado", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			custoaquisicao: null,
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ cfopsReferencia: CFOP_CUSTO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);
		await screen.findByText("Informe o preço de inserção");
		await usuario.click(screen.getByRole("button", { name: "Confirmar" }));

		expect(
			await screen.findByText("Informe um preço de inserção maior que zero."),
		).toBeTruthy();
		expect(
			(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
		).toBe("0");
	});

	it("não abre o modal quando o produto tem custo cadastrado", async () => {
		const usuario = userEvent.setup();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			custoaquisicao: "8.50",
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ cfopsReferencia: CFOP_CUSTO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);

		await waitFor(() => {
			expect(
				(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
			).toBe("8.5");
		});
		expect(screen.queryByText("Informe o preço de inserção")).toBeNull();
	});
});

const CFOP_CST_PADRAO = [
	{
		id: "cfop-5102",
		codigo: "5102",
		situacaotributaria: "40",
		situacaotributariasn: "400",
		cstpis: "01",
		cstcofins: "01",
		cstipisaida: "50",
	},
];

describe("ModalItemEmissao CST da natureza", () => {
	beforeEach(() => {
		listarMock.mockReset();
		buscarMock.mockReset();
	});

	it("aplica o CST padrão da natureza no item mesmo com CST no produto", async () => {
		const usuario = userEvent.setup();
		const onConfirmar = vi.fn();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			situacaotributaria: "00",
			cstpis: "07",
			cstcofins: "07",
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({ onConfirmar, cfopsReferencia: CFOP_CST_PADRAO });

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);

		await waitFor(() => {
			expect(
				(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
			).toBe("12.5");
		});

		await usuario.click(screen.getByRole("button", { name: "Adicionar item" }));

		expect(onConfirmar).toHaveBeenCalledWith(
			expect.objectContaining({
				cst: "40",
				cstPis: "01",
				cstCofins: "01",
				cstIpi: "50",
				idcfop: "cfop-5102",
			}),
		);
	});

	it("mantém o CST do produto quando a natureza não tem padrão", async () => {
		const usuario = userEvent.setup();
		const onConfirmar = vi.fn();
		const arroz = produtoFixture({
			id: "prod-arroz",
			nome: "Arroz Tipo 1",
			situacaotributaria: "00",
			cstpis: "07",
		});
		listarMock.mockResolvedValue({
			data: [arroz],
			paginacao: { page: 1, limit: 20, total: 1, totalPages: 1 },
		});
		buscarMock.mockResolvedValue(arroz);

		renderModal({
			onConfirmar,
			cfopsReferencia: [{ id: "cfop-5102", codigo: "5102" }],
		});

		await usuario.type(
			screen.getByPlaceholderText(
				"Buscar por nome, código ou código de barras...",
			),
			"Arroz",
		);
		await usuario.click(
			await screen.findByRole("button", { name: /Arroz Tipo 1/ }),
		);

		await waitFor(() => {
			expect(
				(screen.getByLabelText(/Vlr Unitário/) as HTMLInputElement).value,
			).toBe("12.5");
		});

		await usuario.click(screen.getByRole("button", { name: "Adicionar item" }));

		expect(onConfirmar).toHaveBeenCalledWith(
			expect.objectContaining({
				cst: "00",
				cstPis: "07",
				idcfop: "cfop-5102",
			}),
		);
	});
});
