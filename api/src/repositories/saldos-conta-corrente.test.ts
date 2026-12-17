import { randomUUID } from "node:crypto";
import { getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { expect, it } from "vitest";
import { contacorrentelancamento } from "../../drizzle/schema.js";
import { alterarComSaldo, inserirComSaldo } from "./saldos-conta-corrente.js";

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
