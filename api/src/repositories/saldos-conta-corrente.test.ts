import { randomUUID } from "node:crypto";
import { getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool } from "pg";
import { expect, it } from "vitest";
import { contacorrentelancamento } from "../../drizzle/schema.js";
import {
	alterarComSaldo,
	inserirComSaldo,
	movimentoSaldo,
	recalcularSaldoDesdeInicio,
} from "./saldos-conta-corrente.js";

// Regra de sinal compartilhada pelos recálculos completo e incremental.
it("normaliza tipo e usa magnitude do valor", () => {
	expect(movimentoSaldo("c", "10.50")).toEqual({
		movimento: 10.5,
		ignorada: false,
	});
	expect(movimentoSaldo(" E ", -3)).toEqual({ movimento: 3, ignorada: false });
	expect(movimentoSaldo("d", "7")).toEqual({ movimento: -7, ignorada: false });
	// Saída com valor negativo continua subtraindo, não vira soma.
	expect(movimentoSaldo("S", "-7.25")).toEqual({
		movimento: -7.25,
		ignorada: false,
	});
	expect(movimentoSaldo("X", 10)).toEqual({ movimento: 0, ignorada: true });
	expect(movimentoSaldo(null, 10)).toEqual({ movimento: 0, ignorada: true });
	expect(movimentoSaldo("C", null)).toEqual({ movimento: 0, ignorada: true });
});

// Banco de testes explícito. Cada execução cria um esquema isolado.
it.runIf(process.env.TEST_SALDOS_URL)(
	"recalcula apenas a conta afetada e serializa lançamentos concorrentes",
	async () => {
		const schema = "teste_" + randomUUID().replaceAll("-", "");
		const pool = new Pool({
			connectionString: process.env.TEST_SALDOS_URL,
			options: "-c search_path=" + schema,
		});
		const banco = drizzle(pool);
		try {
			await pool.query("create schema " + schema);
			await pool.query(
				"create table contacorrente(id text primary key,idempresa text);insert into contacorrente values ('a','empresa'),('b','outra')",
			);
			const colunas = Object.values(
				getTableColumns(contacorrentelancamento),
			).map((c) => c.name + " " + c.getSQLType());
			await pool.query(
				"create table contacorrentelancamento(" +
					colunas.join(",") +
					",primary key(id))",
			);
			await pool.query(
				"insert into contacorrentelancamento(id,idcontacorrente,datahora,tipo,valor,saldoanterior,saldoatual) values ('base','a','2026-01-02','E',0.20,10,10.20)",
			);
			const inserir = (
				id: string,
				datahora: string,
				tipo: string,
				valor: string,
			) =>
				banco.transaction((tx) =>
					inserirComSaldo(
						tx,
						{ id, idcontacorrente: "a", datahora, tipo, valor },
						"empresa",
					),
				);
			const saldos = async () =>
				(
					await pool.query(
						"select saldoatual from contacorrentelancamento order by datahora,currenttimemillis nulls first,id",
					)
				).rows.map((r) => r.saldoatual);
			await inserir("fim", "2026-01-03", "D", "10.30");
			await inserir("inicio", "2026-01-01", "C", "0.10");
			expect(await saldos()).toEqual(["10.10", "10.30", "0.00"]);
			await banco.transaction((tx) =>
				alterarComSaldo(tx, "inicio", "empresa", {
					datahora: "2026-01-04",
					tipo: "S",
					valor: "0.15",
				}),
			);
			expect(await saldos()).toEqual(["10.20", "-0.10", "-0.25"]);
			expect(
				await banco.transaction((tx) => alterarComSaldo(tx, "base", "outra")),
			).toBeNull();
			await banco.transaction((tx) => alterarComSaldo(tx, "base", "empresa"));
			expect(await saldos()).toEqual(["-0.30", "-0.45"]);
			await Promise.all(
				["x", "y"].map((id) => inserir(id, "2026-01-05", "C", "0.30")),
			);
			expect(await saldos()).toEqual(["-0.30", "-0.45", "-0.15", "0.15"]);
		} finally {
			await pool.query("drop schema if exists " + schema + " cascade");
			await pool.end();
		}
	},
);

it.runIf(process.env.TEST_SALDOS_URL)(
	"recalcula o extrato importado a partir da primeira linha",
	async () => {
		const schema = `teste_${randomUUID().replaceAll("-", "")}`;
		const cliente = new Client({
			connectionString: process.env.TEST_SALDOS_URL,
		});
		await cliente.connect();
		const banco = drizzle(cliente);
		try {
			await cliente.query(`create schema ${schema}`);
			await cliente.query(`set search_path to ${schema}`);
			await cliente.query(
				"create table contacorrente(id text primary key,idempresa text);insert into contacorrente values ('a','empresa')",
			);
			const colunas = Object.values(
				getTableColumns(contacorrentelancamento),
			).map((c) => `${c.name} ${c.getSQLType()}`);
			await cliente.query(
				`create table contacorrentelancamento(${colunas.join(",")},primary key(id))`,
			);
			await cliente.query(
				`insert into contacorrentelancamento(id,idcontacorrente,datahora,tipo,valor,saldoanterior,saldoatual) values
				('primeira','a','2026-01-01','E',10,100,0),
				('ruim','a','2026-01-02','X',null,0,0),
				('credito','a','2026-01-03','c',2.50,0,0)`,
			);
			const resultado = await banco.transaction((tx) =>
				recalcularSaldoDesdeInicio(tx, "a"),
			);
			expect(resultado.linhas).toBe(3);
			expect(resultado.linhasIgnoradas).toBe(1);
			expect(Number(resultado.saldoInicial)).toBe(100);
			expect(Number(resultado.saldoFinal)).toBe(112.5);
			const saldos = (
				await cliente.query(
					"select id, saldoatual from contacorrentelancamento order by datahora, id",
				)
			).rows;
			expect(saldos.map((linha) => Number(linha.saldoatual))).toEqual([
				110, 110, 112.5,
			]);
		} finally {
			await cliente.query(`drop schema if exists ${schema} cascade`);
			await cliente.end();
		}
	},
);
