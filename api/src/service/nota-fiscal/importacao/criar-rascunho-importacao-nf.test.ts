import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarRascunhoImportacaoNfService } from "./criar-rascunho-importacao-nf.js";

vi.mock("@/repositories/entidade-repositories.js");
vi.mock("@/repositories/local-estoque-repositories.js");
vi.mock("@/repositories/nota-fiscal-repositories.js");
vi.mock("@/repositories/cfop-repositories.js");
vi.mock("@/service/nota-fiscal/vincular-ou-criar-produto.js");
vi.mock("@/service/nota-fiscal/montar-dados-produto-nf-importacao.js");
vi.mock("./resolver-referencias-importacao.js");

import * as entidadeRepo from "@/repositories/entidade-repositories.js";
import * as localEstoqueRepo from "@/repositories/local-estoque-repositories.js";
import * as notaFiscalRepo from "@/repositories/nota-fiscal-repositories.js";
import * as produtoNf from "@/service/nota-fiscal/vincular-ou-criar-produto.js";
import * as tipoProduto from "@/service/nota-fiscal/montar-dados-produto-nf-importacao.js";
import * as referencias from "./resolver-referencias-importacao.js";

const xmlIbsCbs = readFileSync(
	join(
		dirname(fileURLToPath(import.meta.url)),
		"../../../util/__fixtures__/nfe-entrada-ibscbs.xml",
	),
	"utf8",
);

describe("criarRascunhoImportacaoNfService IBS/CBS", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(entidadeRepo.verificarUsuarioPertenceEmpresa).mockResolvedValue(
			true,
		);
		vi.mocked(entidadeRepo.buscarEntidadePorCnpj).mockResolvedValue(undefined);
		vi.mocked(
			localEstoqueRepo.buscarPrimeiroLocalEstoqueEmpresa,
		).mockResolvedValue(undefined);
		vi.mocked(produtoNf.buscarProdutoParaNf).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverNcmImportacao).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverCestImportacao).mockResolvedValue(undefined);
		vi.mocked(referencias.resolverUnidadeImportacao).mockResolvedValue(
			undefined,
		);
		vi.mocked(referencias.resolverCfopEntradaPorCfopXml).mockResolvedValue(
			undefined,
		);
		vi.mocked(tipoProduto.resolverTipoprodutoPorCfopEntrada).mockResolvedValue(
			"00",
		);
		vi.mocked(produtoNf.buscarProdutoParaNf).mockResolvedValue(null);
		vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mockImplementation(
			async (nota, itens) =>
				({
					notaFiscal: nota,
					itens,
				}) as never,
		);
	});

	it("grava IBS, CBS e cClassTrib no cabeçalho e no item ao importar o XML", async () => {
		const resultado = await criarRascunhoImportacaoNfService({
			idusuario: "usuario-1",
			idempresa: "empresa-1",
			xml: xmlIbsCbs,
		});

		expect(resultado.success).toBe(true);
		expect(notaFiscalRepo.criarNotaFiscalComItens).toHaveBeenCalledTimes(1);

		const [nota, itens] = vi.mocked(notaFiscalRepo.criarNotaFiscalComItens).mock
			.calls[0] as [
			{
				baseibscbs?: string | null;
				valoribs?: string | null;
				valorcbs?: string | null;
			},
			Array<{
				cstibs?: string | null;
				classtributariaibs?: string | null;
				valoribs?: string | null;
				valorcbs?: string | null;
				dadosimportacao?: {
					tributacao?: {
						classtributariaibs?: string;
						valoribs?: string;
						valorcbs?: string;
					};
				};
			}>,
		];

		expect(nota.baseibscbs).toBe("100.00");
		expect(nota.valoribs).toBe("0.10");
		expect(nota.valorcbs).toBe("0.90");
		expect(itens[0]?.cstibs).toBe("000");
		expect(itens[0]?.classtributariaibs).toBe("000001");
		expect(itens[0]?.valoribs).toBe("0.10");
		expect(itens[0]?.valorcbs).toBe("0.90");
		expect(itens[0]?.dadosimportacao?.tributacao?.classtributariaibs).toBe(
			"000001",
		);
		expect(itens[0]?.dadosimportacao?.tributacao?.valoribs).toBe("0.10");
		expect(itens[0]?.dadosimportacao?.tributacao?.valorcbs).toBe("0.90");
	});
});
