import { v4 as uuidv4 } from "uuid";
import type { HttpResponse } from "@/model/http-model.js";
import type {
	DadosImportacaoItem,
	DadosImportacaoNota,
	RastroTributacaoSaidaImportacao,
} from "@/model/nota-fiscal-importacao-model.js";
import type { NotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NotaFiscal } from "@/model/nota-fiscal-model.js";
import type { NovoProduto } from "@/model/produto-model.js";
import { buscarCfopPorId } from "@/repositories/cfop-repositories.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { garantirLocalEstoqueEmpresa } from "@/repositories/local-estoque-repositories.js";
import {
	buscarNotaFiscalRascunhoPorId,
	excluirNotaFiscal,
	finalizarRascunhoNotaFiscal,
	listarItensPorNotaFiscal,
} from "@/repositories/nota-fiscal-repositories.js";
import { salvarVinculoProdutoFornecedor } from "@/repositories/produto-fornecedor-repositories.js";
import {
	atualizarProduto,
	buscarProdutoPorId,
} from "@/repositories/produtos-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import { empresaExigeLoteNotaEntrada } from "@/service/configuracao-nota-entrada/empresa-exige-lote-nota-entrada.js";
import { empresaExigePrecoVendaProduto } from "@/service/configuracao-nota-entrada/empresa-exige-preco-venda-produto.js";
import { empresaUsaLayoutAlternativoEntrada } from "@/service/configuracao-nota-entrada/empresa-usa-layout-alternativo-entrada.js";
import { precoVendaProdutoInformado } from "@/service/configuracao-nota-entrada/mapear-configuracao-nota-entrada.js";
import { registrarCustosNfService } from "@/service/custo-produto/registrar-custos-nf.js";
import { persistirLotesEntradaItemNf } from "@/service/lote/persistir-lotes-entrada-item-nf.js";
import { arquivarXmlNotaFiscal } from "@/service/nota-fiscal/arquivar-xml-nota-fiscal.js";
import { garantirDestinatarioNfeEntradaDaEmpresa } from "@/service/nota-fiscal/garantir-destinatario-nfe-entrada.js";
import { localizarNotaEntradaConfirmadaDuplicada } from "@/service/nota-fiscal/garantir-nota-entrada-nao-duplicada.js";
import { gerarContasPagarNfService } from "@/service/nota-fiscal/gerar-contas-pagar-nf.js";
import { resolverCfopSaidaDeEntrada } from "@/service/nota-fiscal/importacao/resolver-referencias-importacao.js";
import {
	montarDadosProdutoNfImportacao,
	parseQuantidadeEstoqueImportacao,
	resolverTipoprodutoPorCfopEntrada,
} from "@/service/nota-fiscal/montar-dados-produto-nf-importacao.js";
import { registrarMovimentosEstoqueNf } from "@/service/nota-fiscal/registrar-movimentos-estoque-nf.js";
import { validarEanProdutoNf } from "@/service/nota-fiscal/validar-ean-produto-nf.js";
import { naturezaDesabilitaFinanceiro } from "@/util/cfop-integracao-financeira.js";
import {
	vincularOuCriarFornecedorNf,
	vincularOuCriarTransportadoraNf,
} from "@/service/nota-fiscal/vincular-ou-criar-fornecedor-nf.js";
import {
	criarProdutoParaNf,
	type DadosProdutoNF,
	montarAtualizacaoProdutoNf,
} from "@/service/nota-fiscal/vincular-ou-criar-produto.js";
import { aplicarParametrizacaoTributosProduto } from "@/service/parametrizacao-tributos/aplicar-parametrizacao-tributos-produto.js";
import {
	payloadAlteraPrecoOuTributacaoIbsCbs,
	persistirValorTotalIbsCbsPorId,
} from "@/service/produto/valor-total-ibs-cbs-produto.js";
import {
	calcularCustoContabilItem,
	calcularRateioItensImportacaoNf,
	montarItemCustoNfFromImportacao,
} from "@/util/calcular-rateio-custo-nf.js";
import { calcularTotalItemXmlImportacao } from "@/util/calculo-importacao-nf.js";
import { obterFlagsCreditoItemImportacao } from "@/util/cfop-depara-util.js";
import {
	isInconsistenciaCfopBloqueante,
	mensagemInconsistenciaCfopEntrada,
	validarCoerenciaCfopEntradaItem,
} from "@/util/cfop-entrada-validacao.js";
import { resolverDataEntradaImportacao } from "@/util/data-competencia-nota-fiscal.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import { montarSnapshotImportacaoItem } from "@/util/montar-snapshot-importacao-nf.js";
import { STATUS_NF_CONFIRMADA } from "@/util/nota-fiscal-constants.js";
import {
	normalizarDataRastro,
	obterLotePrincipalItem,
} from "@/util/rastro-importacao-nf.js";
import { obterConfigRegimeImportacaoNf } from "@/util/regime-tributario-empresa.js";
import {
	mesclarSugestaoTributacaoSaidaProduto,
	type SugestaoTributacaoSaidaProduto,
	sugerirTributacaoSaidaProdutoNf,
} from "@/util/sugerir-tributacao-saida-produto-nf.js";
import { numeroOpcionalOuNulo, truncarTexto } from "@/util/texto-util.js";

