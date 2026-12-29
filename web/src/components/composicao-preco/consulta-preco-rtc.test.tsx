import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsultaPrecoRtc } from "./consulta-preco-rtc";

const simularPreco = vi.fn();
const aceitarPreco = vi.fn();

vi.mock("@/services/calculadora-rtc.service", () => ({
	calculadoraRtcService: {
		simularPreco: (...args: unknown[]) => simularPreco(...args),
		aceitarPreco: (...args: unknown[]) => aceitarPreco(...args),
	},
}));

vi.mock("sonner", () => ({
	toast: { success: vi.fn(), error: vi.fn() },
}));

function renderConsulta(
	props?: Partial<Parameters<typeof ConsultaPrecoRtc>[0]>,
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const onAceitar = vi.fn().mockResolvedValue(undefined);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	render(
		<ConsultaPrecoRtc
			idproduto="11111111-1111-4111-8111-111111111111"
			precoSugerido={100}
			onAceitar={onAceitar}
			{...props}
		/>,
		{ wrapper },
	);
	return { onAceitar };
}

describe("ConsultaPrecoRtc", () => {
	beforeEach(() => {
		simularPreco.mockReset();
		aceitarPreco.mockReset();
		simularPreco.mockResolvedValue({
			idproduto: "11111111-1111-4111-8111-111111111111",
			precoMercadoria: 100,
			baseCalculo: 100,
			aliquotaIbsUf: 0.1,
			aliquotaIbsMun: 0,
			aliquotaCbs: 0.9,
			valorIbsUf: 0.1,
			valorIbsMun: 0,
			valorIbs: 0.1,
			valorCbs: 0.9,
			total: 101,
			simulado: false,
			dataFatoGerador: "2026-12-29",
			uf: "SP",
			municipioIbge: "3550308",
		});
		aceitarPreco.mockResolvedValue({});
	});

	it("calcula pelo serviço RTC existente e mostra CBS, IBS e total", async () => {
		const user = userEvent.setup();
		renderConsulta();

		await user.click(screen.getByRole("button", { name: "Calcular imposto" }));

		await waitFor(() => {
			expect(simularPreco).toHaveBeenCalledWith(
				"11111111-1111-4111-8111-111111111111",
				100,
			);
		});
		expect(screen.getByText("Base")).toBeInTheDocument();
		expect(screen.getByText("CBS")).toBeInTheDocument();
		expect(screen.getByText("IBS estadual")).toBeInTheDocument();
		expect(screen.getByText("IBS municipal")).toBeInTheDocument();
		expect(screen.getByText("Total com imposto")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Aceitar preço" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
	});

	it("aceita o preço da mercadoria e descarta a consulta", async () => {
		const user = userEvent.setup();
		const { onAceitar } = renderConsulta();

		await user.click(screen.getByRole("button", { name: "Calcular imposto" }));
		await screen.findByRole("button", { name: "Aceitar preço" });
		await user.click(screen.getByRole("button", { name: "Aceitar preço" }));

		await waitFor(() => {
			expect(onAceitar).toHaveBeenCalledWith("100.00");
			expect(aceitarPreco).toHaveBeenCalled();
		});

		await user.click(screen.getByRole("button", { name: "Calcular imposto" }));
		await screen.findByRole("button", { name: "Descartar" });
		await user.click(screen.getByRole("button", { name: "Descartar" }));
		expect(screen.queryByText("Total com imposto")).not.toBeInTheDocument();
	});
});
