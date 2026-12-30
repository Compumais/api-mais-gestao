import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExportarProdutosDialog } from "./exportar-produtos-dialog";

const baixarGradeMock = vi.fn();
const baixarArquivoMock = vi.fn();
const exportarMock = vi.fn();

vi.mock("@/lib/exportar-grade", () => ({
	baixarGrade: (...args: unknown[]) => baixarGradeMock(...args),
}));

vi.mock("@/lib/baixar-arquivo", () => ({
	baixarArquivo: (...args: unknown[]) => baixarArquivoMock(...args),
}));

vi.mock("@/services/produtos.service", () => ({
	produtosService: {
		exportar: (...args: unknown[]) => exportarMock(...args),
	},
}));

describe("ExportarProdutosDialog", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		baixarGradeMock.mockResolvedValue(undefined);
		exportarMock.mockResolvedValue(new Blob(["ok"]));
		Element.prototype.scrollIntoView = vi.fn();
	});

	it("abre no layout da grade atual", async () => {
		const usuario = userEvent.setup();
		render(
			<ExportarProdutosDialog
				idempresa="empresa-1"
				obterGrade={() => ({
					cabecalhos: ["Nome"],
					linhas: [["Refrigerante"]],
				})}
			/>,
		);

		await usuario.click(screen.getByRole("button", { name: "Exportar" }));

		expect(screen.getByLabelText("Layout")).toHaveTextContent(
			"Grade (colunas da tela)",
		);
		expect(screen.getByLabelText("Formato")).toHaveTextContent("Excel");
		expect(screen.getByLabelText("Conteúdo")).toHaveTextContent(
			"Grade visualizada",
		);
	});

	it("exporta a grade atual quando o layout padrão é confirmado", async () => {
		const usuario = userEvent.setup();
		const obterGrade = vi.fn(() => ({
			cabecalhos: ["Nome"],
			linhas: [["Refrigerante"]],
		}));

		render(
			<ExportarProdutosDialog
				idempresa="empresa-1"
				obterGrade={obterGrade}
			/>,
		);

		await usuario.click(screen.getByRole("button", { name: "Exportar" }));
		await usuario.click(screen.getByRole("button", { name: "Exportar" }));

		expect(obterGrade).toHaveBeenCalledWith("visualizada");
		expect(baixarGradeMock).toHaveBeenCalled();
		expect(exportarMock).not.toHaveBeenCalled();
	});

	it("exporta no modelo de importação quando essa opção é escolhida", async () => {
		const usuario = userEvent.setup();

		render(
			<ExportarProdutosDialog
				idempresa="empresa-1"
				filtros={{ tipo: "P", q: "refri" }}
				obterGrade={() => ({
					cabecalhos: ["Nome"],
					linhas: [["Refrigerante"]],
				})}
			/>,
		);

		await usuario.click(screen.getByRole("button", { name: "Exportar" }));
		await usuario.click(screen.getByLabelText("Layout"));
		await usuario.click(
			screen.getByRole("option", { name: "Modelo de importação" }),
		);
		await usuario.click(screen.getByRole("button", { name: "Exportar" }));

		expect(exportarMock).toHaveBeenCalledWith("empresa-1", "xlsx", {
			tipo: "P",
			q: "refri",
		});
		expect(baixarArquivoMock).toHaveBeenCalled();
		expect(baixarGradeMock).not.toHaveBeenCalled();
	});
});
