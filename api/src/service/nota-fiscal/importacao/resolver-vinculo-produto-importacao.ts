import type { Produto } from "@/model/produto-model.js";
import { buscarProdutoFornecedorPorCodigo } from "@/repositories/produto-fornecedor-repositories.js";
import {
	buscarProdutoPorId,
	listarProdutosPorCodigo,
	listarProdutosPorEan,
	listarProdutosPorSimilaridadeNome,
} from "@/repositories/produtos-repositories.js";
import {
	candidatosEanEquivalentes,
	extrairTermosBuscaProduto,
	vinculoAutomaticoIncoerente,
} from "@/service/nota-fiscal/importacao/coerencia-vinculo-produto-importacao.js";
import {
	inteiroValidoParaPostgres,
	normalizarCodigoBarras,
} from "@/util/texto-util.js";

export type MotivoVinculoImportacao =
	| "vinculo-fornecedor"
	| "ean"
	| "codigo"
	| "descricao"
	| "ambiguo";

export type ConfiancaVinculoImportacao = "alta" | "baixa";

export type ProdutoResumoVinculoImportacao = {
	id: string;
	nome: string;
	codigo?: number | undefined;
};

export type ResultadoVinculoProdutoImportacao = {
	produto?: Produto | undefined;
	motivoVinculo?: MotivoVinculoImportacao | undefined;
	motivoTexto?: string | undefined;
	confiancaVinculo?: ConfiancaVinculoImportacao | undefined;
	produtoSugerido?: ProdutoResumoVinculoImportacao | undefined;
};

function resumoProduto(produto: Produto): ProdutoResumoVinculoImportacao {
	return {
		id: produto.id,
		nome: produto.nome ?? produto.descricao ?? "",
		codigo: produto.codigo ?? undefined,
	};
}

function codigoNumerico(valor?: string | number | null): number | undefined {
	if (valor === undefined || valor === null || valor === "") {
		return undefined;
	}

	if (typeof valor === "number") {
		return inteiroValidoParaPostgres(valor);
	}

	if (!/^\d+$/.test(valor.trim())) {
		return undefined;
	}

	return inteiroValidoParaPostgres(Number(valor.trim()));
}

function nomeProduto(produto: Produto): string {
	return produto.nome ?? produto.descricao ?? "";
}

function sugerir(
	produto: Produto,
	motivoVinculo: MotivoVinculoImportacao,
	motivoTexto: string,
): ResultadoVinculoProdutoImportacao {
	return {
		motivoVinculo,
		motivoTexto,
		confiancaVinculo: "baixa",
		produtoSugerido: resumoProduto(produto),
	};
}

function autoVincular(
	produto: Produto,
	motivoVinculo: MotivoVinculoImportacao,
	motivoTexto: string,
): ResultadoVinculoProdutoImportacao {
	return {
		produto,
		motivoVinculo,
		motivoTexto,
		confiancaVinculo: "alta",
	};
}

function coerenteComItem(
	produto: Produto,
	{
		ean,
		descricao,
		ncm,
	}: {
		ean?: string | undefined;
		descricao?: string | undefined;
		ncm?: string | undefined;
	},
): boolean {
	return !vinculoAutomaticoIncoerente({
		nomeXml: descricao,
		nomeProduto: nomeProduto(produto),
		eanXml: ean,
		eanProduto: produto.ean,
		ncmXml: ncm,
		ncmProduto: produto.ncm,
	});
}

