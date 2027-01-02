import { beforeEach, describe, expect, it, vi } from "vitest";
import * as nfeGatewayClient from "@/lib/nfe-gateway-client.js";
import * as cestRepository from "@/repositories/cest-repositories.js";
import * as cfopRepository from "@/repositories/cfop-repositories.js";
import * as entidadeRepository from "@/repositories/entidade-repositories.js";
import * as ncmRepository from "@/repositories/ncm-repositories.js";
import * as nfeSerieRepository from "@/repositories/nfe-serie-repositories.js";
import * as notaFiscalRepository from "@/repositories/nota-fiscal-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import * as reconciliacaoRepository from "@/repositories/reconciliacao-nfce-pdv-repositories.js";
import * as terminalPdvRepository from "@/repositories/terminal-pdv-repositories.js";
import * as vendaPdvGourmetRepository from "@/repositories/venda-pdv-gourmet-repositories.js";
import * as vendaPdvItemRepository from "@/repositories/venda-pdv-item-repositories.js";
import * as contextoNfce from "@/service/nfce-emissao/contexto-emissao-nfce.js";
import { emitirNfceVendaPdvService } from "@/service/nfce-emissao/emitir-nfce-venda-pdv.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/venda-pdv-gourmet-repositories.js");
vi.mock("@/repositories/venda-pdv-item-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/repositories/ncm-repositories.js");
vi.mock("@/repositories/cest-repositories.js");
vi.mock("@/repositories/taxauf-repositories.js", () => ({
	buscarTaxaUfPorId: vi.fn(),
}));
vi.mock("@/repositories/terminal-pdv-repositories.js");
vi.mock("@/repositories/nfe-serie-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/reconciliacao-nfce-pdv-repositories.js");
vi.mock("@/service/nfce-emissao/contexto-emissao-nfce.js");
vi.mock("@/service/nfce-emissao/persistir-tributos-nfce-pdv.js", () => ({
	persistirTributosNfcePdv: vi.fn(async () => undefined),
}));
vi.mock("@/service/configuracao-pdv/destacar-ibs-cbs-danfce.js", () => ({
	empresaDestacaIbsCbsDanfce: vi.fn(async () => true),
}));
vi.mock("@/service/nfce-emissao/registrar-tentativa-emissao-nfce.js", () => ({
	registrarTentativaEmissaoNfce: vi.fn(),
}));
vi.mock("@/service/nota-fiscal/arquivar-xml-nota-fiscal.js", () => ({
	arquivarXmlNotaFiscal: vi.fn(async () => undefined),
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

function configurarMocksComuns(crt: number) {
	vi.mocked(entidadeRepository.verificarUsuarioPertenceEmpresa).mockResolvedValue(
		true,
	);
	vi.mocked(reconciliacaoRepository.executarComLockEmissaoNfce).mockImplementation(
		async (_idempresa, _idvenda, fn) => ({
			adquirido: true,
			resultado: await fn(),
		}),
	);
	vi.mocked(contextoNfce.carregarContextoEmissaoNfce).mockResolvedValue({
		empresa: { id: "emp-1", cnpj: "12345678000199" } as never,
		empresaFiscal: {
			idempresa: "emp-1",
			crt,
			uf: "MG",
			razaosocial: "Empresa Teste",
		} as never,
		nfceConfiguracao: { ambiente: 2 } as never,
		certificadoAtivo: { id: "cert-1" } as never,
		seriePadrao: undefined as never,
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
	vi.mocked(terminalPdvRepository.buscarTerminalPdvAtivoPorNumero).mockResolvedValue({
		id: "term-1",
		idnfeserie: "serie-1",
	} as never);
	vi.mocked(nfeSerieRepository.buscarNfeSeriePorId).mockResolvedValue({
		id: "serie-1",
		serie: "1",
		ativo: true,
	} as never);
	vi.mocked(
		nfeSerieRepository.buscarNfeSeriePorNumeroSerie,
	).mockResolvedValue({
		id: "serie-1",
		serie: "1",
		ativo: true,
	} as never);
	vi.mocked(nfeSerieRepository.reservarProximoNumeroSerie).mockResolvedValue({
		numeroReservado: 101,
		serie: "1",
	} as never);
	vi.mocked(
		notaFiscalRepository.buscarNotaFiscalNfcePorSerieNumero,
	).mockResolvedValue(undefined);
	vi.mocked(notaFiscalRepository.criarNotaFiscalComItens).mockResolvedValue({
		notaFiscal: { id: "nf-1" } as never,
		itens: [],
	});
	vi.mocked(notaFiscalRepository.atualizarNotaFiscal).mockResolvedValue(
		{} as never,
	);
	vi.mocked(
		vendaPdvGourmetRepository.atualizarVendaPdvGourmet,
	).mockResolvedValue({} as never);
	vi.mocked(nfeGatewayClient.emitirNfeGateway).mockResolvedValue({
		sucesso: true,
		cStat: "100",
		xMotivo: "Autorizado o uso da NF-e",
		chave: "31261112345678000199650010000001011000000019",
		protocolo: "131260000000001",
	} as never);
	vi.mocked(ncmRepository.buscarNcmPorId).mockResolvedValue(undefined);
	vi.mocked(cestRepository.buscarCestPorId).mockResolvedValue(undefined);
}

describe("emitirNfceVendaPdvService — F8/F9 ST & Base Líquida", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("executa recalcularIcmsStItensEmissao com desconto, entrega e acréscimo rateados na NFC-e", async () => {
		configurarMocksComuns(1);

		vi.mocked(
			vendaPdvGourmetRepository.buscarVendaPdvGourmetPorId,
		).mockResolvedValue({
			id: "venda-1",
			idempresa: "emp-1",
			numeropdv: 1,
			valortotal: "105.00",
			valordinheiro: "105.00",
		} as never);
		vi.mocked(vendaPdvItemRepository.listarItensPorVendaPdv).mockResolvedValue([
			{
				id: "vi-1",
				idproduto: "prod-1",
				descricao: "Refrigerante ST",
				quantidade: "1",
				precounitario: "100.00",
				precototal: "100.00",
			},
		] as never);
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue({
			id: "prod-1",
			codigo: 10,
			descricao: "Refrigerante ST",
			ncm: "22021000",
			cest: "0300700",
			idcfopsaidanfce: "cfop-5405",
			unidademedida: "UN",
			situacaotributariasn: "202",
			tributacaosn: "202",
			percentualmva: "40",
			ultimaaliquotaicmsst: "18",
			aliquotaicmsinterna: "18",
			ultimaaliquotafcpst: "2",
			cstpis: "49",
			cstcofins: "49",
			aliquotapis: "0",
			aliquotacofins: "0",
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

		const resposta = await emitirNfceVendaPdvService({
			idusuario: "usr-1",
			idempresa: "emp-1",
			idvenda: "venda-1",
			pagamentos: {
				valortotal: "115.00",
				valordinheiro: "115.00",
				desconto: "10.00",
				valorentrega: "10.00",
				valoracrescimo: "5.00",
			} as never,
		});

		expect(resposta.success).toBe(true);
		expect(resposta.body?.emitida).toBe(true);

		const payloadEnviado = vi.mocked(
			contextoNfce.montarPayloadGatewayEmissaoNfce,
		).mock.calls[0]?.[0];
		const itemSt = payloadEnviado?.itens[0];
		// BaseLiquida = 100 - 10 + 10 + 5 = 105
		// BaseST = 105 * 1.4 = 147.00
		// ICMSST = 147 * 18% - 105 * 18% = 26.46 - 18.90 = 7.56
		// FCPST = 147 * 2% = 2.94
		expect(itemSt?.baseIcmsSt).toBe(147);
		expect(itemSt?.valorIcmsSt).toBe(7.56);
		expect(itemSt?.valorFcpSt).toBe(2.94);
		expect(payloadEnviado?.totais).toEqual({
			desconto: 10,
			frete: 10,
			outrasDespesas: 5,
		});

		const chamadaCriacao = vi.mocked(
			notaFiscalRepository.criarNotaFiscalComItens,
		).mock.calls[0];
		expect(chamadaCriacao).toBeDefined();
		const [dadosNota, itensPersistidos = []] = chamadaCriacao ?? [];
		expect(dadosNota?.frete).toBe("10.00");
		expect(dadosNota?.descontosubtotal).toBe("10.00");
		expect(dadosNota?.outrasdespesas).toBe("5.00");
		expect(dadosNota?.baseicmssubstituicao).toBe("147.00");
		expect(dadosNota?.icmssubstituicao).toBe("7.56");
		expect(itensPersistidos[0]).toMatchObject({
			baseicmsst: "147",
			valoricmsst: "7.56",
			aliquotaicmsst: "18",
			valorfcpst: "2.94",
			cest: "0300700",
		});
	});

	it("aplica abatericmsbasepiscofins do CFOP no CRT 3 com entrega/desconto na NFC-e", async () => {
		configurarMocksComuns(3);

		vi.mocked(
			vendaPdvGourmetRepository.buscarVendaPdvGourmetPorId,
		).mockResolvedValue({
			id: "venda-2",
			idempresa: "emp-1",
			numeropdv: 1,
			valortotal: "100.00",
			valordinheiro: "100.00",
		} as never);
		vi.mocked(vendaPdvItemRepository.listarItensPorVendaPdv).mockResolvedValue([
			{
				id: "vi-2",
				idproduto: "prod-2",
				descricao: "Mercadoria Normal",
				quantidade: "1",
				precounitario: "100.00",
				precototal: "100.00",
			},
		] as never);
		vi.mocked(produtosRepository.buscarProdutoPorId).mockResolvedValue({
			id: "prod-2",
			codigo: 20,
			descricao: "Mercadoria Normal",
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
			descricao: "Venda Mercadoria",
		} as never);
		vi.mocked(cfopRepository.buscarCfopPorCodigo).mockResolvedValue({
			id: "cfop-5102",
			codigo: "5102",
			descricao: "Venda Mercadoria",
			abatericmsbasepiscofins: 1,
		} as never);

		const resposta = await emitirNfceVendaPdvService({
			idusuario: "usr-1",
			idempresa: "emp-1",
			idvenda: "venda-2",
			pagamentos: {
				valortotal: "100.00",
				valordinheiro: "100.00",
				desconto: "10.00",
				valorentrega: "10.00",
			} as never,
		});

		expect(resposta.success).toBe(true);
		const chamadaCriacao = vi.mocked(
			notaFiscalRepository.criarNotaFiscalComItens,
		).mock.calls[0];
		expect(chamadaCriacao).toBeDefined();
		const [dadosNota, itensPersistidos = []] = chamadaCriacao ?? [];
		// BaseLiquida = 100 - 10 + 10 = 100; vICMS = 18; Base PIS/COFINS = 82
		expect(dadosNota?.baseicms).toBe("100.00");
		expect(dadosNota?.icms).toBe("18.00");
		expect(dadosNota?.pis).toBe("1.35");
		expect(dadosNota?.cofins).toBe("6.23");
		expect(itensPersistidos[0]).toMatchObject({
			basepis: "82",
			basecofins: "82",
			pis: "1.35",
			cofins: "6.23",
		});
	});
});
