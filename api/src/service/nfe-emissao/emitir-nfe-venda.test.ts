import { beforeEach, describe, expect, it, vi } from "vitest";
import * as gateway from "@/lib/nfe-gateway-client.js";
import * as davRepository from "@/repositories/dav-repositories.js";
import * as notaRepository from "@/repositories/nota-fiscal-repositories.js";
import * as regraFiscalRepository from "@/repositories/regra-fiscal-repositories.js";
import * as dominio from "@/service/dominio/enfileirar-envio-dominio.js";
import * as lotesService from "@/service/lote/persistir-lotes-itens-nota-emissao.js";
import * as prefService from "@/service/nfe-configuracao/salvar-ultima-preferencia-emissao-nfe.js";
import * as consultarSituacao from "@/service/nfe-emissao/consultar-situacao-nfe-venda.js";
import * as prepararPayload from "@/service/nfe-emissao/preparar-payload-emissao-nfe-venda.js";
import * as arquivarXml from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import * as integrarVenda from "@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import { emitirNfeVendaService } from "./emitir-nfe-venda.js";

vi.mock("@/lib/nfe-gateway-client.js", async () => {
	const atual = await vi.importActual<
		typeof import("@/lib/nfe-gateway-client.js")
	>("@/lib/nfe-gateway-client.js");
	return {
		...atual,
		emitirNfeGateway: vi.fn(),
	};
});
vi.mock("@/repositories/dav-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/regra-fiscal-repositories.js");
vi.mock("@/service/dominio/enfileirar-envio-dominio.js");
vi.mock("@/service/lote/persistir-lotes-itens-nota-emissao.js");
vi.mock("@/service/nfe-configuracao/salvar-ultima-preferencia-emissao-nfe.js");
vi.mock("@/service/nfe-emissao/consultar-situacao-nfe-venda.js");
vi.mock("@/service/nfe-emissao/preparar-payload-emissao-nfe-venda.js");
vi.mock("@/service/nota-fiscal/arquivar-xml-nota-fiscal.js");
vi.mock("@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js");

const CHAVE_PREVISTA = "35261110579611000190550010000000421482910370";

function criarPrepBase(overrides: Record<string, unknown> = {}) {
	return {
		numeracao: {
			numeroNf: 42,
			serie: "1",
			idserie: "serie-1",
			idnotafiscal: "nf-42",
			reemissao: false,
		},
		empresa: { id: "emp-1", cnpj: "10579611000190" },
		empresaFiscal: { uf: "SP", crt: 3 },
		nfeConfiguracao: { ambiente: 1 },
		certificadoAtivo: { id: "cert-1" },
		ambiente: 1,
		destinatario: {
			cnpjcpf: "12345678000195",
			razaosocial: "Cliente Teste",
		},
		identidade: "dest-1",
		identidadeNfe: {
			cNF: "48291037",
			tpEmis: 1,
			dhEmi: "2026-11-26T10:15:30-03:00",
			anoMes: "2611",
			chavePrevista: CHAVE_PREVISTA,
		},
		itensNormalizados: [
			{
				idproduto: "prod-1",
				descricao: "Produto Teste",
				ncm: "61091000",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 100,
				orig: 0,
				cst: "00",
			},
		],
		transporteAjustado: { modFrete: 9 },
		natOpResolvida: "VENDA",
		pagamentoNormalizado: {
			formas: [{ tPag: "01", vPag: 100, indPag: 0 }],
		},
		finNFe: 1,
		tpNF: 1,
		ideEmissao: { idDest: 1, indPres: 1, indFinal: 1 },
		totaisFiscais: {
			totalNota: 100,
			totalProdutos: 100,
			frete: 0,
			seguro: 0,
			desconto: 0,
			outrasDespesas: 0,
			baseIcms: 100,
			valorIcms: 18,
			valorIpi: 0,
			valorPis: 1.65,
			valorCofins: 7.6,
			baseIcmsSt: 0,
			valorIcmsSt: 0,
		},
		vProd: 100,
		vFrete: 0,
		vDesc: 0,
		payloadGateway: {
			configJson: {},
			pfxBase64: "pfx",
			senha: "123",
			payloadNfe: {},
		},
		iddavResolvido: "dav-1",
		iddavsResolvidos: ["dav-1"],
		gerarFinanceiroResolvido: true,
		gerarEstoqueResolvido: true,
		idAuditoriaFiscal: "aud-1",
		...overrides,
	};
}

