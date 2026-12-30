import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CarrinhoVendaRapida } from "./carrinho-venda-rapida";

describe("CarrinhoVendaRapida", () => {
	it("mostra peso e preço por kg e permite editar o peso", async () => {
		const usuario = userEvent.setup();
		const onEditarPeso = vi.fn();
		render(
			<CarrinhoVendaRapida
				itens={[
					{
						idproduto: "p-kg",
						nomeproduto: "Queijo",
						quantidade: "0.350",
						precounitario: "40.00",
						unidademedida: "KG",
						pesado: true,
					},
				]}
				onAtualizarQuantidade={() => undefined}
				onRemover={() => undefined}
				onEditarPeso={onEditarPeso}
				onFinalizar={() => undefined}
			/>,
		);

		expect(screen.getByText("R$ 40,00/kg")).toBeInTheDocument();
		expect(screen.getByText("0,350 kg")).toBeInTheDocument();
		expect(screen.getAllByText("R$ 14,00").length).toBeGreaterThan(0);
		await usuario.click(screen.getByRole("button", { name: "Editar peso" }));
		expect(onEditarPeso).toHaveBeenCalledWith(0);
	});

	it("produto UN continua com quantidade unitária", () => {
		render(
			<CarrinhoVendaRapida
				itens={[
					{
						idproduto: "p-un",
						nomeproduto: "Refrigerante",
						quantidade: "2.000",
						precounitario: "6.00",
						unidademedida: "UN",
					},
				]}
				onAtualizarQuantidade={() => undefined}
				onRemover={() => undefined}
				onFinalizar={() => undefined}
			/>,
		);

		expect(screen.getByText("R$ 6,00 un.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Editar peso" })).toBeNull();
		expect(screen.getByText("2")).toBeInTheDocument();
	});
});
