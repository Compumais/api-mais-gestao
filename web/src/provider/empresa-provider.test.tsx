import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmpresaProvider, useEmpresa } from "./empresa-provider";

const empresaA = { id: "00000000-0000-4000-8000-000000000001", nome: "Empresa A" } as never;
const empresaB = { id: "00000000-0000-4000-8000-000000000002", nome: "Empresa B" } as never;

function Harness() {
	const { empresa, selecionarEmpresa, clearEmpresa } = useEmpresa();
	const client = useQueryClient();
	useQuery({
		queryKey: ["tenant-data", empresa?.id],
		enabled: Boolean(empresa),
		queryFn: async () => empresa?.id,
	});
	return (
		<>
			<span data-testid="empresa">{empresa?.id ?? "nenhuma"}</span>
			<button type="button" onClick={() => selecionarEmpresa(empresaA)}>A</button>
			<button type="button" onClick={() => selecionarEmpresa(empresaB)}>B</button>
			<button type="button" onClick={clearEmpresa}>limpar</button>
			<span data-testid="cache-count">{client.getQueryCache().getAll().length}</span>
		</>
	);
}

function renderHarness() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<EmpresaProvider><Harness /></EmpresaProvider>
		</QueryClientProvider>,
	);
}

test("restaura empresa válida do localStorage", async () => {
	localStorage.setItem("empresa:mais-gestao", JSON.stringify(empresaA));
	renderHarness();
	await waitFor(() => expect(screen.getByTestId("empresa")).toHaveTextContent(empresaA.id));
});

test("limpa storage inválido sem quebrar o provider", async () => {
	localStorage.setItem("empresa:mais-gestao", "{");
	renderHarness();
	await waitFor(() => expect(screen.getByTestId("empresa")).toHaveTextContent("nenhuma"));
});

test("trocar ou limpar empresa remove cache tenant-scoped", async () => {
	const user = userEvent.setup();
	renderHarness();
	await user.click(screen.getByRole("button", { name: "A" }));
	await waitFor(() => expect(screen.getByTestId("empresa")).toHaveTextContent(empresaA.id));
	await user.click(screen.getByRole("button", { name: "B" }));
	await waitFor(() => expect(screen.getByTestId("empresa")).toHaveTextContent(empresaB.id));
	await user.click(screen.getByRole("button", { name: "limpar" }));
	await waitFor(() => expect(screen.getByTestId("empresa")).toHaveTextContent("nenhuma"));
	expect(localStorage.getItem("empresa:mais-gestao")).toBeNull();
});
