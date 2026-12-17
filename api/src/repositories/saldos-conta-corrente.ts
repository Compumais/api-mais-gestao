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
        CASE WHEN tipo IN ('C','E') THEN valor
             WHEN tipo IN ('D','S') THEN -valor END AS movimento
      FROM contacorrentelancamento
      WHERE idcontacorrente = ${conta}
    ), acumulados AS (
      SELECT *, CASE WHEN COUNT(*) OVER ordem = COUNT(movimento) OVER ordem
        THEN ${abertura}::numeric + SUM(movimento) OVER ordem END AS saldo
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
