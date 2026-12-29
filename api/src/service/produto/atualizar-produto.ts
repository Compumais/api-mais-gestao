import { v4 as uuidv4 } from "uuid";
import type { HttpResponse } from "@/model/http-model.js";
import type { NovoProduto, Produto } from "@/model/produto-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	atualizarProdutoComHistorico,
	resumirDadosHistorico,
} from "@/repositories/produto-historico-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import { sincronizarVinculoNaAtualizacao } from "@/service/banco-imagem/gerenciar-banco-imagem.js";
import { empresaExigePrecoVendaProduto } from "@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js";
import { precoVendaProdutoInformado } from "@/service/configuracao-nota-entrada/mapear-configuracao-nota-entrada.js";
import { verificarBloqueioTributarioProduto } from "@/service/ctributaria/validar-bloqueio-tributario.js";
import { validarProdutoNaCalculadoraRtc } from "@/service/fiscal/validar-produto-calculadora-rtc.js";
import {
	aplicarHerancaVariacao,
	payloadAlteraTributacao,
	propagarTributacaoDoPai,
} from "@/service/produto/aplicar-heranca-variacao.js";
import {
	payloadAlteraPrecoOuTributacaoIbsCbs,
	persistirValorTotalIbsCbsProduto,
} from "@/service/produto/valor-total-ibs-cbs-produto.js";
import { comCodigoUnidadeGravado } from "@/service/produto/preencher-sigla-unidade.js";
import { validarUnidadeMedidaParaEmpresa } from "@/service/unidade-medida/validar-unidade-medida-empresa.js";
import { httpBadRequest, httpConflito, httpNaoEncontrado, httpOk, httpProibido } from "@/util/http-util.js";
import { validarNcmCatalogoVigente } from "@/util/validar-ncm-catalogo.js";

type AtualizarProdutoParametros = {
	produtoId: string;
	idusuario: string;
	dados: Partial<NovoProduto>;
	ip?: string | undefined;
};

