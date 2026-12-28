import { describe, expect, it } from "vitest";
import type { Produto } from "@/model/produto-model.js";
import {
	calcularDiffTributarioCtributaria,
	criarSnapshotTributarioProduto,
	montarItemEnvioCtributaria,
	normalizarCodigoRtcCtributaria,
	normalizarEanEnvioCtributaria,
	normalizarItemRetornoCtributaria,
} from "./ctributaria-mapeamento.js";

function criarProdutoMock(parcial: Partial<Produto> = {}): Partial<Produto> {
	return {
		id: "prod-1",
		idempresa: "emp-1",
		codigo: 1050,
		nome: "BISCOITO RECHEADO 140G",
		descricao: "BISCOITO RECHEADO 140G",
		ean: "7891000100103",
		ncm: "19053100",
		cest: 1705300,
		origem: 0,
		situacaotributaria: "60",
		aliquotaicmsinterna: "18.00",
		icmssaida: "0.00",
		percentualreducaoicms: null,
		aliquotareducaoicmsnfcesat: null,
		aliquotafcpnf: null,
		percentualmva: null,
		motivodesoneracaoicms: null,
		motivodesoneracaonf: null,
		codigobeneficiofiscal: null,
		aliquotaicmsdesonerado: null,
		cstpisentrada: "70",
		cstcofinsentrada: "70",
		aliquotapisentrada: "0.00",
		aliquotaconfinsentrada: "0.00",
		cstpis: "01",
		cstcofins: "01",
		aliquotapis: "1.65",
		aliquotacofins: "7.60",
		naturezareceitapiscofins: null,
		cstibs: null,
		classtributariaibs: null,
		aliquotaibsuf: null,
		percentualreducaoibsuf: null,
		aliquotaibsmun: null,
		percentualreducaoibsmun: null,
		aliquotacbs: null,
		percentualreducaocbs: null,
		cstis: null,
		classtributariais: null,
		aliquotais: null,
		...parcial,
	};
}

function mesclarSemChavesDuplicadasCaseInsensitive(
	base: Record<string, unknown>,
	override?: Record<string, unknown>,
): Record<string, unknown> {
	if (!override) return { ...base };
	const chavesOverrideMinusculas = new Set(
		Object.keys(override).map((k) => k.toLowerCase()),
	);
	const resultado: Record<string, unknown> = {};
	for (const [chave, valor] of Object.entries(base)) {
		if (!chavesOverrideMinusculas.has(chave.toLowerCase())) {
			resultado[chave] = valor;
		}
	}
	return { ...resultado, ...override };
}

function criarPayloadApi(overrides: {
	codProd?: number;
	ean?: string;
	impFederais?: Record<string, unknown>;
	impEstaduais?: Record<string, unknown>;
	IBSCBS?: Record<string, unknown>;
}): Record<string, unknown> {
	return {
		codProd: overrides.codProd ?? 1050,
		descricao: "BISCOITO RECHEADO 140G",
		ean: overrides.ean ?? "7891000100103",
		impFederais: mesclarSemChavesDuplicadasCaseInsensitive(
			{
				codNcm: "19053100",
				codCest: "1705300",
				cstPisCofinsEntrada: "70",
				cstPisCofinsSaida: "01",
				al_pis_in: "0.00",
				al_cofins_in: "0.00",
				al_pis_out: "1.65",
				al_cofins_out: "7.60",
				naturezaReceita: "",
			},
			overrides.impFederais,
		),
		impEstaduais: mesclarSemChavesDuplicadasCaseInsensitive(
			{
				cstIcmsSaida: "060",
				aliqIcmsInterna: "18.00",
				perAliqNFSaida: "0.00",
				perAliqPDVSaida: "0.00",
				perReducaoSaida: "0.00",
				perFcp: "0.00",
				perMva: "0.00",
				MotivoDesoneracao: "",
				CodBenefDesonerado: "",
				AliqIcmsDesonerado: "0.00",
			},
			overrides.impEstaduais,
		),
		IBSCBS: {
			CST: "0.0",
			cClassTrib: "0.0",
			IBSUF: {
				pIBSUF: "0.0",
				pRedAliq_IBSUF: "0.0",
				pAliqEfet_IBSUF: "0.0",
			},
			IBSMun: {
				pIBSMun: "0.0",
				pRedAliq_IBSMun: "0.0",
				pAliqEfet_IBSMun: "0.0",
			},
			CBS: {
				pCBS: "0.0",
				pRedAliq_CBS: "0.0",
				pAliqEfet_CBS: "0.0",
			},
			IS: {
				CSTIS: "0.0",
				cClassTribIS: "0.0",
				pIS: "0.0",
			},
			...overrides.IBSCBS,
		},
	};
}