type FinalizarRascunhoImportacaoNfParametros = {
	idusuario: string;
	idempresa: string;
	idRascunho: string;
	gerarCustos?: boolean | undefined;
	gerarFinanceiro?: boolean | undefined;
};

type FinalizarRascunhoImportacaoNfResposta = {
	notaFiscal: NotaFiscal;
	itens: NotaFiscalItem[];
	avisos: string[];
};

function omitirIndefinidos<T extends Record<string, unknown>>(
	dados: T,
): Partial<T> {
	return Object.fromEntries(
		Object.entries(dados).filter(([, valor]) => valor !== undefined),
	) as Partial<T>;
}

function montarPatchProdutoVinculadoNf(params: {
	dadosProduto: DadosProdutoNF;
	produtoAtual: {
		idcfopsaida?: string | null;
		idcfopsaidanfce?: string | null;
		cfopvendaecf?: number | null;
		situacaotributaria?: string | null;
		situacaotributariasn?: string | null;
		tributacaoespecial?: string | null;
		tributacaosn?: string | null;
		cstpis?: string | null;
		cstcofins?: string | null;
		idtaxauf?: string | null;
		cstipientrada?: string | null;
		cstipisaida?: string | null;
		idenquadramentoipisaida?: string | null;
	};
	sugestaoSaida: SugestaoTributacaoSaidaProduto;
	tipoprodutoResolvido?: string | undefined;
	dataCompra: string;
}): Partial<NovoProduto> {
	const entrada = montarAtualizacaoProdutoNf({
		...params.dadosProduto,
		idcfopsaida: undefined,
		idcfopsaidanfce: undefined,
		cfopvendaecf: undefined,
		situacaotributaria: undefined,
		situacaotributariasn: undefined,
		tributacaoespecial: undefined,
		tributacaosn: undefined,
		cstpis: undefined,
		cstcofins: undefined,
		cstipisaida: undefined,
		tipoproduto: params.tipoprodutoResolvido,
	});

	const {
		idcfopsaida: _idcfopsaida,
		idcfopsaidanfce: _idcfopsaidanfce,
		cfopvendaecf: _cfopvendaecf,
		situacaotributaria: _situacaotributaria,
		situacaotributariasn: _situacaotributariasn,
		tributacaoespecial: _tributacaoespecial,
		tributacaosn: _tributacaosn,
		cstpis: _cstpis,
		cstcofins: _cstcofins,
		cstipisaida: _cstipisaida,
		idtaxauf: _idtaxauf,
		idenquadramentoipisaida: _idenquadramento,
		quantidadepadrao: _quantidadepadrao,
		...restoEntrada
	} = entrada;

	const saida = mesclarSugestaoTributacaoSaidaProduto(
		params.produtoAtual,
		params.sugestaoSaida,
	);

	const cfopSaida: Partial<NovoProduto> = {};
	if (!params.produtoAtual.idcfopsaida && params.dadosProduto.idcfopsaida) {
		cfopSaida.idcfopsaida = params.dadosProduto.idcfopsaida;
	}
	const idcfopsaidanfce =
		params.dadosProduto.idcfopsaidanfce ?? params.dadosProduto.idcfopsaida;
	if (!params.produtoAtual.idcfopsaidanfce && idcfopsaidanfce) {
		cfopSaida.idcfopsaidanfce = idcfopsaidanfce;
	}
	if (
		params.produtoAtual.cfopvendaecf == null &&
		params.sugestaoSaida.cfopvendaecf != null
	) {
		cfopSaida.cfopvendaecf = params.sugestaoSaida.cfopvendaecf;
	}

	const custo = Number.parseFloat(params.dadosProduto.custoaquisicao ?? "");
	const precoultimacompra = Number.isFinite(custo)
		? custo.toFixed(2)
		: undefined;

	return omitirIndefinidos({
		...restoEntrada,
		...cfopSaida,
		...saida,
		precoultimacompra,
		dataultimacompra: params.dataCompra,
	});
}

function itemResolvido(dados: DadosImportacaoItem): boolean {
	if (dados.statusVinculo === "vinculado") {
		return !!dados.idproduto;
	}

	if (dados.statusVinculo === "novo") {
		return true;
	}

	return false;
}

