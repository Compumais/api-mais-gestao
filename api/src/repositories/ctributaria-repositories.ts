import {
	and,
	asc,
	count,
	desc,
	eq,
	getTableColumns,
	ilike,
	inArray,
	isNotNull,
	isNull,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type {
	CtributariaClassificacaoMercadologica,
	CtributariaConfiguracao,
	CtributariaEnvio,
	CtributariaLote,
	CtributariaLoteItem,
	DiagnosticoPreEnvioCtributaria,
	NovaCtributariaClassificacaoMercadologica,
	NovaCtributariaConfiguracao,
	NovoCtributariaEnvio,
	NovoCtributariaLote,
	NovoCtributariaLoteItem,
} from "@/model/ctributaria-model.js";
import type { Produto } from "@/model/produto-model.js";
import {
	ctributariaclassificacaomercadologica,
	ctributariaconfiguracao,
	ctributariaenvio,
	ctributarialote,
	ctributarialoteitem,
	empresa,
	movimentoestoque,
	notafiscal,
	notafiscalitem,
	produtos,
	vendapdvgourmet,
	vendapdvitem,
} from "@/repositories/schema.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import {
	STATUS_NF_COMPRA_CANCELADA,
	STATUS_RASCUNHO_IMPORTACAO,
} from "@/util/nota-fiscal-constants.js";
import { db } from "./connection.js";

export type {
	CtributariaClassificacaoMercadologica,
	CtributariaConfiguracao,
	CtributariaEnvio,
	CtributariaLote,
	CtributariaLoteItem,
	DiagnosticoPreEnvioCtributaria,
	NovaCtributariaClassificacaoMercadologica,
	NovaCtributariaConfiguracao,
	NovoCtributariaEnvio,
	NovoCtributariaLote,
	NovoCtributariaLoteItem,
};

export type TransacaoCtributaria = Parameters<
	Parameters<typeof db.transaction>[0]
>[0];
export type ExecutorDbCtributaria = typeof db | TransacaoCtributaria;

const TAMANHO_CHUNK_IDS = 1000;
const TAMANHO_SUBLOTE_PADRAO = 100;
const LIMITE_MAX_INT32 = 2_147_483_647;
const LIMITE_MIN_INT32 = -2_147_483_648;

const STATUS_NF_EXCLUIDOS_MOVIMENTACAO = [
	STATUS_NF_COMPRA_CANCELADA,
	STATUS_RASCUNHO_IMPORTACAO,
	NFE_STATUS.PENDENTE,
	NFE_STATUS.TRANSMITINDO,
	NFE_STATUS.PENDENTE_CONSULTA,
	NFE_STATUS.CONFLITO,
	NFE_STATUS.RECUPERANDO,
	NFE_STATUS.CANCELADA,
	NFE_STATUS.INUTILIZADA,
	NFE_STATUS.REJEITADA,
	NFE_STATUS.CANCELADA_FORA_PRAZO,
	NFE_STATUS.DENEGADA,
] as const;

const TERMOS_CATEGORIA_DIVERGENCIA: Record<string, readonly string[]> = {
	ICMS: [
		"icms",
		"situacaotributaria",
		"tributacao",
		"mva",
		"beneficiofiscal",
		"aliquotafot",
		"cestabasica",
		"percentualreducao",
		"idtaxauf",
		"motivodesoneracao",
	],
	PIS_COFINS: [
		"pis_cofins",
		"cstpis",
		"cstcofins",
		"aliquotapis",
		"aliquotacofins",
		"aliquotaconfins",
		"percredbasepiscofins",
		"naturezareceitapiscofins",
	],
	IBS_CBS: [
		"ibs_cbs",
		"rtc",
		"cstibs",
		"classtributariaibs",
		"aliquotaiibs",
		"aliquotacbs",
		"ibsuf",
		"ibsmun",
		"reducaocbs",
		"efetivacbs",
	],
	RTC: [
		"ibs_cbs",
		"rtc",
		"cstibs",
		"classtributariaibs",
		"aliquotaiibs",
		"aliquotacbs",
		"ibsuf",
		"ibsmun",
		"reducaocbs",
		"efetivacbs",
		"cstis",
		"classtributariais",
		"aliquotais",
	],
	IS: ["\"is\"", "cstis", "classtributariais", "aliquotais"],
	IPI: ["ipi", "enquadramentoipi"],
	CADASTRO: ["cadastro", "ncm_cest", "ncm", "cest", "origem", "ean"],
	NCM_CEST: ["ncm_cest", "cadastro", "ncm", "cest", "origem"],
	CLASSIFICACAO_MERCADOLOGICA: [
		"mercadologica",
		"classificacaomercadologica",
		"codigosecao",
		"codigogrupo",
		"codigosubgrupo",
		"codigofamilia",
	],
};