describe("ctributaria-mapeamento — Serialização de Envio e Regimes", () => {
	it("aplica regra obrigatória do EAN substituindo SEMGTIN, zeros, vazio ou letras pelo código do produto", () => {
		expect(normalizarEanEnvioCtributaria("SEMGTIN", 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria("SEM GTIN", 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria("", 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria(null, 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria("0000000000000", 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria("789ABC123", 450)).toBe("450");
		expect(normalizarEanEnvioCtributaria(" 7891000100103 ", 450)).toBe(
			"7891000100103",
		);
	});

	it("serializa item para envio em CRT 3 (3 dígitos em cstIcmsSaida) e Simples Nacional (4 dígitos)", () => {
		const produtoNormal = criarProdutoMock({
			codigo: 88,
			ean: "SEM GTIN",
			origem: 2,
			situacaotributaria: "20",
			percentualreducaoicms: "33.3300",
			aliquotaicmsinterna: "18.00",
			icmssaida: "12.00",
		});

		const payloadCrt3 = montarItemEnvioCtributaria({
			produto: produtoNormal,
			crt: 3,
			codigoCestResolvido: "1705300",
		});

		expect(payloadCrt3.codProd).toBe(88);
		expect(payloadCrt3.ean).toBe("88");
		expect(payloadCrt3.impFederais.codNcm).toBe("19053100");
		expect(payloadCrt3.impFederais.codCest).toBe("1705300");
		expect(payloadCrt3.impEstaduais.cstIcmsSaida).toBe("220");
		expect(payloadCrt3.impEstaduais.perReducaoSaida).toBe("33.33");
		expect(payloadCrt3.impEstaduais.perAliqPDVSaida).toBe("12.00");

		const produtoSimples = criarProdutoMock({
			codigo: 89,
			origem: 0,
			situacaotributaria: null,
			situacaotributariasn: "500",
			tributacaosn: "500",
		});

		const payloadSimples = montarItemEnvioCtributaria({
			produto: produtoSimples,
			crt: 1,
		});

		expect(payloadSimples.impEstaduais.cstIcmsSaida).toBe("0500");

		const retornoSimples = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				codProd: 89,
				impEstaduais: { cstIcmsSaida: "0102" },
			}),
			{ crt: 1 },
		);
		expect(retornoSimples.patchProduto.origem).toBe(0);
		expect(retornoSimples.patchProduto.situacaotributariasn).toBe("102");
		expect(retornoSimples.patchProduto.tributacaosn).toBe("102");
	});

	it("trata 'CST': '0.0' e 'cClassTrib': '0.0' no IBSCBS como null e mapeia códigos RTC reais quando classificados", () => {
		expect(normalizarCodigoRtcCtributaria("0.0", 3)).toBeNull();
		expect(normalizarCodigoRtcCtributaria("0.0", 6)).toBeNull();
		expect(normalizarCodigoRtcCtributaria("000", 3)).toBe("000");
		expect(normalizarCodigoRtcCtributaria("1", 6)).toBe("000001");

		const naoClassificado = normalizarItemRetornoCtributaria(
			criarPayloadApi({}),
			{ crt: 3 },
		);
		expect(naoClassificado.patchProduto.cstibs).toBeNull();
		expect(naoClassificado.patchProduto.classtributariaibs).toBeNull();
		expect(naoClassificado.patchProduto.aliquotaiibs).toBeNull();
		expect(naoClassificado.patchProduto.cstis).toBeNull();

		const classificadoRtc = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				IBSCBS: {
					CST: "200",
					cClassTrib: "200003",
					IBSUF: {
						pIBSUF: "0.1000",
						pRedAliq_IBSUF: "60.0000",
						pAliqEfet_IBSUF: "0.0400",
					},
					IBSMun: {
						pIBSMun: "0.0500",
						pRedAliq_IBSMun: "60.0000",
						pAliqEfet_IBSMun: "0.0200",
					},
					CBS: {
						pCBS: "0.9000",
						pRedAliq_CBS: "60.0000",
						pAliqEfet_CBS: "0.3600",
					},
					IS: {
						CSTIS: "001",
						cClassTribIS: "000001",
						pIS: "1.0000",
					},
				},
			}),
			{ crt: 3 },
		);

		expect(classificadoRtc.patchProduto.cstibs).toBe("200");
		expect(classificadoRtc.patchProduto.classtributariaibs).toBe("200003");
		expect(classificadoRtc.patchProduto.aliquotaibsuf).toBe("0.1000");
		expect(classificadoRtc.patchProduto.percentualreducaoibsuf).toBe("60.0000");
		expect(classificadoRtc.patchProduto.aliquotaefetivaibsuf).toBe("0.0400");
		expect(classificadoRtc.patchProduto.aliquotaibsmun).toBe("0.0500");
		expect(classificadoRtc.patchProduto.aliquotaiibs).toBe("0.0600");
		expect(classificadoRtc.patchProduto.aliquotacbs).toBe("0.3600");
		expect(classificadoRtc.patchProduto.cstis).toBe("001");
		expect(classificadoRtc.patchProduto.classtributariais).toBe("000001");
		expect(classificadoRtc.patchProduto.aliquotais).toBe("1.0000");
	});
});

