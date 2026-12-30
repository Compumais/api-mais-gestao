import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import type { NovoNCM } from "@/model/ncm-model";
import { ncm as ncmTable } from "@/repositories/schema.js";
import { db } from "./connection";

function codigoNormalizadoSql() {
	return sql`regexp_replace(coalesce(${ncmTable.codigo}, ''), '[^0-9]', '', 'g')`;
}

export async function buscarNcmPorId(id: string) {
	const [ncm] = await db.select().from(ncmTable).where(eq(ncmTable.id, id));

	return ncm;
}

export async function buscarNcmPorCodigo(
	idempresa: string,
	codigo: string,
) {
	const codigoNormalizado = codigo.replace(/\D/g, "");

	const [ncmEmpresa] = await db
		.select()
		.from(ncmTable)
		.where(
			and(
				eq(ncmTable.idempresa, idempresa),
				or(
					eq(ncmTable.codigo, codigoNormalizado),
					eq(ncmTable.codigo, codigo),
					sql`${codigoNormalizadoSql()} = ${codigoNormalizado}`,
				),
				or(eq(ncmTable.inativo, 0), isNull(ncmTable.inativo)),
			),
		)
		.limit(1);

	if (ncmEmpresa) {
		return ncmEmpresa;
	}

	const [ncmGlobal] = await db
		.select()
		.from(ncmTable)
		.where(
			and(
				isNull(ncmTable.idempresa),
				or(
					eq(ncmTable.codigo, codigoNormalizado),
					eq(ncmTable.codigo, codigo),
					sql`${codigoNormalizadoSql()} = ${codigoNormalizado}`,
				),
				or(eq(ncmTable.inativo, 0), isNull(ncmTable.inativo)),
			),
		)
		.limit(1);

	return ncmGlobal;
}

export async function criarNcm(dadosNcm: NovoNCM) {
	const [ncm] = await db.insert(ncmTable).values(dadosNcm).returning();

	return ncm;
}

const TAMANHO_LOTE_NCM = 200;

export async function criarNcmsEmLote(dadosNcms: NovoNCM[]) {
	if (dadosNcms.length === 0) {
		return [];
	}

	const registrosCriados = [];

	for (let indice = 0; indice < dadosNcms.length; indice += TAMANHO_LOTE_NCM) {
		const lote = dadosNcms.slice(indice, indice + TAMANHO_LOTE_NCM);
		const registros = await db
			.insert(ncmTable)
			.values(lote)
			.onConflictDoNothing({ target: ncmTable.id })
			.returning();
		registrosCriados.push(...registros);
	}

	return registrosCriados;
}

export async function listarNcmsGlobais() {
	return db.select().from(ncmTable).where(isNull(ncmTable.idempresa));
}

export async function atualizarNcm(id: string, dadosNcm: Partial<NovoNCM>) {
	const [ncm] = await db
		.update(ncmTable)
		.set(dadosNcm)
		.where(eq(ncmTable.id, id))
		.returning();

	return ncm;
}

export async function excluirNcm(id: string) {
	const [ncm] = await db
		.delete(ncmTable)
		.where(eq(ncmTable.id, id))
		.returning();

	return ncm;
}

export type ListarNcmsParametros = {
	descricao?: string | undefined;
	inativo?: number | undefined;
	page?: number;
	limit?: number;
};

export async function listarNcms({
	descricao,
	inativo,
	page = 1,
	limit = 10,
}: ListarNcmsParametros) {
	const where = [];

	if (descricao) {
		where.push(ilike(ncmTable.descricao, `%${descricao}%`));
	}

	if (inativo !== undefined) {
		where.push(eq(ncmTable.inativo, inativo));
	}

	const offset = (page - 1) * limit;

	const [totalCount, ncms] = await Promise.all([
		db
			.select({ value: count() })
			.from(ncmTable)
			.where(and(...where)),
		db
			.select()
			.from(ncmTable)
			.where(and(...where))
			.orderBy(desc(ncmTable.descricao))
			.limit(limit)
			.offset(offset),
	]);

	return {
		ncms,
		total: totalCount[0]?.value ?? 0,
	};
}
