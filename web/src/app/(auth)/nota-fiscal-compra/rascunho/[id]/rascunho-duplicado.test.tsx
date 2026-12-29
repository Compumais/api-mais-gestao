import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";
import RascunhoImportacaoPage from "./page";

const buscarRascunhoImportacao = vi.fn();
const finalizarRascunhoImportacao = vi.fn();

vi.mock("next/navigation", () => ({
	useParams: () => ({ id: "rascunho-1" }),
	useSearchParams: () => new URLSearchParams(),
	usePathname: () => "/nota-fiscal-compra/rascunho/rascunho-1",
	useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("next/link", () => ({
	default: ({ href, children }: { href: string; children: ReactNode }) => (
		<a href={href}>{children}</a>
	),
}));

vi.mock("@/hooks/use-empresa", () => ({
	useEmpresa: () => ({
		localStorageEmpresa: { id: "empresa-1" },
	}),
}));

vi.mock("@/hooks/use-configuracao-nota-entrada", () => ({
	useLayoutAlternativoEntrada: () => ({ ativo: false, carregando: false }),
	usePrecoVendaObrigatorio: () => true,
	useSugestoesVinculoProdutoImportacao: () => true,
}));

vi.mock("@/hooks/use-titulo-aba", () => ({
	useTituloAba: () => undefined,
}));

vi.mock("@/hooks/use-fechar-aba-formulario", () => ({
	useFecharAbaFormulario: () => ({
		fecharAposSalvar: vi.fn(),
		fecharAposCancelar: vi.fn(),
	}),
}));

vi.mock("@/services/nota-fiscal.service", () => ({
	notaFiscalService: {
		buscarRascunhoImportacao: (...args: unknown[]) =>
			buscarRascunhoImportacao(...args),
		finalizarRascunhoImportacao: (...args: unknown[]) =>
			finalizarRascunhoImportacao(...args),
		atualizarRascunhoImportacao: vi.fn(),
		excluirRascunhoImportacao: vi.fn(),
	},
}));

vi.mock("../../components/importacao/cabecalho-nf-importacao", () => ({
	CabecalhoNfImportacao: () => <div>Cabeçalho</div>,
}));

vi.mock("../../components/importacao/campo-grupo-padrao-importacao", () => ({
	CampoGrupoPadraoImportacao: () => <div>Grupo padrão</div>,
}));

vi.mock("../../components/importacao/grid-itens-importacao", () => ({
	GridItensImportacao: () => <div>Itens</div>,
	contarPendenciasItens: () => [],
}));

vi.mock("../../components/campos-financeiros-nf-compra", () => ({
	CampoCondicaoPagamentoCompra: () => <div>Condição</div>,
	CampoFormaPagamentoCompra: () => <div>Forma</div>,
	CampoPlanoContasDespesa: () => <div>Plano</div>,
}));

function rascunhoBase(
	parcial?: Partial<BuscarRascunhoImportacaoResponse>,
): BuscarRascunhoImportacaoResponse {
	return {
		nota: {
			id: "rascunho-1",
			idempresa: "empresa-1",
			numero: "123",
			numeronotafiscal: "123",
			serie: "1",
			chavenfe: "35261212345678000190550010000001231000001234",
			idcondicaopagto: null,
			idplanocontas: null,
			idtipodocumento: null,
			dadosimportacao: {},
		} as BuscarRascunhoImportacaoResponse["nota"],
		itens: [
			{
				id: "item-1",
				dadosimportacao: {
					statusVinculo: "vinculado",
					idproduto: "produto-1",
				},
			} as BuscarRascunhoImportacaoResponse["itens"][number],
		],
		fornecedor: { encontrado: false },
		notaExistenteConfirmada: null,
		...parcial,
	};
}

function renderPagina() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={client}>
			<RascunhoImportacaoPage />
		</QueryClientProvider>,
	);
}

describe("rascunho de compra já existente no sistema", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("ao abrir rascunho duplicado mostra aviso e link da nota existente", async () => {
		buscarRascunhoImportacao.mockResolvedValue(
			rascunhoBase({
				notaExistenteConfirmada: {
					id: "nota-confirmada-1",
					status: 1,
					url: "/nota-fiscal-compra/nota-confirmada-1/editar",
					numero: "123",
					serie: "1",
					mensagem:
						"Esta nota já está no sistema (123, série 1). A finalização deste rascunho está bloqueada para evitar duplicidade.",
				},
			}),
		);

		renderPagina();

		expect(
			await screen.findByText("Nota já está no sistema"),
		).toBeInTheDocument();
		expect(
			screen.getByText(/Esta nota já está no sistema/),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Abrir nota existente" }),
		).toHaveAttribute("href", "/nota-fiscal-compra/nota-confirmada-1/editar");
	});

	it("bloqueia a finalização quando o rascunho é de nota já confirmada", async () => {
		buscarRascunhoImportacao.mockResolvedValue(
			rascunhoBase({
				notaExistenteConfirmada: {
					id: "nota-confirmada-1",
					status: 1,
					url: "/nota-fiscal-compra/nota-confirmada-1/editar",
					numero: "123",
					serie: "1",
					mensagem:
						"Esta nota já está no sistema (123, série 1). A finalização deste rascunho está bloqueada para evitar duplicidade.",
				},
			}),
		);

		renderPagina();

		const botao = await screen.findByRole("button", {
			name: "Finalizar importação",
		});
		expect(botao).toBeDisabled();

		await userEvent.click(botao);
		await waitFor(() => {
			expect(finalizarRascunhoImportacao).not.toHaveBeenCalled();
		});
	});
});
