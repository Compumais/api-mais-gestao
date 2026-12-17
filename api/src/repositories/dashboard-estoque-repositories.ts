import { sql } from "drizzle-orm";
import { calcularVariacaoPct } from "@/util/dashboard-periodo.js";
import { hojeBrasiliaIsoDate } from "@/util/data-hora-brasilia.js";
import {
	type AgrupamentoEstoqueDashboard,
	arredondarNumero,
	type DeltaLinhaTempoEstoque,
	montarJanelaEstoqueDashboard,
	montarLinhaTempoEstoque,
	type PontoLinhaTempoEstoque,
} from "@/util/linha-tempo-estoque.js";
import { db } from "./connection.js";

export type PosicaoEstoqueDashboard = {
	quantidade: number;
	valor: number;
	referencia: string;
};

export type ProdutoEntradaEstoque = {
	idproduto: string;
	codigo: string | null;
	nome: string;
	quantidade: number;
	valor: number;
};

export type MovimentoEstoqueResumo = {
	quantidade: number;
	valor: number;
};

export type DashboardEstoqueResposta = {
	estoqueMesPassado: PosicaoEstoqueDashboard;
	estoqueMesAtual: PosicaoEstoqueDashboard;
	variacaoQuantidadePct: number | null;
	variacaoValorPct: number | null;
	entradas: MovimentoEstoqueResumo;
	saidas: MovimentoEstoqueResumo;
	produtosMaisEntraram: ProdutoEntradaEstoque[];
	agrupamento: AgrupamentoEstoqueDashboard;
	linhaTempo: PontoLinhaTempoEstoque[];
};

type LinhaConsultaEstoque = {
	qtd_passado: string | number | null;
	valor_passado: string | number | null;
	qtd_atual: string | number | null;
	valor_atual: string | number | null;
	qtd_entradas: string | number | null;
	valor_entradas: string | number | null;
	qtd_saidas: string | number | null;
	valor_saidas: string | number | null;
	qtd_abertura: string | number | null;
	valor_abertura: string | number | null;
	top: unknown;
	deltas: unknown;
};

type ItemTopJson = {
	idproduto?: string;
	codigo?: string | null;
	nome?: string;
	quantidade?: string | number | null;
	valor?: string | number | null;
};

type ItemDeltaJson = {
	referencia?: string;
	deltaQuantidade?: string | number | null;
	deltaValor?: string | number | null;
};

function numero(valor: unknown): number {
	if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
	if (typeof valor === "string") {
		const convertido = Number.parseFloat(valor);
		return Number.isFinite(convertido) ? convertido : 0;
	}
	return 0;
}

function linhas<T>(resultado: unknown): T[] {
	if (resultado && typeof resultado === "object" && "rows" in resultado) {
		const rows = (resultado as { rows?: unknown }).rows;
		if (Array.isArray(rows)) return rows as T[];
	}
	return Array.isArray(resultado) ? (resultado as T[]) : [];
}

function comoLista<T>(valor: unknown): T[] {
	if (typeof valor === "string") {
		try {
			return comoLista<T>(JSON.parse(valor) as unknown);
		} catch {
			return [];
		}
	}
	return Array.isArray(valor) ? (valor as T[]) : [];
}

function posicao(
	quantidade: unknown,
	valor: unknown,
	referencia: string,
): PosicaoEstoqueDashboard {
	return {
		quantidade: arredondarNumero(numero(quantidade), 4),
		valor: arredondarNumero(numero(valor), 2),
		referencia,
	};
}

function resumoMovimento(
	quantidade: unknown,
	valor: unknown,
): MovimentoEstoqueResumo {
	return {
		quantidade: arredondarNumero(numero(quantidade), 4),
		valor: arredondarNumero(numero(valor), 2),
	};
}

/**
 * Posição do estoque operacional.
 * A quantidade de hoje vem do saldo. Datas anteriores descontam os movimentos
 * posteriores, então um estoque inicial sem movimento continua na linha do tempo.
 * O valor usa o custo médio atual: último custoproduto ou, na falta, o custo do cadastro.
 */