function dividirEmChunks<T>(itens: readonly T[], tamanho: number): T[][] {
	const chunks: T[][] = [];
	for (let i = 0; i < itens.length; i += tamanho) {
		chunks.push(itens.slice(i, i + tamanho));
	}
	return chunks;
}

// ============================================================================
// Configuração
// ============================================================================

export async function buscarCtributariaConfiguracaoPorEmpresa(
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.select()
		.from(ctributariaconfiguracao)
		.where(eq(ctributariaconfiguracao.idempresa, idempresa))
		.limit(1);

	return registro;
}

export async function upsertCtributariaConfiguracao(
	dados: NovaCtributariaConfiguracao,
	tx: ExecutorDbCtributaria = db,
) {
	const { id: _id, criadoem: _criadoem, ...camposAtualizacao } = dados;

	const [registro] = await tx
		.insert(ctributariaconfiguracao)
		.values(dados)
		.onConflictDoUpdate({
			target: ctributariaconfiguracao.idempresa,
			set: {
				...camposAtualizacao,
				atualizadoem: dados.atualizadoem || new Date().toISOString(),
			},
		})
		.returning();

	return registro;
}

export async function atualizarTokenCtributariaConfiguracao(
	idempresa: string,
	dados: {
		tokenjwtcriptografado: string | null;
		tokenexpiraem: string | null;
		atualizadoem?: string | undefined;
	},
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.update(ctributariaconfiguracao)
		.set({
			tokenjwtcriptografado: dados.tokenjwtcriptografado,
			tokenexpiraem: dados.tokenexpiraem,
			atualizadoem: dados.atualizadoem ?? new Date().toISOString(),
		})
		.where(eq(ctributariaconfiguracao.idempresa, idempresa))
		.returning();

	return registro;
}

export async function registrarErroCtributariaConfiguracao(
	idempresa: string,
	ultimoerro: string | null,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.update(ctributariaconfiguracao)
		.set({
			ultimoerro,
			atualizadoem: new Date().toISOString(),
		})
		.where(eq(ctributariaconfiguracao.idempresa, idempresa))
		.returning();

	return registro;
}

export async function listarEmpresasComCtributariaHabilitada(
	tx: ExecutorDbCtributaria = db,
) {
	return tx
		.select(getTableColumns(ctributariaconfiguracao))
		.from(ctributariaconfiguracao)
		.innerJoin(empresa, eq(ctributariaconfiguracao.idempresa, empresa.id))
		.where(
			and(
				eq(ctributariaconfiguracao.habilitado, true),
				eq(empresa.ativo, true),
			),
		)
		.orderBy(asc(ctributariaconfiguracao.criadoem));
}

// ============================================================================
// Envios
// ============================================================================

export async function criarCtributariaEnvio(
	dados: NovoCtributariaEnvio,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.insert(ctributariaenvio)
		.values(dados)
		.returning();

	return registro;
}

export async function atualizarCtributariaEnvio(
	idempresa: string,
	id: string,
	dados: Partial<Omit<NovoCtributariaEnvio, "id" | "idempresa">>,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.update(ctributariaenvio)
		.set(dados)
		.where(
			and(eq(ctributariaenvio.id, id), eq(ctributariaenvio.idempresa, idempresa)),
		)
		.returning();

	return registro;
}

export type ListarCtributariaEnviosParametros = {
	idempresa: string;
	status?: string | undefined;
	tipo?: string | undefined;
	page?: number;
	limit?: number;
};

export async function listarCtributariaEnviosPorEmpresa({
	idempresa,
	status,
	tipo,
	page = 1,
	limit = 20,
}: ListarCtributariaEnviosParametros) {
	const where: SQL[] = [eq(ctributariaenvio.idempresa, idempresa)];

	if (status?.trim()) {
		where.push(eq(ctributariaenvio.status, status.trim()));
	}
	if (tipo?.trim()) {
		where.push(eq(ctributariaenvio.tipo, tipo.trim()));
	}

	const paginaSegura = Math.max(1, page);
	const limiteSeguro = Math.max(1, limit);
	const offset = (paginaSegura - 1) * limiteSeguro;

	const [totalCount, envios] = await Promise.all([
		db
			.select({ value: count() })
			.from(ctributariaenvio)
			.where(and(...where)),
		db
			.select()
			.from(ctributariaenvio)
			.where(and(...where))
			.orderBy(desc(ctributariaenvio.iniciadoem))
			.limit(limiteSeguro)
			.offset(offset),
	]);

	return {
		envios,
		total: totalCount[0]?.value ?? 0,
	};
}

// ============================================================================
// Lotes e Itens
// ============================================================================

