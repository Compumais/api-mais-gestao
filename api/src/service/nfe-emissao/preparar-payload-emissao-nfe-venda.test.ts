import { beforeEach, describe, expect, it, vi } from "vitest";
import * as cfopRepository from "@/repositories/cfop-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as nfeSerieRepository from "@/repositories/nfe-serie-repositories.js";
import * as notaRepository from "@/repositories/nota-fiscal-repositories.js";
import * as avaliarFiscal from "@/service/fiscal/avaliar-emissao-fiscal-service.js";
import * as rastrosService from "@/service/lote/completar-rastros-emissao.js";
import * as ibptService from "@/service/nfe-emissao/calcular-tributos-aproximados-ibpt.js";
import * as tributacaoService from "@/service/nfe-emissao/calcular-tributos-itens-emissao-nfe.js";
import * as contextoService from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import * as docRefService from "@/service/nfe-emissao/resolver-documento-referenciado-emissao.js";
import * as combustivelUtil from "@/util/aplicar-grupo-combustivel-item-nfe.js";
import { decodificarChaveNfe } from "@/util/decodificar-chave-nfe.js";
import { montarChaveAcessoNfe } from "@/util/identidade-emissao-nfe.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import * as cestUtil from "@/util/validar-cest-item-emissao-nfe.js";
import * as localEntregaUtil from "@/util/validar-local-entrega-cfop-interestadual.js";
import {
	type PayloadEmissaoNfeVendaPreparado,
	prepararPayloadEmissaoNfeVenda,
} from "./preparar-payload-emissao-nfe-venda.js";

vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nfe-serie-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/tipo-documento-financeiro-repositories.js", () => ({
	buscarTipoDocumentoFinanceiroPorId: vi.fn(),
}));
vi.mock("@/service/fiscal/avaliar-emissao-fiscal-service.js", async () => {
	const atual = await vi.importActual<
		typeof import("@/service/fiscal/avaliar-emissao-fiscal-service.js")
	>("@/service/fiscal/avaliar-emissao-fiscal-service.js");
	return {
		...atual,
		avaliarEmissaoFiscalService: vi.fn(),
	};
});
vi.mock("@/service/lote/completar-rastros-emissao.js");
vi.mock("@/service/nfe-emissao/calcular-tributos-aproximados-ibpt.js");
vi.mock("@/service/nfe-emissao/calcular-tributos-itens-emissao-nfe.js");
vi.mock("@/service/nfe-emissao/contexto-emissao-nfe.js", async () => {
	const atual = await vi.importActual<
		typeof import("@/service/nfe-emissao/contexto-emissao-nfe.js")
	>("@/service/nfe-emissao/contexto-emissao-nfe.js");
	return {
		...atual,
		carregarContextoEmissaoNfe: vi.fn(),
		montarPayloadGatewayEmissaoItens: vi.fn(),
	};
});
vi.mock("@/service/nfe-emissao/resolver-documento-referenciado-emissao.js");
vi.mock("@/util/resolver-cobranca-emissao-nfe.js", () => ({
	resolverCobrancaEmissaoNfe: vi.fn().mockResolvedValue({
		fat: { nFat: "42", vOrig: 100, vDesc: 0, vLiq: 100 },
		duplicatas: [],
	}),
}));
vi.mock("@/util/validar-cest-item-emissao-nfe.js");
vi.mock("@/util/validar-local-entrega-cfop-interestadual.js");
vi.mock("@/util/aplicar-grupo-combustivel-item-nfe.js");

const CNPJ_EMITENTE = "10579611000190";

const paramsBase = {
	idusuario: "user-1",
	idempresa: "emp-1",
	iddestinatario: "dest-1",
	itens: [
		{
			idproduto: "prod-1",
			descricao: "Produto Teste",
			ncm: "61091000",
			cfop: "6102",
			unidade: "UN",
			quantidade: 2,
			valorUnitario: 50,
			orig: 0,
			cst: "00",
		},
	],
};