async function validarItensRascunho(
	itens: Array<{
		dadosimportacao: DadosImportacaoItem | null;
		contador: number | null;
		cfop: string | null;
		idcfop?: string | null;
	}>,
	exigePrecoVenda: boolean,
): Promise<{ pendencias: string[]; avisos: string[] }> {
	const pendencias: string[] = [];
	const avisos: string[] = [];

	for (const item of itens) {
		const dados = item.dadosimportacao;

		if (!dados) {
			pendencias.push(
				`Item ${item.contador ?? "?"}: dados de importação ausentes`,
			);
			continue;
		}

		if (!itemResolvido(dados)) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): produto pendente de vínculo ou cadastro`,
			);
			continue;
		}

		if (
			dados.statusVinculo !== "novo" &&
			dados.confiancaVinculo === "baixa" &&
			dados.vinculoRevisado !== true
		) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): sugestão de baixa confiança ainda não revisada`,
			);
			continue;
		}

		if (
			dados.statusVinculo === "vinculado" &&
			(dados.motivoVinculo === "codigo" ||
				dados.motivoVinculo === "descricao" ||
				dados.motivoVinculo === "ambiguo") &&
			dados.vinculoRevisado !== true
		) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): vínculo de baixa confiança ainda não revisado`,
			);
			continue;
		}

		const qtdEstoque = parseFloat(dados.quantidadeEstoque);
		if (Number.isNaN(qtdEstoque) || qtdEstoque <= 0) {
			pendencias.push(
				`Item ${item.contador ?? "?"}: quantidade de estoque inválida`,
			);
		}

		const precoEstoque = parseFloat(dados.precounitarioEstoque);
		if (Number.isNaN(precoEstoque) || precoEstoque < 0) {
			pendencias.push(
				`Item ${item.contador ?? "?"}: preço unitário de estoque inválido`,
			);
		}

		let codigoCfopEntrada = item.cfop;
		if (dados.idcfop && !codigoCfopEntrada) {
			const cfop = await buscarCfopPorId(dados.idcfop);
			codigoCfopEntrada = cfop?.codigo ?? null;
		}

		const inconsistenciaCfop = validarCoerenciaCfopEntradaItem({
			idcfop: dados.idcfop,
			codigoCfopEntrada,
			tributacao: dados.tributacao,
		});

		if (inconsistenciaCfop) {
			const mensagem = `Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): ${mensagemInconsistenciaCfopEntrada(inconsistenciaCfop)}`;
			if (isInconsistenciaCfopBloqueante(inconsistenciaCfop)) {
				pendencias.push(mensagem);
			} else {
				avisos.push(mensagem);
			}
		}

		if (dados.statusVinculo === "novo" && !dados.idgrupo) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): informe o grupo do produto`,
			);
		}

		if (dados.statusVinculo === "novo" && !dados.idunidademedida) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): informe a unidade de medida do produto`,
			);
		}

		if (exigePrecoVenda && !precoVendaProdutoInformado(dados.precoVenda)) {
			pendencias.push(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): informe o preço de venda`,
			);
		}
	}

	return { pendencias, avisos };
}

