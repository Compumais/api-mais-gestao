import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(__dirname, "../..");

function ler(relativo: string): string {
	return readFileSync(path.join(raiz, relativo), "utf8");
}

describe("reuso da simulação IBS/CBS", () => {
	it("mantém ConsultaPrecoRtc na composição de preço e no cadastro do produto", () => {
		const composicao = ler("components/composicao-preco/modal-composicao-preco.tsx");
		const cadastro = ler(
			"app/(auth)/produtos/components/produto-aba-impostos.tsx",
		);

		expect(composicao).toContain("ConsultaPrecoRtc");
		expect(cadastro).toContain("ConsultaPrecoRtc");
		expect(cadastro).not.toContain("DialogSimularValorReforma");
		expect(cadastro).not.toContain("/ibscbs/simular");
		expect(cadastro).not.toContain("ibsCbsService.simularValor");
	});
});