export async function upsertCtributariaLote(
	dados: NovoCtributariaLote,
	tx: ExecutorDbCtributaria = db,
) {
	const { id: _id, recebidoem: _recebidoem, ...camposAtualizacao } = dados;

	const [registro] = await tx
		.insert(ctributarialote)
		.values(dados)
		.onConflictDoUpdate({
			target: [ctributarialote.idempresa, ctributarialote.numerolote],
			set: {
				...camposAtualizacao,
				atualizadoem: dados.atualizadoem || new Date().toISOString(),
			},
		})
		.returning();

	return registro;
}

export async function buscarCtributariaLotePorId(
	id: string,
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.select()
		.from(ctributarialote)
		.where(
			and(eq(ctributarialote.id, id), eq(ctributarialote.idempresa, idempresa)),
		)
		.limit(1);

	return registro;
}

export async function buscarCtributariaLotePorNumero(
	idempresa: string,
	numerolote: string,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.select()
		.from(ctributarialote)
		.where(
			and(
				eq(ctributarialote.idempresa, idempresa),
				eq(ctributarialote.numerolote, numerolote),
			),
		)
		.limit(1);

	return registro;
}

export async function atualizarProgressoCtributariaLote(
	idempresa: string,
	id: string,
	dados: Partial<
		Omit<NovoCtributariaLote, "id" | "idempresa" | "numerolote" | "recebidoem">
	>,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.update(ctributarialote)
		.set({
			...dados,
			atualizadoem: dados.atualizadoem ?? new Date().toISOString(),
		})
		.where(
			and(eq(ctributarialote.id, id), eq(ctributarialote.idempresa, idempresa)),
		)
		.returning();

	return registro;
}

/** Itens que ainda impedem o lote de ser considerado concluído. */
const STATUS_ITEM_NAO_CONCLUIDO = ["PENDENTE", "ERRO_APLICACAO"] as const;
/** Itens cuja decisão de revisão não pode ser sobrescrita por reingestão. */
const STATUS_ITEM_DECIDIDO = ["APROVADO", "RECUSADO", "REVERTIDO"] as const;

async function recalcularContadoresLoteNaTransacao(
	idempresa: string,
	idlote: string,
	tx: ExecutorDbCtributaria,
) {
	const [loteAtual] = await tx
		.select({
			id: ctributarialote.id,
			status: ctributarialote.status,
		})
		.from(ctributarialote)
		.where(
			and(
				eq(ctributarialote.id, idlote),
				eq(ctributarialote.idempresa, idempresa),
			),
		)
		.for("update")
		.limit(1);

	if (!loteAtual) return undefined;

	const listaNaoConcluidos = sql.join(
		STATUS_ITEM_NAO_CONCLUIDO.map((s) => sql`${s}`),
		sql`, `,
	);

	const [contadores] = await tx
		.select({
			totalitensrecebidos: sql<number>`COUNT(*)::int`,
			itensdivergentes: sql<number>`COUNT(*) FILTER (WHERE ${ctributarialoteitem.possuidivergencia} = true)::int`,
			itensaprovados: sql<number>`COUNT(*) FILTER (WHERE ${ctributarialoteitem.statusrevisao} = 'APROVADO')::int`,
			itensrecusados: sql<number>`COUNT(*) FILTER (WHERE ${ctributarialoteitem.statusrevisao} = 'RECUSADO')::int`,
			itenspendentes: sql<number>`COUNT(*) FILTER (WHERE ${ctributarialoteitem.statusrevisao} IN (${listaNaoConcluidos}))::int`,
		})
		.from(ctributarialoteitem)
		.where(
			and(
				eq(ctributarialoteitem.idlote, idlote),
				eq(ctributarialoteitem.idempresa, idempresa),
			),
		);

	const totalitensrecebidos = contadores?.totalitensrecebidos ?? 0;
	const itensdivergentes = contadores?.itensdivergentes ?? 0;
	const itensaprovados = contadores?.itensaprovados ?? 0;
	const itensrecusados = contadores?.itensrecusados ?? 0;
	const itenspendentes = contadores?.itenspendentes ?? 0;

	let novoStatus = loteAtual.status;
	if (loteAtual.status !== "RECEBENDO" && loteAtual.status !== "ERRO") {
		if (totalitensrecebidos > 0 && itenspendentes === 0) {
			novoStatus = "CONCLUIDO";
		} else if (itensaprovados + itensrecusados > 0) {
			novoStatus = "PARCIALMENTE_REVISADO";
		} else {
			novoStatus = "AGUARDANDO_REVISAO";
		}
	}

	const [atualizado] = await tx
		.update(ctributarialote)
		.set({
			totalitensrecebidos,
			itensdivergentes,
			itensaprovados,
			itensrecusados,
			status: novoStatus,
			atualizadoem: new Date().toISOString(),
		})
		.where(
			and(
				eq(ctributarialote.id, idlote),
				eq(ctributarialote.idempresa, idempresa),
			),
		)
		.returning();

	return atualizado;
}

