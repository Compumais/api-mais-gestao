import { beforeEach, describe, expect, it, vi } from "vitest";
import * as nfeGatewayClient from "@/lib/nfe-gateway-client.js";
import * as cestRepository from "@/repositories/cest-repositories.js";
import * as cfopRepository from "@/repositories/cfop-repositories.js";
import * as davItemLoteRepository from "@/repositories/dav-item-lote-repositories.js";
import * as davItemRepository from "@/repositories/dav-item-repositories.js";
import * as davRepository from "@/repositories/dav-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as ncmRepository from "@/repositories/ncm-repositories.js";
import * as nfeSerieRepository from "@/repositories/nfe-serie-repositories.js";
import * as notaFiscalRepository from "@/repositories/nota-fiscal-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import { faturarDavNfceService } from "@/service/dav/faturar-dav-nfce.js";
import * as contextoNfce from "@/service/nfce-emissao/contexto-emissao-nfce.js";

vi.mock("@/repositories/dav-repositories.js");
vi.mock("@/repositories/dav-item-repositories.js");
vi.mock("@/repositories/dav-item-lote-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/repositories/ncm-repositories.js");
vi.mock("@/repositories/cest-repositories.js");
vi.mock("@/repositories/taxauf-repositories.js", () => ({
	buscarTaxaUfPorId: vi.fn(),
}));
vi.mock("@/repositories/nfe-serie-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/tipo-documento-financeiro-repositories.js", () => ({
	buscarTipoDocumentoFinanceiroPorId: vi.fn(),
}));
vi.mock("@/service/nfce-emissao/contexto-emissao-nfce.js");
vi.mock("@/service/nfce-emissao/registrar-tentativa-emissao-nfce.js", () => ({
	registrarTentativaEmissaoNfce: vi.fn(),
}));
vi.mock("@/service/nota-fiscal/arquivar-xml-nota-fiscal.js", () => ({
	arquivarXmlNotaFiscal: vi.fn(async () => undefined),
}));
vi.mock("@/service/nota-fiscal/integrar-nota-fiscal-venda-autorizada.js", () => ({
	integrarNotaFiscalVendaAutorizadaService: vi.fn(async () => undefined),
}));
vi.mock("@/service/dominio/enfileirar-envio-dominio.js", () => ({
	enfileirarEnvioDominioSilencioso: vi.fn(async () => undefined),
}));
vi.mock("@/util/montar-destinatario-entidade-nfe.js", () => ({
	montarDestinatarioPorIdentidade: vi.fn(async () => null),
}));
vi.mock("@/lib/nfe-gateway-client.js", () => ({
	emitirNfeGateway: vi.fn(),
	formatarErroConexaoGateway: vi.fn((msg: string) => msg),
}));

function configurarMocksDav(crt: number) {
	vi.mocked(entidadeRepository.verificarUsuarioPertenceEmpresa).mockResolvedValue(
		true,
	);
	vi.mocked(contextoNfce.carregarContextoEmissaoNfce).mockResolvedValue({
		empresa: { id: "emp-1", cnpj: "12345678000199" } as never,
		empresaFiscal: {
			idempresa: "emp-1",
			crt,
			uf: "MG",
			razaosocial: "Empresa DAV",
		} as never,
		nfceConfiguracao: { ambiente: 2 } as never,
		certificadoAtivo: { id: "cert-1" } as never,
		seriePadrao: { id: "serie-1", serie: "1", ativo: true } as never,
		pendencias: [],
	});
	vi.mocked(contextoNfce.montarPayloadGatewayEmissaoNfce).mockImplementation(
		async (args) =>
			({
				configJson: "{}",
				pfxBase64: "abc",
				senha: "123",
				payloadNfe: {
					ide: { nNF: args.numeroNf, serie: Number(args.serie) },
					itens: args.itens,
					totais: args.totais ?? {},
					pagamento: args.pagamento ?? {},
				},
			}) as never,
	);
	vi.mocked(nfeSerieRepository.reservarProximoNumeroSerie).mockResolvedValue({
		numeroReservado: 201,
		serie: "1",
	} as never);
	vi.mocked(
		notaFiscalRepository.buscarNotaFiscalNfcePorSerieNumero,
	).mockResolvedValue(undefined);
	vi.mocked(notaFiscalRepository.criarNotaFiscalComItens).mockResolvedValue({
		notaFiscal: { id: "nf-dav-1" } as never,
		itens: [],
	});
	vi.mocked(notaFiscalRepository.atualizarNotaFiscal).mockResolvedValue(
		{} as never,
	);
	vi.mocked(notaFiscalRepository.substituirItensNotaFiscal).mockResolvedValue(
		[] as never,
	);
	vi.mocked(davRepository.atualizarDav).mockResolvedValue({} as never);
	vi.mocked(davItemLoteRepository.listarLotesPorDavItens).mockResolvedValue([]);
	vi.mocked(ncmRepository.buscarNcmPorId).mockResolvedValue(undefined);
	vi.mocked(cestRepository.buscarCestPorId).mockResolvedValue(undefined);
	vi.mocked(nfeGatewayClient.emitirNfeGateway).mockResolvedValue({
		sucesso: true,
		cStat: "100",
		xMotivo: "Autorizado o uso da NF-e",
		chave: "31261112345678000199650010000002011000000019",
		protocolo: "131260000000002",
	} as never);
}