const paramsBase = {
	idusuario: "user-1",
	idempresa: "emp-1",
	itens: [
		{
			idproduto: "prod-1",
			descricao: "Produto Teste",
			ncm: "61091000",
			cfop: "5102",
			unidade: "UN",
			quantidade: 1,
			valorUnitario: 100,
		},
	],
};

describe("emitirNfeVendaService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(prepararPayload.prepararPayloadEmissaoNfeVenda).mockResolvedValue({
			success: true,
			status: 200,
			body: criarPrepBase() as never,
		});
		vi.mocked(notaRepository.criarNotaFiscalComItens).mockResolvedValue({
			notaFiscal: { id: "nf-42" },
			itens: [],
		} as never);
		vi.mocked(notaRepository.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(notaRepository.substituirItensNotaFiscal).mockResolvedValue([]);
		vi.mocked(regraFiscalRepository.vincularAuditoriaFiscalNfeNota).mockResolvedValue(
			undefined as never,
		);
		vi.mocked(lotesService.persistirLotesItensNotaEmissao).mockResolvedValue();
		vi.mocked(prefService.salvarUltimaPreferenciaEmissaoNfe).mockResolvedValue();
		vi.mocked(arquivarXml.arquivarXmlNotaFiscal).mockResolvedValue(
			undefined as never,
		);
		vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
			id: "dav-1",
			idnotafiscal: null,
			status: 1,
		} as never);
		vi.mocked(davRepository.atualizarDav).mockResolvedValue({} as never);
		vi.mocked(integrarVenda.integrarNotaFiscalVendaAutorizadaService).mockResolvedValue({
			success: true,
			status: 200,
			body: {
				parcelasGeradas: 1,
				lancamentosCaixa: 0,
				movimentosGerados: 1,
				avisos: [],
			},
		});
		vi.mocked(dominio.enfileirarEnvioDominioSilencioso).mockResolvedValue();
	});

	it("persiste notafiscal como TRANSMITINDO (91) com chavePrevista antes de chamar o gateway e depois autoriza (100)", async () => {
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValue({
			sucesso: true,
			cStat: "100",
			cStatLote: "104",
			xMotivo: "Autorizado o uso da NF-e",
			chave: CHAVE_PREVISTA,
			protocolo: "135260000000001",
			xmlEnviado: "<NFe/>",
			xmlRetorno: "<nfeProc><dhRecbto>2026-11-26T10:15:35-03:00</dhRecbto></nfeProc>",
		});

		const res = await emitirNfeVendaService(paramsBase);

		expect(res.success).toBe(true);
		const orderPersist =
			vi.mocked(notaRepository.criarNotaFiscalComItens).mock
				.invocationCallOrder[0] ?? 0;
		const orderGateway =
			vi.mocked(gateway.emitirNfeGateway).mock.invocationCallOrder[0] ?? 0;
		expect(orderPersist).toBeGreaterThan(0);
		expect(orderGateway).toBeGreaterThan(orderPersist);

		expect(notaRepository.criarNotaFiscalComItens).toHaveBeenCalledWith(
			expect.objectContaining({
				id: "nf-42",
				status: NFE_STATUS.TRANSMITINDO,
				chavenfe: CHAVE_PREVISTA,
				dadosimportacao: expect.objectContaining({
					conciliacao: expect.objectContaining({
						cNF: "48291037",
						chavePrevista: CHAVE_PREVISTA,
						tentativas: 1,
					}),
				}),
			}),
			expect.any(Array),
		);

		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.objectContaining({
				status: NFE_STATUS.AUTORIZADA,
				protocolonfe: "135260000000001",
			}),
		);
		expect(davRepository.atualizarDav).toHaveBeenCalledWith(
			"dav-1",
			expect.objectContaining({ status: 4, idnotafiscal: "nf-42" }),
		);
		expect(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).toHaveBeenCalledTimes(1);
	});

	it("mantém status TRANSMITINDO (91) quando gateway sofre timeout/erro de rede ou lança exceção", async () => {
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValueOnce({
			sucesso: false,
			erro: "Tempo esgotado ao aguardar resposta do gateway NF-e.",
		});

		const r1 = await emitirNfeVendaService(paramsBase);
		expect(r1.success).toBe(true);
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.objectContaining({ status: NFE_STATUS.TRANSMITINDO }),
		);
		expect(davRepository.atualizarDav).not.toHaveBeenCalled();

		vi.clearAllMocks();
		vi.mocked(prepararPayload.prepararPayloadEmissaoNfeVenda).mockResolvedValue({
			success: true,
			status: 200,
			body: criarPrepBase() as never,
		});
		vi.mocked(notaRepository.criarNotaFiscalComItens).mockResolvedValue({
			notaFiscal: { id: "nf-42" },
			itens: [],
		} as never);
		vi.mocked(notaRepository.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(gateway.emitirNfeGateway).mockRejectedValueOnce(
			new Error("socket hang up"),
		);

		const r2 = await emitirNfeVendaService(paramsBase);
		expect(r2.success).toBe(true);
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.not.objectContaining({ status: NFE_STATUS.REJEITADA }),
		);
	});

	it("marca REJEITADA (110) em rejeição SEFAZ ou erro local XSD 422 sem executar integração", async () => {
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValueOnce({
			sucesso: false,
			erro: "Falha na validação XSD local (HTTP 422): cEAN inválido",
		});

		const res = await emitirNfeVendaService(paramsBase);
		expect(res.success).toBe(true);
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.objectContaining({
				status: NFE_STATUS.REJEITADA,
				mensagemtransmissaonfe:
					"Falha na validação XSD local (HTTP 422): cEAN inválido",
			}),
		);
		expect(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).not.toHaveBeenCalled();
	});

	it("marca DENEGADA (301) em cStat 301/302/110/205", async () => {
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValueOnce({
			sucesso: false,
			cStat: "301",
			xMotivo: "Uso Denegado: Irregularidade fiscal do emitente",
			xmlRetorno: "<retEnviNFe><cStat>301</cStat></retEnviNFe>",
		});

		const res = await emitirNfeVendaService(paramsBase);
		expect(res.success).toBe(true);
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.objectContaining({
				status: NFE_STATUS.DENEGADA,
				codigostatusprotocolonfe: 301,
			}),
		);
	});

	it("aciona conciliação imediata via consultarSituacaoNfeVendaService quando recebe Rej. 204/539", async () => {
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValueOnce({
			sucesso: false,
			cStat: "539",
			xMotivo: `Duplicidade de NF-e [chNFe:${CHAVE_PREVISTA}]`,
		});
		vi.mocked(consultarSituacao.consultarSituacaoNfeVendaService).mockResolvedValueOnce({
			success: true,
			status: 200,
			body: {
				idnotafiscal: "nf-42",
				status: NFE_STATUS.AUTORIZADA,
				alterouStatus: true,
				situacao: "autorizada",
				cStat: "100",
				xMotivo: "Autorizado o uso da NF-e",
				chave: CHAVE_PREVISTA,
				protocolo: "135260000009999",
				recuperada: true,
			},
		});

		const res = await emitirNfeVendaService(paramsBase);
		expect(res.success).toBe(true);
		if (!res.success || !res.body) return;

		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nf-42",
			expect.objectContaining({ status: NFE_STATUS.RECUPERANDO }),
		);
		expect(
			consultarSituacao.consultarSituacaoNfeVendaService,
		).toHaveBeenCalledWith({
			idusuario: "user-1",
			idnotafiscal: "nf-42",
		});
		expect(res.body.cStat).toBe("100");
		expect(res.body.protocolo).toBe("135260000009999");
	});

	it("aborta antes de chamar o gateway se persistência pré-SEFAZ falhar por 23505 (chave ativa duplicada)", async () => {
		vi.mocked(notaRepository.criarNotaFiscalComItens).mockRejectedValueOnce({
			code: "23505",
			message: "Chave fiscal ativa já cadastrada para a empresa",
		});

		const res = await emitirNfeVendaService(paramsBase);
		expect(res.success).toBe(false);
		expect(res.code).toBe("CHAVE_DUPLICADA");
		expect(gateway.emitirNfeGateway).not.toHaveBeenCalled();
	});

	it("não reexecuta integração financeira/estoque se emissaoSalvaReemissao.integracao já estiver preenchida", async () => {
		vi.mocked(prepararPayload.prepararPayloadEmissaoNfeVenda).mockResolvedValueOnce({
			success: true,
			status: 200,
			body: criarPrepBase({
				numeracao: {
					numeroNf: 42,
					serie: "1",
					idserie: "serie-1",
					idnotafiscal: "nf-42",
					reemissao: true,
				},
				emissaoSalvaReemissao: {
					integracao: {
						financeiroGeradoEm: "2026-11-26T09:00:00-03:00",
					},
				},
			}) as never,
		});
		vi.mocked(gateway.emitirNfeGateway).mockResolvedValueOnce({
			sucesso: true,
			cStat: "100",
			chave: CHAVE_PREVISTA,
			protocolo: "135260000000002",
		});

		const res = await emitirNfeVendaService(paramsBase);
		expect(res.success).toBe(true);
		expect(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).not.toHaveBeenCalled();
	});
});