/**
 * Recalcula contadores e status do lote. Sempre roda em transação com a linha
 * do lote travada (`FOR UPDATE`), evitando corrida entre aprovações paralelas.
 */
export async function recalcularContadoresCtributariaLote(
	idempresa: string,
	idlote: string,
	tx?: ExecutorDbCtributaria,
) {
	if (tx && tx !== db) {
		return recalcularContadoresLoteNaTransacao(idempresa, idlote, tx);
	}
	return db.transaction((trx) =>
		recalcularContadoresLoteNaTransacao(idempresa, idlote, trx),
	);
}

export type UpsertCtributariaLoteItensTransacaoParametros = {
	idempresa: string;
	idlote: string;
	itens: NovoCtributariaLoteItem[];
	ultimaposicaoconfirmada: number;
	tamanhototal?: number | undefined;
	statusLote?: string | undefined;
};

/** Mantém a última ocorrência de cada `codprod` (a API pode repetir itens). */
function deduplicarItensPorCodprod(
	itens: readonly NovoCtributariaLoteItem[],
): NovoCtributariaLoteItem[] {
	const porCodprod = new Map<string, NovoCtributariaLoteItem>();
	for (const item of itens) {
		porCodprod.set(item.codprod, item);
	}
	return [...porCodprod.values()];
}

function preservarSeDecidido(coluna: SQL, valorNovo: SQL): SQL {
	const listaDecididos = sql.join(
		STATUS_ITEM_DECIDIDO.map((s) => sql`${s}`),
		sql`, `,
	);
	return sql`CASE
		WHEN ${ctributarialoteitem.statusrevisao} IN (${listaDecididos})
			THEN ${coluna}
		ELSE ${valorNovo}
	END`;
}

export async function upsertCtributariaLoteItensEmTransacao({
	idempresa,
	idlote,
	itens,
	ultimaposicaoconfirmada,
	tamanhototal,
	statusLote,
}: UpsertCtributariaLoteItensTransacaoParametros) {
	return db.transaction(async (tx) => {
		const [lote] = await tx
			.select({ id: ctributarialote.id })
			.from(ctributarialote)
			.where(
				and(
					eq(ctributarialote.id, idlote),
					eq(ctributarialote.idempresa, idempresa),
				),
			)
			.for("update")
			.limit(1);

		if (!lote) {
			throw new Error(
				"Lote CTributária não encontrado para a empresa informada.",
			);
		}

		const itensNormalizados = deduplicarItensPorCodprod(itens).map(
			(item) => ({ ...item, idempresa, idlote }),
		);

		for (const sublote of dividirEmChunks(
			itensNormalizados,
			TAMANHO_SUBLOTE_PADRAO,
		)) {
			await tx
				.insert(ctributarialoteitem)
				.values(sublote)
				.onConflictDoUpdate({
					target: [ctributarialoteitem.idlote, ctributarialoteitem.codprod],
					set: {
						idproduto: preservarSeDecidido(
							sql`${ctributarialoteitem.idproduto}`,
							sql`excluded.idproduto`,
						),
						ean: sql`excluded.ean`,
						descricaoapi: sql`excluded.descricaoapi`,
						posicaolote: sql`excluded.posicaolote`,
						statusrevisao: preservarSeDecidido(
							sql`${ctributarialoteitem.statusrevisao}`,
							sql`excluded.statusrevisao`,
						),
						possuidivergencia: preservarSeDecidido(
							sql`${ctributarialoteitem.possuidivergencia}`,
							sql`excluded.possuidivergencia`,
						),
						camposdivergentes: preservarSeDecidido(
							sql`${ctributarialoteitem.camposdivergentes}`,
							sql`excluded.camposdivergentes`,
						),
						snapshotatual: preservarSeDecidido(
							sql`${ctributarialoteitem.snapshotatual}`,
							sql`excluded.snapshotatual`,
						),
						dadosctributaria: preservarSeDecidido(
							sql`${ctributarialoteitem.dadosctributaria}`,
							sql`excluded.dadosctributaria`,
						),
						payloadbruto: sql`excluded.payloadbruto`,
						alertas: preservarSeDecidido(
							sql`${ctributarialoteitem.alertas}`,
							sql`excluded.alertas`,
						),
					},
				});
		}

		const dadosLote: Record<string, unknown> = {
			// Nunca regride o cursor caso um retry reenvie posição menor.
			ultimaposicaoconfirmada: sql`GREATEST(${ctributarialote.ultimaposicaoconfirmada}, ${ultimaposicaoconfirmada})`,
			atualizadoem: new Date().toISOString(),
		};
		if (tamanhototal !== undefined) {
			dadosLote.tamanhototal = tamanhototal;
		}
		if (statusLote !== undefined) {
			dadosLote.status = statusLote;
		}

		await tx
			.update(ctributarialote)
			.set(dadosLote)
			.where(
				and(
					eq(ctributarialote.id, idlote),
					eq(ctributarialote.idempresa, idempresa),
				),
			);

		return recalcularContadoresLoteNaTransacao(idempresa, idlote, tx);
	});
}

