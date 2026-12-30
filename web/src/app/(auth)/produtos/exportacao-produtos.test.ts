import { describe, expect, it } from "vitest";
import {
	LAYOUT_EXPORTACAO_PRODUTOS_PADRAO,
	OPCOES_LAYOUT_EXPORTACAO_PRODUTOS,
} from "./exportacao-produtos";

describe("layout de exportação de produtos", () => {
	it("mantém a grade atual como padrão e oferece o modelo de importação", () => {
		expect(LAYOUT_EXPORTACAO_PRODUTOS_PADRAO).toBe("grade");
		expect(OPCOES_LAYOUT_EXPORTACAO_PRODUTOS.map((opcao) => opcao.valor)).toEqual(
			["grade", "modelo-importacao"],
		);
	});
});
