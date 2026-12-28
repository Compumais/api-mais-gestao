import { randomUUID } from "node:crypto";
import {
	buscarClassificacaoPorCodigoCtributaria,
	buscarClassificacaoPorEanCtributaria,
	buscarProdutoPorCodigoCtributaria,
	buscarProdutoPorEanCtributaria,
	criarCredenciaisCtributariaDeConfiguracao,
} from "@/lib/ctributaria-client.js";
import type { CtributariaConfiguracao } from "@/model/ctributaria-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarTokenCtributariaConfiguracao,
	buscarCtributariaConfiguracaoPorEmpresa,
	buscarProdutosPaiPorCodigos,
	upsertCtributariaClassificacaoMercadologica,
} from "@/repositories/ctributaria-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { atualizarProdutoComHistorico } from "@/repositories/produto-historico-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import {
	calcularDiffTributarioCtributaria,
	criarSnapshotTributarioProduto,
	normalizarItemRetornoCtributaria,
} from "@/util/ctributaria-mapeamento.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";

function criarCredenciaisComPersistenciaToken(
	config: CtributariaConfiguracao,
) {
	return criarCredenciaisCtributariaDeConfiguracao(config, {
		salvarTokenPersistido: async ({ tokenJwtCriptografado, expiraEm }) => {
			if (tokenJwtCriptografado) {
				await atualizarTokenCtributariaConfiguracao(config.idempresa, {
					tokenjwtcriptografado: tokenJwtCriptografado,
					tokenexpiraem: expiraEm,
				});
			}
		},
	});
}

export async function consultarProdutoCtributariaService(
	idempresa: string,
	idusuario: string,
	params: {
		idproduto?: string | undefined;
		codigo?: string | undefined;
		ean?: string | undefined;
	},
): Promise<HttpResponse<Record<string, unknown>>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpBadRequest(
			"Configuração CTributária não encontrada para esta empresa",
		);
	}

	let produtoLocal = null;
	let codigoConsulta = params.codigo?.trim();
	let eanConsulta = params.ean?.trim();

	if (params.idproduto) {
		const encontrado = await buscarProdutoPorId(params.idproduto);
		if (!encontrado || encontrado.idempresa !== idempresa) {
			return httpNaoEncontrado("Produto não encontrado");
		}
		produtoLocal = encontrado;
		if (!codigoConsulta && encontrado.codigo) {
			codigoConsulta = String(encontrado.codigo);
		}
		if (!eanConsulta && encontrado.ean) {
			eanConsulta = encontrado.ean;
		}
	}

	if (!codigoConsulta && !eanConsulta) {
		return httpBadRequest("Informe idproduto, codigo ou ean para consulta");
	}

	const credenciais = criarCredenciaisComPersistenciaToken(config);
	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(idempresa);
	const contextoFiscal = { crt: empresaFiscal?.crt ?? null };

	try {
		const respostaApi = codigoConsulta
			? await buscarProdutoPorCodigoCtributaria(credenciais, codigoConsulta)
			: await buscarProdutoPorEanCtributaria(credenciais, eanConsulta!);

		if (!respostaApi) {
			return httpNaoEncontrado("Produto não encontrado na API CTributária");
		}

		const normalizado = normalizarItemRetornoCtributaria(
			respostaApi as Record<string, unknown>,
			contextoFiscal,
		);

		if (!produtoLocal && normalizado.codProd) {
			const lista = await buscarProdutosPaiPorCodigos(idempresa, [
				normalizado.codProd,
			]);
			produtoLocal = lista[0] ?? null;
		}

		const snapshotAtual = produtoLocal
			? criarSnapshotTributarioProduto(produtoLocal, contextoFiscal)
			: null;
		const diff = snapshotAtual
			? calcularDiffTributarioCtributaria(snapshotAtual, normalizado.snapshot)
			: null;

		return httpOk({
			produtoLocal: produtoLocal
				? {
						id: produtoLocal.id,
						codigo: produtoLocal.codigo,
						nome: produtoLocal.nome,
						ean: produtoLocal.ean,
					}
				: null,
			snapshotAtual,
			snapshotSugerido: normalizado.snapshot,
			diff,
			payloadApi: respostaApi,
		});
	} catch (error) {
		const msg =
			error instanceof Error
				? error.message
				: "Erro ao consultar produto na CTributária";
		return httpBadRequest(msg, { code: "CTRIBUTARIA_CONSULTA_ERROR" });
	}
}

