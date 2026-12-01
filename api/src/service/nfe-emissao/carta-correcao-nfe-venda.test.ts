import { beforeEach, describe, expect, it, vi } from "vitest";
import { NFE_STATUS } from "@/util/nfe-status.js";

const mockBuscarNota = vi.fn();
const mockPertenceEmpresa = vi.fn();
const mockCredenciais = vi.fn();
const mockCartaCorrecaoGateway = vi.fn();
const mockSalvarXmlEvento = vi.fn();

vi.mock("@/repositories/nota-fiscal-repositories.js", () => ({
	buscarNotaFiscalPorId: (...args: unknown[]) => mockBuscarNota(...args),
}));

vi.mock("@/repositories/entidade-repositories.js", () => ({
	verificarUsuarioPertenceEmpresa: (...args: unknown[]) =>
		mockPertenceEmpresa(...args),
}));

vi.mock("@/service/nfe-emissao/montar-credenciais-gateway-nfe.js", () => ({
	montarCredenciaisGatewayNfe: (...args: unknown[]) => mockCredenciais(...args),
}));

vi.mock("@/lib/nfe-gateway-client.js", () => ({
	cartaCorrecaoNfeGateway: (...args: unknown[]) =>
		mockCartaCorrecaoGateway(...args),
}));

vi.mock("@/util/xml-storage.js", () => ({
	salvarXmlEventoEmDisco: (...args: unknown[]) => mockSalvarXmlEvento(...args),
}));

import { cartaCorrecaoNfeVendaService } from "@/service/nfe-emissao/carta-correcao-nfe-venda.js";

const CHAVE_NFE_55 = "35260112345678000195550010000001231000001234";

describe("cartaCorrecaoNfeVendaService (CC-e tpEvento=110110)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPertenceEmpresa.mockResolvedValue(true);
		mockCredenciais.mockResolvedValue({
			ok: true,
			configJson: { schemes: "PL_010_V1.30" },
			pfxBase64: "pfx",
			senha: "123",
		});
		mockSalvarXmlEvento.mockResolvedValue("xml/cce.xml");
	});

	it("registra CC-e com sucesso para NF-e 55 autorizada e salva XML protocolado", async () => {
		mockBuscarNota.mockResolvedValue({
			id: "nf-1",
			idempresa: "emp-1",
			modelo: "55",
			tipoorigem: 1,
			status: NFE_STATUS.AUTORIZADA,
			chavenfe: CHAVE_NFE_55,
			datahoraemissao: new Date().toISOString(),
		});
		mockCartaCorrecaoGateway.mockResolvedValue({
			sucesso: true,
			cStat: "135",
			xMotivo: "Evento registrado e vinculado a NF-e",
			protocolo: "135260000000001",
			nSeqEvento: 1,
			xmlProtocolado: "<procEventoNFe/>",
		});

		const resp = await cartaCorrecaoNfeVendaService({
			idusuario: "usr-1",
			idnotafiscal: "nf-1",
			correcao: "Correção do endereço de entrega para Rua das Flores, 200",
			sequencia: 1,
		});

		expect(resp.status).toBe(200);
		expect(resp.body).toMatchObject({
			idnotafiscal: "nf-1",
			nSeqEvento: 1,
			cStat: "135",
			protocolo: "135260000000001",
		});
		expect(mockSalvarXmlEvento).toHaveBeenCalledWith(
			"emp-1",
			`${CHAVE_NFE_55}-seq1`,
			"cce",
			"<procEventoNFe/>",
		);
	});

	it("rejeita CC-e para NFC-e (modelo 65), texto curto (<15 chars) ou sequência > 20", async () => {
		mockBuscarNota.mockResolvedValue({
			id: "nf-65",
			idempresa: "emp-1",
			modelo: "65",
			tipoorigem: 1,
			status: NFE_STATUS.AUTORIZADA,
			chavenfe: "35260112345678000195650010000001231000001234",
			datahoraemissao: new Date().toISOString(),
		});

		const resp65 = await cartaCorrecaoNfeVendaService({
			idusuario: "usr-1",
			idnotafiscal: "nf-65",
			correcao: "Correção válida com mais de quinze caracteres",
		});
		expect(resp65.status).toBe(400);

		mockBuscarNota.mockResolvedValue({
			id: "nf-55",
			idempresa: "emp-1",
			modelo: "55",
			tipoorigem: 1,
			status: NFE_STATUS.AUTORIZADA,
			chavenfe: CHAVE_NFE_55,
			datahoraemissao: new Date().toISOString(),
		});

		const respCurta = await cartaCorrecaoNfeVendaService({
			idusuario: "usr-1",
			idnotafiscal: "nf-55",
			correcao: "Curta demais",
		});
		expect(respCurta.status).toBe(400);

		const respSeq = await cartaCorrecaoNfeVendaService({
			idusuario: "usr-1",
			idnotafiscal: "nf-55",
			correcao: "Correção válida com mais de quinze caracteres",
			sequencia: 21,
		});
		expect(respSeq.status).toBe(400);
		expect(mockCartaCorrecaoGateway).not.toHaveBeenCalled();
	});
});