export type ListarCtributariaLotesParametros = {
	idempresa: string;
	status?: string | undefined;
	page?: number;
	limit?: number;
};

export async function listarCtributariaLotesPorEmpresa({
	idempresa,
	status,
	page = 1,
	limit = 20,
}: ListarCtributariaLotesParametros) {
	const where: SQL[] = [eq(ctributarialote.idempresa, idempresa)];

	if (status?.trim()) {
		where.push(eq(ctributarialote.status, status.trim()));
	}

	const paginaSegura = Math.max(1, page);
	const limiteSeguro = Math.max(1, limit);
	const offset = (paginaSegura - 1) * limiteSeguro;

	const [totalCount, lotes] = await Promise.all([
		db
			.select({ value: count() })
			.from(ctributarialote)
			.where(and(...where)),
		db
			.select()
			.from(ctributarialote)
			.where(and(...where))
			.orderBy(desc(ctributarialote.recebidoem))
			.limit(limiteSeguro)
			.offset(offset),
	]);

	return {
		lotes,
		total: totalCount[0]?.value ?? 0,
	};
}

export type ListarCtributariaLoteItensParametros = {
	idempresa: string;
	idlote?: string | undefined;
	apenasDivergentes?: boolean | undefined;
	statusrevisao?: string | undefined;
	categoriaFiltro?: string | undefined;
	busca?: string | undefined;
	page?: number;
	limit?: number;
};

export type CtributariaLoteItemListagem = CtributariaLoteItem & {
	nomeproduto: string | null;
	codigoproduto: number | null;
};

function montarFiltroCategoriaDivergencia(categoriaFiltro: string): SQL | null {
	const chave = categoriaFiltro.trim().toUpperCase();
	if (!chave) return null;

	const termos = TERMOS_CATEGORIA_DIVERGENCIA[chave];
	if (termos && termos.length > 0) {
		const condicoes = termos.map((termo) =>
			ilike(sql`${ctributarialoteitem.camposdivergentes}::text`, `%${termo}%`),
		);
		return or(...condicoes) ?? null;
	}

	return ilike(
		sql`${ctributarialoteitem.camposdivergentes}::text`,
		`%${categoriaFiltro.trim()}%`,
	);
}

export async function listarCtributariaLoteItens({
	idempresa,
	idlote,
	apenasDivergentes,
	statusrevisao,
	categoriaFiltro,
	busca,
	page = 1,
	limit = 25,
}: ListarCtributariaLoteItensParametros) {
	const where: SQL[] = [eq(ctributarialoteitem.idempresa, idempresa)];

	if (idlote?.trim()) {
		where.push(eq(ctributarialoteitem.idlote, idlote.trim()));
	}
	if (apenasDivergentes) {
		where.push(eq(ctributarialoteitem.possuidivergencia, true));
	}
	if (statusrevisao?.trim()) {
		where.push(eq(ctributarialoteitem.statusrevisao, statusrevisao.trim()));
	}
	if (categoriaFiltro?.trim()) {
		const filtroCategoria = montarFiltroCategoriaDivergencia(categoriaFiltro);
		if (filtroCategoria) {
			where.push(filtroCategoria);
		}
	}
	if (busca?.trim()) {
		const termo = `%${busca.trim()}%`;
		const condicaoBusca = or(
			ilike(ctributarialoteitem.codprod, termo),
			ilike(ctributarialoteitem.ean, termo),
			ilike(ctributarialoteitem.descricaoapi, termo),
			ilike(produtos.nome, termo),
			ilike(produtos.descricao, termo),
		);
		if (condicaoBusca) {
			where.push(condicaoBusca);
		}
	}

	const condicaoWhere = and(...where);
	const joinProduto = and(
		eq(ctributarialoteitem.idproduto, produtos.id),
		eq(produtos.idempresa, ctributarialoteitem.idempresa),
	);
	const paginaSegura = Math.max(1, page);
	const limiteSeguro = Math.max(1, limit);
	const offset = (paginaSegura - 1) * limiteSeguro;

	const [totalCount, itens] = await Promise.all([
		db
			.select({ value: count() })
			.from(ctributarialoteitem)
			.leftJoin(produtos, joinProduto)
			.where(condicaoWhere),
		db
			.select({
				...getTableColumns(ctributarialoteitem),
				nomeproduto: produtos.nome,
				codigoproduto: produtos.codigo,
			})
			.from(ctributarialoteitem)
			.leftJoin(produtos, joinProduto)
			.where(condicaoWhere)
			.orderBy(
				asc(ctributarialoteitem.posicaolote),
				asc(ctributarialoteitem.codprod),
			)
			.limit(limiteSeguro)
			.offset(offset),
	]);

	return {
		itens: itens as CtributariaLoteItemListagem[],
		total: totalCount[0]?.value ?? 0,
	};
}