function configurarMocksBase() {
	vi.mocked(entidadeRepository.verificarUsuarioPertenceEmpresa).mockResolvedValue(
		true,
	);
	vi.mocked(entidadeRepository.buscarEntidadePorId).mockResolvedValue({
		id: "dest-1",
		cnpjcpf: "12345678000195",
		razaosocial: "Cliente RJ Ltda",
		nome: "Cliente RJ",
		inscricaoestadual: "12345678",
		idestado: "RJ",
		idcidade: "3304557",
		pais: "BRASIL",
		indiedest: 1,
	} as never);
	vi.mocked(cfopRepository.buscarCfopPorCodigo).mockResolvedValue(null as never);
	vi.mocked(contextoService.carregarContextoEmissaoNfe).mockResolvedValue({
		empresa: { id: "emp-1", cnpj: CNPJ_EMITENTE, email: "a@b.com" } as never,
		empresaFiscal: {
			uf: "SP",
			crt: 3,
			razaosocial: "Empresa SP",
			codigomunicipioibge: "3550308",
		} as never,
		nfeConfiguracao: { ambiente: 1, ultimoindpres: 1 } as never,
		certificadoAtivo: { id: "cert-1" } as never,
		seriePadrao: {
			id: "serie-1",
			serie: "1",
			numeroproximo: 42,
			ambiente: "producao",
		} as never,
		pendencias: [],
	});
	vi.mocked(tributacaoService.aplicarTributacaoItensEmissaoNfe).mockResolvedValue({
		itens: paramsBase.itens,
		totaisFiscais: {
			totalProdutos: 100,
			totalNota: 100,
			desconto: 0,
			frete: 0,
			seguro: 0,
			outrasDespesas: 0,
			baseIcms: 100,
			valorIcms: 12,
			valorIpi: 0,
			valorPis: 1.65,
			valorCofins: 7.6,
			baseIcmsSt: 0,
			valorIcmsSt: 0,
		} as never,
		pendencias: [],
	});
	vi.mocked(cestUtil.validarCestItensEmissaoNfe).mockReturnValue([]);
	vi.mocked(rastrosService.completarRastrosItensEmissao).mockResolvedValue({
		itens: paramsBase.itens,
		pendencias: [],
	});
	vi.mocked(combustivelUtil.aplicarGrupoCombustivelItens).mockReturnValue({
		itens: paramsBase.itens,
		pendencias: [],
	});
	vi.mocked(localEntregaUtil.validarLocalEntregaCfopInterestadual).mockReturnValue(
		null,
	);
	vi.mocked(avaliarFiscal.avaliarEmissaoFiscalService).mockResolvedValue({
		idAuditoria: "aud-1",
		relatorio: {
			permitir_transmissao: true,
			classificacao_final: "APROVADO",
			inconsistencias: [],
		} as never,
	});
	vi.mocked(nfeSerieRepository.reservarProximoNumeroSerie).mockResolvedValue({
		numeroReservado: 42,
		serie: "1",
	} as never);
	vi.mocked(ibptService.calcularTributosAproximadosIbpt).mockResolvedValue({
		itens: paramsBase.itens,
		totalTributos: 0,
		federal: 0,
		estadual: 0,
		municipal: 0,
	} as never);
	vi.mocked(contextoService.montarPayloadGatewayEmissaoItens).mockImplementation(
		async (args) =>
			({
				configJson: {},
				pfxBase64: "pfx",
				senha: "123",
				payloadNfe: {
					ide: {
						nNF: args.numeroNf,
						serie: Number(args.serie),
						cNF: args.cNF,
						dhEmi: args.dhEmi,
					},
				},
			}) as never,
	);
}

