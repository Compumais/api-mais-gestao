import { describe, expect, it } from "vitest";
import { calcularTotaisFiscaisEmissaoNfe } from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import { camposTributariosItemEmissao } from "@/util/campos-tributarios-item-emissao.js";
import { distribuirValoresComerciaisEmissaoNfe } from "@/util/calcular-icms-st-item-emissao-nfe.js";

describe("base ICMS bruta desatualizada com desconto (bug 3 do Challenger M2)", () => {
	const itemBruto = {
		quantidade: 1,
		valorUnitario: 100,
		cst: "00",
		baseIcms: 100,
		aliquotaIcms: 18,
		cstPis: "01",
		aliquotaPis: 1.65,
		cstCofins: "01",
		aliquotaCofins: 7.6,
		abaterIcmsBasePisCofins: true,
	};

	it("totais e campos tributários concordam em PIS/COFINS", () => {
		const totais = calcularTotaisFiscaisEmissaoNfe(3, [itemBruto], {
			desconto: 10,
		});
		const campos = camposTributariosItemEmissao(
			{ ...itemBruto, desconto: 10 },
			{ baseLiquida: 90, crt: 3 },
		);
		const campos1Arg = camposTributariosItemEmissao({
			...itemBruto,
			desconto: 10,
		});

		expect(totais.baseIcms).toBe(100);
		expect(totais.valorIcms).toBe(18);
		expect(Number(campos.pis)).toBe(totais.valorPis);
		expect(campos.basepis).toBe("72");
		expect(campos1Arg.pis).toBe(campos.pis);
		expect(campos1Arg.basepis).toBe(campos.basepis);
	});
});

describe("desconto excedente é limitado, não descartado (bug 6 do Challenger M2)", () => {
	it("limita desconto de item > bruto e mantém o global nos demais", () => {
		const dist = distribuirValoresComerciaisEmissaoNfe(
			[
				{ quantidade: 1, valorUnitario: 100, desconto: 120 },
				{ quantidade: 1, valorUnitario: 100, desconto: 0 },
			],
			{ desconto: 10 },
		);
		expect(dist.descontoTotal).toBe(110);
		expect(dist.linhas[0]?.descontoEfetivo).toBe(100);
		expect(dist.linhas[1]?.descontoEfetivo).toBe(10);
	});

	it("limita desconto global ao valor dos produtos", () => {
		const dist = distribuirValoresComerciaisEmissaoNfe(
			[{ quantidade: 1, valorUnitario: 100 }],
			{ desconto: 150 },
		);
		expect(dist.descontoTotal).toBe(100);
		expect(dist.linhas[0]?.baseLiquida).toBe(0);
	});
});
