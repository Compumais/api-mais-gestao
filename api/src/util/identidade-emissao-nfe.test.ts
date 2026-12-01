import { describe, expect, it } from "vitest";
import { decodificarChaveNfe } from "@/util/decodificar-chave-nfe.js";
import {
	anoMesChaveDeDhEmiNfe,
	classificarResultadoEmissaoNfe55,
	cStatExigeAtualizacaoDhEmi,
	extrairChaveDuplicidadeNfe,
	gerarCodigoNumericoNfe,
	lerConciliacaoNfePersistida,
	mesclarConciliacaoNfe,
	montarChaveAcessoNfe,
	resolverIdentidadeEmissaoNfe,
	validarEstruturaChaveDuplicidadeNfe,
} from "./identidade-emissao-nfe.js";

const CNPJ = "10579611000190";

describe("identidade-emissao-nfe", () => {
	it("gera cNF de 8 dígitos válido, diferente de 00000000, repetição, sequência e nNF", () => {
		for (let i = 0; i < 40; i++) {
			const cNF = gerarCodigoNumericoNfe(12345678);
			expect(cNF).toMatch(/^\d{8}$/);
			expect(cNF).not.toBe("00000000");
			expect(cNF).not.toBe("12345678");
			expect(cNF).not.toMatch(/^(\d)\1{7}$/);
		}
	});

	it("monta chave NF-e 55 de 44 dígitos com DV mod-11 válido", () => {
		const anoMes = anoMesChaveDeDhEmiNfe("2026-11-26T10:15:30-03:00");
		expect(anoMes).toBe("2611");

		const chave = montarChaveAcessoNfe({
			cUF: 35,
			anoMes,
			cnpj: CNPJ,
			serie: 1,
			numero: 42,
			tpEmis: 1,
			cNF: "48291037",
		});

		expect(chave).toHaveLength(44);
		const decodificada = decodificarChaveNfe(chave ?? "");
		expect(decodificada?.digitoVerificadorValido).toBe(true);
		expect(decodificada?.modelo).toBe("55");
		expect(decodificada?.codigoUf).toBe("35");
		expect(decodificada?.anoMes).toBe("2611");
		expect(decodificada?.cnpjEmitente).toBe(CNPJ);
		expect(decodificada?.serie).toBe("001");
		expect(decodificada?.numero).toBe("000000042");
		expect(decodificada?.codigoNumerico).toBe("48291037");
	});

	it("fixa e reutiliza cNF, dhEmi e chavePrevista entre tentativas normais e timeout", () => {
		const primeira = resolverIdentidadeEmissaoNfe({
			dhEmiAgora: "2026-10-31T23:55:00-03:00",
			cUF: 35,
			cnpj: CNPJ,
			serie: 1,
			numero: 100,
		});

		const segunda = resolverIdentidadeEmissaoNfe({
			dhEmiAgora: "2026-11-01T00:10:00-03:00",
			cUF: 35,
			cnpj: CNPJ,
			serie: 1,
			numero: 100,
			chaveAtual: primeira.chavePrevista,
			conciliacao: {
				cNF: primeira.cNF,
				tpEmis: primeira.tpEmis,
				dhEmi: primeira.dhEmi,
				chavePrevista: primeira.chavePrevista,
			},
			cStatAnterior: 515,
		});

		expect(segunda).toEqual(primeira);
	});

	it("atualiza dhEmi e recalcula AAMM da chave mantendo o mesmo cNF em cStat 228/703/704", () => {
		expect(cStatExigeAtualizacaoDhEmi(228)).toBe(true);
		expect(cStatExigeAtualizacaoDhEmi("703")).toBe(true);
		expect(cStatExigeAtualizacaoDhEmi("704")).toBe(true);
		expect(cStatExigeAtualizacaoDhEmi("515")).toBe(false);

		const primeira = resolverIdentidadeEmissaoNfe({
			dhEmiAgora: "2026-10-31T23:55:00-03:00",
			cUF: 35,
			cnpj: CNPJ,
			serie: 1,
			numero: 100,
		});

		const recuperada = resolverIdentidadeEmissaoNfe({
			dhEmiAgora: "2026-11-01T00:05:00-03:00",
			cUF: 35,
			cnpj: CNPJ,
			serie: 1,
			numero: 100,
			chaveAtual: primeira.chavePrevista,
			conciliacao: {
				cNF: primeira.cNF,
				tpEmis: primeira.tpEmis,
				dhEmi: primeira.dhEmi,
				chavePrevista: primeira.chavePrevista,
			},
			cStatAnterior: 704,
		});

		expect(recuperada.cNF).toBe(primeira.cNF);
		expect(recuperada.dhEmi).toBe("2026-11-01T00:05:00-03:00");
		expect(recuperada.anoMes).toBe("2611");
		expect(recuperada.chavePrevista).not.toBe(primeira.chavePrevista);
		expect(decodificarChaveNfe(recuperada.chavePrevista)?.digitoVerificadorValido).toBe(
			true,
		);
	});

	it("mescla e lê conciliação preservando emissao em dadosimportacao", () => {
		const mesclado = mesclarConciliacaoNfe(
			{ emissao: { formaPagamento: "17" }, conciliacao: { tentativas: 1 } },
			{ cNF: "12345679", recuperada: true },
		);

		expect((mesclado.emissao as { formaPagamento?: string }).formaPagamento).toBe(
			"17",
		);
		expect(lerConciliacaoNfePersistida(mesclado)).toEqual({
			tentativas: 1,
			cNF: "12345679",
			recuperada: true,
		});
	});

	it("extrai e valida estruturalmente chave de duplicidade (Rej. 204/539)", () => {
		const chaveValida =
			montarChaveAcessoNfe({
				cUF: 35,
				anoMes: "2611",
				cnpj: CNPJ,
				serie: 2,
				numero: 77,
				tpEmis: 1,
				cNF: "55443322",
			}) ?? "";

		expect(
			extrairChaveDuplicidadeNfe(
				`Rejeição: Duplicidade de NF-e [chNFe:${chaveValida}]`,
			),
		).toBe(chaveValida);

		const ok = validarEstruturaChaveDuplicidadeNfe({
			chave: chaveValida,
			cUfEsperado: 35,
			cnpjEmitenteEsperado: CNPJ,
			serieEsperada: 2,
			numeroEsperado: 77,
		});
		expect(ok.ok).toBe(true);

		const cnpjDivergente = validarEstruturaChaveDuplicidadeNfe({
			chave: chaveValida,
			cUfEsperado: 35,
			cnpjEmitenteEsperado: "99999999000199",
			serieEsperada: 2,
			numeroEsperado: 77,
		});
		expect(cnpjDivergente.ok).toBe(false);

		const chaveDvInvalido = `${chaveValida.slice(0, 43)}${
			chaveValida.endsWith("0") ? "1" : "0"
		}`;
		expect(
			validarEstruturaChaveDuplicidadeNfe({
				chave: chaveDvInvalido,
				cUfEsperado: 35,
				cnpjEmitenteEsperado: CNPJ,
				serieEsperada: 2,
				numeroEsperado: 77,
			}).ok,
		).toBe(false);
	});

	it("classifica corretamente resultados de emissão NF-e 55 (100, 301, 204/539, timeout, XSD 422)", () => {
		expect(classificarResultadoEmissaoNfe55({ cStat: "100" })).toBe("autorizada");
		expect(classificarResultadoEmissaoNfe55({ cStat: "150" })).toBe("autorizada");
		expect(classificarResultadoEmissaoNfe55({ cStat: "301" })).toBe("denegada");
		expect(classificarResultadoEmissaoNfe55({ cStat: "205" })).toBe("denegada");
		expect(classificarResultadoEmissaoNfe55({ cStat: "204" })).toBe("duplicidade");
		expect(classificarResultadoEmissaoNfe55({ cStat: "539" })).toBe("duplicidade");
		expect(classificarResultadoEmissaoNfe55({ cStat: "105" })).toBe("desconhecida");
		expect(
			classificarResultadoEmissaoNfe55({
				sucesso: false,
				erro: "Tempo esgotado ao aguardar resposta do gateway NF-e.",
			}),
		).toBe("desconhecida");
		expect(
			classificarResultadoEmissaoNfe55({
				sucesso: false,
				erro: "Falha na validação XSD local: elemento cEAN inválido",
			}),
		).toBe("rejeitada");
		expect(classificarResultadoEmissaoNfe55({ cStat: "515" })).toBe("rejeitada");
	});
});
