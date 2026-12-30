import { beforeEach, describe, expect, it, vi } from "vitest";
import * as empresaFiscalRepo from "@/repositories/empresa-fiscal-repositories.js";
import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as notaRepo from "@/repositories/nota-fiscal-repositories.js";
import { notafiscal } from "@/repositories/schema.js";
import * as destinatarioNfe from "@/util/montar-destinatario-entidade-nfe.js";
import { STATUS_RASCUNHO_IMPORTACAO } from "@/util/nota-fiscal-constants.js";
import { salvarRascunhoEmissaoNfeVendaService } from "./salvar-rascunho-emissao-nfe-venda.js";

vi.mock("@/repositories/empresa-fiscal-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/util/montar-destinatario-entidade-nfe.js");

const NUMERO_ENDERECO_CLIENTE = "APART 303";
const CODIGO_IBGE_SACRAMENTO = "3156908";
const CEP_SACRAMENTO = "38190000";

function paramsRascunho(overrides: Record<string, unknown> = {}) {
	return {
		idusuario: "user-1",
		idempresa: "emp-1",
		iddestinatario: "cli-1",
		idserienfe: "serie-1",
		natOp: "Venda de mercadoria adquirida ou recebida de terceiros",
		indPres: 1,
		idDest: 1,
		itens: [
			{
				descricao: "Produto",
				ncm: "21069090",
				cfop: "5102",
				unidade: "UN",
				quantidade: 1,
				valorUnitario: 823.9,
			},
		],
		totais: {
			frete: 50,
			seguro: 0,
			desconto: 0.9,
			outrasDespesas: 0,
		},
		pagamento: {
			formas: [{ tPag: "01", vPag: 873 }],
		},
		transporte: { modFrete: 9 },
		informarEnderecoEntregaManual: true,
		enderecoEntrega: {
			logradouro: "RUA ISMALITA MIRANDA",
			numero: "907",
			bairro: "MARIA ROSA",
			codigoMunicipio: CODIGO_IBGE_SACRAMENTO,
			municipio: "Sacramento",
			uf: "MG",
			cep: CEP_SACRAMENTO,
		},
		gerarFinanceiro: false,
		gerarEstoque: false,
		dataFaturamento: "2026-12-30",
		...overrides,
	};
}

describe("salvarRascunhoEmissaoNfeVendaService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepo.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(empresaFiscalRepo.buscarEmpresaFiscalPorEmpresa).mockResolvedValue(
			{ uf: "MG", crt: 3 } as never,
		);
		vi.mocked(destinatarioNfe.montarDestinatarioPorIdentidade).mockResolvedValue(
			{
				identidade: "cli-1",
				destinatario: {
					cnpjcpf: "43249604615",
					razaosocial: "Cliente Sacramento",
					logradouro: "AV VIGARIO PAIXÃO",
					numero: NUMERO_ENDERECO_CLIENTE,
					bairro: "CENTRO",
					cep: CEP_SACRAMENTO,
					estado: "MG",
					codigomunicipioibge: CODIGO_IBGE_SACRAMENTO,
				},
			},
		);
		vi.mocked(notaRepo.criarNotaFiscalComItens).mockResolvedValue({
			notaFiscal: { id: "nf-rascunho" },
			itens: [],
		} as never);
		vi.mocked(notaRepo.atualizarNotaFiscal).mockResolvedValue({} as never);
		vi.mocked(notaRepo.substituirItensNotaFiscal).mockResolvedValue([]);
	});

	it("grava número de endereço maior que 6, CEP e IBGE do destinatário sem truncar", async () => {
		expect(notafiscal.numeroendereco.getSQLType()).toBe("varchar(60)");
		expect(notafiscal.cep.getSQLType()).toBe("varchar(9)");
		expect(notafiscal.cidade.getSQLType()).toBe("varchar(50)");
		expect(NUMERO_ENDERECO_CLIENTE.length).toBeGreaterThan(6);
		expect(CODIGO_IBGE_SACRAMENTO.length).toBe(7);
		expect(CEP_SACRAMENTO.length).toBe(8);

		const resultado = await salvarRascunhoEmissaoNfeVendaService(
			paramsRascunho(),
		);

		expect(resultado.success).toBe(true);
		expect(notaRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);
		const nota = vi.mocked(notaRepo.criarNotaFiscalComItens).mock.calls[0]?.[0];
		expect(nota?.numeroendereco).toBe(NUMERO_ENDERECO_CLIENTE);
		expect(nota?.cep).toBe(CEP_SACRAMENTO);
		expect(nota?.cidade).toBe(CODIGO_IBGE_SACRAMENTO);
		expect(nota?.bairro).toBe("CENTRO");
		expect(nota?.cnpjcpf).toBe("43249604615");
		expect(nota?.modelo).toBe("55");
	});

	it("atualiza rascunho existente com o mesmo número de endereço longo", async () => {
		vi.mocked(notaRepo.buscarNotaFiscalPorId).mockResolvedValue({
			id: "nf-existente",
			idempresa: "emp-1",
			tipoorigem: 1,
			status: STATUS_RASCUNHO_IMPORTACAO,
		} as never);

		const resultado = await salvarRascunhoEmissaoNfeVendaService(
			paramsRascunho({ idnotafiscal: "nf-existente" }),
		);

		expect(resultado.success).toBe(true);
		expect(notaRepo.atualizarNotaFiscal).toHaveBeenCalledTimes(1);
		const dados = vi.mocked(notaRepo.atualizarNotaFiscal).mock.calls[0]?.[1];
		expect(dados?.numeroendereco).toBe(NUMERO_ENDERECO_CLIENTE);
		expect(dados?.cep).toBe(CEP_SACRAMENTO);
		expect(notaRepo.criarNotaFiscalComItens).not.toHaveBeenCalled();
	});
});
