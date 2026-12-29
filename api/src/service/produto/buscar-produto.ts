import type { HttpResponse } from "@/model/http-model.js";
import type { Produto } from "@/model/produto-model.js";
import { buscarCestPorId } from "@/repositories/cest-repositories.js";
import { somarQuantidadeProvisionadaPorProduto } from "@/repositories/dav-item-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import { buscarSaldoEstoquePorCodigoProduto } from "@/repositories/saldo-estoque-repositories.js";
import { httpNaoEncontrado, httpOk, httpProibido } from "@/util/http-util.js";
import { resolverCodigoCestProduto } from "@/util/resolver-cest-produto.js";

export type ProdutoComEstoque = Produto & {
	estoque: number | null;
	quantidadeProvisionada?: number;
	saldoPrevisto?: number;
	cestCodigo?: string | null;
};

type BuscarProdutoParametros = {
	produtoId: string;
	idusuario: string;
};

export async function buscarProdutoService({
	produtoId,
	idusuario,
}: BuscarProdutoParametros): Promise<HttpResponse<ProdutoComEstoque | null>> {
	const registro = await buscarProdutoPorId(produtoId);

	if (!registro) {
		return httpNaoEncontrado();
	}

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		registro.idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	let estoque: number | null = null;

	if (registro.codigo != null) {
		const saldo = await buscarSaldoEstoquePorCodigoProduto(
			registro.idempresa,
			String(registro.codigo),
		);

		if (saldo?.quantidade != null) {
			const quantidade = Number.parseFloat(saldo.quantidade);
			estoque = Number.isNaN(quantidade) ? null : quantidade;
		}
	}

	const quantidadeProvisionada = await somarQuantidadeProvisionadaPorProduto({
		idempresa: registro.idempresa,
		idproduto: registro.id,
	});
	const saldoPrevisto =
		Math.round(((estoque ?? 0) - quantidadeProvisionada) * 10000) / 10000;

	// Preferir idcest (cadastro atual); campo integer `cest` é legado e costuma ser 0.
	const cestCadastro = registro.idcest
		? await buscarCestPorId(registro.idcest)
		: null;
	const cestCodigo = resolverCodigoCestProduto(
		cestCadastro?.codigo,
		registro.cest,
	);

	return httpOk<ProdutoComEstoque>({
		...registro,
		estoque,
		quantidadeProvisionada,
		saldoPrevisto,
		cestCodigo,
	});
}