describe("prepararPayloadEmissaoNfeVenda", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		configurarMocksBase();
	});

	it("não consome numeração da série quando qualquer pré-validação falha", async () => {
		// 1. Falha na tributação
		vi.mocked(
			tributacaoService.aplicarTributacaoItensEmissaoNfe,
		).mockResolvedValueOnce({
			itens: [],
			totaisFiscais: {} as never,
			pendencias: ["CST obrigatório"],
		});
		const r1 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r1.success).toBe(false);

		// 2. Falha CEST
		vi.mocked(cestUtil.validarCestItensEmissaoNfe).mockReturnValueOnce([
			"CEST inválido",
		]);
		const r2 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r2.success).toBe(false);

		// 3. Falha rastros
		vi.mocked(rastrosService.completarRastrosItensEmissao).mockResolvedValueOnce({
			itens: [],
			pendencias: ["Lote inválido"],
		});
		const r3 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r3.success).toBe(false);

		// 4. Falha combustível
		vi.mocked(combustivelUtil.aplicarGrupoCombustivelItens).mockReturnValueOnce({
			itens: [],
			pendencias: ["ANP inválido"],
		});
		const r4 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r4.success).toBe(false);

		// 5. Falha local entrega
		vi.mocked(
			localEntregaUtil.validarLocalEntregaCfopInterestadual,
		).mockReturnValueOnce("Local de entrega obrigatório");
		const r5 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r5.success).toBe(false);

		// 6. Falha avaliação fiscal
		vi.mocked(avaliarFiscal.avaliarEmissaoFiscalService).mockResolvedValueOnce({
			idAuditoria: "aud-err",
			relatorio: {
				permitir_transmissao: false,
				classificacao_final: "ERRO_DE_CONFIGURACAO",
				validacoes: [{ status: "BLOQUEADO", message: "Erro fiscal" }],
				inconsistencias: [{ mensagem: "Erro fiscal" }],
			} as never,
		});
		const r6 = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "emitir",
		});
		expect(r6.success).toBe(false);

		// 7. Falha documento referenciado
		vi.mocked(
			docRefService.resolverDocumentoReferenciadoEmissao,
		).mockResolvedValueOnce({
			success: false,
			status: 400,
			error: "Chave referenciada inválida",
			code: "BAD_REQUEST_ERROR",
		});
		const r7 = await prepararPayloadEmissaoNfeVenda(
			{
				...paramsBase,
				documentoReferenciado: { chaveNfe: "123" },
			},
			{ modo: "emitir" },
		);
		expect(r7.success).toBe(false);

		expect(nfeSerieRepository.reservarProximoNumeroSerie).not.toHaveBeenCalled();
	});

	it("reserva numeração apenas após pré-validações, repassa contexto fiscal e fixa identidade NF-e", async () => {
		const resultado = await prepararPayloadEmissaoNfeVenda(
			{ ...paramsBase, indPres: 2 },
			{
				modo: "emitir",
			},
		);

		expect(resultado.success).toBe(true);
		if (!resultado.success || !resultado.body || resultado.body.pendencias) {
			return;
		}
		const prep = resultado.body as PayloadEmissaoNfeVendaPreparado;

		const orderAvaliar =
			vi.mocked(avaliarFiscal.avaliarEmissaoFiscalService).mock
				.invocationCallOrder[0] ?? 0;
		const orderReservar =
			vi.mocked(nfeSerieRepository.reservarProximoNumeroSerie).mock
				.invocationCallOrder[0] ?? 0;
		expect(orderAvaliar).toBeGreaterThan(0);
		expect(orderReservar).toBeGreaterThan(orderAvaliar);

		expect(tributacaoService.aplicarTributacaoItensEmissaoNfe).toHaveBeenCalledWith(
			expect.objectContaining({
				crt: 3,
				contexto: expect.objectContaining({
					ufEmitente: "SP",
					ufDestinatario: "RJ",
					idDest: 2,
					crt: 3,
				}),
			}),
		);

		expect(prep.cobrancaResolvida?.fat.nFat).toBe("42");
		expect(prep.identidadeNfe.cNF).toMatch(/^\d{8}$/);
		expect(prep.identidadeNfe.chavePrevista).toHaveLength(44);
		expect(
			decodificarChaveNfe(prep.identidadeNfe.chavePrevista)
				?.digitoVerificadorValido,
		).toBe(true);
		expect(prep.payloadGateway.payloadNfe.ide.cNF).toBe(prep.identidadeNfe.cNF);
		expect(prep.payloadGateway.payloadNfe.ide.dhEmi).toBe(
			prep.identidadeNfe.dhEmi,
		);
	});

	it("não consome numeração da série em modo preview", async () => {
		const resultado = await prepararPayloadEmissaoNfeVenda(paramsBase, {
			modo: "preview",
		});

		expect(resultado.success).toBe(true);
		expect(nfeSerieRepository.reservarProximoNumeroSerie).not.toHaveBeenCalled();
	});

	it("bloqueia reemissão de nota inutilizada/encerrada (cStat 206) ou denegada (301) sem reservar série", async () => {
		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			id: "nf-206",
			idempresa: "emp-1",
			tipoorigem: 1,
			status: NFE_STATUS.REJEITADA,
			codigostatusprotocolonfe: 206,
			serie: "1",
			numeronotafiscal: "42",
		} as never);

		const r206 = await prepararPayloadEmissaoNfeVenda(
			{ ...paramsBase, idnotafiscal: "nf-206" },
			{ modo: "emitir" },
		);
		expect(r206.success).toBe(false);
		expect(r206.error).toContain("206");

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValueOnce({
			id: "nf-301",
			idempresa: "emp-1",
			tipoorigem: 1,
			status: NFE_STATUS.DENEGADA,
			serie: "1",
			numeronotafiscal: "43",
		} as never);

		const r301 = await prepararPayloadEmissaoNfeVenda(
			{ ...paramsBase, idnotafiscal: "nf-301" },
			{ modo: "emitir" },
		);
		expect(r301.success).toBe(false);
		expect(nfeSerieRepository.reservarProximoNumeroSerie).not.toHaveBeenCalled();
	});

	it("reutiliza número/identidade em reemissão e atualiza dhEmi (mantendo cNF) quando cStatAnterior for 704", async () => {
		const chaveOriginal =
			montarChaveAcessoNfe({
				cUF: 35,
				anoMes: "2610",
				cnpj: CNPJ_EMITENTE,
				serie: 1,
				numero: 42,
				tpEmis: 1,
				cNF: "88776655",
			}) ?? "";

		vi.mocked(notaRepository.buscarNotaFiscalPorId).mockResolvedValue({
			id: "nf-110",
			idempresa: "emp-1",
			tipoorigem: 1,
			status: NFE_STATUS.REJEITADA,
			codigostatusprotocolonfe: 704,
			serie: "1",
			idserie: "serie-1",
			numeronotafiscal: "42",
			chavenfe: chaveOriginal,
			dadosimportacao: {
				emissao: {
					pagamento: {
						formas: [{ tPag: "01", vPag: 110, indPag: 0 }],
						vTroco: 10,
					},
				},
				conciliacao: {
					cNF: "88776655",
					tpEmis: 1,
					dhEmi: "2026-10-31T23:55:00-03:00",
					chavePrevista: chaveOriginal,
				},
			},
		} as never);

		const res = await prepararPayloadEmissaoNfeVenda(
			{ ...paramsBase, idnotafiscal: "nf-110" },
			{ modo: "emitir" },
		);

		expect(res.success).toBe(true);
		if (!res.success || !res.body || res.body.pendencias) return;
		const prep = res.body as PayloadEmissaoNfeVendaPreparado;

		expect(nfeSerieRepository.reservarProximoNumeroSerie).not.toHaveBeenCalled();
		expect(prep.numeracao.numeroNf).toBe(42);
		expect(prep.identidadeNfe.cNF).toBe("88776655");
		expect(prep.identidadeNfe.dhEmi).not.toBe("2026-10-31T23:55:00-03:00");
		expect(prep.pagamentoNormalizado.vTroco).toBe(10);
	});
});
