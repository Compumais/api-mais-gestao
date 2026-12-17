import {
	and,
	asc,
	count,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	lte,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { NovaContaCorrenteLancamento } from "@/model/conta-corrente-lancamento-model.js";
import type { ChaveLancamentoExistente } from "@/util/chave-lancamento-conta-corrente.js";
import { montarChaveLancamentoExistente } from "@/util/chave-lancamento-conta-corrente.js";
import * as schema from "../../drizzle/schema.js";
import { db } from "./connection.js";
import { alterarComSaldo, inserirComSaldo } from "./saldos-conta-corrente.js";

export const ORDENAR_CONTA_CORRENTE_LANCAMENTOS_CAMPOS = [
	"datahora",
	"historico",
	"valor",
	"saldoatual",
	"planocontasnome",
	"documento",
	"entidadenome",
] as const;

export type OrdenarContaCorrenteLancamentosCampo =
	(typeof ORDENAR_CONTA_CORRENTE_LANCAMENTOS_CAMPOS)[number];

const sqlEntidadeMovimentacao = sql<
	string | null
>`COALESCE(${schema.entidade.nome}, ${schema.entidade.razaosocial}, ${schema.financeiro.emitente})`;

const COLUNAS_ORDENACAO: Record<
	OrdenarContaCorrenteLancamentosCampo,
	SQL | Parameters<typeof asc>[0]
> = {
	datahora: schema.contacorrentelancamento.datahora,
	historico: schema.contacorrentelancamento.historico,
	valor: schema.contacorrentelancamento.valor,
	saldoatual: schema.contacorrentelancamento.saldoatual,
	planocontasnome: schema.planocontas.nome,
	documento: schema.contacorrentelancamento.documento,
	entidadenome: sqlEntidadeMovimentacao,
};

function adicionarFiltroTexto(
	where: SQL[],
	coluna: Parameters<typeof ilike>[0],
	valor: string | undefined,
) {
	if (valor?.trim()) {
		where.push(ilike(coluna, `%${valor.trim()}%`));
	}
}

function filtroDataDia(
	coluna: typeof schema.contacorrentelancamento.datahora,
	data: string,
) {
	return and(
		gte(coluna, `${data}T00:00:00.000`),
		lte(coluna, `${data}T23:59:59.999`),
	);
}

export type { ChaveLancamentoExistente };

export type LancamentoExistentePorChave = {
	id: string;
	idplanocontas: string | null;
};

export async function criarContaCorrenteLancamento(
	dados: NovaContaCorrenteLancamento,
	idempresa: string,
) {
	return db.transaction((tx) => inserirComSaldo(tx, dados, idempresa));
}

export async function buscarLancamentoContaPorDocumento(
	idcontacorrente: string,
	documento: string,
) {
	const [lancamento] = await db
		.select()
		.from(schema.contacorrentelancamento)
		.where(
			and(
				eq(schema.contacorrentelancamento.idcontacorrente, idcontacorrente),
				eq(schema.contacorrentelancamento.documento, documento),
			),
		)
		.limit(1);
	return lancamento;
}

export async function buscarContaCorrenteLancamentoPorId({
	id,
}: {
	id: string;
}) {
	const [contaCorrenteLancamento] = await db
		.select({
			id: schema.contacorrentelancamento.id,
			idcontacorrente: schema.contacorrentelancamento.idcontacorrente,
			datahora: schema.contacorrentelancamento.datahora,
			tipo: schema.contacorrentelancamento.tipo,
			valor: schema.contacorrentelancamento.valor,
			saldoanterior: schema.contacorrentelancamento.saldoanterior,
			saldoatual: schema.contacorrentelancamento.saldoatual,
			historico: schema.contacorrentelancamento.historico,
			idusuario: schema.contacorrentelancamento.idusuario,
			idplanocontas: schema.contacorrentelancamento.idplanocontas,
			evento: schema.contacorrentelancamento.evento,
			debito: schema.contacorrentelancamento.debito,
			documento: schema.contacorrentelancamento.documento,
			currenttimemillis: schema.contacorrentelancamento.currenttimemillis,
			identificado: schema.contacorrentelancamento.identificado,
			depositonaoidentificado:
				schema.contacorrentelancamento.depositonaoidentificado,
			tiporateiocentrocusto:
				schema.contacorrentelancamento.tiporateiocentrocusto,
			idlancamentotransferencia:
				schema.contacorrentelancamento.idlancamentotransferencia,
			dataconciliacao: schema.contacorrentelancamento.dataconciliacao,
			idusuarioconciliacao: schema.contacorrentelancamento.idusuarioconciliacao,
			idlancamentoestornado:
				schema.contacorrentelancamento.idlancamentoestornado,

			// 🔹 Plano de contas
			planocontasnome: schema.planocontas.nome,
			planocontascodigo: schema.planocontas.codigo,

			// 🔹 Conta corrente
			contacorrentedescricao: schema.contacorrente.descricao,
			contacorrenteagencia: schema.contacorrente.agencia,
		})
		.from(schema.contacorrentelancamento)
		.leftJoin(
			schema.planocontas,
			sql`${schema.contacorrentelancamento.idplanocontas}::text = ${schema.planocontas.id}`,
		)
		.leftJoin(
			schema.contacorrente,
			eq(
				schema.contacorrentelancamento.idcontacorrente,
				schema.contacorrente.id,
			),
		)
		.leftJoin(
			db
				.selectDistinctOn([schema.financeirolancamento.evento], {
					evento: schema.financeirolancamento.evento,
					idfinanceiro: schema.financeirolancamento.idfinanceiro,
				})
				.from(schema.financeirolancamento)
				.orderBy(schema.financeirolancamento.evento)
				.as("fl"),
			eq(schema.contacorrentelancamento.evento, sql`fl.evento`),
		)
		.leftJoin(schema.financeiro, eq(sql`fl.idfinanceiro`, schema.financeiro.id))
		.leftJoin(
			schema.entidade,
			eq(schema.financeiro.identidade, schema.entidade.id),
		)
		.where(eq(schema.contacorrentelancamento.id, id));

	return contaCorrenteLancamento as LancamentoComRelacionamentos | undefined;
}

export async function buscarUltimoLancamentoContaCorrente({
	idcontacorrente,
}: {
	idcontacorrente: string;
}) {
	const [ultimoLancamento] = await db
		.select()
		.from(schema.contacorrentelancamento)
		.where(eq(schema.contacorrentelancamento.idcontacorrente, idcontacorrente))
		.orderBy(
			desc(schema.contacorrentelancamento.datahora),
			sql`${schema.contacorrentelancamento.currenttimemillis} DESC NULLS LAST`,
			desc(schema.contacorrentelancamento.id),
		)
		.limit(1);

	return ultimoLancamento;
}

export async function listarContaCorrenteLancamentoPorEvento(evento: number) {
	return db
		.select()
		.from(schema.contacorrentelancamento)
		.where(eq(schema.contacorrentelancamento.evento, evento))
		.orderBy(
			asc(schema.contacorrentelancamento.datahora),
			sql`${schema.contacorrentelancamento.currenttimemillis} ASC NULLS FIRST`,
			asc(schema.contacorrentelancamento.id),
		);
}

export interface LancamentoComRelacionamentos {
	id: string;
	idcontacorrente: string;
	datahora: string | null;
	tipo: string | null;
	valor: string | null;
	saldoanterior: string | null;
	saldoatual: string | null;
	historico: string | null;
	idusuario: string | null;
	idplanocontas: string | null;
	evento: number | null;
	debito: string | null;
	documento: string | null;
	currenttimemillis: number | null;
	identificado: number | null;
	depositonaoidentificado: number | null;
	tiporateiocentrocusto: number | null;
	idlancamentotransferencia: number | null;
	dataconciliacao: string | null;
	idusuarioconciliacao: string | null;
	idlancamentoestornado: number | null;
	// Relacionamentos
	planocontasnome: string | null;
	planocontascodigo: string | null;
	contacorrentedescricao: string | null;
	contacorrenteagencia: string | null;
	entidadenome?: string | null;
}

export async function listarLancamentoContaCorrentePorEmpresa({
	idcontacorrente,
	historico,
	documento,
	planocontasnome,
	clienteFornecedor,
	datahora,
	dataInicio,
	dataFim,
	valorMin,
	valorMax,
	sentido,
	ordenarPor,
	ordem = "desc",
	page = 1,
	limit = 10,
}: {
	idcontacorrente: string;
	historico?: string | undefined;
	documento?: string | undefined;
	planocontasnome?: string | undefined;
	clienteFornecedor?: string | undefined;
	datahora?: string | undefined;
	dataInicio?: string | undefined;
	dataFim?: string | undefined;
	valorMin?: string | undefined;
	valorMax?: string | undefined;
	sentido?: "entrada" | "saida" | undefined;
	ordenarPor?: OrdenarContaCorrenteLancamentosCampo | undefined;
	ordem?: "asc" | "desc" | undefined;
	page?: number;
	limit?: number;
}) {
	const offset = (page - 1) * limit;
	const where: SQL[] = [
		eq(schema.contacorrentelancamento.idcontacorrente, idcontacorrente),
	];

	adicionarFiltroTexto(
		where,
		schema.contacorrentelancamento.historico,
		historico,
	);
	adicionarFiltroTexto(
		where,
		schema.contacorrentelancamento.documento,
		documento,
	);
	adicionarFiltroTexto(where, schema.planocontas.nome, planocontasnome);

	if (clienteFornecedor?.trim()) {
		const termo = `%${clienteFornecedor.trim()}%`;
		const condPessoa = or(
			ilike(schema.entidade.nome, termo),
			ilike(schema.entidade.razaosocial, termo),
			ilike(schema.financeiro.emitente, termo),
		);
		if (condPessoa) {
			where.push(condPessoa);
		}
	}

	if (datahora?.trim()) {
		const dataLimpa = datahora.trim().slice(0, 10);
		where.push(eq(schema.contacorrentelancamento.datahora, dataLimpa));
	}

	if (dataInicio?.trim()) {
		where.push(
			gte(
				schema.contacorrentelancamento.datahora,
				dataInicio.trim().slice(0, 10),
			),
		);
	}

	if (dataFim?.trim()) {
		where.push(
			lte(schema.contacorrentelancamento.datahora, dataFim.trim().slice(0, 10)),
		);
	}

	if (valorMin !== undefined && valorMin.trim() !== "") {
		const minNum = Number(valorMin.replace(",", "."));
		if (Number.isFinite(minNum)) {
			where.push(sql`${schema.contacorrentelancamento.valor} >= ${minNum}`);
		}
	}

	if (valorMax !== undefined && valorMax.trim() !== "") {
		const maxNum = Number(valorMax.replace(",", "."));
		if (Number.isFinite(maxNum)) {
			where.push(sql`${schema.contacorrentelancamento.valor} <= ${maxNum}`);
		}
	}

	if (sentido === "entrada") {
		where.push(inArray(schema.contacorrentelancamento.tipo, ["C", "E"]));
	} else if (sentido === "saida") {
		where.push(inArray(schema.contacorrentelancamento.tipo, ["D", "S"]));
	}

	const filtro = and(...where);

	const ordenacaoPrimaria =
		ordenarPor && COLUNAS_ORDENACAO[ordenarPor]
			? ordem === "asc"
				? asc(COLUNAS_ORDENACAO[ordenarPor])
				: desc(COLUNAS_ORDENACAO[ordenarPor])
			: desc(schema.contacorrentelancamento.datahora);

	const joinPlano = sql`${schema.contacorrentelancamento.idplanocontas}::text = ${schema.planocontas.id}`;
	const flSubquery = db
		.selectDistinctOn([schema.financeirolancamento.evento], {
			evento: schema.financeirolancamento.evento,
			idfinanceiro: schema.financeirolancamento.idfinanceiro,
		})
		.from(schema.financeirolancamento)
		.where(sql`COALESCE(${schema.financeirolancamento.cancelado}, 0) = 0`)
		.orderBy(schema.financeirolancamento.evento)
		.as("fl");
	const joinFl = eq(schema.contacorrentelancamento.evento, sql`fl.evento`);
	const joinFinanceiro = eq(sql`fl.idfinanceiro`, schema.financeiro.id);
	const joinEntidade = eq(schema.financeiro.identidade, schema.entidade.id);

	const [totalCount, lancamentos] = await Promise.all([
		db
			.select({ value: count() })
			.from(schema.contacorrentelancamento)
			.leftJoin(schema.planocontas, joinPlano)
			.leftJoin(flSubquery, joinFl)
			.leftJoin(schema.financeiro, joinFinanceiro)
			.leftJoin(schema.entidade, joinEntidade)
			.where(filtro),
		db
			.select({
				id: schema.contacorrentelancamento.id,
				idcontacorrente: schema.contacorrentelancamento.idcontacorrente,
				datahora: schema.contacorrentelancamento.datahora,
				tipo: schema.contacorrentelancamento.tipo,
				valor: schema.contacorrentelancamento.valor,
				saldoanterior: schema.contacorrentelancamento.saldoanterior,
				saldoatual: schema.contacorrentelancamento.saldoatual,
				historico: schema.contacorrentelancamento.historico,
				idusuario: schema.contacorrentelancamento.idusuario,
				idplanocontas: schema.contacorrentelancamento.idplanocontas,
				evento: schema.contacorrentelancamento.evento,
				debito: schema.contacorrentelancamento.debito,
				documento: schema.contacorrentelancamento.documento,
				currenttimemillis: schema.contacorrentelancamento.currenttimemillis,
				identificado: schema.contacorrentelancamento.identificado,
				depositonaoidentificado:
					schema.contacorrentelancamento.depositonaoidentificado,
				tiporateiocentrocusto:
					schema.contacorrentelancamento.tiporateiocentrocusto,
				idlancamentotransferencia:
					schema.contacorrentelancamento.idlancamentotransferencia,
				dataconciliacao: schema.contacorrentelancamento.dataconciliacao,
				idusuarioconciliacao:
					schema.contacorrentelancamento.idusuarioconciliacao,
				idlancamentoestornado:
					schema.contacorrentelancamento.idlancamentoestornado,
				planocontasnome: schema.planocontas.nome,
				planocontascodigo: schema.planocontas.codigo,
				contacorrentedescricao: schema.contacorrente.descricao,
				contacorrenteagencia: schema.contacorrente.agencia,
				entidadenome: sqlEntidadeMovimentacao,
			})
			.from(schema.contacorrentelancamento)
			.leftJoin(schema.planocontas, joinPlano)
			.leftJoin(
				schema.contacorrente,
				eq(
					schema.contacorrentelancamento.idcontacorrente,
					schema.contacorrente.id,
				),
			)
			.leftJoin(flSubquery, joinFl)
			.leftJoin(schema.financeiro, joinFinanceiro)
			.leftJoin(schema.entidade, joinEntidade)
			.where(filtro)
			.orderBy(
				ordenacaoPrimaria,
				...(ordenarPor === "datahora" && ordem === "asc"
					? [
							sql`${schema.contacorrentelancamento.currenttimemillis} ASC NULLS FIRST`,
							asc(schema.contacorrentelancamento.id),
						]
					: [
							sql`${schema.contacorrentelancamento.currenttimemillis} DESC NULLS LAST`,
							desc(schema.contacorrentelancamento.id),
						]),
			)
			.limit(limit)
			.offset(offset),
	]);

	return {
		lancamentos: lancamentos as LancamentoComRelacionamentos[],
		total: totalCount[0]?.value ?? 0,
	};
}

export async function excluirContaCorrenteLancamento({
	id,
	idempresa,
}: {
	id: string;
	idempresa: string;
}) {
	await db.transaction((tx) => alterarComSaldo(tx, id, idempresa));
}

export async function buscarLancamentoContaCorrentePorId({
	id,
}: {
	id: string;
}) {
	const [lancamento] = await db
		.select()
		.from(schema.contacorrentelancamento)
		.where(eq(schema.contacorrentelancamento.id, id));

	return lancamento;
}

export async function atualizarContaCorrenteLancamento({
	id,
	idempresa,
	dados,
}: {
	id: string;
	idempresa: string;
	dados: Partial<NovaContaCorrenteLancamento>;
}) {
	return db.transaction((tx) => alterarComSaldo(tx, id, idempresa, dados));
}

export async function listarDocumentosExistentesPorConta({
	idcontacorrente,
	documentos,
}: {
	idcontacorrente: string;
	documentos: string[];
}) {
	if (documentos.length === 0) {
		return [];
	}

	const registros = await db
		.select({ documento: schema.contacorrentelancamento.documento })
		.from(schema.contacorrentelancamento)
		.where(
			and(
				eq(schema.contacorrentelancamento.idcontacorrente, idcontacorrente),
				inArray(schema.contacorrentelancamento.documento, documentos),
			),
		);

	return registros
		.map((registro) => registro.documento)
		.filter((documento): documento is string => !!documento);
}

export async function buscarLancamentosExistentesPorChaves({
	idcontacorrente,
	chaves,
}: {
	idcontacorrente: string;
	chaves: ChaveLancamentoExistente[];
}): Promise<Map<string, LancamentoExistentePorChave>> {
	const mapa = new Map<string, LancamentoExistentePorChave>();

	if (chaves.length === 0) {
		return mapa;
	}

	const datas = [...new Set(chaves.map((chave) => chave.data))];

	const registros = await db
		.select({
			id: schema.contacorrentelancamento.id,
			datahora: schema.contacorrentelancamento.datahora,
			valor: schema.contacorrentelancamento.valor,
			tipo: schema.contacorrentelancamento.tipo,
			idplanocontas: schema.contacorrentelancamento.idplanocontas,
			currenttimemillis: schema.contacorrentelancamento.currenttimemillis,
		})
		.from(schema.contacorrentelancamento)
		.where(
			and(
				eq(schema.contacorrentelancamento.idcontacorrente, idcontacorrente),
				inArray(schema.contacorrentelancamento.datahora, datas),
			),
		)
		.orderBy(desc(schema.contacorrentelancamento.currenttimemillis));

	for (const registro of registros) {
		if (!registro.datahora || !registro.valor || !registro.tipo) {
			continue;
		}

		const chave = montarChaveLancamentoExistente({
			data: registro.datahora,
			valor: registro.valor,
			tipo: registro.tipo as "C" | "D",
		});

		if (!mapa.has(chave)) {
			mapa.set(chave, {
				id: registro.id,
				idplanocontas: registro.idplanocontas,
			});
		}
	}

	return mapa;
}