export async function resolverVinculoProdutoImportacao({
	idempresa,
	idfornecedor,
	codigoFornecedor,
	ean,
	descricao,
	ncm,
	unidade,
	sugestoesHabilitadas = true,
}: {
	idempresa: string;
	idfornecedor?: string | undefined;
	codigoFornecedor?: string | undefined;
	ean?: string | undefined;
	descricao?: string | undefined;
	ncm?: string | undefined;
	unidade?: string | undefined;
	sugestoesHabilitadas?: boolean | undefined;
}): Promise<ResultadoVinculoProdutoImportacao> {
	const codigoFornecedorNormalizado = codigoFornecedor?.trim();

	if (idfornecedor && codigoFornecedorNormalizado) {
		const vinculo = await buscarProdutoFornecedorPorCodigo(
			idempresa,
			idfornecedor,
			codigoFornecedorNormalizado,
		);

		if (vinculo?.idproduto) {
			const produtoVinculado = await buscarProdutoPorId(vinculo.idproduto);
			if (produtoVinculado && produtoVinculado.idempresa === idempresa) {
				if (
					coerenteComItem(produtoVinculado, { ean, descricao, ncm })
				) {
					return autoVincular(
						produtoVinculado,
						"vinculo-fornecedor",
						"Vinculado pelo de-para já salvo deste fornecedor. Confiança alta.",
					);
				}

				if (!sugestoesHabilitadas) {
					return {};
				}

				return sugerir(
					produtoVinculado,
					"vinculo-fornecedor",
					"Há de-para salvo deste fornecedor, mas nome, EAN ou NCM não conferem. Confirme antes de vincular.",
				);
			}
		}
	}

	const eanNormalizado = normalizarCodigoBarras(ean);
	if (eanNormalizado) {
		const produtosEan = await listarProdutosPorEan(
			idempresa,
			candidatosEanEquivalentes(eanNormalizado),
		);
		if (produtosEan.length === 1 && produtosEan[0]) {
			if (coerenteComItem(produtosEan[0], { ean, descricao, ncm })) {
				return autoVincular(
					produtosEan[0],
					"ean",
					"Vinculado pelo EAN/DUN equivalente da nota. Confiança alta.",
				);
			}

			if (!sugestoesHabilitadas) {
				return {};
			}

			return sugerir(
				produtosEan[0],
				"ean",
				"EAN equivalente encontrado, mas o nome ou o NCM não conferem. Confirme antes de vincular.",
			);
		}

		if (produtosEan.length > 1 && produtosEan[0]) {
			if (!sugestoesHabilitadas) {
				return {};
			}

			return sugerir(
				produtosEan[0],
				"ambiguo",
				"Há mais de um produto com este EAN. Confirme o produto correto.",
			);
		}
	}

	if (!sugestoesHabilitadas) {
		return {};
	}

	const codigo = codigoNumerico(codigoFornecedorNormalizado);
	if (codigo !== undefined) {
		const produtosCodigo = await listarProdutosPorCodigo(idempresa, codigo);
		if (produtosCodigo.length === 1 && produtosCodigo[0]) {
			return sugerir(
				produtosCodigo[0],
				"codigo",
				"Código interno igual ao cProd do fornecedor. Isso sozinho não vincula. Confirme se o produto é o mesmo.",
			);
		}

		if (produtosCodigo.length > 1 && produtosCodigo[0]) {
			return sugerir(
				produtosCodigo[0],
				"ambiguo",
				"Há mais de um produto com este código. Confirme o produto correto.",
			);
		}
	}

	const descricaoNormalizada = descricao?.trim() ?? "";
	if (
		descricaoNormalizada.length >= 5 ||
		extrairTermosBuscaProduto(descricaoNormalizada).length > 0
	) {
		const parecidos = await listarProdutosPorSimilaridadeNome(
			idempresa,
			descricaoNormalizada,
			{ ncm, unidade },
		);

		if (parecidos.length === 1 && parecidos[0]) {
			return sugerir(
				parecidos[0],
				"descricao",
				"Nome parecido encontrado, considerando NCM e unidade quando existirem. Confirme antes de vincular.",
			);
		}

		if (parecidos.length > 1 && parecidos[0]) {
			return sugerir(
				parecidos[0],
				"ambiguo",
				"Há mais de um produto com nome parecido. Escolha o correto.",
			);
		}
	}

	return {};
}
