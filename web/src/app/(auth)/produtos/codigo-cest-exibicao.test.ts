import { describe, expect, it } from "vitest";
import { codigoCestExibicao } from "./codigo-cest-exibicao";

describe("codigoCestExibicao", () => {
	it("produto 21: grade usa o CEST da edição, não o inteiro legado", () => {
		expect(
			codigoCestExibicao({
				cestCodigo: "0302300",
				cest: 302100,
			}),
		).toBe("0302300");
	});

	it("produtos 75/80/65: mostra CEST da edição quando o legado está vazio", () => {
		expect(codigoCestExibicao({ cestCodigo: "0302300", cest: null })).toBe(
			"0302300",
		);
		expect(codigoCestExibicao({ cestCodigo: "0302100", cest: 0 })).toBe(
			"0302100",
		);
		expect(codigoCestExibicao({ cestCodigo: "0100203" })).toBe("0100203");
	});

	it("exportação da grade não perde zeros à esquerda do legado", () => {
		expect(codigoCestExibicao({ cest: 302100 })).toBe("0302100");
	});
});
