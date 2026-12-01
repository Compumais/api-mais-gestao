import { beforeEach, describe, expect, it, vi } from "vitest";
import * as gateway from "@/lib/nfe-gateway-client.js";
import * as davRepository from "@/repositories/dav-repositories.js";
import * as empresaFiscalRepository from "@/repositories/empresa-fiscal-repositories.js";
import * as empresaRepository from "@/repositories/empresa-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as notaRepository from "@/repositories/nota-fiscal-repositories.js";
import * as dominio from "@/service/dominio/enfileirar-envio-dominio.js";
import * as credenciaisNfe from "@/service/nfe-emissao/montar-credenciais-gateway-nfe.js";
import * as arquivarXml from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import * as estorno from "@/service/nota-fiscal/estornar-integracao-nota-fiscal-venda.js";
import * as integrarVenda from "@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js";
import { montarChaveAcessoNfe } from "@/util/identidade-emissao-nfe.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import * as xmlStorage from "@/util/xml-storage.js";
import { consultarSituacaoNfeVendaService } from "./consultar-situacao-nfe-venda.js";

vi.mock("@/lib/nfe-gateway-client.js");
vi.mock("@/repositories/dav-repositories.js");
vi.mock("@/repositories/empresa-repositories.js");
vi.mock("@/repositories/empresa-fiscal-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/service/dominio/enfileirar-envio-dominio.js");
vi.mock("@/service/nfe-emissao/montar-credenciais-gateway-nfe.js");
vi.mock("@/service/nota-fiscal/arquivar-xml-nota-fiscal.js");
vi.mock("@/service/nota-fiscal/estornar-integracao-nota-fiscal-venda.js");
vi.mock("@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js");
vi.mock("@/util/xml-storage.js");

const CNPJ_EMITENTE = "10579611000190";
const CHAVE =
	montarChaveAcessoNfe({
		cUF: 35,
		anoMes: "2611",
		cnpj: CNPJ_EMITENTE,
		serie: 1,
		numero: 42,
		tpEmis: 1,
		cNF: "48291037",
	}) ?? "";

const notaAutorizada = {
	id: "nfe-1",
	idempresa: "emp-1",
	tipoorigem: 1,
	modelo: "55",
	status: NFE_STATUS.AUTORIZADA,
	chavenfe: CHAVE,
	protocolonfe: "135150001686732",
};

const xmlCancelamentoForaPrazo = `<?xml version="1.0" encoding="UTF-8"?>
<retConsSitNFe>
  <cStat>151</cStat>
  <xMotivo>Cancelamento de NF-e homologado fora de prazo</xMotivo>
  <procEventoNFe versao="1.00">
    <evento><infEvento>
      <tpEvento>110111</tpEvento>
      <detEvento><xJust>Cancelamento extemporaneo autorizado pela SEFAZ</xJust></detEvento>
    </infEvento></evento>
    <retEvento><infEvento><nProt>999</nProt></infEvento></retEvento>
  </procEventoNFe>
</retConsSitNFe>`;