export async function buscarDashboardEstoque(params: {
	idempresa: string;
	agrupamento: AgrupamentoEstoqueDashboard;
	agora?: Date;
}): Promise<DashboardEstoqueResposta> {
	const hoje = hojeBrasiliaIsoDate(params.agora);
	const janela = montarJanelaEstoqueDashboard(hoje, params.agrupamento);
	const referenciaTempo =
		params.agrupamento === "mes"
			? sql`to_char(m.dia, 'YYYY-MM')`
			: sql`m.dia::text`;

	const resultado = await db.execute(sql`
		WITH mov AS MATERIALIZED (
			SELECT
				me.idproduto,
				COALESCE(me.data, me.datahora::date) AS dia,
				COALESCE(me.quantidadeentrada::numeric, 0) AS entrada,
				COALESCE(me.quantidadesaida::numeric, 0) AS saida,
				(
					COALESCE(me.quantidadeentrada::numeric, 0)
					- COALESCE(me.quantidadesaida::numeric, 0)
				) AS delta
			FROM movimentoestoque me
			WHERE me.idempresa = ${params.idempresa}
				AND COALESCE(me.cancelado, 0) = 0
				AND me.tipoestoque IN (0, 2)
				AND me.idproduto IS NOT NULL
				AND COALESCE(me.data, me.datahora::date) IS NOT NULL
		),
		saldo_codigo AS MATERIALIZED (
			SELECT
				se.codigoproduto,
				SUM(COALESCE(se.quantidade::numeric, 0)) AS quantidade
			FROM saldoestoque se
			WHERE se.idempresa = ${params.idempresa}
			GROUP BY se.codigoproduto
		),
		produto AS MATERIALIZED (
			SELECT
				p.id AS idproduto,
				CASE
					WHEN p.codigo IS NULL THEN 0::numeric
					WHEN ROW_NUMBER() OVER (
						PARTITION BY p.codigo
						ORDER BY COALESCE(p.inativo, 0), p.id
					) = 1 THEN COALESCE(s.quantidade, 0)
					ELSE 0::numeric
				END AS qtd_saldo
			FROM produtos p
			LEFT JOIN saldo_codigo s
				ON p.codigo IS NOT NULL
				AND s.codigoproduto = p.codigo::text
			WHERE p.idempresa = ${params.idempresa}
		),
		relevante AS MATERIALIZED (
			SELECT pr.idproduto, pr.qtd_saldo
			FROM produto pr
			WHERE pr.qtd_saldo <> 0
				OR EXISTS (
					SELECT 1 FROM mov m WHERE m.idproduto = pr.idproduto
				)
		),
		custo AS MATERIALIZED (
			SELECT
				r.idproduto,
				r.qtd_saldo,
				COALESCE(
					NULLIF(ult.customedio, 0),
					NULLIF(p.customedioinicial::numeric, 0),
					NULLIF(p.custoaquisicao::numeric, 0),
					0
				) AS unitario
			FROM relevante r
			JOIN produtos p ON p.id = r.idproduto
			LEFT JOIN LATERAL (
				SELECT COALESCE(cp.customedio, cp.custoaquisicao, cp.custo, 0)::numeric AS customedio
				FROM custoproduto cp
				WHERE cp.idproduto = r.idproduto
				ORDER BY cp.datahora DESC
				LIMIT 1
			) ult ON true
		),
		carteira AS MATERIALIZED (
			SELECT
				c.idproduto,
				c.qtd_saldo,
				c.unitario,
				COALESCE(SUM(m.delta) FILTER (WHERE m.dia > ${janela.fimMesPassado}::date), 0) AS delta_apos_passado,
				COALESCE(SUM(m.delta) FILTER (WHERE m.dia > ${janela.hoje}::date), 0) AS delta_apos_hoje,
				COALESCE(SUM(m.delta) FILTER (WHERE m.dia >= ${janela.inicioJanela}::date), 0) AS delta_desde_janela
			FROM custo c
			LEFT JOIN mov m ON m.idproduto = c.idproduto
			GROUP BY c.idproduto, c.qtd_saldo, c.unitario
		),
		saldo_sem_cadastro AS (
			SELECT COALESCE(SUM(s.quantidade), 0) AS quantidade
			FROM saldo_codigo s
			WHERE NOT EXISTS (
				SELECT 1
				FROM produtos p
				WHERE p.idempresa = ${params.idempresa}
					AND p.codigo IS NOT NULL
					AND p.codigo::text = s.codigoproduto
			)
		)
		SELECT
			(
				COALESCE((SELECT SUM(qtd_saldo - delta_apos_passado) FROM carteira), 0)
				+ (SELECT quantidade FROM saldo_sem_cadastro)
			)::text AS qtd_passado,
			COALESCE((
				SELECT SUM((qtd_saldo - delta_apos_passado) * unitario) FROM carteira
			), 0)::text AS valor_passado,
			(
				COALESCE((SELECT SUM(qtd_saldo - delta_apos_hoje) FROM carteira), 0)
				+ (SELECT quantidade FROM saldo_sem_cadastro)
			)::text AS qtd_atual,
			COALESCE((
				SELECT SUM((qtd_saldo - delta_apos_hoje) * unitario) FROM carteira
			), 0)::text AS valor_atual,
			COALESCE((
				SELECT SUM(m.entrada)
				FROM mov m
				WHERE m.dia >= ${janela.inicioMesAtual}::date
					AND m.dia <= ${janela.hoje}::date
			), 0)::text AS qtd_entradas,
			COALESCE((
				SELECT SUM(m.entrada * COALESCE(c.unitario, 0))
				FROM mov m
				LEFT JOIN custo c ON c.idproduto = m.idproduto
				WHERE m.dia >= ${janela.inicioMesAtual}::date
					AND m.dia <= ${janela.hoje}::date
			), 0)::text AS valor_entradas,
			COALESCE((
				SELECT SUM(m.saida)
				FROM mov m
				WHERE m.dia >= ${janela.inicioMesAtual}::date
					AND m.dia <= ${janela.hoje}::date
			), 0)::text AS qtd_saidas,
			COALESCE((
				SELECT SUM(m.saida * COALESCE(c.unitario, 0))
				FROM mov m
				LEFT JOIN custo c ON c.idproduto = m.idproduto
				WHERE m.dia >= ${janela.inicioMesAtual}::date
					AND m.dia <= ${janela.hoje}::date
			), 0)::text AS valor_saidas,
			(
				COALESCE((SELECT SUM(qtd_saldo - delta_desde_janela) FROM carteira), 0)
				+ (SELECT quantidade FROM saldo_sem_cadastro)
			)::text AS qtd_abertura,
			COALESCE((
				SELECT SUM((qtd_saldo - delta_desde_janela) * unitario) FROM carteira
			), 0)::text AS valor_abertura,
			COALESCE((
				SELECT json_agg(json_build_object(
					'idproduto', t.idproduto,
					'codigo', t.codigo,
					'nome', t.nome,
					'quantidade', t.quantidade::text,
					'valor', t.valor::text
				) ORDER BY t.quantidade DESC, t.nome)
				FROM (
					SELECT
						p.id AS idproduto,
						p.codigo::text AS codigo,
						COALESCE(p.nome, 'Sem nome') AS nome,
						SUM(m.entrada) AS quantidade,
						SUM(m.entrada * COALESCE(c.unitario, 0)) AS valor
					FROM mov m
					JOIN produtos p
						ON p.id = m.idproduto
						AND p.idempresa = ${params.idempresa}
					LEFT JOIN custo c ON c.idproduto = m.idproduto
					WHERE m.dia >= ${janela.inicioMesAtual}::date
						AND m.dia <= ${janela.hoje}::date
						AND m.entrada <> 0
					GROUP BY p.id, p.codigo, p.nome
					ORDER BY SUM(m.entrada) DESC, p.nome
					LIMIT 10
				) t
			), '[]'::json) AS top,
			COALESCE((
				SELECT json_agg(json_build_object(
					'referencia', d.referencia,
					'deltaQuantidade', d.delta_qtd::text,
					'deltaValor', d.delta_valor::text
				) ORDER BY d.referencia)
				FROM (
					SELECT
						${referenciaTempo} AS referencia,
						SUM(m.delta) AS delta_qtd,
						SUM(m.delta * COALESCE(c.unitario, 0)) AS delta_valor
					FROM mov m
					LEFT JOIN custo c ON c.idproduto = m.idproduto
					WHERE m.dia >= ${janela.inicioJanela}::date
						AND m.dia <= ${janela.hoje}::date
					GROUP BY 1
				) d
			), '[]'::json) AS deltas
	`);

	const linha = linhas<LinhaConsultaEstoque>(resultado)[0];
	const estoqueMesPassado = posicao(
		linha?.qtd_passado,
		linha?.valor_passado,
		janela.fimMesPassado,
	);
	const estoqueMesAtual = posicao(
		linha?.qtd_atual,
		linha?.valor_atual,
		janela.hoje,
	);

	const produtosMaisEntraram = comoLista<ItemTopJson>(linha?.top).flatMap(
		(item) => {
			if (!item.idproduto) return [];
			return [
				{
					idproduto: item.idproduto,
					codigo: item.codigo ?? null,
					nome: item.nome?.trim() || "Sem nome",
					quantidade: arredondarNumero(numero(item.quantidade), 4),
					valor: arredondarNumero(numero(item.valor), 2),
				},
			];
		},
	);

	const deltas = comoLista<ItemDeltaJson>(linha?.deltas).flatMap(
		(item): DeltaLinhaTempoEstoque[] => {
			if (!item.referencia) return [];
			return [
				{
					referencia: item.referencia,
					deltaQuantidade: numero(item.deltaQuantidade),
					deltaValor: numero(item.deltaValor),
				},
			];
		},
	);

	return {
		estoqueMesPassado,
		estoqueMesAtual,
		variacaoQuantidadePct: calcularVariacaoPct(
			estoqueMesAtual.quantidade,
			estoqueMesPassado.quantidade,
		),
		variacaoValorPct: calcularVariacaoPct(
			estoqueMesAtual.valor,
			estoqueMesPassado.valor,
		),
		entradas: resumoMovimento(linha?.qtd_entradas, linha?.valor_entradas),
		saidas: resumoMovimento(linha?.qtd_saidas, linha?.valor_saidas),
		produtosMaisEntraram,
		agrupamento: params.agrupamento,
		linhaTempo: montarLinhaTempoEstoque({
			referencias: janela.referencias,
			aberturaQuantidade: numero(linha?.qtd_abertura),
			aberturaValor: numero(linha?.valor_abertura),
			deltas,
		}),
	};
}
