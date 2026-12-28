import { beforeEach, describe, expect, it, vi } from "vitest";
import { atualizarNotaFiscalCompraService } from "./atualizar-nota-fiscal-compra.js";
import { buscarNotaFiscalService } from "./buscar-nota-fiscal.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/local-estoque-repositories.js");
vi.mock("@/repositories/movimento-estoque-repositories.js");
vi.mock("@/service/auditoria/criar-auditoria.js");
vi.mock("@/service/nota-fiscal/estornar-integracao-nota-fiscal-compra.js");
vi.mock("@/service/nota-fiscal/gerar-contas-pagar-nf.js");
vi.mock("@/service/nota-fiscal/registrar-movimentos-estoque-nf.js");

import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as notaFiscalRepo from "@/repositories/nota-fiscal-repositories.js";
import * as auditoria from "@/service/auditoria/criar-auditoria.js";

const notaAntigaConfirmada = {
	id: "nf-antiga-1",
	idempresa: "empresa-1",
	tipoorigem: 0,
	status: 1,
	numero: "100",
	observacao: "nota antiga",
	arquivoxmlnotaoriginal: `<?xml version="1.0"?><nfeProc><NFe><infNFe><dest><CNPJ>00000000000191</CNPJ></dest><det nItem="1"><prod><xProd>X</xProd></prod></det></infNFe></NFe></nfeProc>`,
};

describe("nota antiga de compra sem checagem de destinatário", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepo.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(notaFiscalRepo.buscarNotaFiscalPorId).mockResolvedValue(
			notaAntigaConfirmada as never,
		);
		vi.mocked(notaFiscalRepo.listarItensPorNotaFiscal).mockResolvedValue(
			[] as never,
		);
		vi.mocked(notaFiscalRepo.atualizarNotaFiscal).mockResolvedValue({
			...notaAntigaConfirmada,
			observacao: "observacao atualizada",
		} as never);
		vi.mocked(auditoria.criarAuditoriaService).mockResolvedValue(
			undefined as never,
		);
	});

	it("permite visualizar nota confirmada antiga mesmo com destinatário diferente", async () => {
		const resultado = await buscarNotaFiscalService({
			notaFiscalId: "nf-antiga-1",
			idusuario: "usuario-1",
		});

		expect(resultado.success).toBe(true);
		expect(resultado.body?.notaFiscal.id).toBe("nf-antiga-1");
	});

	it("permite editar e salvar nota confirmada antiga sem revalidar destinatário", async () => {
		const resultado = await atualizarNotaFiscalCompraService({
			notaFiscalId: "nf-antiga-1",
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			dados: {
				observacao: "observacao atualizada",
				reintegrarEstoqueFinanceiro: false,
			},
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.atualizarNotaFiscal).toHaveBeenCalled();
	});
});
