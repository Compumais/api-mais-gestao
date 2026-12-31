import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import type { HttpResponse } from "@/model/http-model.js";
import { db } from "@/repositories/connection.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	atualizarSaldoEstoque,
	buscarSaldoEstoquePorCodigoProduto,
	criarSaldoEstoque,
} from "@/repositories/saldo-estoque-repositories.js";
import {
	movimentoestoque,
	notafiscal,
	notafiscalitem,
	produtos,
	vendapdvgourmet,
} from "@/repositories/schema.js";
import { registrarMovimentoEstoque } from "@/service/estoque/registrar-movimento-estoque.js";
import { httpOk, httpProibido } from "@/util/http-util.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import {
	TIPO_DOCUMENTO_ESTOQUE,
	TIPO_ESTOQUE,
	tipoEstoqueAfetouFiscal,
} from "@/util/tipo-estoque.js";

export type BalizarSaldoEstoqueParametros = {
	idempresa: string;
	idusuario: string;
	idsProdutos?: string[] | undefined;
	aplicar?: boolean | undefined;
};

export type PendenciaNfceBalizamento = {
	idnotafiscal: string;
	numero: string | null;
	serie: string | null;
	idproduto: string;
	nomeproduto: string | null;
	quantidadeNfce: number;
	quantidadeBaixadaFiscal: number;
	quantidadeFaltante: number;
};

export type DivergenciaSaldoBalizamento = {
	idproduto: string;
	codigo: number | null;
	nome: string | null;
	saldoAtualOperacional: number;
	saldoHistoricoOperacional: number;
	saldoAtualFiscal: number;
	saldoHistoricoFiscal: number;
	ajustado: boolean;
};

export type ResultadoBalizarSaldoEstoque = {
	aplicado: boolean;
	nfcesVerificadas: number;
	nfcesComPendenciaFiscal: number;
	movimentosFiscaisComplementados: number;
	produtosVerificados: number;
	produtosComDivergencia: number;
	produtosAjustados: number;
	pendenciasNfce: PendenciaNfceBalizamento[];
	divergenciasSaldo: DivergenciaSaldoBalizamento[];
	avisos: string[];
};

const EPSILON = 0.000001;

function parseNum(valor: string | number | null | undefined): number {
	if (valor === null || valor === undefined || valor === "") return 0;
	const n = Number.parseFloat(String(valor).replace(",", "."));
	return Number.isFinite(n) ? n : 0;
}

function arredondar6(valor: number): number {
	return Math.round(valor * 1_000_000) / 1_000_000;
}

function extrairIdVendaDadosImportacao(dados: unknown): string | null {
	if (!dados || typeof dados !== "object") return null;
	const idvenda = (dados as Record<string, unknown>).idvenda;
	return typeof idvenda === "string" && idvenda.trim() ? idvenda.trim() : null;
}

export async function balizarSaldoEstoqueService({
	idempresa,
	idusuario,
	idsProdutos,
	aplicar = false,
}: BalizarSaldoEstoqueParametros): Promise<
	HttpResponse<ResultadoBalizarSaldoEstoque>
