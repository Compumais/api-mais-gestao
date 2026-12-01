import { describe, expect, it } from "vitest";
import { distribuirValoresComerciaisEmissaoNfe } from "@/util/calcular-icms-st-item-emissao-nfe.js";

function somar(valores: number[]): number {
	return Math.round(valores.reduce((a, b) => a + b, 0) * 100) / 100;
}

describe("distribuirValoresComerciaisEmissaoNfe — fechamento de centavo", () => {
	it("não ultrapassa o total em rateios pequenos com muitos itens (frete 0,04 em 7 itens)", () => {
		const itens = Array.from({ length: 7 }, () => ({
			quantidade: 1,
			valorUnitario: 1,
		}));
		const dist = distribuirValoresComerciaisEmissaoNfe(itens, { frete: 0.04 });

		expect(somar(dist.linhas.map((l) => l.frete))).toBe(0.04);
		expect(dist.freteTotal).toBe(0.04);
	});

	it("não atribui rateio a itens com valor zero e fecha no último item com peso", () => {
		const itens = [
			{ quantidade: 1, valorUnitario: 10 },
			{ quantidade: 1, valorUnitario: 10 },
			{ quantidade: 1, valorUnitario: 0 },
		];
		const dist = distribuirValoresComerciaisEmissaoNfe(itens, {
			frete: 10.01,
			seguro: 0.01,
			outrasDespesas: 9.99,
		});

		expect(somar(dist.linhas.map((l) => l.frete))).toBe(10.01);
		expect(somar(dist.linhas.map((l) => l.seguro))).toBe(0.01);
		expect(somar(dist.linhas.map((l) => l.outrasDespesas))).toBe(9.99);
		expect(dist.linhas[2]?.frete).toBe(0);
	});

	it("mantém sum(item) === total em 500 notas pseudoaleatórias", () => {
		let seed = 123456789;
		const rnd = () => {
			seed = (seed * 1664525 + 1013904223) % 4294967296;
			return seed / 4294967296;
		};
		for (let i = 0; i < 500; i++) {
			const qtd = 2 + Math.floor(rnd() * 10);
			const itens = Array.from({ length: qtd }, () => ({
				quantidade: 1 + Math.floor(rnd() * 5),
				valorUnitario: Math.round(rnd() * 5000) / 100,
			}));
			const totais = {
				frete: Math.round(rnd() * 5000) / 100,
				seguro: Math.round(rnd() * 100) / 100,
				outrasDespesas: Math.round(rnd() * 1000) / 100,
			};
			const dist = distribuirValoresComerciaisEmissaoNfe(itens, totais);
			expect(somar(dist.linhas.map((l) => l.frete))).toBe(totais.frete);
			expect(somar(dist.linhas.map((l) => l.seguro))).toBe(totais.seguro);
			expect(somar(dist.linhas.map((l) => l.outrasDespesas))).toBe(
				totais.outrasDespesas,
			);
		}
	});
});