export async function atualizarProdutoService({
	produtoId,
	idusuario,
	dados,
	ip,
}: AtualizarProdutoParametros): Promise<HttpResponse<Produto | null>> {
	const registroExistente = await buscarProdutoPorId(produtoId);

	if (!registroExistente) {
		return httpNaoEncontrado();
	}

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		registroExistente.idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	if (Object.hasOwn(dados, "preco")) {
		const exigePrecoVenda = await empresaExigePrecoVendaProduto(
			registroExistente.idempresa,
		);
		if (exigePrecoVenda && !precoVendaProdutoInformado(dados.preco)) {
			return httpBadRequest("Preço é obrigatório", {
				code: "VALIDATION_ERROR",
			});
		}
	}

	let dadosAtualizacao: Partial<NovoProduto> = { ...dados };
	delete dadosAtualizacao.idprodutopai;

	if (registroExistente.idprodutopai) {
		const pai = await buscarProdutoPorId(registroExistente.idprodutopai);
		if (!pai || pai.idempresa !== registroExistente.idempresa) {
			return httpBadRequest("Produto pai da variação não encontrado");
		}
		if (pai.idprodutopai) {
			return httpBadRequest("Uma variação não pode ter variações");
		}
		dadosAtualizacao = aplicarHerancaVariacao(
			dadosAtualizacao,
			pai,
			"atualizar",
		);
		delete dadosAtualizacao.idprodutopai;
	}

	if (dadosAtualizacao.idunidademedida) {
		const unidadeValida = await validarUnidadeMedidaParaEmpresa(
			dadosAtualizacao.idunidademedida,
			registroExistente.idempresa,
		);

		if (!unidadeValida) {
			return httpProibido();
		}

		dadosAtualizacao = await comCodigoUnidadeGravado(dadosAtualizacao);
	}

	if (dadosAtualizacao.nome && !dadosAtualizacao.descricao) {
		dadosAtualizacao.descricao = dadosAtualizacao.nome;
	}

	if (
		dadosAtualizacao.ncm !== undefined &&
		(dadosAtualizacao.ncm ?? "") !== (registroExistente.ncm ?? "")
	) {
		const pendenciaNcm = await validarNcmCatalogoVigente(
			registroExistente.idempresa,
			dadosAtualizacao.ncm,
		);
		if (pendenciaNcm) {
			return httpBadRequest(pendenciaNcm);
		}
	}

	if (
		dadosAtualizacao.ncm !== undefined ||
		dadosAtualizacao.cstibs !== undefined ||
		dadosAtualizacao.classtributariaibs !== undefined
	) {
		const pendenciaRtc = await validarProdutoNaCalculadoraRtc({
			idempresa: registroExistente.idempresa,
			ncm: dadosAtualizacao.ncm ?? registroExistente.ncm,
			cstibs: dadosAtualizacao.cstibs ?? registroExistente.cstibs,
			classtributariaibs:
				dadosAtualizacao.classtributariaibs ?? registroExistente.classtributariaibs,
		});
		if (pendenciaRtc) {
			return httpBadRequest(pendenciaRtc);
		}
	}

	if (Object.hasOwn(dadosAtualizacao, "ean")) {
		const vinculo = await sincronizarVinculoNaAtualizacao({
			produto: registroExistente,
			eanInformado: true,
			eanNovo: dadosAtualizacao.ean ?? null,
		});
		if (vinculo) {
			dadosAtualizacao.idbancoimagem = vinculo.idbancoimagem;
			dadosAtualizacao.caminhoimagem = vinculo.caminhoimagem;
		}
	}

	const camposBloqueados = verificarBloqueioTributarioProduto(
		registroExistente,
		dadosAtualizacao,
	);
	if (camposBloqueados.length > 0) {
		return httpConflito(
			"Não é possível alterar campos tributários de um produto bloqueado pela CTributária",
			{
				code: "PRODUTO_TRIBUTACAO_BLOQUEADA_CTRIBUTARIA",
				detalhes: { camposBloqueados },
			},
		);
	}

	const estaReativando =
		registroExistente.inativo === 1 && dadosAtualizacao.inativo === 0;
	const continuaAtivo =
		(dadosAtualizacao.inativo ?? registroExistente.inativo ?? 0) === 0;
	if (!registroExistente.idprodutopai && (estaReativando || continuaAtivo)) {
		if (
			estaReativando ||
			dadosAtualizacao.nome !== undefined ||
			dadosAtualizacao.descricao !== undefined ||
			dadosAtualizacao.ean !== undefined ||
			dadosAtualizacao.ncm !== undefined ||
			dadosAtualizacao.idcest !== undefined
		) {
			dadosAtualizacao.ctributariapendenteenvio = true;
		}
	}

	const registroAtualizado = await atualizarProdutoComHistorico(
		produtoId,
		dadosAtualizacao,
		{ idusuario, ip },
	);

	if (!registroAtualizado) {
		return httpNaoEncontrado();
	}

	const auditoriaId = uuidv4();

	try {
		const auditoria = await criarAuditoriaService({
			id: auditoriaId,
			acao: "atualizar_produto",
			idusuario,
			recurso: "produto",
			idrecurso: produtoId,
			idempresa: registroExistente.idempresa,
			criadoem: new Date().toISOString(),
			metadados: {
				camposAlterados: Object.keys(dados),
				valores: resumirDadosHistorico(
					dados as unknown as Record<string, unknown>,
				),
			},
		});
		if (!auditoria?.success) {
			console.error(
				"Auditoria de atualização de produto não confirmada; alteração mantida:",
				produtoId,
			);
		}
	} catch (erroAuditoria) {
		console.error("Falha ao auditar atualização de produto:", erroAuditoria);
	}

	if (
		!registroExistente.idprodutopai &&
		payloadAlteraTributacao(dados) &&
		registroAtualizado
	) {
		await propagarTributacaoDoPai(registroAtualizado, dados);
	}

	const registroComTotal = payloadAlteraPrecoOuTributacaoIbsCbs(
		dadosAtualizacao,
	)
		? await persistirValorTotalIbsCbsProduto(registroAtualizado)
		: registroAtualizado;

	return httpOk<Produto>(registroComTotal);
}
