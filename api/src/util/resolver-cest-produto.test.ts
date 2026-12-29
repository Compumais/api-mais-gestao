import { describe, expect, it } from "vitest";
import { resolverCodigoCestProduto } from "./resolver-cest-produto.js";

describe("resolverCodigoCestProduto", () => {
	it("produto 21: prefere o CEST do cadastro quando o inteiro legado está defasado", () => {
		expect(resolverCodigoCestProduto("0302300", 302100)).toBe("0302300");
	});

	it("produtos 75/80/65: usa o CEST do cadastro quando o legado está vazio ou zero", () => {
		expect(resolverCodigoCestProduto("0302300", null)).toBe("0302300");
		expect(resolverCodigoCestProduto("0302100", 0)).toBe("0302100");
		expect(resolverCodigoCestProduto("0100203", undefined)).toBe("0100203");
	});

	it("cai no legado com zeros à esquerda quando não há idcest", () => {
		expect(resolverCodigoCestProduto(null, 302100)).toBe("0302100");
	});

	it("trata legado zero como ausência de CEST", () => {
		expect(resolverCodigoCestProduto(null, 0)).toBeNull();
	});
});
