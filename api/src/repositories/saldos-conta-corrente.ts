import { and, eq, sql } from "drizzle-orm";
import type {
	ContaCorrenteLancamento,
	NovaContaCorrenteLancamento,
} from "@/model/conta-corrente-lancamento-model.js";
import {
	contacorrente,
	contacorrentelancamento as movimentos,
} from "../../drizzle/schema.js";
import type { db } from "./connection.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Regra única de sinal do saldo, usada pelo recálculo completo, pelo
 * incremental e pelos testes. O sinal vem do tipo (C/E entrada, D/S saída),
 * normalizado com trim + maiúsculas; `valor` é magnitude, por isso ABS:
 * saída gravada com valor negativo continua subtraindo (antes virava soma
 * e inflava o saldo no dobro). Tipo fora de C/E/D/S ou valor nulo entra
 * como zero e é reportado como linha ignorada, sem derrubar as demais.
 * A coluna `debito` é legada: nenhum fluxo grava saída nela (só CRUD
 * genérico a expõe), então ela NÃO entra na soma para não duplicar com
 * `valor`; linhas com debito preenchido e valor zerado são apenas
 * contadas no resultado do recálculo completo para diagnóstico.
 */
export function movimentoSaldo(
	tipo: string | null | undefined,
	valor: string | number | null | undefined,
): { movimento: number; ignorada: boolean } {
	const normalizado = (tipo ?? "").trim().toUpperCase();
	const numero = valor == null ? Number.NaN : Number(valor);
	if (!["C", "E", "D", "S"].includes(normalizado) || !Number.isFinite(numero))
		return { movimento: 0, ignorada: true };
	const magnitude = Math.abs(numero);
	return {
		movimento:
			normalizado === "C" || normalizado === "E" ? magnitude : -magnitude,
		ignorada: false,
	};
}

// Serializa as escritas por conta, inclusive quando ainda não existem movimentos.
async function bloquearConta(tx: Tx, conta: string, empresa?: string) {
	const [registro] = await tx
		.select({ id: contacorrente.id })
		.from(contacorrente)
		.where(
			and(
				eq(contacorrente.id, conta),
				empresa ? eq(contacorrente.idempresa, empresa) : undefined,
			),
		)
		.for("no key update");
	if (!registro) throw new Error("Conta corrente indisponível");
	const [primeiro] = await tx
		.select({ saldo: movimentos.saldoanterior })
		.from(movimentos)
		.where(eq(movimentos.idcontacorrente, conta))
		.orderBy(
			movimentos.datahora,
			sql`${movimentos.currenttimemillis} asc nulls first`,
			movimentos.id,
		)
		.limit(1);
	return primeiro?.saldo ?? "0";
}

// A abertura deve ser capturada antes de inserir, excluir ou mover o primeiro item.
// A janela usa o extrato completo, mas só persiste diferenças a partir da alteração.
async function recalcular(
	tx: Tx,
	conta: string,
	abertura: string,
	inicio: ContaCorrenteLancamento,
) {
	await tx.execute(sql`
    WITH valores AS (
      SELECT id, datahora, currenttimemillis,
        CASE WHEN UPPER(BTRIM(tipo::text)) IN ('C','E') THEN ABS(COALESCE(valor, 0))
             WHEN UPPER(BTRIM(tipo::text)) IN ('D','S') THEN -ABS(COALESCE(valor, 0))
             ELSE 0 END AS movimento
      FROM contacorrentelancamento
      WHERE idcontacorrente = ${conta}
    ), acumulados AS (
      SELECT *, ${abertura}::numeric + SUM(movimento) OVER ordem AS saldo
      FROM valores
      WINDOW ordem AS (
        ORDER BY datahora, currenttimemillis NULLS FIRST, id ROWS UNBOUNDED PRECEDING
      )
    )
    UPDATE contacorrentelancamento l
    SET saldoanterior = a.saldo - a.movimento, saldoatual = a.saldo
    FROM acumulados a
    WHERE l.id = a.id
      AND (COALESCE(a.datahora, 'infinity'::date), COALESCE(a.currenttimemillis, -1), a.id)
       >= (COALESCE(${inicio.datahora}::date, 'infinity'::date),
           COALESCE(${inicio.currenttimemillis}::bigint, -1), ${inicio.id}::text)
      AND (l.saldoanterior, l.saldoatual) IS DISTINCT FROM (a.saldo - a.movimento, a.saldo)
 `);
}

async function obter(tx: Tx, id: string) {
	const [registro] = await tx
		.select()
		.from(movimentos)
		.where(eq(movimentos.id, id));
	return registro;
}

export async function inserirComSaldo(
	tx: Tx,
	dados: NovaContaCorrenteLancamento,
	empresa?: string,
) {
	const abertura = await bloquearConta(tx, dados.idcontacorrente, empresa);
	const [novo] = await tx
		.insert(movimentos)
		.values({ ...dados, currenttimemillis: Date.now() })
		.returning();
	if (!novo) throw new Error("Não foi possível gravar a movimentação");
	await recalcular(tx, novo.idcontacorrente, abertura, novo);
	return obter(tx, novo.id);
}

