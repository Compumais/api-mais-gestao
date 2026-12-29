import { describe, expect, it } from "vitest";
import { validarDestinatarioNfePdv } from "./validar-destinatario-nfe-pdv.js";

describe("validarDestinatarioNfePdv", () => {
	it("lista pendências de endereço e IE", () => {
		const pendencias = validarDestinatarioNfePdv({
			cnpjcpf: "04252011000110",
			razaosocial: "Cliente PJ",
			indiedest: 1,
			inscricaoestadual: "",
		});

		expect(pendencias.join(" ")).toContain("endereço completo");
		expect(pendencias.join(" ")).toContain("inscrição estadual");
	});

	it("aceita destinatário PJ completo", () => {
		expect(
			validarDestinatarioNfePdv({
				cnpjcpf: "04252011000110",
				razaosocial: "Cliente PJ",
				inscricaoestadual: "123456789",
				indiedest: 1,
				endereco: "Rua A",
				numeroendereco: "100",
				bairro: "Centro",
				cep: "30110000",
				idestado: "MG",
				idcidade: "3106200",
			}),
		).toEqual([]);
	});
});
