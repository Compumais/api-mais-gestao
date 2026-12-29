import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatarValorTotalIbsCbs } from "./valor-total-ibs-cbs-exibicao";

const pasta = path.resolve(__dirname);

function ler(arquivo: string): string {
	return readFileSync(path.join(pasta, arquivo), "utf8");
}

describe("exibição do valor total com IBS/CBS", () => {
	it("formata o valor salvo para a grade e o cadastro", () => {
		expect(formatarValorTotalIbsCbs("101.00").replace(/\s/g, " ")).toBe(
			"R$ 101,00",
		);
		expect(formatarValorTotalIbsCbs(null)).toBe("-");
	});

	it("mostra a coluna na grade de produtos depois do preço", () => {
		const colunas = ler("produtos-colunas.tsx");
		expect(colunas).toContain('"valortotalibscbs"');
		expect(colunas.indexOf('"preco"')).toBeLessThan(
			colunas.indexOf('"valortotalibscbs"'),
		);
		expect(colunas).toContain("formatarValorTotalIbsCbs");
	});

	it("mostra o valor salvo embaixo do preço no cadastro", () => {
		const form = ler("components/produto-form.tsx");
		const editar = ler("[id]/editar/editar-produto-client.tsx");
		expect(form).toContain("Valor total com IBS/CBS:");
		expect(form).toContain("valor-total-ibs-cbs");
		expect(form.indexOf('htmlFor="preco"')).toBeLessThan(
			form.indexOf("Valor total com IBS/CBS:"),
		);
		expect(editar).toContain("valorTotalIbsCbs={data.valortotalibscbs}");
	});
});
