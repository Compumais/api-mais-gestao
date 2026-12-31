import { listarMovimentosEstoquePorIdOriginal } from "@/repositories/movimento-estoque-repositories.js";
import { empresaPermiteVendaSemEstoque } from "@/service/configuracao-pdv/venda-sem-estoque.js";
import { garantirProducaoNaVendaService } from "@/service/producao/garantir-producao-na-venda.js";
import {
	TIPO_DOCUMENTO_ESTOQUE,
	TIPO_ESTOQUE,
	tipoEstoqueAfetouFiscal,
} from "@/util/tipo-estoque.js";
import { agruparItensBaixaPorProduto } from "./agrupar-itens-baixa-venda.js";
import type { ItemBaixaEstoqueVenda } from "./baixa-estoque-venda.js";
import { registrarMovimentoEstoque } from "./registrar-movimento-estoque.js";

/**
 * Complementa a baixa fiscal após NFC-e autorizada.
 * A venda PDV já baixou só o operacional; o fiscal só cai com documento efetivo.
 */
export async function complementarBaixaFiscalVendaPdv(params: {
	idempresa: string;
	idvenda: string;
	itens: ItemBaixaEstoqueVenda[];
	idusuario?: string;
	vendaSemEstoque?: boolean;
}): Promise<{ movimentosRegistrados: number; avisos: string[] }> {
	const avisos: string[] = [];
	let movimentosRegistrados = 0;
	const vendaSemEstoque =
		params.vendaSemEstoque ??
		(await empresaPermiteVendaSemEstoque(params.idempresa));

	const movimentos = await listarMovimentosEstoquePorIdOriginal(params.idvenda);
	const itensComFiscal = new Set(
		movimentos
			.filter(
				(movimento) =>
					(movimento.cancelado ?? 0) === 0 &&
					movimento.iditemoriginal &&
					tipoEstoqueAfetouFiscal(movimento.tipoestoque),
			)
			.map((movimento) => movimento.iditemoriginal as string),
	);

	const itensAgrupados = agruparItensBaixaPorProduto(params.itens);
	for (const item of itensAgrupados) {
		const qty = item.quantidade;
		if (qty <= 0) continue;
		if (itensComFiscal.has(item.idproduto)) {
			movimentosRegistrados++;
			continue;
		}

		const valorTotal = item.valorTotal.toFixed(2);

		try {
			if (params.idusuario) {
				const producao = await garantirProducaoNaVendaService({
					idempresa: params.idempresa,
					idproduto: item.idproduto,
					quantidade: qty.toFixed(6),
					idoriginal: params.idvenda,
					tipoestoque: TIPO_ESTOQUE.FISCAL,
					idusuario: params.idusuario,
					ignorarValidacaoEstoque: vendaSemEstoque,
				});

				if (!producao.success) {
					avisos.push(
						`Produção fiscal na venda falhou (${item.nomeproduto ?? item.idproduto}): ${producao.error ?? "erro"}`,
					);
					continue;
				}
			}

			const movimento = await registrarMovimentoEstoque({
				idempresa: params.idempresa,
				idproduto: item.idproduto,
				quantidade: qty.toFixed(6),
				sentido: "saida",
				tipoestoque: TIPO_ESTOQUE.FISCAL,
				tipodocumento: TIPO_DOCUMENTO_ESTOQUE.PDV,
				idoriginal: params.idvenda,
				iditemoriginal: item.idproduto,
				valortotal: valorTotal,
				observacao: "Baixa fiscal NFC-e",
				permitirSemLote: true,
				permitirSaldoNegativo: vendaSemEstoque,
			});
			if (movimento) movimentosRegistrados++;
		} catch (erro) {
			console.error(
				`[estoque] Falha ao complementar baixa fiscal do produto ${item.nomeproduto ?? item.idproduto}:`,
				erro,
			);
			avisos.push(
				`Falha na baixa fiscal: ${item.nomeproduto ?? item.idproduto}`,
			);
		}
	}

	return { movimentosRegistrados, avisos };
}
