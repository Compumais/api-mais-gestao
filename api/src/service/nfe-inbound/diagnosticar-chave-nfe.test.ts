import { beforeEach, describe, expect, it, vi } from "vitest";
import { diagnosticarChaveNfeService } from "./diagnosticar-chave-nfe.js";
import { CHAVE_NFE } from "./__fixtures__/xml-dfe.fixtures.js";

vi.mock("@/repositories/certificado-digital-repositories.js");
vi.mock("@/repositories/empresa-fiscal-repositories.js");
vi.mock("@/repositories/empresa-repositories.js");
vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/service/nfe-emissao/montar-credenciais-gateway-nfe.js");
vi.mock("@/lib/nfe-gateway-client.js");

import * as certificadoRepo from "@/repositories/certificado-digital-repositories.js";
import * as empresaFiscalRepo from "@/repositories/empresa-fiscal-repositories.js";
import * as empresaRepo from "@/repositories/empresa-repositories.js";
import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as notaFiscalRepo from "@/repositories/nota-fiscal-repositories.js";
import * as credenciaisNfe from "@/service/nfe-emissao/montar-credenciais-gateway-nfe.js";
import * as gateway from "@/lib/nfe-gateway-client.js";

describe("diagnosticarChaveNfeService", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepo.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(empresaRepo.buscarEmpresaPorId).mockResolvedValue({
			id: "emp-1",
			cnpj: "98765432000111",
		} as never);
		vi.mocked(empresaFiscalRepo.buscarEmpresaFiscalPorEmpresa).mockResolvedValue(
			{ uf: "SP" } as never,
		);
		vi.mocked(
			certificadoRepo.buscarCertificadoAtivoPorEmpresa,
		).mockResolvedValue(undefined);
		vi.mocked(credenciaisNfe.montarCredenciaisGatewayNfe).mockResolvedValue({
			ok: true,
			nfeConfiguracao: { ambiente: 2 },
			configJson: { cnpj: "98765432000111" },
			pfxBase64: "x",
			senha: "x",
		} as never);
	});

	it("não consulta a SEFAZ quando a nota já existe na base local", async () => {
		vi.mocked(notaFiscalRepo.buscarNotaFiscalEntradaDuplicada).mockResolvedValue(
			{
				id: "nf-1",
				status: 1,
				chavenfe: CHAVE_NFE,
				numeronotafiscal: "1",
				serie: "1",
			} as never,
		);

		const resultado = await diagnosticarChaveNfeService({
			idempresa: "emp-1",
			idusuario: "user-1",
			chaveNfe: CHAVE_NFE,
			consultarSefaz: true,
		});

		expect(resultado.success).toBe(true);
		if (resultado.success) {
			expect(resultado.body?.notaExistente?.id).toBe("nf-1");
			expect(resultado.body?.sefaz?.consultado).toBe(false);
			expect(resultado.body?.empresa.ambienteDescricao).toBe("Homologação");
		}
		expect(gateway.consultarDistribuicaoDfePorChaveGateway).not.toHaveBeenCalled();
	});
});