describe("ctributaria-mapeamento — Os 11 Cenários da Seção 5.2 (Homologação e Limpeza Determinística)", () => {
	it("Cenário 1: Troca de NCM (detecta divergência e gera alerta de alteração de NCM)", () => {
		const produto = criarProdutoMock({ ncm: "19059090" });
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });
		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({ impFederais: { codNcm: "19053100" } }),
			{ crt: 3 },
		);

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(retorno.patchProduto.ncm).toBe("19053100");
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toContain("ncm");
		expect(diff.alertas.map((a) => a.codigo)).toContain("ALTERACAO_NCM");
	});

	it("Cenário 2: Transição 060 -> 020 (ST para Redução de Base, aplica redução/alíquotas, limpa MVA e alerta CFOP)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "60",
			aliquotaicmsinterna: "18.00",
			icmssaida: "0.00",
			percentualmva: "45.00",
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "020",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "18.00",
					perAliqPDVSaida: "12.00",
					perReducaoSaida: "33.33",
					perMva: "0.00",
					al_cfop_out: "5102",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("20");
		expect(retorno.patchProduto.percentualreducaoicms).toBe("33.3300");
		expect(retorno.patchProduto.aliquotareducaoicmsnfcesat).toBe("33.33");
		expect(retorno.patchProduto.aliquotaicmsinterna).toBe("18.00");
		expect(retorno.patchProduto.icmssaida).toBe("12.00");
		expect(retorno.patchProduto.percentualmva).toBeNull();

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"cstIcms",
				"reducaoBcIcms",
				"aliquotaIcmsNf",
				"aliquotaIcmsPdv",
				"mva",
			]),
		);
		expect(diff.alertas.map((a) => a.codigo)).toContain(
			"REVISAR_CFOP_ST_PARA_TRIBUTADO",
		);
	});

	it("Cenário 3: Transição 040 -> 000 (Isento para Tributado Integralmente, preenche alíquotas e limpa desoneração)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "40",
			aliquotaicmsinterna: "0.00",
			icmssaida: "0.00",
			motivodesoneracaoicms: 9,
			codigobeneficiofiscal: "RJ800001",
			cest: null,
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "000",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "18.00",
					perAliqPDVSaida: "18.00",
					perReducaoSaida: "0.00",
					MotivoDesoneracao: "",
					CodBenefDesonerado: "",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("00");
		expect(retorno.patchProduto.aliquotaicmsinterna).toBe("18.00");
		expect(retorno.patchProduto.icmssaida).toBe("18.00");
		expect(retorno.patchProduto.percentualreducaoicms).toBeNull();
		expect(retorno.patchProduto.motivodesoneracaoicms).toBeNull();
		expect(retorno.patchProduto.codigobeneficiofiscal).toBeNull();

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"cstIcms",
				"aliquotaIcmsNf",
				"aliquotaIcmsPdv",
				"motivoDesoneracao",
				"codBeneficio",
			]),
		);
	});

	it("Cenário 4: Transição 020 -> 060 (Redução de Base para ST, limpa redução, zera PDV e preserva aliqIcmsInterna)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "20",
			aliquotaicmsinterna: "18.00",
			icmssaida: "12.00",
			percentualreducaoicms: "33.3300",
			aliquotareducaoicmsnfcesat: "33.33",
			cest: null,
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "1705300" },
				impEstaduais: {
					cstIcmsSaida: "060",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "0.00",
					perAliqPDVSaida: "0.00",
					perReducaoSaida: "0.00",
					al_cfop_out: "5405",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("60");
		expect(retorno.patchProduto.percentualreducaoicms).toBeNull();
		expect(retorno.patchProduto.aliquotareducaoicmsnfcesat).toBeNull();
		expect(retorno.patchProduto.aliquotaicmsinterna).toBe("18.00");
		expect(retorno.patchProduto.icmssaida).toBe("0.00");

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"cstIcms",
				"cest",
				"reducaoBcIcms",
				"aliquotaIcmsNf",
				"aliquotaIcmsPdv",
			]),
		);
		expect(diff.alertas.map((a) => a.codigo)).toContain(
			"REVISAR_CFOP_TRIBUTADO_PARA_ST",
		);
	});

	it("Cenário 5: Transição 000 -> 040 (Tributado Integralmente para Isento, zera icmssaida/NF)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "00",
			aliquotaicmsinterna: "18.00",
			icmssaida: "18.00",
			cest: null,
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "040",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "0.00",
					perAliqPDVSaida: "0.00",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("40");
		expect(retorno.patchProduto.icmssaida).toBe("0.00");
		expect(retorno.patchProduto.percentualreducaoicms).toBeNull();

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining(["cstIcms", "aliquotaIcmsNf", "aliquotaIcmsPdv"]),
		);
	});

	it("Cenário 6: Transição 040 -> 060 (Isento para ST, limpa desoneração, aplica CEST e alerta CFOP)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "40",
			aliquotaicmsinterna: "18.00",
			icmssaida: "0.00",
			cest: null,
			motivodesoneracaoicms: 7,
			codigobeneficiofiscal: "SP000123",
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "1705300" },
				impEstaduais: {
					cstIcmsSaida: "060",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "0.00",
					perAliqPDVSaida: "0.00",
					MotivoDesoneracao: "",
					CodBenefDesonerado: "",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("60");
		expect(retorno.patchProduto.motivodesoneracaoicms).toBeNull();
		expect(retorno.patchProduto.codigobeneficiofiscal).toBeNull();
		expect(retorno.codCestNormalizado).toBe("1705300");

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"cstIcms",
				"cest",
				"motivoDesoneracao",
				"codBeneficio",
			]),
		);
		expect(diff.alertas.map((a) => a.codigo)).toContain(
			"REVISAR_CFOP_TRIBUTADO_PARA_ST",
		);
	});

	it("Cenário 7: Transição 000 -> 020 (Tributado Integralmente para Redução de Base de Cálculo)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "00",
			aliquotaicmsinterna: "18.00",
			icmssaida: "18.00",
			percentualreducaoicms: null,
			aliquotareducaoicmsnfcesat: null,
			cest: null,
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "020",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "18.00",
					perAliqPDVSaida: "7.00",
					perReducaoSaida: "61.11",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.situacaotributaria).toBe("20");
		expect(retorno.patchProduto.percentualreducaoicms).toBe("61.1100");
		expect(retorno.patchProduto.aliquotareducaoicmsnfcesat).toBe("61.11");
		expect(retorno.patchProduto.icmssaida).toBe("7.00");

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining(["cstIcms", "reducaoBcIcms", "aliquotaIcmsPdv"]),
		);
	});

	it("Cenário 8: CEST vazio -> preenchido (normaliza 7 dígitos com zero à esquerda)", () => {
		const produto = criarProdutoMock({ cest: null, idcest: null });
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({ impFederais: { codCest: "0302100" } }),
			{ crt: 3 },
		);

		expect(retorno.limparCest).toBe(false);
		expect(retorno.codCestNormalizado).toBe("0302100");
		expect(retorno.patchProduto.cest).toBe(302100);

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(["cest"]);
	});

	it("Cenário 9: CEST preenchido -> vazio (marca limparCest=true e zera idcest + cest)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "00",
			aliquotaicmsinterna: "18.00",
			icmssaida: "18.00",
			cest: 302100,
			idcest: "uuid-cest-existente",
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, {
			crt: 3,
			codigoCestResolvido: "0302100",
		});

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "0" },
				impEstaduais: {
					cstIcmsSaida: "000",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "18.00",
					perAliqPDVSaida: "18.00",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.limparCest).toBe(true);
		expect(retorno.codCestNormalizado).toBeNull();
		expect(retorno.patchProduto.idcest).toBeNull();
		expect(retorno.patchProduto.cest).toBeNull();

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(["cest"]);
	});

	it("Cenário 10: Desoneração vazia -> preenchida (aplica MotivoDesoneracao, AliqIcmsDesonerado e CodBenef)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "40",
			aliquotaicmsinterna: "18.00",
			icmssaida: "0.00",
			cest: null,
			motivodesoneracaoicms: null,
			motivodesoneracaonf: null,
			codigobeneficiofiscal: null,
			aliquotaicmsdesonerado: null,
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "040",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "0.00",
					perAliqPDVSaida: "0.00",
					motivoDesoneracao: "9",
					aliqIcmsDesonerado: "18.00",
					codBenefDesonerado: "PR820001",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.motivodesoneracaoicms).toBe(9);
		expect(retorno.patchProduto.motivodesoneracaonf).toBe(9);
		expect(retorno.patchProduto.aliquotaicmsdesonerado).toBe("18.0000");
		expect(retorno.patchProduto.codigobeneficiofiscal).toBe("PR820001");

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"motivoDesoneracao",
				"aliquotaIcmsDesonerado",
				"codBeneficio",
			]),
		);
	});

	it("Cenário 11: Desoneração preenchida -> vazia (limpa motivo, alíquota desonerada e cBenef sem falso negativo)", () => {
		const produto = criarProdutoMock({
			situacaotributaria: "40",
			aliquotaicmsinterna: "18.00",
			icmssaida: "0.00",
			cest: null,
			motivodesoneracaoicms: 9,
			motivodesoneracaonf: 9,
			aliquotaicmsdesonerado: "18.0000",
			codigobeneficiofiscal: "PR820001",
		});
		const snapshotAtual = criarSnapshotTributarioProduto(produto, { crt: 3 });

		const retorno = normalizarItemRetornoCtributaria(
			criarPayloadApi({
				impFederais: { codCest: "" },
				impEstaduais: {
					cstIcmsSaida: "040",
					aliqIcmsInterna: "18.00",
					perAliqNFSaida: "0.00",
					perAliqPDVSaida: "0.00",
					MotivoDesoneracao: "0",
					AliqIcmsDesonerado: "0.00",
					CodBenefDesonerado: "",
					CodBenefAjusteIncentivoCST: "",
				},
			}),
			{ crt: 3 },
		);

		expect(retorno.patchProduto.motivodesoneracaoicms).toBeNull();
		expect(retorno.patchProduto.motivodesoneracaonf).toBeNull();
		expect(retorno.patchProduto.aliquotaicmsdesonerado).toBeNull();
		expect(retorno.patchProduto.codigobeneficiofiscal).toBeNull();

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(true);
		expect(diff.camposDivergentes.map((c) => c.campo)).toEqual(
			expect.arrayContaining([
				"motivoDesoneracao",
				"aliquotaIcmsDesonerado",
				"codBeneficio",
			]),
		);
	});

	it("não acusa falso positivo quando o produto local já está 100% alinhado ao retorno da CTributária", () => {
		const produtoAlinhado = criarProdutoMock();
		const snapshotAtual = criarSnapshotTributarioProduto(produtoAlinhado, {
			crt: 3,
		});
		const retorno = normalizarItemRetornoCtributaria(criarPayloadApi({}), {
			crt: 3,
		});

		const diff = calcularDiffTributarioCtributaria(snapshotAtual, retorno);
		expect(diff.possuiDivergencia).toBe(false);
		expect(diff.camposDivergentes).toHaveLength(0);
	});
});
