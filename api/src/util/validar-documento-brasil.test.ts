import { describe, expect, it } from "vitest";
import {
	documentoEhCnpj,
	validarCnpj,
	validarCpf,
} from "./validar-documento-brasil.js";

describe("validar-documento-brasil", () => {
	it("valida CNPJ com dígitos verificadores", () => {
		expect(validarCnpj("04.252.011/0001-10")).toBe(true);
		expect(validarCnpj("12345678000199")).toBe(false);
		expect(documentoEhCnpj("04252011000110")).toBe(true);
	});

	it("valida CPF com dígitos verificadores", () => {
		expect(validarCpf("390.533.447-05")).toBe(true);
		expect(validarCpf("11111111111")).toBe(false);
	});
});
