import { describe, expect, it } from "vitest";
import { classificarRejeicaoSefazNfe } from "@/util/classificar-rejeicao-sefaz-nfe.js";

describe("classificarRejeicaoSefazNfe (Camada 3 pós-rejeição)", () => {
	it("marca 204 e 539 como recuperáveis automaticamente via consulta de situação", () => {
		const d204 = classificarRejeicaoSefazNfe("204", "Duplicidade de NF-e");
		expect(d204.categoria).toBe("DUPLICIDADE");
		expect(d204.recuperavelAutomaticamente).toBe(true);
		expect(d204.acaoSugerida).toBe("CONSULTAR_SITUACAO");

		const d539 = classificarRejeicaoSefazNfe(539, "Duplicidade com diferença na chNFe");
		expect(d539.recuperavelAutomaticamente).toBe(true);
	});

	it("extrai [nItem: N] do xMotivo e aponta campo-alvo em rejeições de item", () => {
		const d694 = classificarRejeicaoSefazNfe(
			"694",
			"Rejeição: Não informado o grupo de ICMS para a UF de destino [nItem: 3]",
		);
		expect(d694.itemIndex).toBe(3);
		expect(d694.campoAlvo).toBe("itens.icmsUfDest");
		expect(d694.acaoSugerida).toBe("CORRIGIR_TRIBUTACAO_ITEM");

		const d868 = classificarRejeicaoSefazNfe("868", "Rejeição: Grupos Veículo Transporte");
		expect(d868.campoAlvo).toBe("transporte.veiculo");
		expect(d868.acaoSugerida).toBe("CORRIGIR_TRANSPORTE");
	});

	it("reconhece erro traduzido pelo validador XSD local", () => {
		const dXsd = classificarRejeicaoSefazNfe(
			undefined,
			"Validação XSD local falhou (previne rejeição 225): [Produto / NCM] O NCM deve conter 8 dígitos.",
		);
		expect(dXsd.cStat).toBe("225");
		expect(dXsd.categoria).toBe("SCHEMA_XML");
		expect(dXsd.campoAlvo).toBe("Produto / NCM");
	});
});
