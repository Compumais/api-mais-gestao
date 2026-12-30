import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VisualizacaoReformaTributariaProduto } from "./visualizacao-reforma-tributaria-produto";

describe("VisualizacaoReformaTributariaProduto", () => {
	it("exibe CST, classificação e alíquotas do cadastro", () => {
		render(
			<VisualizacaoReformaTributariaProduto
				produto={{
					cstibs: "200",
					classtributariaibs: "200047",
					aliquotacbsnominal: "10.4000",
					aliquotacbs: "6.2400",
					aliquotibsuf: "0.1000",
					aliquotibsmun: "0.0000",
					percentualreducaoibs: "40.0000",
					percentualreducaocbs: "40.0000",
				}}
			/>,
		);

		expect(
			screen.getByTestId("reforma-tributaria-produto-cadastro"),
		).toBeTruthy();
		expect(screen.getByText("Reforma tributária do cadastro")).toBeTruthy();
		expect(screen.getByText("CST IBS/CBS")).toBeTruthy();
		expect(screen.getByText("200")).toBeTruthy();
		expect(screen.getByText("Classificação tributária")).toBeTruthy();
		expect(screen.getByText("200047")).toBeTruthy();
		expect(screen.getByText("10.4000")).toBeTruthy();
		expect(screen.getByText("% redução alíquota IBS")).toBeTruthy();
	});
});
