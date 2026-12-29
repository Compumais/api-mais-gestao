import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";
import { BarraFinalizarImportacao } from "./barra-finalizar-importacao";

const precoObrigatorioMock = vi.fn(() => true);
const finalizarMock = vi.fn();
const atualizarRascunhoMock = vi.fn();

vi.mock("@/hooks/use-configuracao-nota-entrada", () => ({
	usePrecoVendaObrigatorio: () => precoObrigatorioMock(),
}));

vi.mock("@/hooks/use-fechar-aba-formulario", () => ({
	useFecharAbaFormulario: () => ({
		fecharAposSalvar: vi.fn(),
		fecharAposCancelar: vi.fn(),
	}),
}));

vi.mock("@/services/nota-fiscal.service", () => ({
	notaFiscalService: {
		atualizarRascunhoImportacao: (...args: unknown[]) =>
			atualizarRascunhoMock(...args),
		finalizarRascunhoImportacao: (...args: unknown[]) => finalizarMock(...args),
		excluirRascunhoImportacao: vi.fn(),
	},
}));

vi.mock("../campos-financeiros-nf-compra", () => ({
	CampoCondicaoPagamentoCompra: () => null,
	CampoFormaPagamentoCompra: () => null,
	CampoPlanoContasDespesa: () => null,
}));

vi.mock("./modal-resolver-pendencias-importacao", () => ({
	ModalResolverPendenciasImportacao: () => null,
}));

vi.mock("./modal-preco-venda-importacao", () => ({
	ModalPrecoVendaImportacao: ({ aberto }: { aberto: boolean }) =>
		aberto ? <div>Informe o preço de venda</div> : null,
}));

vi.mock("../../rascunhos-importacao-cache", () => ({
	atualizarCacheAposDescartarRascunhoImportacao: vi.fn(),
}));

function dadosSemPreco(): BuscarRascunhoImportacaoResponse {
	return {
		nota: {
			id: "rascunho-1",
			idcondicaopagto: null,
			idplanocontas: null,
			idtipodocumento: null,
		},
		itens: [
			{
				id: "item-1",
				contador: 1,
				descricao: "OLEO DE SOJA",
				cfop: "1102",
				dadosimportacao: {
					descricaoFornecedor: "OLEO DE SOJA",
					statusVinculo: "vinculado",
					idproduto: "produto-1",
					idcfop: "cfop-1",
					precoVenda: "",
					tributacao: {},
				},
			},
		],
		fornecedor: {},
		notaExistenteConfirmada: null,
	} as BuscarRascunhoImportacaoResponse;
}

function renderBarra() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	return render(
		<BarraFinalizarImportacao
			idempresa="empresa-1"
			idRascunho="rascunho-1"
			dados={dadosSemPreco()}
		/>,
		{ wrapper },
	);
}

describe("BarraFinalizarImportacao preço de venda", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		atualizarRascunhoMock.mockResolvedValue({});
		finalizarMock.mockResolvedValue({ avisos: [] });
	});

	it("pede preço de venda na finalização quando a obrigatoriedade está ligada", async () => {
		precoObrigatorioMock.mockReturnValue(true);
		renderBarra();

		await userEvent.click(
			screen.getByRole("button", { name: "Finalizar importação" }),
		);

		expect(await screen.findByText("Informe o preço de venda")).toBeTruthy();
		expect(finalizarMock).not.toHaveBeenCalled();
	});

	it("finaliza sem preço de venda quando a obrigatoriedade está desligada", async () => {
		precoObrigatorioMock.mockReturnValue(false);
		renderBarra();

		await userEvent.click(
			screen.getByRole("button", { name: "Finalizar importação" }),
		);

		expect(screen.queryByText("Informe o preço de venda")).toBeNull();
		await vi.waitFor(() => {
			expect(atualizarRascunhoMock).toHaveBeenCalled();
		});
	});
});
