import { beforeEach, describe, expect, it, vi } from "vitest";
import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as vendaRepo from "@/repositories/venda-pdv-gourmet-repositories.js";
import * as itensPdv from "@/service/nfce-emissao/montar-itens-emissao-pdv.js";
import * as emitirNfe from "@/service/nfe-emissao/emitir-nfe-venda.js";
import { emitirNfeVendaPdvService } from "./emitir-nfe-venda-pdv.js";

vi.mock("@/repositories/empresa-fiscal-repositories.js", () => ({
	buscarEmpresaFiscalPorEmpresa: vi.fn().mockResolvedValue({ crt: 3 }),
}));
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/venda-pdv-gourmet-repositories.js");
vi.mock("@/service/nfce-emissao/montar-itens-emissao-pdv.js");
vi.mock("@/service/nfe-emissao/emitir-nfe-venda.js");

describe("emitirNfeVendaPdvService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(vendaRepo.buscarVendaPdvGourmetPorId).mockResolvedValue({
			id: "venda-1",
			idempresa: "emp-1",
			identidade: "cli-1",
		} as never);
		vi.mocked(entidadeRepo.buscarEntidadePorId).mockResolvedValue({
			id: "cli-1",
			cnpjcpf: "04252011000110",
			razaosocial: "Cliente PJ",
			inscricaoestadual: "123456789",
			indiedest: 1,
			endereco: "Rua A",
			numeroendereco: "100",
			bairro: "Centro",
			cep: "30110000",
			idestado: "MG",
			idcidade: "3106200",
		} as never);
		vi.mocked(itensPdv.montarItensEmissaoPdv).mockResolvedValue({
			itens: [
				{
					descricao: "Item",
					ncm: "22021000",
					cfop: "5102",
					unidade: "UN",
					quantidade: 1,
					valorUnitario: 10,
				},
			],
			pendencias: [],
		});
		vi.mocked(vendaRepo.atualizarVendaPdvGourmet).mockResolvedValue(
			{} as never,
		);
	});

	it("emite 55 sem documento referenciado e sem gerar estoque/financeiro", async () => {
		vi.mocked(emitirNfe.emitirNfeVendaService).mockResolvedValue({
			success: true,
			status: 200,
			body: {
				idnotafiscal: "nfe-1",
				chave: "chave",
				cStat: "100",
			},
		} as never);

		const resultado = await emitirNfeVendaPdvService({
			idempresa: "emp-1",
			idusuario: "user-1",
			idvenda: "venda-1",
		});

		expect(resultado.success).toBe(true);
		expect(resultado.body?.emitida).toBe(true);
		expect(emitirNfe.emitirNfeVendaService).toHaveBeenCalledWith(
			expect.objectContaining({
				iddestinatario: "cli-1",
				indPres: 1,
				gerarEstoque: false,
				gerarFinanceiro: false,
			}),
		);
		const chamada = vi.mocked(emitirNfe.emitirNfeVendaService).mock
			.calls[0]?.[0];
		expect(chamada).not.toHaveProperty("documentoReferenciado");
	});

	it("não transmite quando o destinatário PJ está incompleto", async () => {
		vi.mocked(entidadeRepo.buscarEntidadePorId).mockResolvedValue({
			id: "cli-1",
			cnpjcpf: "04252011000110",
			razaosocial: "Cliente PJ",
			indiedest: 1,
		} as never);

		const resultado = await emitirNfeVendaPdvService({
			idempresa: "emp-1",
			idusuario: "user-1",
			idvenda: "venda-1",
		});

		expect(resultado.body?.emitida).toBe(false);
		expect(resultado.body?.erro).toContain("endereço completo");
		expect(emitirNfe.emitirNfeVendaService).not.toHaveBeenCalled();
	});
});
