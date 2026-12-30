import { randomUUID } from "node:crypto";
import {
	buscarSubloteDisponivelCtributaria,
	confirmarRecebimentoLoteCtributaria,
	consultarLotesDisponiveisCtributaria,
	criarCredenciaisCtributariaDeConfiguracao,
} from "@/lib/ctributaria-client.js";
import type {
	CtributariaConfiguracao,
	CtributariaLote,
	CtributariaLoteItem,
	CtributariaLoteStatus,
	CtributariaStatusRevisaoItem,
	NovoCtributariaLoteItem,
} from "@/model/ctributaria-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarProgressoCtributariaLote,
	atualizarTokenCtributariaConfiguracao,
	buscarCtributariaConfiguracaoPorEmpresa,
	buscarProdutosPaiPorCodigos,
	listarCtributariaLoteItens,
	listarCtributariaLotesPorEmpresa,
	recalcularContadoresCtributariaLote,
	registrarErroCtributariaConfiguracao,
	upsertCtributariaConfiguracao,
	upsertCtributariaLote,
	upsertCtributariaLoteItensEmTransacao,
} from "@/repositories/ctributaria-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { criarNotificacaoAgendadaService } from "@/service/notificacoes/criar-notificacao-agendada.js";
import {
	calcularDiffTributarioCtributaria,
	criarSnapshotTributarioProduto,
	normalizarItemRetornoCtributaria,
} from "@/util/ctributaria-mapeamento.js";
import { httpBadRequest, httpOk, httpProibido } from "@/util/http-util.js";

const MAX_ITERACOES_SUBLOTES = 1000;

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

export async function sincronizarLotesCtributariaService(params: {
	idempresa: string;
	idusuario?: string | undefined;
}): Promise<
	HttpResponse<{
		lotesProcessados: number;
		lotes: CtributariaLote[];
	}>
