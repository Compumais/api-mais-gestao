import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Produto } from "@/model/produto-model.js";
import * as empresaFiscalRepository from "@/repositories/empresa-fiscal-repositories.js";
import * as produtosRepository from "@/repositories/produtos-repositories.js";
import * as simularPreco from "@/service/fiscal/simular-preco-produto-rtc.js";
import {
	backfillValorTotalIbsCbsProdutos,
	payloadAlteraPrecoOuTributacaoIbsCbs,
	persistirValorTotalIbsCbsProduto,
} from "./valor-total-ibs-cbs-produto.js";

vi.mock("@/repositories/empresa-fiscal-repositories.js");
vi.mock("@/repositories/produtos-repositories.js");
vi.mock("@/service/fiscal/simular-preco-produto-rtc.js");

function produto(parcial: Partial<Produto> = {}): Produto {
	return {
		id: "produto-1",
		idempresa: "empresa-1",
		nome: "Produto",
		preco: "100.00",
		ncm: "19059090",
		cstibs: "000",
		classtributariaibs: "000001",
		aliquotaiibs: "0.1000",
		aliquotacbs: "0.9000",
		valortotalibscbs: null,
		...parcial,
	} as Produto;
}

describe("valor total com IBS/CBS do produto", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(
			empresaFiscalRepository.buscarEmpresaFiscalPorEmpresa,
		).mockResolvedValue({
			crt: 3,
			uf: "SP",
			codigomunicipioibge: "3550308",
		} as never);
		vi.mocked(simularPreco.simularPrecoDoProdutoRtc).mockResolvedValue({
			precoMercadoria: 100,
			baseCalculo: 100,
			aliquotaIbsUf: 0.1,
			aliquotaIbsMun: 0,
			aliquotaCbs: 0.9,
			valorIbsUf: 0.1,
			valorIbsMun: 0,
			valorIbs: 0.1,
			valorCbs: 0.9,
			total: 101,
			simulado: false,
			dataFatoGerador: "2026-12-29",
		});
		vi.mocked(produtosRepository.atualizarProduto).mockImplementation(
			async (_id, dados) =>
				produto({
					valortotalibscbs:
						(dados.valortotalibscbs as string | null | undefined) ?? null,
				}),
		);
	});

	it("recalcula e grava o total ao mudar o preço", async () => {
		const atualizado = await persistirValorTotalIbsCbsProduto(
			produto({ preco: "100.00" }),
		);

		expect(simularPreco.simularPrecoDoProdutoRtc).toHaveBeenCalledWith(
			expect.objectContaining({ preco: 100 }),
		);
		expect(produtosRepository.atualizarProduto).toHaveBeenCalledWith(
			"produto-1",
			{ valortotalibscbs: "101.00" },
		);
		expect(atualizado.valortotalibscbs).toBe("101.00");
	});

	it("recalcula e grava o total ao mudar a tributação IBS/CBS", async () => {
		vi.mocked(simularPreco.simularPrecoDoProdutoRtc).mockResolvedValue({
			precoMercadoria: 100,
			baseCalculo: 100,
			aliquotaIbsUf: 0.2,
			aliquotaIbsMun: 0,
			aliquotaCbs: 1.8,
			valorIbsUf: 0.2,
			valorIbsMun: 0,
			valorIbs: 0.2,
			valorCbs: 1.8,
			total: 102,
			simulado: false,
			dataFatoGerador: "2026-12-29",
		});

		const atualizado = await persistirValorTotalIbsCbsProduto(
			produto({
				cstibs: "200",
				classtributariaibs: "200001",
				aliquotacbs: "1.8000",
			}),
		);

		expect(simularPreco.simularPrecoDoProdutoRtc).toHaveBeenCalledWith(
			expect.objectContaining({
				produto: expect.objectContaining({
					cstibs: "200",
					classtributariaibs: "200001",
				}),
			}),
		);
		expect(atualizado.valortotalibscbs).toBe("102.00");
	});

	it("não trata alteração de nome como gatilho de recálculo", () => {
		expect(payloadAlteraPrecoOuTributacaoIbsCbs({ nome: "Novo" })).toBe(false);
		expect(payloadAlteraPrecoOuTributacaoIbsCbs({ preco: "10.00" })).toBe(true);
		expect(payloadAlteraPrecoOuTributacaoIbsCbs({ cstibs: "000" })).toBe(true);
		expect(
			payloadAlteraPrecoOuTributacaoIbsCbs({ aliquotacbsnominal: "0.9000" }),
		).toBe(true);
	});

	it("faz backfill dos produtos existentes com o mesmo cálculo", async () => {
		vi.mocked(
			produtosRepository.listarProdutosParaBackfillValorTotalIbsCbs,
		).mockResolvedValue([
			produto({ id: "produto-1", valortotalibscbs: null }),
			produto({ id: "produto-2", preco: "50.00", valortotalibscbs: null }),
		]);
		vi.mocked(produtosRepository.atualizarProduto).mockImplementation(
			async (id, dados) =>
				produto({
					id,
					valortotalibscbs:
						(dados.valortotalibscbs as string | null | undefined) ?? null,
				}),
		);

		const resultado = await backfillValorTotalIbsCbsProdutos();

		expect(resultado).toEqual({ processados: 2, atualizados: 2 });
		expect(simularPreco.simularPrecoDoProdutoRtc).toHaveBeenCalledTimes(2);
		expect(produtosRepository.atualizarProduto).toHaveBeenCalledTimes(2);
	});
});
