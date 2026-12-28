import { describe, expect, it } from "vitest";
import { validarDestinatarioNfeEntrada } from "./validar-destinatario-nfe-entrada.js";

describe("validarDestinatarioNfeEntrada", () => {
	it("aceita CNPJ igual mesmo com máscara diferente", () => {
		const resultado = validarDestinatarioNfeEntrada({
			documentoDestinatario: "98.765.432/0001-11",
			cnpjEmpresa: "98765432000111",
		});

		expect(resultado).toEqual({ ok: true });
	});

	it("bloqueia CNPJ diferente e informa os dois documentos", () => {
		const resultado = validarDestinatarioNfeEntrada({
			documentoDestinatario: "98765432000111",
			cnpjEmpresa: "12345678000190",
		});

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) {
			expect(resultado.mensagem).toContain("98.765.432/0001-11");
			expect(resultado.mensagem).toContain("12.345.678/0001-90");
		}
	});

	it("aceita CPF quando empresa e destinatário são pessoa física", () => {
		const resultado = validarDestinatarioNfeEntrada({
			documentoDestinatario: "529.982.247-25",
			cnpjEmpresa: "52998224725",
		});

		expect(resultado).toEqual({ ok: true });
	});

	it("bloqueia quando o destinatário não foi informado", () => {
		const resultado = validarDestinatarioNfeEntrada({
			documentoDestinatario: undefined,
			cnpjEmpresa: "98765432000111",
		});

		expect(resultado.ok).toBe(false);
		if (!resultado.ok) {
			expect(resultado.mensagem).toContain("não informa o CNPJ nem o CPF");
		}
	});
});