> {
	const { idempresa, idusuario } = params;

	if (idusuario) {
		const pertence = await verificarUsuarioPertenceEmpresa(
			idusuario,
			idempresa,
		);
		if (!pertence) {
			return httpProibido();
		}
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpBadRequest(
			"Configuração CTributária não encontrada para esta empresa",
		);
	}

	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(idempresa);
	const contextoFiscal = {
		crt: empresaFiscal?.crt ?? null,
	};

	const credenciais = criarCredenciaisComPersistenciaToken(config);
	const lotesProcessados: CtributariaLote[] = [];

	try {
		const disponiveis =
			await consultarLotesDisponiveisCtributaria(credenciais);

		for (const loteDisponivel of disponiveis.lotes) {
			const numeroLote = loteDisponivel.lote;
			const agoraIso = new Date().toISOString();
			const loteRegistro = await upsertCtributariaLote({
				id: randomUUID(),
				idempresa,
				numerolote: String(numeroLote),
				status: "RECEBENDO",
				confirmadonaapi: false,
				tamanhototal: loteDisponivel.tamanhoTotal ?? 0,
				ultimaposicaoconfirmada: 0,
				totalitensrecebidos: 0,
				itensdivergentes: 0,
				itensaprovados: 0,
				itensrecusados: 0,
				recebidoem: agoraIso,
				atualizadoem: agoraIso,
				confirmadoem: null,
				ultimoerro: null,
			});

			if (!loteRegistro) {
				continue;
			}

			let iteracoes = 0;
			let ultimaPosicao = loteRegistro.ultimaposicaoconfirmada ?? 0;

			while (iteracoes < MAX_ITERACOES_SUBLOTES) {
				iteracoes++;
				const sublote = await buscarSubloteDisponivelCtributaria(credenciais);

				if (!sublote.itens || sublote.itens.length === 0) {
					break;
				}

				const normalizados = sublote.itens.map((itemBruto) => ({
					itemBruto,
					normalizado: normalizarItemRetornoCtributaria(
						itemBruto,
						contextoFiscal,
					),
				}));

				const codigos = normalizados
					.map((entry) => entry.normalizado.codProd)
					.filter(Boolean);

				const produtosLista = await buscarProdutosPaiPorCodigos(
					idempresa,
					codigos,
				);
				const produtosMap = new Map(
					produtosLista.map((p) => [String(p.codigo ?? ""), p]),
				);

				const posicaoConfirmar =
					sublote.posicao ?? ultimaPosicao + sublote.itens.length;

				const itensParaPersistir: NovoCtributariaLoteItem[] = normalizados.map(
					({ itemBruto, normalizado }, idx) => {
						const produtoLocal = produtosMap.get(normalizado.codProd) ?? null;

						let statusRevisao: CtributariaStatusRevisaoItem =
							"PRODUTO_NAO_ENCONTRADO";
						let snapshotAtual: Record<string, unknown> = {};
						let possuiDivergencia = false;
						let camposDivergentes: unknown[] = [];
						let alertas: unknown[] = [];

						if (produtoLocal) {
							const snap = criarSnapshotTributarioProduto(
								produtoLocal,
								contextoFiscal,
							);
							snapshotAtual = snap as unknown as Record<string, unknown>;
							const diff = calcularDiffTributarioCtributaria(
								snap,
								normalizado.snapshot,
							);
							possuiDivergencia = diff.possuiDivergencia;
							camposDivergentes = diff.camposDivergentes;
							alertas = diff.alertas;
							statusRevisao = diff.possuiDivergencia
								? "PENDENTE"
								: "SEM_DIVERGENCIA";
						}

						return {
							id: randomUUID(),
							idlote: loteRegistro.id,
							idempresa,
							idproduto: produtoLocal?.id ?? null,
							codprod: normalizado.codProd,
							ean: normalizado.ean,
							descricaoapi: normalizado.descricaoApi,
							posicaolote: ultimaPosicao + idx + 1,
							statusrevisao: statusRevisao,
							possuidivergencia: possuiDivergencia,
							camposdivergentes: camposDivergentes,
							snapshotatual: snapshotAtual,
							dadosctributaria: normalizado as unknown as Record<
								string,
								unknown
							>,
							payloadbruto: itemBruto as Record<string, unknown>,
							alertas,
							motivorecusa: null,
							revisadopor: null,
							revisadoem: null,
							criadoem: new Date().toISOString(),
						};
					},
				);

				// 1. Persistir em transação ANTES de confirmar na API
				await upsertCtributariaLoteItensEmTransacao({
					idempresa,
					idlote: loteRegistro.id,
					itens: itensParaPersistir,
					ultimaposicaoconfirmada: posicaoConfirmar,
					tamanhototal: sublote.tamanhoTotal ?? undefined,
				});

				// 2. Confirmar recebimento na API SOMENTE após commit bem-sucedido
				await confirmarRecebimentoLoteCtributaria(credenciais, {
					lote: String(sublote.lote ?? numeroLote),
					posicao: posicaoConfirmar,
				});

				ultimaPosicao = posicaoConfirmar;

				if (
					sublote.tamanhoTotal > 0 &&
					posicaoConfirmar >= sublote.tamanhoTotal
				) {
					break;
				}
			}

			const contadores = await recalcularContadoresCtributariaLote(
				idempresa,
				loteRegistro.id,
			);

			const statusFinal: CtributariaLoteStatus =
				(contadores?.itensdivergentes ?? 0) > 0
					? "AGUARDANDO_REVISAO"
					: "CONCLUIDO";

			const loteFinal = await atualizarProgressoCtributariaLote(
				idempresa,
				loteRegistro.id,
				{
					status: statusFinal,
					confirmadonaapi: true,
					confirmadoem: new Date().toISOString(),
				},
			);

			if (loteFinal) {
				lotesProcessados.push(loteFinal);
			}

			if ((contadores?.itensdivergentes ?? 0) > 0) {
				await criarNotificacaoAgendadaService({
					tipo: "ctributaria_lote_disponivel",
					idempresa,
					idrecurso: loteRegistro.id,
					titulo: `Lote CTributária #${numeroLote} disponível para revisão (${contadores?.itensdivergentes ?? 0} divergências)`,
					detalhes: {
						idlote: loteRegistro.id,
						numerolote: String(numeroLote),
						totalitensrecebidos: contadores?.totalitensrecebidos ?? 0,
						itensdivergentes: contadores?.itensdivergentes ?? 0,
					},
				});
			}
		}

		const fimIso = new Date().toISOString();
		await upsertCtributariaConfiguracao({
			...config,
			ultimabuscalotesem: fimIso,
			atualizadoem: fimIso,
		});

		return httpOk({
			lotesProcessados: lotesProcessados.length,
			lotes: lotesProcessados,
		});
	} catch (error) {
		const mensagem =
			error instanceof Error
				? error.message
				: "Erro ao sincronizar lotes CTributária";
		await registrarErroCtributariaConfiguracao(idempresa, mensagem);
		return httpBadRequest(mensagem, {
			code: "CTRIBUTARIA_SYNC_LOTES_ERROR",
		});
	}
}

export async function listarLotesCtributariaService(
	idempresa: string,
	idusuario: string,
	filtros?: {
		status?: CtributariaLoteStatus | undefined;
		limite?: number | undefined;
		offset?: number | undefined;
	},
): Promise<HttpResponse<{ lotes: CtributariaLote[]; total: number }>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const limit = filtros?.limite ?? 20;
	const page =
		filtros?.offset !== undefined ? Math.floor(filtros.offset / limit) + 1 : 1;

	const resultado = await listarCtributariaLotesPorEmpresa({
		idempresa,
		status: filtros?.status,
		page,
		limit,
	});

	return httpOk({
		lotes: resultado.lotes,
		total: resultado.total,
	});
}

export async function listarItensLoteCtributariaService(
	idempresa: string,
	idusuario: string,
	idlote: string,
	filtros?: {
		statusrevisao?: CtributariaStatusRevisaoItem | undefined;
		categoria?: string | undefined;
		busca?: string | undefined;
		limite?: number | undefined;
		offset?: number | undefined;
	},
): Promise<HttpResponse<{ itens: CtributariaLoteItem[]; total: number }>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const limit = filtros?.limite ?? 25;
	const page =
		filtros?.offset !== undefined ? Math.floor(filtros.offset / limit) + 1 : 1;

	const resultado = await listarCtributariaLoteItens({
		idempresa,
		idlote,
		statusrevisao: filtros?.statusrevisao,
		categoriaFiltro: filtros?.categoria,
		busca: filtros?.busca,
		page,
		limit,
	});

	return httpOk({
		itens: resultado.itens,
		total: resultado.total,
	});
}