export async function buscarCtributariaLoteItensPorIds(
	idempresa: string,
	ids: readonly string[],
	tx: ExecutorDbCtributaria = db,
) {
	if (ids.length === 0) return [];

	const resultados: CtributariaLoteItem[] = [];
	for (const chunk of dividirEmChunks(ids, TAMANHO_CHUNK_IDS)) {
		const registros = await tx
			.select()
			.from(ctributarialoteitem)
			.where(
				and(
					eq(ctributarialoteitem.idempresa, idempresa),
					inArray(ctributarialoteitem.id, chunk),
				),
			);
		resultados.push(...registros);
	}

	return resultados;
}

export async function atualizarStatusRevisaoCtributariaLoteItem(
	idempresa: string,
	id: string,
	dados: {
		statusrevisao: string;
		motivorecusa?: string | null | undefined;
		revisadopor?: string | null | undefined;
		revisadoem?: string | null | undefined;
		snapshotatual?: unknown;
		alertas?: unknown;
	},
	tx: ExecutorDbCtributaria = db,
) {
	const payloadAtualizacao: Partial<NovoCtributariaLoteItem> = {
		statusrevisao: dados.statusrevisao,
	};

	if ("motivorecusa" in dados && dados.motivorecusa !== undefined) {
		payloadAtualizacao.motivorecusa = dados.motivorecusa;
	}
	if ("revisadopor" in dados && dados.revisadopor !== undefined) {
		payloadAtualizacao.revisadopor = dados.revisadopor;
	}
	if ("revisadoem" in dados && dados.revisadoem !== undefined) {
		payloadAtualizacao.revisadoem = dados.revisadoem;
	}
	if ("snapshotatual" in dados && dados.snapshotatual !== undefined) {
		payloadAtualizacao.snapshotatual = dados.snapshotatual;
	}
	if ("alertas" in dados && dados.alertas !== undefined) {
		payloadAtualizacao.alertas = dados.alertas;
	}

	const [registro] = await tx
		.update(ctributarialoteitem)
		.set(payloadAtualizacao)
		.where(
			and(
				eq(ctributarialoteitem.id, id),
				eq(ctributarialoteitem.idempresa, idempresa),
			),
		)
		.returning();

	return registro;
}

// ============================================================================
// Classificação Mercadológica
// ============================================================================

export async function upsertCtributariaClassificacaoMercadologica(
	dados: NovaCtributariaClassificacaoMercadologica,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.insert(ctributariaclassificacaomercadologica)
		.values(dados)
		.onConflictDoUpdate({
			target: [
				ctributariaclassificacaomercadologica.idempresa,
				ctributariaclassificacaomercadologica.codigosecao,
				ctributariaclassificacaomercadologica.codigogrupo,
				ctributariaclassificacaomercadologica.codigosubgrupo,
				ctributariaclassificacaomercadologica.codigofamilia,
			],
			set: {
				descricaosecao: dados.descricaosecao,
				descricaogrupo: dados.descricaogrupo,
				descricaosubgrupo: dados.descricaosubgrupo,
				descricaofamilia: dados.descricaofamilia,
				payloadbruto: dados.payloadbruto ?? null,
				atualizadoem: dados.atualizadoem || new Date().toISOString(),
			},
		})
		.returning();

	return registro;
}

export async function buscarCtributariaClassificacaoPorId(
	id: string,
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
) {
	const [registro] = await tx
		.select()
		.from(ctributariaclassificacaomercadologica)
		.where(
			and(
				eq(ctributariaclassificacaomercadologica.id, id),
				eq(ctributariaclassificacaomercadologica.idempresa, idempresa),
			),
		)
		.limit(1);

	return registro;
}

// ============================================================================
// Seleção de Produtos e Diagnóstico
// ============================================================================

function condicaoProdutoPaiAtivoTipoMercadoria(): SQL {
	return sql`
		COALESCE(${produtos.inativo}, 0) = 0
		AND COALESCE(${produtos.tipo}, 'P') = 'P'
		AND ${produtos.idprodutopai} IS NULL
	`;
}

