import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import * as schema from "../../drizzle/schema.js";
import { db } from "./connection.js";
export type TxEstorno = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Leitor = TxEstorno | typeof db;
export type AlvoEstorno = { idmovimento: string } | { idbaixa: string };
export async function carregarDadosEstorno(
	alvo: AlvoEstorno,
	leitor: Leitor = db,
	bloquear = false,
) {
	let movimento: typeof schema.contacorrentelancamento.$inferSelect | undefined;
	let baixa: typeof schema.financeirolancamento.$inferSelect | undefined;
	if ("idmovimento" in alvo) {
		[movimento] = await leitor
			.select()
			.from(schema.contacorrentelancamento)
			.where(eq(schema.contacorrentelancamento.id, alvo.idmovimento));
		if (!movimento) return null;
	} else {
		[baixa] = await leitor
			.select()
			.from(schema.financeirolancamento)
			.where(eq(schema.financeirolancamento.id, alvo.idbaixa));
		if (!baixa) return null;
	}
	const evento = movimento?.evento ?? baixa?.evento;
	if (bloquear && evento != null)
		await leitor.execute(
			sql`select pg_advisory_xact_lock(hashtextextended(${"estorno:" + evento},0))`,
		);
	let baixas =
		evento == null
			? []
			: await leitor
					.select()
					.from(schema.financeirolancamento)
					.where(eq(schema.financeirolancamento.evento, evento));
	baixa = baixa ?? (baixas.length === 1 ? baixas[0] : undefined);
	let titulo: typeof schema.financeiro.$inferSelect | undefined;
	if (baixa) {
		const consulta = leitor
			.select()
			.from(schema.financeiro)
			.where(eq(schema.financeiro.id, baixa.idfinanceiro));
		[titulo] = await (bloquear ? consulta.for("update") : consulta);
	}
	let movimentos =
		evento == null
			? movimento
				? [movimento]
				: []
			: await leitor
					.select()
					.from(schema.contacorrentelancamento)
					.where(eq(schema.contacorrentelancamento.evento, evento))
					.orderBy(
						asc(schema.contacorrentelancamento.idcontacorrente),
						asc(schema.contacorrentelancamento.id),
					);
	if (baixas.length === 0 && movimento) movimentos = [movimento];
	const ids = [...new Set(movimentos.map((m) => m.idcontacorrente))].sort();
	const consultaContas = leitor
		.select()
		.from(schema.contacorrente)
		.where(inArray(schema.contacorrente.id, ids.length ? ids : [""]))
		.orderBy(asc(schema.contacorrente.id));
	const contas = await (bloquear
		? consultaContas.for("no key update")
		: consultaContas);
	if (bloquear) {
		// As contas bloqueadas serializam também edição/exclusão de movimentos avulsos.
		const atuais =
			evento == null || baixas.length === 0
				? movimento
					? await leitor
							.select()
							.from(schema.contacorrentelancamento)
							.where(eq(schema.contacorrentelancamento.id, movimento.id))
					: []
				: await leitor
						.select()
						.from(schema.contacorrentelancamento)
						.where(eq(schema.contacorrentelancamento.evento, evento))
						.orderBy(
							asc(schema.contacorrentelancamento.idcontacorrente),
							asc(schema.contacorrentelancamento.id),
						);
		const antes = movimentos
			.map((m) => m.id + ":" + m.idcontacorrente)
			.sort()
			.join(",");
		const depois = atuais
			.map((m) => m.id + ":" + m.idcontacorrente)
			.sort()
			.join(",");
		if (antes !== depois) throw new Error("CONTEXTO_ALTERADO");
		movimentos = atuais;
		if (movimento) movimento = movimentos.find((m) => m.id === movimento?.id);
		const baixasAtuais =
			evento == null
				? []
				: await leitor
						.select()
						.from(schema.financeirolancamento)
						.where(eq(schema.financeirolancamento.evento, evento));
		if (
			baixas
				.map((b) => b.id)
				.sort()
				.join(",") !==
			baixasAtuais
				.map((b) => b.id)
				.sort()
				.join(",")
		)
			throw new Error("CONTEXTO_ALTERADO");
		baixas = baixasAtuais;
		if (baixa) {
			const [atual] = await leitor
				.select()
				.from(schema.financeirolancamento)
				.where(eq(schema.financeirolancamento.id, baixa.id))
				.for("update");
			baixa = atual;
		}
	}
	const contrapartidas = movimentos.length
		? await leitor
				.select({ id: schema.contacorrentelancamento.id })
				.from(schema.contacorrentelancamento)
				.where(
					inArray(
						schema.contacorrentelancamento.idlancamentoestornado,
						movimentos.map((m) => m.id),
					),
				)
		: [];
	return {
		movimento,
		baixa,
		titulo,
		baixas,
		movimentos,
		contas,
		contrapartidas,
		evento,
	};
}
export type DadosEstorno = NonNullable<
	Awaited<ReturnType<typeof carregarDadosEstorno>>
>;

export async function ultimaBaixaRemanescente(
	tx: TxEstorno,
	idtitulo: string,
	idbaixa: string,
) {
	const [ultima] = await tx
		.select()
		.from(schema.financeirolancamento)
		.where(
			and(
				eq(schema.financeirolancamento.idfinanceiro, idtitulo),
				ne(schema.financeirolancamento.id, idbaixa),
				sql`coalesce(${schema.financeirolancamento.cancelado},0)=0`,
			),
		)
		.orderBy(
			desc(schema.financeirolancamento.pagamento),
			desc(schema.financeirolancamento.currenttimemillis),
			desc(schema.financeirolancamento.id),
		)
		.limit(1);
	return ultima;
}
export async function gravarEstorno(
	tx: TxEstorno,
	baixa: typeof schema.financeirolancamento.$inferSelect,
	titulo: Partial<typeof schema.financeiro.$inferInsert>,
	data: string,
) {
	const [resultado] = await tx
		.update(schema.financeirolancamento)
		.set({ cancelado: 1, datahoracancelado: data })
		.where(eq(schema.financeirolancamento.id, baixa.id))
		.returning();
	if (!resultado) throw new Error("Falha ao marcar baixa como estornada");
	await tx
		.update(schema.financeiro)
		.set(titulo)
		.where(eq(schema.financeiro.id, baixa.idfinanceiro));
	return resultado;
}
export async function auditarOperacaoMovimento(
	tx: TxEstorno,
	dados: typeof schema.auditLogs.$inferInsert,
) {
	await tx.insert(schema.auditLogs).values(dados);
}

export async function bloquearTituloFinanceiro(tx: TxEstorno, id: string) {
	const [titulo] = await tx
		.select()
		.from(schema.financeiro)
		.where(eq(schema.financeiro.id, id))
		.for("update");
	return titulo;
}
