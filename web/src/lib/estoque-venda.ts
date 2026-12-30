/**
 * Baixa de estoque via API centralizada (operacional + fiscal conforme regra NFC-e).
 */

import { toast } from "sonner";
import {
	avaliarResultadoBaixaEstoque,
	BaixaEstoqueVendaError,
	obterMotivoFalhaNfceResultado,
} from "@/lib/avaliar-resultado-baixa-estoque";
import {
	estoqueGestaoService,
	type ResultadoBaixaEstoqueVenda,
} from "@/services/estoque-gestao.service";
import { abrirDanfeNfe } from "@/services/nfe-emissao.service";

interface ItemBaixa {
	idproduto: string;
	nomeproduto: string;
	quantidade: string;
	precounitario: string;
	codigo?: number | null;
}

interface BaixaEstoqueParams {
	idempresa: string;
	idvenda: string;
	itens: ItemBaixa[];
	pagamentos?: {
		valordinheiro?: string | null;
		valorcartao?: string | null;
		valorcartaocredito?: string | null;
		valorcartaodebito?: string | null;
		valorpix?: string | null;
		valorprepago?: string | null;
		valortroco?: string | null;
		valortotal?: string | null;
	};
}

function notificarAvisos(resultado: ResultadoBaixaEstoqueVenda) {
	const avaliacao = avaliarResultadoBaixaEstoque(resultado);

	for (const aviso of avaliacao.falhasEstoque) {
		toast.error(aviso);
	}

	if (avaliacao.falhaNfce) {
		const documento =
			resultado.modelo === "55" || resultado.emissaoNfe ? "NF-e 55" : "NFC-e";
		toast.error(
			`Falha na ${documento}: ${obterMotivoFalhaNfceResultado(resultado)}`,
		);
	}

	for (const aviso of avaliacao.outrosAvisos) {
		toast.warning(aviso);
	}
}

export async function baixarEstoqueVenda({
	idempresa,
	idvenda,
	itens,
	pagamentos = {},
}: BaixaEstoqueParams): Promise<ResultadoBaixaEstoqueVenda> {
	const resultado = await estoqueGestaoService.baixaVenda({
		idempresa,
		idvenda,
		itens: itens.map((item) => ({
			idproduto: item.idproduto,
			quantidade: item.quantidade,
			precounitario: item.precounitario,
			nomeproduto: item.nomeproduto,
		})),
		pagamentos,
	});

	const avaliacao = avaliarResultadoBaixaEstoque(resultado);
	notificarAvisos(resultado);

	if (!avaliacao.sucessoCompleto && avaliacao.mensagemErro) {
		throw new BaixaEstoqueVendaError(avaliacao.mensagemErro);
	}

	if (
		resultado.modelo === "55" &&
		resultado.emissaoNfe?.emitida &&
		resultado.idnotafiscal
	) {
		try {
			await abrirDanfeNfe(resultado.idnotafiscal);
		} catch (erro) {
			toast.warning(
				erro instanceof Error
					? erro.message
					: "NF-e 55 autorizada, mas o DANFE não pôde ser aberto.",
			);
		}
	}

	return resultado;
}

export function produtoBloqueadoPorEstoque(
	codigo: number | null | undefined,
	saldoPorCodigo: Record<string, number> | undefined,
	vendaSemEstoque: boolean,
): boolean {
	if (vendaSemEstoque) return false;
	if (codigo == null || !saldoPorCodigo) return false;
	const chave = String(codigo);
	if (!(chave in saldoPorCodigo)) return false;
	return saldoPorCodigo[chave] <= 0;
}
