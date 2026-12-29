import { describe, expect, it } from "vitest";
import { avaliarResultadoBaixaEstoque } from "./avaliar-resultado-baixa-estoque";

const base = {
	movimentosRegistrados: 1,
	deveEmitirNfce: true,
	meiosUtilizados: ["dinheiro"],
	avisos: [] as string[],
};

describe("avaliarResultadoBaixaEstoque", () => {
	it("aceita NFC-e autorizada", () => {
		const avaliacao = avaliarResultadoBaixaEstoque({
			...base,
			modelo: "65",
			emissaoNfce: { emitida: true, chave: "abc" },
		});
		expect(avaliacao.sucessoCompleto).toBe(true);
		expect(avaliacao.falhaNfce).toBe(false);
	});

	it("aceita NF-e 55 autorizada sem cupom", () => {
		const avaliacao = avaliarResultadoBaixaEstoque({
			...base,
			modelo: "55",
			idnotafiscal: "nfe-1",
			emissaoNfe: { emitida: true, modelo: "55", idnotafiscal: "nfe-1" },
		});
		expect(avaliacao.sucessoCompleto).toBe(true);
		expect(avaliacao.falhaNfce).toBe(false);
	});

	it("mostra o bloqueio de CNPJ com flag desligada", () => {
		const erro =
			"Cliente com CNPJ exige NF-e modelo 55. Ative a opção Emitir NF-e 55 para CNPJ nas configurações do PDV.";
		const avaliacao = avaliarResultadoBaixaEstoque({
			...base,
			erro,
			avisos: [erro],
		});
		expect(avaliacao.falhaNfce).toBe(true);
		expect(avaliacao.mensagemErro).toContain("NF-e modelo 55");
	});
});