export async function alterarComSaldo(
	tx: Tx,
	id: string,
	empresa: string,
	dados?: Partial<NovaContaCorrenteLancamento>,
) {
	const [alvo] = await tx
		.select({ conta: movimentos.idcontacorrente })
		.from(movimentos)
		.innerJoin(contacorrente, eq(contacorrente.id, movimentos.idcontacorrente))
		.where(and(eq(movimentos.id, id), eq(contacorrente.idempresa, empresa)));
	if (!alvo) return null;
	const abertura = await bloquearConta(tx, alvo.conta, empresa);
	const anterior = await obter(tx, id);
	if (!anterior) return null;
	if (!dados) {
		await tx.delete(movimentos).where(eq(movimentos.id, id));
		await recalcular(tx, alvo.conta, abertura, anterior);
		return anterior;
	}
	const [novo] = await tx
		.update(movimentos)
		.set({
			...dados,
			id: undefined,
			idcontacorrente: undefined,
			currenttimemillis: undefined,
			saldoanterior: undefined,
			saldoatual: undefined,
		})
		.where(eq(movimentos.id, id))
		.returning();
	if (!novo) throw new Error("Não foi possível gravar a movimentação");
	if (
		novo.valor === anterior.valor &&
		novo.tipo === anterior.tipo &&
		novo.datahora === anterior.datahora
	)
		return novo;
	await recalcular(
		tx,
		alvo.conta,
		abertura,
		(novo.datahora ?? "~") < (anterior.datahora ?? "~") ? novo : anterior,
	);
	return obter(tx, id);
}

export type RecalculoSaldoDesdeInicio = {
	linhas: number;
	linhasIgnoradas: number;
	linhasAlteradas: number;
	linhasFuturas: number;
	linhasComDebitoSemValor: number;
	saldoInicial: string;
	saldoFinal: string | null;
};

function numeroSql(valor: unknown): number {
	const numero = Number(valor);
	return Number.isFinite(numero) ? numero : 0;
}

function linhasExecucao(resultado: unknown): Record<string, unknown>[] {
	if (Array.isArray(resultado)) return resultado as Record<string, unknown>[];
	if (
		resultado &&
		typeof resultado === "object" &&
		"rows" in resultado &&
		Array.isArray((resultado as { rows?: unknown }).rows)
	) {
		return (resultado as { rows: Record<string, unknown>[] }).rows;
	}
	return [];
}

// Reescreve o extrato inteiro a partir da movimentação mais antiga.
// Linha sem tipo C/E/D/S ou sem valor não derruba o saldo das demais: entra como zero.
export async function recalcularSaldoDesdeInicio(
	tx: Tx,
	conta: string,
): Promise<RecalculoSaldoDesdeInicio> {
	await bloquearConta(tx, conta);
	const resultado = await tx.execute(sql`
		WITH primeiro AS (
			SELECT saldoanterior
			FROM contacorrentelancamento
			WHERE idcontacorrente = ${conta}
			ORDER BY datahora ASC NULLS LAST, currenttimemillis ASC NULLS FIRST, id ASC
			LIMIT 1
		),
		valores AS (
			SELECT
				id,
				datahora,
				currenttimemillis,
				CASE
					WHEN UPPER(BTRIM(tipo::text)) IN ('C', 'E') THEN ABS(COALESCE(valor, 0))
					WHEN UPPER(BTRIM(tipo::text)) IN ('D', 'S') THEN -ABS(COALESCE(valor, 0))
					ELSE 0
				END AS movimento,
				(
					UPPER(BTRIM(COALESCE(tipo::text, ''))) NOT IN ('C', 'E', 'D', 'S')
					OR valor IS NULL
				) AS ignorada,
				(datahora IS NOT NULL AND datahora > CURRENT_DATE) AS futura,
				(debito IS NOT NULL AND debito <> 0 AND COALESCE(valor, 0) = 0)
					AS debito_sem_valor
			FROM contacorrentelancamento
			WHERE idcontacorrente = ${conta}
		),
		acumulados AS (
			SELECT
				*,
				COALESCE((SELECT saldoanterior FROM primeiro), 0)
					+ SUM(movimento) OVER (
						ORDER BY datahora ASC NULLS LAST,
							currenttimemillis ASC NULLS FIRST,
							id ASC
						ROWS UNBOUNDED PRECEDING
					) AS saldo
			FROM valores
		),
		gravados AS (
			UPDATE contacorrentelancamento l
			SET saldoanterior = a.saldo - a.movimento,
				saldoatual = a.saldo
			FROM acumulados a
			WHERE l.id = a.id
				AND (l.saldoanterior, l.saldoatual)
					IS DISTINCT FROM (a.saldo - a.movimento, a.saldo)
			RETURNING l.id
		)
		SELECT
			(SELECT COUNT(*) FROM valores)::int AS linhas,
			(SELECT COUNT(*) FROM valores WHERE ignorada)::int AS linhas_ignoradas,
			(SELECT COUNT(*) FROM gravados)::int AS linhas_alteradas,
			(SELECT COUNT(*) FROM valores WHERE futura)::int AS linhas_futuras,
			(SELECT COUNT(*) FROM valores WHERE debito_sem_valor)::int
				AS linhas_com_debito_sem_valor,
			COALESCE((SELECT saldoanterior FROM primeiro), 0)::text AS saldo_inicial,
			(
				SELECT a.saldo
				FROM acumulados a
				ORDER BY a.datahora DESC NULLS FIRST,
					a.currenttimemillis DESC NULLS LAST,
					a.id DESC
				LIMIT 1
			)::text AS saldo_final
	`);
	const linha = linhasExecucao(resultado)[0] ?? {};
	return {
		linhas: numeroSql(linha.linhas),
		linhasIgnoradas: numeroSql(linha.linhas_ignoradas),
		linhasAlteradas: numeroSql(linha.linhas_alteradas),
		linhasFuturas: numeroSql(linha.linhas_futuras),
		linhasComDebitoSemValor: numeroSql(linha.linhas_com_debito_sem_valor),
		saldoInicial: String(linha.saldo_inicial ?? "0"),
		saldoFinal: linha.saldo_final == null ? null : String(linha.saldo_final),
	};
}
