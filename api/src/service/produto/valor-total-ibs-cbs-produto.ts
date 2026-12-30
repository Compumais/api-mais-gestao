import type { Produto } from "@/model/produto-model.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import {
	atualizarProduto,
	buscarProdutoPorId,
	listarProdutosParaBackfillValorTotalIbsCbs,
} from "@/repositories/produtos-repositories.js";
import { simularPrecoDoProdutoRtc } from "@/service/fiscal/simular-preco-produto-rtc.js";

export const CAMPOS_RECALCULO_VALOR_TOTAL_IBSCBS = [
	"preco",
	"ncm",
	"cstibs",
	"classtributariaibs",
	"aliquotaiibs",
	"aliquotacbs",
	"aliquotacbsnominal",
	"aliquotibsuf",
	"aliquotibsmun",
	"percentualreducaoibs",
	"percentualreducaocbs",
	"percentualdiferimentoibs",
	"percentualdiferimentocbs",
	"percentualcreditopresumidoibs",
	"percentualcreditopresumidocbs",
] as const;

export function payloadAlteraPrecoOuTributacaoIbsCbs(dados: object): boolean {
	return CAMPOS_RECALCULO_VALOR_TOTAL_IBSCBS.some((campo) => campo in dados);
}

function precoNumerico(
	valor: string | number | null | undefined,
): number | null {
	if (valor == null || valor === "") return null;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : null;
}

export async function calcularValorTotalIbsCbsProduto(
	produto: Produto,
): Promise<string | null> {
	const preco = precoNumerico(produto.preco);
	if (preco == null || !(preco > 0)) return null;

	const fiscal = await buscarEmpresaFiscalPorEmpresa(produto.idempresa);
	if (!fiscal) return null;

	try {
		const simulacao = await simularPrecoDoProdutoRtc({
			produto,
			fiscal,
			preco,
		});
		return simulacao.total.toFixed(2);
	} catch (erro) {
		console.error(
			"Falha ao calcular valor total com IBS/CBS do produto:",
			produto.id,
			erro,
		);
		return null;
	}
}

export async function persistirValorTotalIbsCbsProduto(
	produto: Produto,
): Promise<Produto> {
	try {
		const valor = await calcularValorTotalIbsCbsProduto(produto);
		if ((produto.valortotalibscbs ?? null) === valor) {
			return produto;
		}
		const atualizado = await atualizarProduto(produto.id, {
			valortotalibscbs: valor,
		});
		return atualizado ?? { ...produto, valortotalibscbs: valor };
	} catch (erro) {
		console.error(
			"Falha ao gravar valor total com IBS/CBS do produto:",
			produto.id,
			erro,
		);
		return produto;
	}
}

export async function persistirValorTotalIbsCbsPorId(
	idproduto: string,
): Promise<Produto | null> {
	const produto = await buscarProdutoPorId(idproduto);
	if (!produto) return null;
	return persistirValorTotalIbsCbsProduto(produto);
}

export async function persistirValorTotalIbsCbsProdutos(
	produtos: Produto[],
): Promise<void> {
	for (const produto of produtos) {
		await persistirValorTotalIbsCbsProduto(produto);
	}
}

export async function persistirValorTotalIbsCbsPorIds(
	ids: string[],
): Promise<void> {
	for (const id of ids) {
		await persistirValorTotalIbsCbsPorId(id);
	}
}

export async function backfillValorTotalIbsCbsProdutos(): Promise<{
	processados: number;
	atualizados: number;
}> {
	const produtos = await listarProdutosParaBackfillValorTotalIbsCbs();
	let atualizados = 0;
	for (const produto of produtos) {
		const depois = await persistirValorTotalIbsCbsProduto(produto);
		if ((depois.valortotalibscbs ?? null) !== (produto.valortotalibscbs ?? null)) {
			atualizados += 1;
		}
	}
	return { processados: produtos.length, atualizados };
}
