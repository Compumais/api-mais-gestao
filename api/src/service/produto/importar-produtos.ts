import { v4 as uuidv4 } from "uuid";
import type { HttpResponse } from "@/model/http-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { persistirImportacaoProdutosComHistorico } from "@/repositories/produto-historico-repositories.js";
import { buscarProdutosPorIds } from "@/repositories/produtos-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import { verificarBloqueioTributarioProduto } from "@/service/ctributaria/validar-bloqueio-tributario.js";
import {
	aplicarAliquotasEfetivasReformaImportacao,
	montarDadosProdutoImportacao,
	resolverProdutosImportacao,
} from "@/service/produto/resolver-importacao-produtos.js";
import { sincronizarSaldoEstoqueProduto } from "@/service/produto/sincronizar-saldo-estoque-produto.js";
import { persistirValorTotalIbsCbsProdutos } from "@/service/produto/valor-total-ibs-cbs-produto.js";
import { httpConflito, httpOk, httpProibido } from "@/util/http-util.js";
import {
	type FormatoArquivoImportacao,
	validarArquivoImportacaoProdutos,
	validarExtensaoArquivoProdutos,
} from "@/util/produtos-importacao.js";

type ImportarProdutosParametros = {
	idempresa: string;
	idusuario: string;
	formato: FormatoArquivoImportacao;
	conteudo: string;
	nomeArquivo?: string | undefined;
	ip?: string | undefined;
};

export type ImportarProdutosResposta = {
	totalImportados: number;
	totalCriados: number;
	totalAtualizados: number;
};

export async function importarProdutosService({
	idempresa,
	idusuario,
	formato,
	conteudo,
	nomeArquivo,
	ip,
}: ImportarProdutosParametros): Promise<
	HttpResponse<ImportarProdutosResposta>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const erroExtensao = validarExtensaoArquivoProdutos(formato, nomeArquivo);
	if (erroExtensao) {
		return {
			success: false,
			status: 400,
			error: erroExtensao,
			code: "PRODUTOS_IMPORTACAO_EXTENSAO_INVALIDA",
		};
	}

	const validacao = await validarArquivoImportacaoProdutos(formato, conteudo);

	if (validacao.errosGerais.length > 0) {
		return {
			success: false,
			status: 400,
			error: validacao.errosGerais.join(" "),
			code: "PRODUTOS_IMPORTACAO_ARQUIVO_INVALIDO",
		};
	}

	const resolvidos = await resolverProdutosImportacao({
		idempresa,
		validacao,
	});

	const totalErros = resolvidos.reduce(
		(total, produto) => total + produto.erros.length,
		0,
	);

	if (totalErros > 0) {
		return {
			success: false,
			status: 400,
			error: `O arquivo possui ${totalErros} erro(s) de validação. Corrija o arquivo e tente novamente.`,
			code: "PRODUTOS_IMPORTACAO_ERROS_VALIDACAO",
		};
	}

	const criar = resolvidos
		.filter((produto) => produto.acao === "criar")
		.map((produto) =>
			aplicarAliquotasEfetivasReformaImportacao(
				montarDadosProdutoImportacao(idempresa, produto),
			),
		);

	const atualizar = resolvidos
		.filter((produto) => produto.acao === "atualizar" && produto.idExistente)
		.map((produto) => {
			const { id: _id, ...dados } = montarDadosProdutoImportacao(
				idempresa,
				produto,
			);
			return {
				id: produto.idExistente as string,
				dados,
			};
		});

	if (atualizar.length > 0) {
		const existentes = await buscarProdutosPorIds(
			atualizar.map((item) => item.id),
		);
		const mapaExistentes = new Map(existentes.map((p) => [p.id, p]));
		const camposBloqueadosSet = new Set<string>();
		const produtosBloqueados: string[] = [];

		for (const item of atualizar) {
			const existente = mapaExistentes.get(item.id);
			if (!existente) continue;
			item.dados = aplicarAliquotasEfetivasReformaImportacao(
				item.dados,
				existente,
			);
			const bloqueados = verificarBloqueioTributarioProduto(
				existente,
				item.dados,
			);
			if (bloqueados.length > 0) {
				produtosBloqueados.push(existente.id);
				for (const campo of bloqueados) {
					camposBloqueadosSet.add(campo);
				}
			}
		}

		if (produtosBloqueados.length > 0) {
			return httpConflito(
				"A importação tenta alterar campos tributários de produtos bloqueados pela CTributária",
				{
					code: "PRODUTO_TRIBUTACAO_BLOQUEADA_CTRIBUTARIA",
					detalhes: {
						camposBloqueados: Array.from(camposBloqueadosSet),
						produtosBloqueados,
					},
				},
			);
		}
	}

	const persistido = await persistirImportacaoProdutosComHistorico(
		{ criar, atualizar },
		{ idusuario, ip },
	);

	const porId = new Map(
		resolvidos
			.filter((produto) => produto.idExistente)
			.map((produto) => [produto.idExistente as string, produto]),
	);

	for (const produto of persistido.criados) {
		const origem = resolvidos.find(
			(item) => item.codigoFinal === produto.codigo && item.acao === "criar",
		);
		if (origem?.estoque != null) {
			await sincronizarSaldoEstoqueProduto({
				idempresa,
				produto,
				quantidade: origem.estoque,
			});
		}
	}

	for (const produto of persistido.atualizados) {
		const origem = porId.get(produto.id);
		if (origem?.estoque != null) {
			await sincronizarSaldoEstoqueProduto({
				idempresa,
				produto,
				quantidade: origem.estoque,
			});
		}
	}

	await persistirValorTotalIbsCbsProdutos([
		...persistido.criados,
		...persistido.atualizados,
	]);

	await criarAuditoriaService({
		id: uuidv4(),
		acao: "importar_produtos",
		idusuario,
		recurso: "produto",
		idrecurso: idempresa,
		idempresa,
		criadoem: new Date().toISOString(),
		metadados: {
			totalCriados: persistido.criados.length,
			totalAtualizados: persistido.atualizados.length,
			nomeArquivo: nomeArquivo ?? null,
		},
	});

	return httpOk({
		totalImportados: persistido.criados.length + persistido.atualizados.length,
		totalCriados: persistido.criados.length,
		totalAtualizados: persistido.atualizados.length,
	});
}