export async function finalizarRascunhoImportacaoNfService({
	idusuario,
	idempresa,
	idRascunho,
	gerarCustos = true,
	gerarFinanceiro = true,
}: FinalizarRascunhoImportacaoNfParametros): Promise<
	HttpResponse<FinalizarRascunhoImportacaoNfResposta>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const nota = await buscarNotaFiscalRascunhoPorId(idRascunho, idempresa);

	if (!nota) {
		return httpNaoEncontrado();
	}

	const destinatarioInvalido = await garantirDestinatarioNfeEntradaDaEmpresa({
		idempresa,
		xml: nota.arquivoxmlnotaoriginal,
	});

	if (destinatarioInvalido) {
		return destinatarioInvalido;
	}

	const itens = await listarItensPorNotaFiscal(idRascunho);

	const itensComDados = itens.map((item) => ({
		...item,
		dadosimportacao: item.dadosimportacao as DadosImportacaoItem | null,
	}));

	const exigePrecoVenda = await empresaExigePrecoVendaProduto(idempresa);
	const { pendencias, avisos: avisosValidacao } = await validarItensRascunho(
		itensComDados,
		exigePrecoVenda,
	);

	if (pendencias.length > 0) {
		return httpBadRequest(pendencias.join("; "));
	}

	const dadosNotaImportacao =
		(nota.dadosimportacao as DadosImportacaoNota | null) ?? {};
	const duplicatasXml = dadosNotaImportacao.duplicatas ?? [];
	const temDuplicatasXml = duplicatasXml.some(
		(dup) => dup.valor && parseFloat(dup.valor) > 0,
	);
	const desabilitadoPorNatureza = gerarFinanceiro
		? await naturezaDesabilitaFinanceiro(nota.idcfop)
		: false;
	const deveGerarFinanceiro = gerarFinanceiro && !desabilitadoPorNatureza;

	if (deveGerarFinanceiro && !nota.idcondicaopagto && !temDuplicatasXml) {
		return httpBadRequest(
			"Informe a condição de pagamento ou importe duplicatas do XML para gerar contas a pagar",
		);
	}

	const duplicadaConfirmada = await localizarNotaEntradaConfirmadaDuplicada({
		idempresa,
		chavenfe: nota.chavenfe,
		numero: nota.numeronotafiscal ?? nota.numero,
		serie: nota.serie,
		cnpjemissor: nota.cnpjemissor,
		excluirId: idRascunho,
	});

	if (duplicadaConfirmada) {
		return httpBadRequest(duplicadaConfirmada.mensagem, {
			notaExistente: {
				id: duplicadaConfirmada.id,
				status: duplicadaConfirmada.status,
				url: duplicadaConfirmada.url,
			},
			codigoErro: "NOTA_DUPLICADA",
		});
	}

	const produtosVinculados = new Map<
		string,
		NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>
	>();
	for (const item of itensComDados) {
		const dados = item.dadosimportacao;
		if (dados?.statusVinculo !== "vinculado" || !dados.idproduto) continue;

		const produto = await buscarProdutoPorId(dados.idproduto);
		if (!produto || produto.idempresa !== idempresa) {
			return httpBadRequest(
				`Item ${item.contador ?? "?"} (${dados.descricaoFornecedor}): o produto vinculado não existe ou não pertence à empresa. Vincule o item novamente.`,
			);
		}
		produtosVinculados.set(item.id, produto);
	}

	const incluirFornecedorAutomatico =
		dadosNotaImportacao.incluirFornecedorAutomatico !== false;
	const identidadeFornecedor = incluirFornecedorAutomatico
		? await vincularOuCriarFornecedorNf({
				idempresa,
				identidade: nota.identidade,
				cnpj: nota.cnpjemissor,
				razaosocial: nota.razaosocial,
				inscricaoestadual: nota.inscricaoestadual,
			})
		: (nota.identidade ?? null);

	if (nota.cnpjemissor && !identidadeFornecedor) {
		return httpBadRequest(
			incluirFornecedorAutomatico
				? "Falha ao cadastrar o fornecedor da nota fiscal"
				: "Fornecedor não cadastrado. Ative a inclusão automática ou cadastre o fornecedor antes de finalizar.",
		);
	}

	if (
		dadosNotaImportacao.incluirTransportadoraAutomatico !== false &&
		(nota.cnpjcpftransportadora || dadosNotaImportacao.transportadoraXml?.cnpj)
	) {
		await vincularOuCriarTransportadoraNf({
			idempresa,
			cnpj:
				nota.cnpjcpftransportadora ??
				dadosNotaImportacao.transportadoraXml?.cnpj,
			nome:
				nota.nometransportadora ??
				dadosNotaImportacao.transportadoraXml?.nome,
			ie: nota.ietransportadora ?? dadosNotaImportacao.transportadoraXml?.ie,
		});
	}

	const empresa = await buscarEmpresaPorId(idempresa);
	const configRegime = obterConfigRegimeImportacaoNf(empresa?.regimetributario);
	const localResolvido = await garantirLocalEstoqueEmpresa(idempresa);
	const localEstoque = localResolvido?.local;
	const finalizadoEm = new Date().toISOString();

	const rateioMap = calcularRateioItensImportacaoNf(
		itensComDados.map((item) => item.dadosimportacao as DadosImportacaoItem),
		{
			totalproduto: nota.totalproduto,
			frete: nota.frete,
			seguro: nota.seguro,
			outrasdespesas: nota.outrasdespesas,
			descontoproduto: nota.descontoproduto,
		},
	);

	for (let i = 0; i < itensComDados.length; i++) {
		const dados = itensComDados[i]?.dadosimportacao;
		if (!dados) continue;

		const rateio = rateioMap.get(i);
		dados.rateio = rateio;
		dados.custoContabilCalculado = calcularCustoContabilItem(
			dados.precounitarioEstoque,
			dados.quantidadeEstoque,
			rateio,
			dados.tributacao,
		);
	}

	const produtosResolvidos = new Map<string, string>();
	const rastroTributacaoPorItem = new Map<
		string,
		RastroTributacaoSaidaImportacao
	>();

	for (const item of itensComDados) {
		const dados = item.dadosimportacao;
		if (!dados) continue;

		const parametrizacao = await aplicarParametrizacaoTributosProduto({
			idempresa,
			dados,
			ufemitente: dadosNotaImportacao.ufemitente,
		});

		const cfopSaida = parametrizacao?.sugestao.idcfopsaida
			? {
					id: parametrizacao.sugestao.idcfopsaida,
					codigo: undefined,
				}
			: await resolverCfopSaidaDeEntrada(
					idempresa,
					dados.idcfop,
					dados.cfopXml,
					dadosNotaImportacao.ufemitente,
				);

		const sugestaoSaida =
			parametrizacao?.sugestao ??
			sugerirTributacaoSaidaProdutoNf(configRegime, dados.tributacao);

		rastroTributacaoPorItem.set(item.id, {
			origem: parametrizacao
				? "parametrizacao"
				: cfopSaida?.id
					? "cfop-depara"
					: "heuristica",
			idparametrizacaotributos: parametrizacao?.regra.id,
		});

		const opcoesProduto = {
			idfornecedor: identidadeFornecedor ?? undefined,
			idcfopsaida: cfopSaida?.id ?? parametrizacao?.sugestao.idcfopsaida,
			configRegime,
		};

		if (dados.statusVinculo === "vinculado" && dados.idproduto) {
			const produtoAtual = produtosVinculados.get(item.id);
			const dadosProduto = montarDadosProdutoNfImportacao(
				dados,
				idempresa,
				opcoesProduto,
			);

			const tipoprodutoResolvido =
				dados.tipoproduto?.trim() ||
				parametrizacao?.sugestao.tipoproduto?.trim() ||
				(!produtoAtual?.tipoproduto
					? await resolverTipoprodutoPorCfopEntrada(dadosProduto.idcfopentrada)
					: undefined);

			if (!produtoAtual) {
				return httpBadRequest(
					`Item ${item.contador ?? "?"}: produto vinculado não encontrado`,
				);
			}

			const patchProduto = montarPatchProdutoVinculadoNf({
				dadosProduto,
				produtoAtual,
				sugestaoSaida,
				tipoprodutoResolvido,
				dataCompra: finalizadoEm.slice(0, 10),
			});
			await atualizarProduto(dados.idproduto, patchProduto);
			if (payloadAlteraPrecoOuTributacaoIbsCbs(patchProduto)) {
				await persistirValorTotalIbsCbsPorId(dados.idproduto);
			}

			produtosResolvidos.set(item.id, dados.idproduto);

			if (identidadeFornecedor && dados.codigoFornecedor) {
				await salvarVinculoProdutoFornecedor({
					id: uuidv4(),
					idempresa,
					identidade: identidadeFornecedor,
					cnpjfornecedor: nota.cnpjemissor ?? null,
					idproduto: dados.idproduto,
					codigofornecedor: dados.codigoFornecedor,
					descricaofornecedor: dados.descricaoFornecedor,
					fatorconversao: dados.fatorConversao,
					criadoem: finalizadoEm,
				});
			}

			continue;
		}

		if (dados.statusVinculo === "novo") {
			const validacaoEan = await validarEanProdutoNf(idempresa, dados.eanXml);

			if (!validacaoEan.valido) {
				return httpBadRequest(
					`Item ${item.contador ?? "?"}: ${validacaoEan.mensagem}`,
				);
			}

			const dadosProduto = montarDadosProdutoNfImportacao(
				dados,
				idempresa,
				opcoesProduto,
			);

			const tipoprodutoResolvido =
				dados.tipoproduto?.trim() ||
				parametrizacao?.sugestao.tipoproduto?.trim() ||
				(await resolverTipoprodutoPorCfopEntrada(dadosProduto.idcfopentrada));

			const numeroNf = nota.numero?.trim() || nota.numeronotafiscal?.trim();
			const observacaoNf = numeroNf
				? `cadastro incluido automaticamente atraves da nf n° ${numeroNf}`
				: "cadastro incluido automaticamente atraves da nf";
			const observacoesFinal = dadosProduto.observacoes
				? dadosProduto.observacoes.includes(observacaoNf)
					? dadosProduto.observacoes
					: `${dadosProduto.observacoes}\n${observacaoNf}`
				: observacaoNf;

			const novoProduto = await criarProdutoParaNf({
				...dadosProduto,
				...sugestaoSaida,
				idcfopsaidanfce:
					sugestaoSaida.idcfopsaidanfce ?? dadosProduto.idcfopsaidanfce,
				cfopvendaecf: sugestaoSaida.cfopvendaecf,
				...(tipoprodutoResolvido ? { tipoproduto: tipoprodutoResolvido } : {}),
				observacoes: observacoesFinal,
			});

			if (!novoProduto) {
				return httpBadRequest(
					`Falha ao cadastrar produto: ${dados.descricaoFornecedor}`,
				);
			}

			produtosResolvidos.set(item.id, novoProduto.id);

			if (identidadeFornecedor && dados.codigoFornecedor) {
				await salvarVinculoProdutoFornecedor({
					id: uuidv4(),
					idempresa,
					identidade: identidadeFornecedor,
					cnpjfornecedor: nota.cnpjemissor ?? null,
					idproduto: novoProduto.id,
					codigofornecedor: dados.codigoFornecedor,
					descricaofornecedor: dados.descricaoFornecedor,
					fatorconversao: dados.fatorConversao,
					criadoem: finalizadoEm,
				});
			}
		}
	}

	const exigeLote = await empresaExigeLoteNotaEntrada(idempresa);

	for (const item of itensComDados) {
		const idproduto = produtosResolvidos.get(item.id);
		const dados = item.dadosimportacao;
		if (!idproduto || !dados) continue;

		const produto = await buscarProdutoPorId(idproduto);
		const temRastro = (dados.rastrosXml ?? []).some((rastro) =>
			rastro.numeroLote?.trim(),
		);

		if (exigeLote && produto?.controlalote === 1 && !temRastro) {
			return httpBadRequest(
				`Produto "${produto.nome}" controla lote e o XML não informou rastro (nLote). Informe o número do lote no item da nota (lápis) ou desligue "Exigir lote na nota de entrada" em Configurações → Configurações de nota de entrada.`,
			);
		}
	}

	const itensFinalizados = await Promise.all(
		itensComDados.map(async (item) => {
			const dados = item.dadosimportacao;
			const idproduto = produtosResolvidos.get(item.id);

			if (!dados || !idproduto) {
				throw new Error("Item inconsistente na finalização");
			}

			const total = calcularTotalItemXmlImportacao(
				dados.quantidadeXml,
				dados.precounitarioXml,
				item.total,
			);

			const flagsCredito = obterFlagsCreditoItemImportacao(
				configRegime,
				dados.tributacao,
			);

			const lotePrincipal = obterLotePrincipalItem(dados.rastrosXml);
			const loteNumero = truncarTexto(lotePrincipal?.numeroLote, 30);
			const dataFabricacao = normalizarDataRastro(
				lotePrincipal?.dataFabricacao,
			);
			const dataValidade = normalizarDataRastro(lotePrincipal?.dataValidade);

			let codigoCfopEntrada = item.cfop ?? null;
			if (dados.idcfop && !codigoCfopEntrada) {
				const cfop = await buscarCfopPorId(dados.idcfop);
				codigoCfopEntrada = cfop?.codigo ?? null;
			}

			return {
				id: item.id,
				idproduto,
				...((dados.idlocalestoque ?? item.idlocalestoque)
					? { idlocalestoque: dados.idlocalestoque ?? item.idlocalestoque }
					: {}),
				descricao: dados.descricaoFornecedor,
				quantidade: dados.quantidadeXml,
				precounitario: dados.precounitarioXml,
				total,
				idcfop: dados.idcfop ?? null,
				cfop: codigoCfopEntrada,
				idncm: dados.idncm ?? null,
				ncm: dados.ncmXml ?? null,
				idunidademedida: dados.idunidademedida ?? null,
				unidade: dados.unidadeEstoque ?? dados.unidadeXml ?? null,
				lote: loteNumero ?? null,
				datalote: dataFabricacao,
				datavalidade: dataValidade,
				idlote: null,
				situacaotributaria: dados.tributacao.situacaotributaria ?? null,
				cstpis: dados.tributacao.cstpis ?? null,
				cstcofins: dados.tributacao.cstcofins ?? null,
				baseicms: numeroOpcionalOuNulo(dados.tributacao.baseicms) ?? null,
				percentualicms:
					numeroOpcionalOuNulo(dados.tributacao.percentualicms) ?? null,
				icms: numeroOpcionalOuNulo(dados.tributacao.icms) ?? null,
				aliquotapis: numeroOpcionalOuNulo(dados.tributacao.aliquotapis) ?? null,
				aliquotacofins:
					numeroOpcionalOuNulo(dados.tributacao.aliquotacofins) ?? null,
				pis: numeroOpcionalOuNulo(dados.tributacao.pis) ?? null,
				cofins: numeroOpcionalOuNulo(dados.tributacao.cofins) ?? null,
				ipi: numeroOpcionalOuNulo(dados.tributacao.ipi) ?? null,
				origem: dados.tributacao.origem ?? 0,
				situacaotributariaipi: dados.tributacao.cstipi ?? null,
				basepis: numeroOpcionalOuNulo(dados.tributacao.basepis) ?? null,
				basecofins: numeroOpcionalOuNulo(dados.tributacao.basecofins) ?? null,
				baseicmsst: numeroOpcionalOuNulo(dados.tributacao.baseicmsst) ?? null,
				valoricmsst: numeroOpcionalOuNulo(dados.tributacao.icmsst) ?? null,
				aliquotaicmsst:
					numeroOpcionalOuNulo(dados.tributacao.aliquotaicmsst) ?? null,
				basefcp: numeroOpcionalOuNulo(dados.tributacao.basefcp) ?? null,
				valorfcp: numeroOpcionalOuNulo(dados.tributacao.valorfcp) ?? null,
				valorfcpst: numeroOpcionalOuNulo(dados.tributacao.fcpst) ?? null,
				cstibs: dados.tributacao.cstibs ?? null,
				classtributariaibs: dados.tributacao.classtributariaibs ?? null,
				baseibscbs: numeroOpcionalOuNulo(dados.tributacao.baseibscbs) ?? null,
				aliquotibsuf:
					numeroOpcionalOuNulo(dados.tributacao.aliquotibsuf) ?? null,
				valoribsuf: numeroOpcionalOuNulo(dados.tributacao.valoribsuf) ?? null,
				aliquotibsmun:
					numeroOpcionalOuNulo(dados.tributacao.aliquotibsmun) ?? null,
				valoribsmun: numeroOpcionalOuNulo(dados.tributacao.valoribsmun) ?? null,
				valoribs: numeroOpcionalOuNulo(dados.tributacao.valoribs) ?? null,
				aliquotacbs: numeroOpcionalOuNulo(dados.tributacao.aliquotacbs) ?? null,
				valorcbs: numeroOpcionalOuNulo(dados.tributacao.valorcbs) ?? null,
				cest: dados.cestXml?.replace(/\D/g, "").slice(0, 7) || null,
				custoaquisicao:
					dados.custoContabilCalculado ?? dados.precounitarioEstoque,
				gerarcreditoipi: flagsCredito.gerarcreditoipi,
				gerarcreditoicmsst: flagsCredito.gerarcreditoicmsst,
				dadosimportacao: montarSnapshotImportacaoItem(
					{
						...dados,
						rastroTributacaoSaida: rastroTributacaoPorItem.get(item.id),
					},
					finalizadoEm,
				),
			};
		}),
	);

	const xmlArquivado = nota.arquivoxmlnotaoriginal
		? await arquivarXmlNotaFiscal({
				idnotafiscal: idRascunho,
				idempresa,
				xml: nota.arquivoxmlnotaoriginal,
				chavenfe: nota.chavenfe,
				protocolonfe: nota.protocolonfe,
			})
		: null;

	const dataEntrada = resolverDataEntradaImportacao(
		nota.entradasaida,
		finalizadoEm,
	);

	const resultado = await finalizarRascunhoNotaFiscal(
		idRascunho,
		{
			status: STATUS_NF_CONFIRMADA,
			identidade: identidadeFornecedor ?? nota.identidade,
			totalproduto: nota.totalproduto,
			valortotalnota: nota.valortotalnota,
			datainclusao: finalizadoEm,
			...(nota.entradasaida ? {} : { entradasaida: dataEntrada }),
			dadosimportacao: {
				duplicatas: dadosNotaImportacao.duplicatas,
				finalizadoEm,
				versao: 1,
				xmlArquivado: xmlArquivado
					? {
							chavenfe: xmlArquivado.chavenfe ?? undefined,
							protocolonfe: xmlArquivado.protocolonfe ?? undefined,
							hashsha256: xmlArquivado.hashsha256 ?? undefined,
							tamanhobytes: xmlArquivado.tamanhobytes ?? undefined,
						}
					: undefined,
			},
			idlocalestoque: nota.idlocalestoque ?? localEstoque?.id,
		},
		itensFinalizados,
	);

	if (!resultado.notaFiscal) {
		return httpBadRequest("Falha ao finalizar rascunho");
	}

	const lotesPorItem = new Map<
		string,
		Awaited<ReturnType<typeof persistirLotesEntradaItemNf>>
	>();

	for (const item of itensComDados) {
		const idproduto = produtosResolvidos.get(item.id);
		const dados = item.dadosimportacao;
		if (!idproduto || !dados) continue;

		const produto = await buscarProdutoPorId(idproduto);
		const temRastro = (dados.rastrosXml ?? []).some((rastro) =>
			rastro.numeroLote?.trim(),
		);

		if (!temRastro) continue;

		const persistidos = await persistirLotesEntradaItemNf({
			idempresa,
			idproduto,
			idnotafiscalitem: item.id,
			quantidadeEstoque: dados.quantidadeEstoque,
			controlaLote: produto?.controlalote === 1,
			controlaValidade: produto?.controlavalidade === 1,
			rastros: dados.rastrosXml,
		});
		lotesPorItem.set(item.id, persistidos);
	}

	const avisos: string[] = [...avisosValidacao];
	if (localResolvido?.criado) {
		avisos.push(
			"A empresa não tinha local de estoque. Foi criado o local padrão Estoque para registrar a entrada.",
		);
	}

	if (gerarCustos) {
		const itensCustos = itensComDados
			.filter((item) => produtosResolvidos.has(item.id))
			.map((item) => {
				const dados = item.dadosimportacao as DadosImportacaoItem;
				return montarItemCustoNfFromImportacao(
					produtosResolvidos.get(item.id) as string,
					dados,
				);
			});

		try {
			await registrarCustosNfService({
				idusuario,
				idempresa,
				idnotafiscal: idRascunho,
				itens: itensCustos,
			});
		} catch (erro) {
			const mensagem =
				erro instanceof Error ? erro.message : "erro desconhecido";
			console.error(
				JSON.stringify({
					evento: "custo_nf_entrada_falhou",
					idnotafiscal: idRascunho,
					idempresa,
					mensagem,
				}),
			);
			avisos.push(`Falha ao registrar custos da nota: ${mensagem}`);
		}
	}

	try {
		const idlocalestoque = nota.idlocalestoque ?? localEstoque?.id ?? undefined;
		const resultadoEstoque = await registrarMovimentosEstoqueNf({
			idempresa,
			idnotafiscal: idRascunho,
			idlocalestoque,
			dataMovimento: dataEntrada,
			sentido: "entrada",
			permitirSemLote: !exigeLote,
			itens: itensComDados
				.filter((item) => produtosResolvidos.has(item.id))
				.flatMap((item) => {
					const dados = item.dadosimportacao as DadosImportacaoItem;
					const idproduto = produtosResolvidos.get(item.id) as string;
					const persistidos = lotesPorItem.get(item.id);
					const custoUnitario =
						dados.custoContabilCalculado ?? dados.precounitarioEstoque;
					const idlocalestoqueItem =
						dados.idlocalestoque ?? item.idlocalestoque ?? undefined;

					if (persistidos && persistidos.length > 0) {
						return persistidos
							.filter(
								(lote) =>
									Number.parseFloat(lote.quantidade.replace(",", ".")) > 0,
							)
							.map((lote) => ({
								iditem: item.id,
								idproduto,
								quantidade: parseQuantidadeEstoqueImportacao(lote.quantidade),
								custoUnitario,
								...(idlocalestoqueItem
									? { idlocalestoque: idlocalestoqueItem }
									: {}),
								lote: lote.numero,
								idlote: lote.idlote,
							}));
					}

					return [
						{
							iditem: item.id,
							idproduto,
							quantidade: parseQuantidadeEstoqueImportacao(
								dados.quantidadeEstoque,
							),
							custoUnitario,
							...(idlocalestoqueItem
								? { idlocalestoque: idlocalestoqueItem }
								: {}),
						},
					];
				}),
		});
		avisos.push(...resultadoEstoque.avisos);
		if (resultadoEstoque.avisos.length > 0) {
			console.error(
				JSON.stringify({
					evento: "estoque_nf_entrada_parcial",
					idnotafiscal: idRascunho,
					idempresa,
					movimentosCriados: resultadoEstoque.movimentosCriados,
					avisos: resultadoEstoque.avisos,
				}),
			);
		}
	} catch (erro) {
		const mensagem = erro instanceof Error ? erro.message : "erro desconhecido";
		console.error(
			JSON.stringify({
				evento: "estoque_nf_entrada_falhou",
				idnotafiscal: idRascunho,
				idempresa,
				mensagem,
			}),
		);
		avisos.push(`Falha ao registrar movimentos de estoque: ${mensagem}`);
	}

	if (desabilitadoPorNatureza) {
		avisos.push(
			"Movimentação financeira desabilitada pela natureza de operação (Sem integração).",
		);
	}

	if (
		deveGerarFinanceiro &&
		(nota.valortotalnota || temDuplicatasXml) &&
		(nota.idcondicaopagto || temDuplicatasXml)
	) {
		try {
			await gerarContasPagarNfService({
				idempresa,
				idnotafiscal: idRascunho,
				identidade: identidadeFornecedor ?? nota.identidade ?? undefined,
				idcondicaopagto: nota.idcondicaopagto ?? undefined,
				duplicatas: temDuplicatasXml ? duplicatasXml : undefined,
				idtipodocumento: nota.idtipodocumento ?? undefined,
				idplanocontas: nota.idplanocontas ?? undefined,
				valortotalnota: nota.valortotalnota ?? "0",
				emissao: dataEntrada,
				numero: nota.numero ?? nota.numeronotafiscal ?? undefined,
				serie: nota.serie ?? undefined,
				...((await empresaUsaLayoutAlternativoEntrada(idempresa))
					? { modelo: nota.modelo ?? "55" }
					: {}),
				chavenfe: nota.chavenfe ?? undefined,
				razaosocial: nota.razaosocial ?? undefined,
			});
		} catch (erro) {
			const mensagem =
				erro instanceof Error ? erro.message : "erro desconhecido";
			console.error(
				JSON.stringify({
					evento: "financeiro_nf_entrada_falhou",
					idnotafiscal: idRascunho,
					idempresa,
					mensagem,
				}),
			);
			avisos.push(`Falha ao gerar contas a pagar: ${mensagem}`);
		}
	}

	try {
		await criarAuditoriaService({
			id: uuidv4(),
			acao: "finalizar_rascunho_importacao_nf",
			idusuario,
			recurso: "nota_fiscal",
			idrecurso: idRascunho,
			idempresa,
			criadoem: new Date().toISOString(),
			metadados: {
				numero: resultado.notaFiscal.numero,
				quantidadeItens: itens.length,
			},
		});
	} catch (erro) {
		console.error("Erro ao registrar auditoria da NF:", erro);
	}

	return httpOk<FinalizarRascunhoImportacaoNfResposta>({
		notaFiscal: resultado.notaFiscal,
		itens: resultado.itens,
		avisos,
	});
}

export async function excluirRascunhoImportacaoNfService({
	idusuario,
	idempresa,
	idRascunho,
}: {
	idusuario: string;
	idempresa: string;
	idRascunho: string;
}): Promise<HttpResponse<null>> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const nota = await buscarNotaFiscalRascunhoPorId(idRascunho, idempresa);

	if (!nota) {
		return httpNaoEncontrado();
	}

	if (nota.tipoorigem === 1) {
		return httpBadRequest(
			"Rascunho de NF-e de venda deve ser excluído em DELETE /nfe/emissao/rascunhos/:id",
		);
	}

	await excluirNotaFiscal(idRascunho);

	return httpOk(null);
}

export async function listarRascunhosImportacaoNfService({
	idusuario,
	idempresa,
	page = 1,
	limit = 10,
}: {
	idusuario: string;
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);

	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const { listarNotasFiscaisPorEmpresa } = await import(
		"@/repositories/nota-fiscal-repositories.js"
	);

	const resultado = await listarNotasFiscaisPorEmpresa({
		idempresa,
		somenteRascunhos: true,
		tipoorigem: 0,
		page,
		limit,
	});

	const total = resultado.total ?? 0;

	return httpOk({
		data: resultado.notas,
		paginacao: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	});
}