> {
	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		idempresa,
	);
	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	const avisos: string[] = [];
	const filtroProdutos =
		idsProdutos && idsProdutos.length > 0 ? new Set(idsProdutos) : null;

	// 1. Conferência das NFC-e autorizadas (produção) e movimentos fiscais
	const nfces = await db
		.select({
			id: notafiscal.id,
			numeronotafiscal: notafiscal.numeronotafiscal,
			serie: notafiscal.serie,
			dadosimportacao: notafiscal.dadosimportacao,
			emissao: notafiscal.emissao,
		})
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.idempresa, idempresa),
				eq(notafiscal.modelo, "65"),
				eq(notafiscal.status, NFE_STATUS.AUTORIZADA),
				ne(sql`COALESCE(${notafiscal.tipoambientenfe}, 1)`, 2),
			),
		);

	const pendenciasNfce: PendenciaNfceBalizamento[] = [];
	let movimentosFiscaisComplementados = 0;

	if (nfces.length > 0) {
		const idsNfces = nfces.map((n) => n.id);
		const vendasVinculadas = await db
			.select({
				id: vendapdvgourmet.id,
				idnotafiscalnfce: vendapdvgourmet.idnotafiscalnfce,
			})
			.from(vendapdvgourmet)
			.where(inArray(vendapdvgourmet.idnotafiscalnfce, idsNfces));

		const vendaPorNfce = new Map<string, string>();
		for (const v of vendasVinculadas) {
			if (v.idnotafiscalnfce) {
				vendaPorNfce.set(v.idnotafiscalnfce, v.id);
			}
		}
		for (const n of nfces) {
			if (!vendaPorNfce.has(n.id)) {
				const idVendaImportacao = extrairIdVendaDadosImportacao(
					n.dadosimportacao,
				);
				if (idVendaImportacao) {
					vendaPorNfce.set(n.id, idVendaImportacao);
				}
			}
		}

		const itensNfces = await db
			.select({
				idnotafiscal: notafiscalitem.idnotafiscal,
				idproduto: notafiscalitem.idproduto,
				descricao: notafiscalitem.descricao,
				quantidade: notafiscalitem.quantidade,
				total: notafiscalitem.total,
			})
			.from(notafiscalitem)
			.where(
				and(
					inArray(notafiscalitem.idnotafiscal, idsNfces),
					isNotNull(notafiscalitem.idproduto),
				),
			);

		const idsOriginais = Array.from(
			new Set([...idsNfces, ...Array.from(vendaPorNfce.values())]),
		);

		const movimentosExistentes =
			idsOriginais.length > 0
				? await db
						.select({
							idoriginal: movimentoestoque.idoriginal,
							idproduto: movimentoestoque.idproduto,
							tipoestoque: movimentoestoque.tipoestoque,
							quantidadesaida: movimentoestoque.quantidadesaida,
							cancelado: movimentoestoque.cancelado,
						})
						.from(movimentoestoque)
						.where(
							and(
								eq(movimentoestoque.idempresa, idempresa),
								inArray(movimentoestoque.idoriginal, idsOriginais),
							),
						)
				: [];

		// Mapa: `${idoriginal}:${idproduto}` -> soma de saídas fiscais
		const saidaFiscalPorOriginalProduto = new Map<string, number>();
		for (const mov of movimentosExistentes) {
			if ((mov.cancelado ?? 0) !== 0) continue;
			if (!mov.idoriginal || !mov.idproduto) continue;
			if (!tipoEstoqueAfetouFiscal(mov.tipoestoque)) continue;
			const chave = `${mov.idoriginal}:${mov.idproduto}`;
			const atual = saidaFiscalPorOriginalProduto.get(chave) ?? 0;
			saidaFiscalPorOriginalProduto.set(
				chave,
				atual + parseNum(mov.quantidadesaida),
			);
		}

		// Agrupa itens por (idnotafiscal, idproduto)
		const itensAgrupadosPorNfce = new Map<
			string,
			{
				idnotafiscal: string;
				idproduto: string;
				nomeproduto: string | null;
				quantidade: number;
				total: number;
			}
		>();

		for (const item of itensNfces) {
			if (!item.idproduto) continue;
			if (filtroProdutos && !filtroProdutos.has(item.idproduto)) continue;
			const qty = parseNum(item.quantidade);
			if (qty <= 0) continue;
			const chave = `${item.idnotafiscal}:${item.idproduto}`;
			const atual = itensAgrupadosPorNfce.get(chave);
			if (atual) {
				atual.quantidade += qty;
				atual.total += parseNum(item.total);
			} else {
				itensAgrupadosPorNfce.set(chave, {
					idnotafiscal: item.idnotafiscal,
					idproduto: item.idproduto,
					nomeproduto: item.descricao,
					quantidade: qty,
					total: parseNum(item.total),
				});
			}
		}

		const nfcePorId = new Map(nfces.map((n) => [n.id, n]));

		for (const grupo of itensAgrupadosPorNfce.values()) {
			const nota = nfcePorId.get(grupo.idnotafiscal);
			if (!nota) continue;
			const idVenda = vendaPorNfce.get(nota.id);
			const qtdFiscalNota =
				saidaFiscalPorOriginalProduto.get(`${nota.id}:${grupo.idproduto}`) ?? 0;
			const qtdFiscalVenda = idVenda
				? (saidaFiscalPorOriginalProduto.get(
						`${idVenda}:${grupo.idproduto}`,
					) ?? 0)
				: 0;
			const qtdBaixadaFiscal = arredondar6(qtdFiscalNota + qtdFiscalVenda);
			const faltante = arredondar6(grupo.quantidade - qtdBaixadaFiscal);

			if (faltante > EPSILON) {
				pendenciasNfce.push({
					idnotafiscal: nota.id,
					numero: nota.numeronotafiscal,
					serie: nota.serie,
					idproduto: grupo.idproduto,
					nomeproduto: grupo.nomeproduto,
					quantidadeNfce: arredondar6(grupo.quantidade),
					quantidadeBaixadaFiscal: qtdBaixadaFiscal,
					quantidadeFaltante: faltante,
				});

				if (aplicar) {
					try {
						const movimento = await registrarMovimentoEstoque({
							idempresa,
							idproduto: grupo.idproduto,
							quantidade: faltante.toFixed(6),
							sentido: "saida",
							tipoestoque: TIPO_ESTOQUE.FISCAL,
							tipodocumento: idVenda
								? TIPO_DOCUMENTO_ESTOQUE.PDV
								: TIPO_DOCUMENTO_ESTOQUE.NOTA_FISCAL,
							idoriginal: idVenda ?? nota.id,
							iditemoriginal: grupo.idproduto,
							valortotal: grupo.total.toFixed(2),
							observacao: "Balizamento NFC-e",
							permitirSemLote: true,
							permitirSaldoNegativo: true,
						});
						if (movimento) {
							movimentosFiscaisComplementados++;
						}
					} catch (erro) {
						const msg =
							erro instanceof Error ? erro.message : "erro desconhecido";
						avisos.push(
							`Falha ao complementar baixa fiscal NFC-e ${nota.numeronotafiscal ?? nota.id} (${grupo.nomeproduto ?? grupo.idproduto}): ${msg}`,
						);
					}
				}
			}
		}
	}

	// 2. Conferência do saldo atual (saldoestoque) × histórico (movimentoestoque)
	const filtroSqlProdutos =
		idsProdutos && idsProdutos.length > 0
			? sql`AND p.id IN (${sql.join(
					idsProdutos.map((id) => sql`${id}`),
					sql`, `,
				)})`
			: sql``;

	const linhas = await db.execute(sql`
		WITH historico AS (
			SELECT
				me.idproduto,
				COALESCE(SUM(
					CASE
						WHEN me.tipoestoque IN (0, 2)
						THEN COALESCE(me.quantidadeentrada::numeric, 0) - COALESCE(me.quantidadesaida::numeric, 0)
						ELSE 0
					END
				), 0) AS historico_operacional,
				COALESCE(SUM(
					CASE
						WHEN me.tipoestoque IN (1, 2)
						THEN COALESCE(me.quantidadeentrada::numeric, 0) - COALESCE(me.quantidadesaida::numeric, 0)
						ELSE 0
					END
				), 0) AS historico_fiscal
			FROM movimentoestoque me
			WHERE me.idempresa = ${idempresa}
				AND COALESCE(me.cancelado, 0) = 0
				AND me.idproduto IS NOT NULL
			GROUP BY me.idproduto
		)
		SELECT
			p.id AS idproduto,
			p.codigo,
			p.nome,
			p.ncm,
			p.unidademedida,
			se.id AS idsaldo,
			COALESCE(se.quantidade::numeric, 0) AS saldo_operacional,
			COALESCE(se.quantidadefiscal::numeric, 0) AS saldo_fiscal,
			COALESCE(h.historico_operacional, 0) AS historico_operacional,
			COALESCE(h.historico_fiscal, 0) AS historico_fiscal
		FROM produtos p
		LEFT JOIN saldoestoque se
			ON se.idempresa = p.idempresa
			AND se.codigoproduto = p.codigo::text
		LEFT JOIN historico h
			ON h.idproduto = p.id
		WHERE p.idempresa = ${idempresa}
			AND p.codigo IS NOT NULL
			${filtroSqlProdutos}
		ORDER BY p.nome ASC
	`);

	const rows = (
		Array.isArray(linhas)
			? linhas
			: ((linhas as { rows?: unknown[] }).rows ?? [])
	) as Array<{
		idproduto: string;
		codigo: number | null;
		nome: string | null;
		ncm: string | null;
		unidademedida: string | null;
		idsaldo: number | null;
		saldo_operacional: string | number;
		saldo_fiscal: string | number;
		historico_operacional: string | number;
		historico_fiscal: string | number;
	}>;

	const divergenciasSaldo: DivergenciaSaldoBalizamento[] = [];
	let produtosAjustados = 0;
	const dataIso = new Date().toISOString().slice(0, 10);

	for (const row of rows) {
		const saldoAtualOp = arredondar6(parseNum(row.saldo_operacional));
		const saldoAtualFis = arredondar6(parseNum(row.saldo_fiscal));
		const histOp = arredondar6(parseNum(row.historico_operacional));
		const histFis = arredondar6(parseNum(row.historico_fiscal));

		const difOp = Math.abs(saldoAtualOp - histOp);
		const difFis = Math.abs(saldoAtualFis - histFis);

		if (difOp <= EPSILON && difFis <= EPSILON) {
			continue;
		}

		let ajustado = false;
		if (aplicar && row.codigo != null) {
			const codigoStr = String(row.codigo);
			const existente =
				row.idsaldo != null
					? { id: row.idsaldo }
					: await buscarSaldoEstoquePorCodigoProduto(idempresa, codigoStr);

			if (existente) {
				await atualizarSaldoEstoque(existente.id, {
					quantidade: histOp.toFixed(6),
					quantidadefiscal: histFis.toFixed(6),
					ultimaalteracao: dataIso,
					currenttimemillis: Date.now(),
				});
			} else {
				await criarSaldoEstoque({
					idempresa,
					codigoproduto: codigoStr,
					nomeproduto: row.nome ?? null,
					ncm: row.ncm ?? null,
					unidademedida: row.unidademedida ?? null,
					quantidade: histOp.toFixed(6),
					quantidadefiscal: histFis.toFixed(6),
					ultimaalteracao: dataIso,
					currenttimemillis: Date.now(),
				});
			}
			ajustado = true;
			produtosAjustados++;
		}

		divergenciasSaldo.push({
			idproduto: row.idproduto,
			codigo: row.codigo,
			nome: row.nome,
			saldoAtualOperacional: saldoAtualOp,
			saldoHistoricoOperacional: histOp,
			saldoAtualFiscal: saldoAtualFis,
			saldoHistoricoFiscal: histFis,
			ajustado,
		});
	}

	const nfcesComPendenciaFiscal = new Set(
		pendenciasNfce.map((p) => p.idnotafiscal),
	).size;

	return httpOk({
		aplicado: aplicar,
		nfcesVerificadas: nfces.length,
		nfcesComPendenciaFiscal,
		movimentosFiscaisComplementados,
		produtosVerificados: rows.length,
		produtosComDivergencia: divergenciasSaldo.length,
		produtosAjustados,
		pendenciasNfce,
		divergenciasSaldo,
		avisos,
	});
}