describe("consultarSituacaoNfeVendaService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepository.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue(
			notaAutorizada as never,
		);
		vi.mocked(notaRepository.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(credenciaisNfe.montarCredenciaisGatewayNfe).mockResolvedValue({
			ok: true,
			configJson: { modelo: 55 },
			pfxBase64: "pfx",
			senha: "senha",
			nfeConfiguracao: {} as never,
		});
		vi.mocked(xmlStorage.salvarXmlEventoEmDisco).mockResolvedValue("caminho.xml");
		vi.mocked(dominio.enfileirarEnvioDominioSilencioso).mockResolvedValue();
		vi.mocked(estorno.estornarIntegracaoNotaFiscalVendaService).mockResolvedValue({
			success: true,
			status: 200,
			body: { titulosCancelados: 1, movimentosEstornados: 1, avisos: [] },
		});
		vi.mocked(empresaRepository.buscarEmpresaPorId).mockResolvedValue({
			id: "emp-1",
			cnpj: CNPJ_EMITENTE,
		} as never);
		vi.mocked(
			empresaFiscalRepository.buscarEmpresaFiscalPorEmpresa,
		).mockResolvedValue({
			uf: "SP",
		} as never);
		vi.mocked(notaRepository.buscarNotaFiscalPorChaveNfe).mockResolvedValue(
			undefined as never,
		);
		vi.mocked(davRepository.listarDavsPorNotaFiscal).mockResolvedValue([]);
		vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
			id: "dav-1",
			idnotafiscal: null,
			status: 1,
		} as never);
		vi.mocked(davRepository.atualizarDav).mockResolvedValue({} as never);
		vi.mocked(arquivarXml.arquivarXmlNotaFiscal).mockResolvedValue(
			undefined as never,
		);
		vi.mocked(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).mockResolvedValue({
			success: true,
			status: 200,
			body: {
				parcelasGeradas: 1,
				lancamentosCaixa: 0,
				movimentosGerados: 1,
				avisos: [],
			},
		});
	});

	it("mantém a NF-e autorizada quando a SEFAZ responde 100", async () => {
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "100",
			xMotivo: "Autorizado o uso da NF-e",
			xml: "<retConsSitNFe><cStat>100</cStat></retConsSitNFe>",
		});

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.alterouStatus).toBe(false);
		expect(resultado.body.situacao).toBe("autorizada");
		expect(resultado.body.status).toBe(NFE_STATUS.AUTORIZADA);
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nfe-1",
			expect.objectContaining({
				datahoraconsultasituacao: expect.any(String),
				arquivoxmlconsultasituacao: expect.stringContaining("100"),
			}),
		);
		const atualizacao = vi.mocked(notaRepository.atualizarNotaFiscal).mock
			.calls[0]?.[1];
		expect(atualizacao).not.toHaveProperty("status");
		expect(estorno.estornarIntegracaoNotaFiscalVendaService).not.toHaveBeenCalled();
	});

	it("marca cancelamento fora do prazo quando a SEFAZ responde 151", async () => {
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "151",
			xMotivo: "Cancelamento de NF-e homologado fora de prazo",
			xml: xmlCancelamentoForaPrazo,
		});

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body).toMatchObject({
			alterouStatus: true,
			situacao: "cancelada",
			status: NFE_STATUS.CANCELADA_FORA_PRAZO,
			cStat: "151",
		});
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nfe-1",
			expect.objectContaining({
				status: NFE_STATUS.CANCELADA_FORA_PRAZO,
				codigostatusprotocolonfe: 151,
				justificativacancelamentonfe:
					"Cancelamento extemporaneo autorizado pela SEFAZ",
				arquivoxmlcancelada: expect.stringContaining("110111"),
			}),
		);
		expect(xmlStorage.salvarXmlEventoEmDisco).toHaveBeenCalledWith(
			"emp-1",
			CHAVE,
			"cancelado",
			expect.stringContaining("110111"),
		);
		expect(dominio.enfileirarEnvioDominioSilencioso).toHaveBeenCalledWith({
			idempresa: "emp-1",
			idnotafiscal: "nfe-1",
			tipo: "cancelamento",
		});
		expect(estorno.estornarIntegracaoNotaFiscalVendaService).toHaveBeenCalledWith({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});
	});

	it("marca cancelamento no prazo quando a SEFAZ responde 101", async () => {
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "101",
			xMotivo: "Cancelamento de NF-e homologado",
		});

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.status).toBe(NFE_STATUS.CANCELADA);
		expect(resultado.body.alterouStatus).toBe(true);
	});

	it("não altera o status quando a SEFAZ responde 217", async () => {
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "217",
			xMotivo: "NF-e não consta na base de dados da SEFAZ",
		});

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.alterouStatus).toBe(false);
		expect(resultado.body.situacao).toBe("inalterada");
		expect(resultado.body.status).toBe(NFE_STATUS.AUTORIZADA);
		expect(estorno.estornarIntegracaoNotaFiscalVendaService).not.toHaveBeenCalled();
	});

	it("não grava a nota quando a consulta falha", async () => {
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: false,
			erro: "Tempo esgotado ao aguardar resposta do gateway NF-e.",
		});

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(false);
		expect(notaRepository.atualizarNotaFiscal).not.toHaveBeenCalled();
		expect(estorno.estornarIntegracaoNotaFiscalVendaService).not.toHaveBeenCalled();
	});

	it("recusa NFC-e no fluxo de NF-e", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			...notaAutorizada,
			modelo: "65",
		} as never);

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(false);
		if (resultado.success) return;
		expect(resultado.error).toContain("Consulta NFC-e");
		expect(gateway.consultarSituacaoChaveSefazGateway).not.toHaveBeenCalled();
	});

	it("não estorna de novo uma NF-e que já está cancelada", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			...notaAutorizada,
			status: NFE_STATUS.CANCELADA_FORA_PRAZO,
		} as never);

		const resultado = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(resultado.success).toBe(true);
		if (!resultado.success) return;
		expect(resultado.body.alterouStatus).toBe(false);
		expect(resultado.body.status).toBe(NFE_STATUS.CANCELADA_FORA_PRAZO);
		expect(gateway.consultarSituacaoChaveSefazGateway).not.toHaveBeenCalled();
		expect(estorno.estornarIntegracaoNotaFiscalVendaService).not.toHaveBeenCalled();
	});

	it("recupera nota TRANSMITINDO (91) para AUTORIZADA (100), atualiza DAV e executa integração", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			...notaAutorizada,
			status: NFE_STATUS.TRANSMITINDO,
			serie: "1",
			numeronotafiscal: "42",
			protocolonfe: null,
			dadosimportacao: {
				emissao: { iddav: "dav-1", gerarFinanceiro: true, gerarEstoque: true },
				conciliacao: { cNF: "48291037", chavePrevista: CHAVE },
			},
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "100",
			xMotivo: "Autorizado o uso da NF-e",
			protNFe: {
				infProt: {
					nProt: "135260000011111",
					dhRecbto: "2026-11-26T10:20:00-03:00",
				},
			},
			xml: "<retConsSitNFe><cStat>100</cStat></retConsSitNFe>",
		});

		const res = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(res.success).toBe(true);
		if (!res.success) return;
		expect(res.body).toMatchObject({
			status: NFE_STATUS.AUTORIZADA,
			alterouStatus: true,
			situacao: "autorizada",
			recuperada: true,
			protocolo: "135260000011111",
		});
		expect(davRepository.atualizarDav).toHaveBeenCalledWith(
			"dav-1",
			expect.objectContaining({ status: 4, idnotafiscal: "nfe-1" }),
		);
		expect(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).toHaveBeenCalledTimes(1);
	});

	it("não reexecuta integração financeira (caixa_imediato) se emissao.integracao já existir", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			...notaAutorizada,
			status: NFE_STATUS.TRANSMITINDO,
			serie: "1",
			numeronotafiscal: "42",
			dadosimportacao: {
				emissao: {
					integracao: { financeiroGeradoEm: "2026-11-26T09:00:00-03:00" },
				},
			},
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "100",
			xMotivo: "Autorizado",
			protNFe: { infProt: { nProt: "135260000011112" } },
		});

		const res = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(res.success).toBe(true);
		expect(
			integrarVenda.integrarNotaFiscalVendaAutorizadaService,
		).not.toHaveBeenCalled();
	});

	it("recupera REJEITADA (110) com Rej. 539 extraindo e validando estruturalmente a chave da SEFAZ", async () => {
		const chaveSefaz =
			montarChaveAcessoNfe({
				cUF: 35,
				anoMes: "2611",
				cnpj: CNPJ_EMITENTE,
				serie: 1,
				numero: 42,
				tpEmis: 1,
				cNF: "99887766",
			}) ?? "";

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			...notaAutorizada,
			status: NFE_STATUS.REJEITADA,
			serie: "1",
			numeronotafiscal: "42",
			chavenfe: CHAVE,
			codigostatusprotocolonfe: 539,
			mensagemtransmissaonfe: `Duplicidade de NF-e, com diferença na Chave de Acesso [chNFe:${chaveSefaz}]`,
			dadosimportacao: { emissao: {} },
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValue({
			sucesso: true,
			cStat: "100",
			xMotivo: "Autorizado o uso da NF-e",
			protNFe: { infProt: { nProt: "135260000022222" } },
		});

		const res = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(res.success).toBe(true);
		if (!res.success) return;
		expect(gateway.consultarSituacaoChaveSefazGateway).toHaveBeenCalledWith(
			expect.objectContaining({ chaveNfe: chaveSefaz }),
		);
		expect(res.body.chave).toBe(chaveSefaz);
		expect(res.body.status).toBe(NFE_STATUS.AUTORIZADA);
	});

	it("marca CONFLITO (93) sem sobrescrever chavenfe quando chave de duplicidade diverge da nota ou pertence a outra NF-e", async () => {
		const chaveOutroCnpj =
			montarChaveAcessoNfe({
				cUF: 35,
				anoMes: "2611",
				cnpj: "99999999000199",
				serie: 1,
				numero: 42,
				tpEmis: 1,
				cNF: "99887766",
			}) ?? "";

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			...notaAutorizada,
			status: NFE_STATUS.REJEITADA,
			serie: "1",
			numeronotafiscal: "42",
			chavenfe: CHAVE,
			codigostatusprotocolonfe: 539,
			mensagemtransmissaonfe: `Duplicidade [chNFe:${chaveOutroCnpj}]`,
		} as never);

		const rDivergente = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});
		expect(rDivergente.success).toBe(false);
		expect(rDivergente.code).toBe("CONFLITO_CHAVE_NFE");
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nfe-1",
			expect.objectContaining({ status: NFE_STATUS.CONFLITO }),
		);

		vi.mocked(notaRepository.atualizarNotaFiscal).mockClear();
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			...notaAutorizada,
			status: NFE_STATUS.TRANSMITINDO,
			serie: "1",
			numeronotafiscal: "42",
			chavenfe: CHAVE,
		} as never);
		vi.mocked(notaRepository.buscarNotaFiscalPorChaveNfe).mockResolvedValueOnce({
			id: "outra-nf",
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValueOnce({
			sucesso: true,
			cStat: "100",
			xMotivo: "Autorizado",
		});

		const rOutra = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});
		expect(rOutra.success).toBe(false);
		expect(rOutra.code).toBe("CONFLITO_CHAVE_NFE");
		expect(notaRepository.atualizarNotaFiscal).toHaveBeenCalledWith(
			"nfe-1",
			expect.objectContaining({ status: NFE_STATUS.CONFLITO }),
		);
	});

	it("transiciona TRANSMITINDO (91) -> PENDENTE (90) em cStat 217 e -> DENEGADA (301) em cStat 301", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			...notaAutorizada,
			status: NFE_STATUS.TRANSMITINDO,
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValueOnce({
			sucesso: true,
			cStat: "217",
			xMotivo: "NF-e não consta na base de dados da SEFAZ",
		});

		const r217 = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});
		expect(r217.success).toBe(true);
		if (r217.success) {
			expect(r217.body.status).toBe(NFE_STATUS.PENDENTE);
			expect(r217.body.alterouStatus).toBe(true);
		}

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			...notaAutorizada,
			status: NFE_STATUS.TRANSMITINDO,
		} as never);
		vi.mocked(gateway.consultarSituacaoChaveSefazGateway).mockResolvedValueOnce({
			sucesso: true,
			cStat: "301",
			xMotivo: "Uso Denegado",
		});

		const r301 = await consultarSituacaoNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});
		expect(r301.success).toBe(true);
		if (r301.success) {
			expect(r301.body.status).toBe(NFE_STATUS.DENEGADA);
			expect(r301.body.alterouStatus).toBe(true);
		}
	});
});