/**
 * Movimento no produto pai OU em qualquer variação dele. Cada fonte vira dois
 * EXISTS separados (pai direto e via variação) para que o PostgreSQL faça
 * index seek em `idproduto` em vez de varrer todos os movimentos da empresa.
 */
function condicaoElegibilidadeMovimentacao12Meses(): SQL {
	const listaStatusExcluidosNf = sql.join(
		STATUS_NF_EXCLUIDOS_MOVIMENTACAO.map((codigo) => sql`${codigo}`),
		sql`, `,
	);

	const filtroMovimento = sql`COALESCE(me.cancelado, 0) = 0
		AND (
			me.data >= (CURRENT_DATE - INTERVAL '12 months')::date
			OR me.datahora >= NOW() - INTERVAL '12 months'
		)`;

	const filtroNotaFiscal = sql`nf.cancelamento IS NULL
		AND COALESCE(nf.canceladoporevento, 0) = 0
		AND (nf.status IS NULL OR nf.status NOT IN (${listaStatusExcluidosNf}))
		AND COALESCE(
			nf.datahoraemissao,
			nf.emissao::timestamp,
			nf.entradasaida::timestamp,
			nf.datainclusao
		) >= NOW() - INTERVAL '12 months'`;

	const filtroVendaPdv = sql`COALESCE(vpg.cancelada, false) = false
		AND vpg.datacriacao >= NOW() - INTERVAL '12 months'`;

	return sql`(
		${produtos.datacadastro} >= NOW() - INTERVAL '12 months'
		OR EXISTS (
			SELECT 1 FROM ${movimentoestoque} me
			WHERE me.idempresa = ${produtos.idempresa}
				AND me.idproduto = ${produtos.id}
				AND ${filtroMovimento}
		)
		OR EXISTS (
			SELECT 1 FROM "produtos" pv
			INNER JOIN ${movimentoestoque} me
				ON me.idempresa = pv.idempresa AND me.idproduto = pv.id
			WHERE pv.idempresa = ${produtos.idempresa}
				AND pv.idprodutopai = ${produtos.id}
				AND ${filtroMovimento}
		)
		OR EXISTS (
			SELECT 1 FROM ${notafiscalitem} nfi
			INNER JOIN ${notafiscal} nf ON nf.id = nfi.idnotafiscal
			WHERE nfi.idproduto = ${produtos.id}
				AND nf.idempresa = ${produtos.idempresa}
				AND ${filtroNotaFiscal}
		)
		OR EXISTS (
			SELECT 1 FROM "produtos" pv
			INNER JOIN ${notafiscalitem} nfi ON nfi.idproduto = pv.id
			INNER JOIN ${notafiscal} nf ON nf.id = nfi.idnotafiscal
			WHERE pv.idempresa = ${produtos.idempresa}
				AND pv.idprodutopai = ${produtos.id}
				AND nf.idempresa = ${produtos.idempresa}
				AND ${filtroNotaFiscal}
		)
		OR EXISTS (
			SELECT 1 FROM ${vendapdvitem} vpi
			INNER JOIN ${vendapdvgourmet} vpg ON vpg.id = vpi.idvenda
			WHERE vpi.idempresa = ${produtos.idempresa}
				AND vpi.idproduto = ${produtos.id}
				AND vpg.idempresa = ${produtos.idempresa}
				AND ${filtroVendaPdv}
		)
		OR EXISTS (
			SELECT 1 FROM "produtos" pv
			INNER JOIN ${vendapdvitem} vpi
				ON vpi.idempresa = pv.idempresa AND vpi.idproduto = pv.id
			INNER JOIN ${vendapdvgourmet} vpg ON vpg.id = vpi.idvenda
			WHERE pv.idempresa = ${produtos.idempresa}
				AND pv.idprodutopai = ${produtos.id}
				AND vpg.idempresa = ${produtos.idempresa}
				AND ${filtroVendaPdv}
		)
	)`;
}

export async function listarProdutosElegiveisCargaCtributaria(
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
): Promise<Produto[]> {
	return tx
		.select()
		.from(produtos)
		.where(
			and(
				eq(produtos.idempresa, idempresa),
				condicaoProdutoPaiAtivoTipoMercadoria(),
				isNotNull(produtos.codigo),
				condicaoElegibilidadeMovimentacao12Meses(),
			),
		)
		.orderBy(asc(produtos.codigo));
}

export async function listarProdutosPendentesEnvioCtributaria(
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
): Promise<Produto[]> {
	return tx
		.select()
		.from(produtos)
		.where(
			and(
				eq(produtos.idempresa, idempresa),
				eq(produtos.ctributariapendenteenvio, true),
				condicaoProdutoPaiAtivoTipoMercadoria(),
				isNotNull(produtos.codigo),
			),
		)
		.orderBy(asc(produtos.codigo));
}

