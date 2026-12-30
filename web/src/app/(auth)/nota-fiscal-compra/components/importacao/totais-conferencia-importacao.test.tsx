import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NotaFiscal } from "@/services/nota-fiscal.service";
import {
	LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS,
	TOTAIS_CONFERENCIA_ANCORADOS,
	TOTAIS_CONFERENCIA_FLUXO,
	TotaisConferenciaImportacao,
} from "./totais-conferencia-importacao";

const notaFixture = {
	id: "nota-1",
	baseicms: "100.00",
	icms: "18.00",
	ipi: "0.00",
	descontoproduto: "0.00",
	seguro: "0.00",
	outrasdespesas: "0.00",
	frete: "0.00",
	icmsfundopobreza: "0.00",
	icmsfundopobrezast: "0.00",
	pesobruto: "10",
	pesoliquido: "9",
	totalproduto: "100.00",
	totalservicos: "0.00",
	valortotalnota: "118.00",
	valoribs: "0.10",
	valorcbs: "0.90",
} as NotaFiscal;

describe("TotaisConferenciaImportacao", () => {
	it("ancora o painel com fundo opaco e z-index acima da grade", () => {
		render(<TotaisConferenciaImportacao nota={notaFixture} />);

		const painel = screen.getByTestId("totais-conferencia-importacao");
		expect(painel.className).toContain("sticky");
		expect(painel.className).toContain("bottom-0");
		expect(painel.className).toContain("z-[45]");
		expect(painel.className).toContain("bg-card");
		expect(screen.getByText("Totais da nota")).toBeTruthy();
		expect(screen.getByText("Base ICMS")).toBeTruthy();
		expect(screen.getByText("Total produtos")).toBeTruthy();
		expect(TOTAIS_CONFERENCIA_ANCORADOS).toContain("z-[45]");
		expect(LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS).toBe("pb-56");
	});

	it("no fluxo do accordion não gruda o painel no rodapé", () => {
		render(
			<TotaisConferenciaImportacao nota={notaFixture} ancorado={false} />,
		);

		const painel = screen.getByTestId("totais-conferencia-importacao");
		expect(painel.className).not.toContain("sticky");
		expect(painel.className).toContain("bg-card");
		expect(TOTAIS_CONFERENCIA_FLUXO).not.toContain("sticky");
	});
});