describe("faturarDavNfceService — F8/F9 ST & Base Líquida", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("recalcula ICMS-ST com desconto do DAV e persiste campos ST nos itens", async () => {
		configurarMocksDav(1);

		vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
			id: "dav-1",
			idempresa: "emp-1",
			status: 1,
			descontosubtotal: "10.00",
			dinheiro: "95.04",
		} as never);
		vi.mocked(davItemRepository.listarItensPorDav).mockResolvedValue([
			{
				id: "di-1",
				idproduto: "prod-1",
				quantidade: "1",
				preco: "100.00",
				total: "100.00",
			},
		] as never);
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			codigo: 1,
			descricao: "Bebida ST",
			ncm: "22021000",
			cest: "0300700",
			idcfopsaidanfce: "cfop-5405",
			unidademedida: "UN",
			situacaotributariasn: "202",
			tributacaosn: "202",
			percentualmva: "40",
			ultimaaliquotaicmsst: "18",
			aliquotaicmsinterna: "18",
			cstpis: "49",
			cstcofins: "49",
		} as never);
		vi.mocked(cfopRepository.buscarCfopPorId).mockResolvedValue({
			id: "cfop-5405",
			codigo: "5405",
			descricao: "Venda ST",
		} as never);
		vi.mocked(cfopRepository.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-5405",
			codigo: "5405",
			descricao: "Venda ST",
			abatericmsbasepiscofins: 0,
		} as never);

		const resposta = await faturarDavNfceService({
			idusuario: "usr-1",
			iddav: "dav-1",
			idempresa: "emp-1",
		});

		expect(resposta.success).toBe(true);
		expect(resposta.body?.emitida).toBe(true);

		const payloadEnviado = vi.mocked(
			contextoNfce.montarPayloadGatewayEmissaoNfce,
		).mock.calls[0]?.[0];
		// BaseLiquida = 100 - 10 = 90; BaseST = 90 * 1.4 = 126
		// ICMSST = 126 * 18% - 90 * 18% = 22.68 - 16.20 = 6.48
		expect(payloadEnviado?.itens[0]?.baseIcmsSt).toBe(126);
		expect(payloadEnviado?.itens[0]?.valorIcmsSt).toBe(6.48);
		expect(payloadEnviado?.totais).toEqual({ desconto: 10 });

		const chamadaCriacao = vi.mocked(
			notaFiscalRepository.criarNotaFiscalComItens,
		).mock.calls[0];
		expect(chamadaCriacao).toBeDefined();
		const [, itensCriados = []] = chamadaCriacao ?? [];
		expect(itensCriados[0]).toMatchObject({
			baseicmsst: "126",
			valoricmsst: "6.48",
			aliquotaicmsst: "18",
			cest: "0300700",
		});
	});

	it("abate ICMS da base PIS/COFINS no CRT 3 quando cfop.abatericmsbasepiscofins=1", async () => {
		configurarMocksDav(3);

		vi.mocked(davRepository.buscarDavPorId).mockResolvedValue({
			id: "dav-2",
			idempresa: "emp-1",
			status: 1,
			descontosubtotal: "20.00",
			dinheiro: "80.00",
		} as never);
		vi.mocked(davItemRepository.listarItensPorDav).mockResolvedValue([
			{
				id: "di-2",
				idproduto: "prod-2",
				quantidade: "1",
				preco: "100.00",
				total: "100.00",
			},
		] as never);
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue({
			id: "prod-2",
			codigo: 2,
			descricao: "Item Normal",
			ncm: "61091000",
			idcfopsaidanfce: "cfop-5102",
			unidademedida: "UN",
			situacaotributaria: "00",
			aliquotaicmsinterna: "18",
			cstpis: "01",
			cstcofins: "01",
			aliquotapis: "1.65",
			aliquotacofins: "7.60",
			cstibs: "000",
			classtributariaibs: "000001",
		} as never);
		vi.mocked(cfopRepository.buscarCfopPorId).mockResolvedValue({
			id: "cfop-5102",
			codigo: "5102",
			descricao: "Venda",
		} as never);
		vi.mocked(cfopRepository.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-5102",
			codigo: "5102",
			descricao: "Venda",
			abatericmsbasepiscofins: 1,
		} as never);

		const resposta = await faturarDavNfceService({
			idusuario: "usr-1",
			iddav: "dav-2",
			idempresa: "emp-1",
		});

		expect(resposta.success).toBe(true);
		const chamadaTransmissao = vi.mocked(
			notaFiscalRepository.criarNotaFiscalComItens,
		).mock.calls[0];
		expect(chamadaTransmissao).toBeDefined();
		const [dadosTransmissao, itensTransmissao = []] = chamadaTransmissao ?? [];
		// BaseLiquida = 100 - 20 = 80; vICMS = 80 * 18% = 14.40; Base PIS/COFINS = 65.60
		expect(dadosTransmissao?.baseicms).toBe("80.00");
		expect(dadosTransmissao?.icms).toBe("14.40");
		expect(dadosTransmissao?.pis).toBe("1.08");
		expect(dadosTransmissao?.cofins).toBe("4.99");
		expect(itensTransmissao[0]).toMatchObject({
			basepis: "65.6",
			basecofins: "65.6",
			pis: "1.08",
			cofins: "4.99",
		});
	});
});