export async function marcarProdutosEnviadosCtributaria(
	idempresa: string,
	idsProdutos: readonly string[],
	enviadoEm: string = new Date().toISOString(),
	tx: ExecutorDbCtributaria = db,
): Promise<number> {
	if (idsProdutos.length === 0) return 0;

	let totalAtualizados = 0;
	for (const chunk of dividirEmChunks(idsProdutos, TAMANHO_CHUNK_IDS)) {
		const atualizados = await tx
			.update(produtos)
			.set({
				ctributariapendenteenvio: false,
				ctributariaultimoenvioem: enviadoEm,
			})
			.where(
				and(eq(produtos.idempresa, idempresa), inArray(produtos.id, chunk)),
			)
			.returning({ id: produtos.id });

		totalAtualizados += atualizados.length;
	}

	return totalAtualizados;
}

export async function marcarProdutoPendenteEnvioCtributaria(
	idempresa: string,
	idProduto: string,
	tx: ExecutorDbCtributaria = db,
) {
	const [atualizado] = await tx
		.update(produtos)
		.set({
			ctributariapendenteenvio: true,
		})
		.where(
			and(
				eq(produtos.idempresa, idempresa),
				eq(produtos.id, idProduto),
				isNull(produtos.idprodutopai),
			),
		)
		.returning();

	return atualizado;
}

function extrairCodigosProdutoInteirosValidos(
	codigos: readonly (string | number)[],
): number[] {
	const unicos = new Set<number>();

	for (const valor of codigos) {
		if (typeof valor === "number") {
			if (
				Number.isInteger(valor) &&
				valor >= LIMITE_MIN_INT32 &&
				valor <= LIMITE_MAX_INT32
			) {
				unicos.add(valor);
			}
			continue;
		}

		const texto = valor.trim();
		if (!/^-?\d+$/.test(texto)) continue;
		const numero = Number(texto);
		if (
			Number.isSafeInteger(numero) &&
			numero >= LIMITE_MIN_INT32 &&
			numero <= LIMITE_MAX_INT32
		) {
			unicos.add(numero);
		}
	}

	return [...unicos];
}

export async function buscarProdutosPaiPorCodigos(
	idempresa: string,
	codigos: readonly (string | number)[],
	tx: ExecutorDbCtributaria = db,
): Promise<Produto[]> {
	const codigosNumericos = extrairCodigosProdutoInteirosValidos(codigos);
	if (codigosNumericos.length === 0) return [];

	const encontrados: Produto[] = [];
	for (const chunk of dividirEmChunks(codigosNumericos, TAMANHO_CHUNK_IDS)) {
		const registros = await tx
			.select()
			.from(produtos)
			.where(
				and(
					eq(produtos.idempresa, idempresa),
					isNull(produtos.idprodutopai),
					inArray(produtos.codigo, chunk),
				),
			);
		encontrados.push(...registros);
	}

	return encontrados;
}

export async function obterDiagnosticoPreEnvioCtributaria(
	idempresa: string,
	tx: ExecutorDbCtributaria = db,
): Promise<DiagnosticoPreEnvioCtributaria> {
	const elegivel12Meses = condicaoElegibilidadeMovimentacao12Meses();

	const [resultado] = await tx
		.select({
			ativos: sql<number>`COUNT(*)::int`,
			elegiveis12Meses: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.codigo} IS NOT NULL AND ${elegivel12Meses}
			)::int`,
			pendentesEnvio: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.codigo} IS NOT NULL AND ${produtos.ctributariapendenteenvio} = true
			)::int`,
			semCodigo: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.codigo} IS NULL
			)::int`,
			semNcm: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.ncm} IS NULL OR BTRIM(${produtos.ncm}) = ''
			)::int`,
			semEanOuSemGtin: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.ean} IS NULL
					OR BTRIM(${produtos.ean}) !~ '^[0-9]+$'
					OR BTRIM(${produtos.ean}) ~ '^0+$'
			)::int`,
			bloqueadosCtributaria: sql<number>`COUNT(*) FILTER (
				WHERE ${produtos.tributacaobloqueada} = true
			)::int`,
		})
		.from(produtos)
		.where(
			and(
				eq(produtos.idempresa, idempresa),
				condicaoProdutoPaiAtivoTipoMercadoria(),
			),
		);

	return {
		ativos: resultado?.ativos ?? 0,
		elegiveis12Meses: resultado?.elegiveis12Meses ?? 0,
		pendentesEnvio: resultado?.pendentesEnvio ?? 0,
		semCodigo: resultado?.semCodigo ?? 0,
		semNcm: resultado?.semNcm ?? 0,
		semEanOuSemGtin: resultado?.semEanOuSemGtin ?? 0,
		bloqueadosCtributaria: resultado?.bloqueadosCtributaria ?? 0,
	};
}