export async function consultarClassificacaoMercadologicaCtributariaService(
	idempresa: string,
	idusuario: string,
	params: {
		idproduto?: string | undefined;
		codigo?: string | undefined;
		ean?: string | undefined;
		salvar?: boolean | undefined;
	},
	ip?: string,
): Promise<HttpResponse<Record<string, unknown>>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpBadRequest(
			"Configuração CTributária não encontrada para esta empresa",
		);
	}

	let codigoConsulta = params.codigo?.trim();
	let eanConsulta = params.ean?.trim();

	if (params.idproduto) {
		const encontrado = await buscarProdutoPorId(params.idproduto);
		if (!encontrado || encontrado.idempresa !== idempresa) {
			return httpNaoEncontrado("Produto não encontrado");
		}
		if (!codigoConsulta && encontrado.codigo) {
			codigoConsulta = String(encontrado.codigo);
		}
		if (!eanConsulta && encontrado.ean) {
			eanConsulta = encontrado.ean;
		}
	}

	if (!codigoConsulta && !eanConsulta) {
		return httpBadRequest(
			"Informe idproduto, codigo ou ean para consultar classificação mercadológica",
		);
	}

	const credenciais = criarCredenciaisComPersistenciaToken(config);

	try {
		const resposta = codigoConsulta
			? await buscarClassificacaoPorCodigoCtributaria(
					credenciais,
					codigoConsulta,
				)
			: await buscarClassificacaoPorEanCtributaria(credenciais, eanConsulta!);

		if (!resposta) {
			return httpNaoEncontrado(
				"Classificação mercadológica não encontrada na API CTributária",
			);
		}

		const bruta = resposta as Record<string, unknown>;
		let classificacaoSalva = null;

		if (params.salvar && params.idproduto) {
			const agoraIso = new Date().toISOString();
			classificacaoSalva = await upsertCtributariaClassificacaoMercadologica({
				id: randomUUID(),
				idempresa,
				codigosecao: String(bruta.codigosecao ?? bruta.codigoSecao ?? ""),
				descricaosecao: String(
					bruta.descricaosecao ?? bruta.descricaoSecao ?? "",
				),
				codigogrupo: String(bruta.codigogrupo ?? bruta.codigoGrupo ?? ""),
				descricaogrupo: String(
					bruta.descricaogrupo ?? bruta.descricaoGrupo ?? "",
				),
				codigosubgrupo: String(
					bruta.codigosubgrupo ?? bruta.codigoSubgrupo ?? "",
				),
				descricaosubgrupo: String(
					bruta.descricaosubgrupo ?? bruta.descricaoSubgrupo ?? "",
				),
				codigofamilia: String(
					bruta.codigofamilia ?? bruta.codigoFamilia ?? "",
				),
				descricaofamilia: String(
					bruta.descricaofamilia ?? bruta.descricaoFamilia ?? "",
				),
				criadoem: agoraIso,
				atualizadoem: agoraIso,
			});

			if (classificacaoSalva) {
				await atualizarProdutoComHistorico(
					params.idproduto,
					{
						idclassificacaomercadologica: classificacaoSalva.id,
					},
					{ idusuario, ip },
				);
			}
		}

		return httpOk({
			classificacao: resposta,
			classificacaoSalva,
		});
	} catch (error) {
		const msg =
			error instanceof Error
				? error.message
				: "Erro ao consultar classificação mercadológica na CTributária";
		return httpBadRequest(msg, { code: "CTRIBUTARIA_CLASSIFICACAO_ERROR" });
	}
}
