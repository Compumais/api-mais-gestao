import { beforeEach, describe, expect, it, vi } from "vitest";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as notaRepository from "@/repositories/nota-fiscal-repositories.js";
import * as consultarSituacao from "@/service/nfe-emissao/consultar-situacao-nfe-venda.js";
import * as emitirNfe from "@/service/nfe-emissao/emitir-nfe-venda.js";
import * as mapearItens from "@/service/nfe-emissao/mapear-itens-nota-para-emissao.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import { transmitirNfeVendaService } from "./transmitir-nfe-venda.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/service/nfe-emissao/consultar-situacao-nfe-venda.js");
vi.mock("@/service/nfe-emissao/emitir-nfe-venda.js");
vi.mock("@/service/nfe-emissao/mapear-itens-nota-para-emissao.js");
vi.mock("@/util/cfop-devolucao-emissao-nfe.js", () => ({
	FIN_NFE_DEVOLUCAO: 4,
	resolverTipoDevolucaoEmissao: vi.fn().mockResolvedValue(undefined),
}));

const itemMapeado = {
	descricao: "Produto Teste",
	ncm: "61091000",
	cfop: "5102",
	unidade: "UN",
	quantidade: 1,
	valorUnitario: 105,
};

describe("transmitirNfeVendaService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			entidadeRepository.verificarUsuarioPertenceEmpresa,
		).mockResolvedValue(true);
		vi.mocked(notaRepository.listarItensPorNotaFiscal).mockResolvedValue([
			{ id: "item-1" },
		] as never);
		vi.mocked(mapearItens.mapearItensNotaParaEmissao).mockResolvedValue([
			itemMapeado,
		] as never);
		vi.mocked(emitirNfe.emitirNfeVendaService).mockResolvedValue({
			success: true,
			status: 200,
			body: { idnotafiscal: "nfe-1", cStat: "100" },
		});
	});

	it("recusa transmitir NFC-e pelo fluxo de NF-e de venda", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			id: "nfce-1",
			idempresa: "emp-1",
			tipoorigem: 1,
			modelo: "65",
			status: NFE_STATUS.PENDENTE,
		} as never);

		const resultado = await transmitirNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfce-1",
		});

		expect(resultado.success).toBe(false);
		expect(resultado.error).toContain("Consulta NFC-e");
		expect(notaRepository.listarItensPorNotaFiscal).not.toHaveBeenCalled();
	});

	it("preserva múltiplas formas de pagamento e vTroco de emissaoSalva?.pagamento na retransmissão", async () => {
		const pagamentoSalvo = {
			formas: [
				{ tPag: "01", vPag: 50, indPag: 0 },
				{
					tPag: "03",
					vPag: 60,
					indPag: 1,
					card: { tpIntegra: 2, CNPJ: "10579611000190", tBand: "01", cAut: "123" },
				},
			],
			vTroco: 5,
		};

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			id: "nfe-1",
			idempresa: "emp-1",
			tipoorigem: 1,
			modelo: "55",
			status: NFE_STATUS.REJEITADA,
			valortotalnota: "105.00",
			dadosimportacao: {
				emissao: {
					formaPagamento: "01",
					pagamento: pagamentoSalvo,
				},
			},
		} as never);

		const res = await transmitirNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-1",
		});

		expect(res.success).toBe(true);
		expect(emitirNfe.emitirNfeVendaService).toHaveBeenCalledWith(
			expect.objectContaining({
				pagamento: {
					formas: [
						{ tPag: "01", vPag: 50, indPag: 0 },
						{
							tPag: "03",
							vPag: 60,
							indPag: 1,
							card: { tpIntegra: 2, CNPJ: "10579611000190", tBand: "01", cAut: "123" },
						},
					],
					vTroco: 5,
				},
			}),
		);
	});

	it("consulta SEFAZ antes em nota TRANSMITINDO (91) ou 110 (539) e evita retransmitir se já autorizada", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			id: "nfe-91",
			idempresa: "emp-1",
			tipoorigem: 1,
			modelo: "55",
			status: NFE_STATUS.TRANSMITINDO,
			tipoambientenfe: 1,
		} as never);
		vi.mocked(
			consultarSituacao.consultarSituacaoNfeVendaService,
		).mockResolvedValueOnce({
			success: true,
			status: 200,
			body: {
				idnotafiscal: "nfe-91",
				status: NFE_STATUS.AUTORIZADA,
				alterouStatus: true,
				situacao: "autorizada",
				cStat: "100",
				chave: "3".repeat(44),
				protocolo: "135260000000100",
			},
		});

		const rAuth = await transmitirNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-91",
		});
		expect(rAuth.success).toBe(true);
		expect(emitirNfe.emitirNfeVendaService).not.toHaveBeenCalled();

		// Se consulta retornar 217 (status -> 90), prossegue para emissão
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			id: "nfe-539",
			idempresa: "emp-1",
			tipoorigem: 1,
			modelo: "55",
			status: NFE_STATUS.REJEITADA,
			codigostatusprotocolonfe: 539,
			valortotalnota: "105.00",
			dadosimportacao: { emissao: { formaPagamento: "17" } },
		} as never);
		vi.mocked(
			consultarSituacao.consultarSituacaoNfeVendaService,
		).mockResolvedValueOnce({
			success: true,
			status: 200,
			body: {
				idnotafiscal: "nfe-539",
				status: NFE_STATUS.PENDENTE,
				alterouStatus: true,
				situacao: "inalterada",
				cStat: "217",
			},
		});

		const r217 = await transmitirNfeVendaService({
			idusuario: "user-1",
			idnotafiscal: "nfe-539",
		});
		expect(r217.success).toBe(true);
		expect(emitirNfe.emitirNfeVendaService).toHaveBeenCalledTimes(1);
	});

	it("bloqueia transmissão de notas DENEGADA (301), INUTILIZADA (102) ou cStat 206", async () => {
		for (const nota of [
			{ status: NFE_STATUS.DENEGADA },
			{ status: NFE_STATUS.INUTILIZADA },
			{ status: NFE_STATUS.REJEITADA, codigostatusprotocolonfe: 206 },
		]) {
			vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
				id: "nfe-bloq",
				idempresa: "emp-1",
				tipoorigem: 1,
				modelo: "55",
				...nota,
			} as never);

			const res = await transmitirNfeVendaService({
				idusuario: "user-1",
				idnotafiscal: "nfe-bloq",
			});
			expect(res.success).toBe(false);
		}
		expect(emitirNfe.emitirNfeVendaService).not.toHaveBeenCalled();
	});
});
