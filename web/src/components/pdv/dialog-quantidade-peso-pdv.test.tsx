import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DialogQuantidadePesoPdv } from "./dialog-quantidade-peso-pdv";

describe("DialogQuantidadePesoPdv", () => {
	it("calcula 0,350 kg vezes o preço e confirma o peso", async () => {
		const usuario = userEvent.setup();
		const onConfirmar = vi.fn();
		render(
			<DialogQuantidadePesoPdv
				aberto
				nomeProduto="Queijo"
				precoKg="40.00"
				onCancelar={() => undefined}
				onConfirmar={onConfirmar}
			/>,
		);

		await usuario.type(screen.getByLabelText("Peso (kg)"), "0,350");
		expect(screen.getByText("0,350 kg")).toBeInTheDocument();
		expect(screen.getByText("R$ 14,00")).toBeInTheDocument();

		await usuario.click(screen.getByRole("button", { name: "Confirmar" }));
		expect(onConfirmar).toHaveBeenCalledWith(0.35);
	});

	it("bloqueia peso zero ou inválido", async () => {
		const usuario = userEvent.setup();
		const onConfirmar = vi.fn();
		render(
			<DialogQuantidadePesoPdv
				aberto
				nomeProduto="Queijo"
				precoKg="40.00"
				onCancelar={() => undefined}
				onConfirmar={onConfirmar}
			/>,
		);

		const confirmar = screen.getByRole("button", { name: "Confirmar" });
		expect(confirmar).toBeDisabled();

		await usuario.type(screen.getByLabelText("Peso (kg)"), "0");
		expect(confirmar).toBeDisabled();
		expect(screen.getByText("Informe um peso maior que zero.")).toBeInTheDocument();
		expect(onConfirmar).not.toHaveBeenCalled();
	});
});
