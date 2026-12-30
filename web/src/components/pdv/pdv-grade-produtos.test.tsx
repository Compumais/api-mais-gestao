import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Produto } from "@/services/produtos.service";
import { PdvGradeProdutos } from "./pdv-grade-produtos";

function produto(parcial: Partial<Produto> & Pick<Produto, "id" | "nome">): Produto {
	return {
		idempresa: "emp-1",
		codigo: 1,
		ean: null,
		referencia: null,
		descricao: parcial.nome,
		idunidademedida: "un-1",
		fornecedor: null,
		idgrupo: null,
		preco: "10.00",
		tipo: "P",
		iat: null,
		ippt: null,
		origem: 0,
		ncm: null,
		observacoes: null,
		inativo: 0,
		datacadastro: "2026-01-01",
		unidademedida: "UN",
		...parcial,
	};
}

describe("PdvGradeProdutos", () => {
	it("mostra paginação da primeira e da última página", async () => {
		const usuario = userEvent.setup();
		const onProxima = vi.fn();
		const onAnterior = vi.fn();
		const { rerender } = render(
			<PdvGradeProdutos
				produtos={[produto({ id: "1", nome: "Arroz" })]}
				isLoading={false}
				onAdicionar={() => undefined}
				paginacao={{ page: 1, limit: 24, total: 50, totalPages: 3 }}
				onPaginaAnterior={onAnterior}
				onProximaPagina={onProxima}
			/>,
		);

		expect(screen.getByText("Página 1 de 3 (50 registros)")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
		await usuario.click(screen.getByRole("button", { name: "Próxima" }));
		expect(onProxima).toHaveBeenCalled();

		rerender(
			<PdvGradeProdutos
				produtos={[produto({ id: "2", nome: "Feijão" })]}
				isLoading={false}
				onAdicionar={() => undefined}
				paginacao={{ page: 3, limit: 24, total: 50, totalPages: 3 }}
				onPaginaAnterior={onAnterior}
				onProximaPagina={onProxima}
			/>,
		);
		expect(screen.getByText("Página 3 de 3 (50 registros)")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Próxima" })).toBeDisabled();
	});

	it("marca produto KG na grade", () => {
		render(
			<PdvGradeProdutos
				produtos={[
					produto({
						id: "kg-1",
						nome: "Queijo",
						unidademedida: "KG",
						preco: "40.00",
					}),
				]}
				isLoading={false}
				onAdicionar={() => undefined}
			/>,
		);
		expect(screen.getByText("KG")).toBeInTheDocument();
		expect(screen.getByText("R$ 40,00/kg")).toBeInTheDocument();
	});
});
