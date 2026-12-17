import { getTableColumns, getTableName } from "drizzle-orm";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import * as schema from "../../../drizzle/schema.js";

vi.mock("@/repositories/connection.js", async () => {
	const { Pool } = await import("pg");
	const { drizzle } = await import("drizzle-orm/node-postgres");
	const pool = new Pool({
		connectionString: process.env.TEST_SALDOS_URL,
		options: "-c search_path=estorno_" + process.pid,
	});
	return { db: drizzle(pool), pool };
});

import { pool } from "@/repositories/connection.js";
import { operarExclusaoMovimentacao } from "@/service/contacorrentelancamento/operacao-exclusao-movimentacao.js";
import { criarFinanceiroLancamentoService } from "./criar-financeiro-lancamento.js";
import { estornarFinanceiroLancamentoService } from "./estornar-financeiro-lancamento.js";

const habilitado = !!process.env.TEST_SALDOS_URL;
describe.runIf(habilitado)("estorno integrado no PostgreSQL isolado", () => {
	const namespace = "estorno_" + process.pid;
	const excluir = (id = "m1", usuario = "u") =>
		operarExclusaoMovimentacao({
			alvo: { idmovimento: id },
			idusuario: usuario,
			idempresa: "e",
		});
	const ler = async () => ({
		titulo: (
			await pool.query(
				"select *, baixa::text as baixa,pagamento::text as pagamento from financeiro where id='f'",
			)
		).rows[0],
		baixa: (await pool.query("select * from financeirolancamento where id='b'"))
			.rows[0],
		movimentos: (
			await pool.query("select * from contacorrentelancamento order by id")
		).rows,
		auditorias: (await pool.query("select * from audit_logs")).rows,
	});
	beforeAll(async () => {
		await pool.query("create schema " + namespace);
		for (const table of [
			schema.contacorrente,
			schema.contacorrentelancamento,
			schema.financeiro,
			schema.financeirolancamento,
			schema.auditLogs,
			schema.usuarioEmpresa,
			schema.empresa,
		]) {
			const campos = Object.values(getTableColumns(table)).map(
				(c) => '"' + c.name + '" ' + c.getSQLType(),
			);
			await pool.query(
				'create table "' +
					getTableName(table) +
					'"(' +
					campos.join(",") +
					",primary key(id))",
			);
		}
	});
	afterAll(async () => {
		await pool.query("drop schema " + namespace + " cascade");
		await pool.end();
	});
	beforeEach(async () => {
		await pool.query(
			"truncate contacorrente,contacorrentelancamento,financeiro,financeirolancamento,audit_logs,usuario_empresas,empresas",
		);
		await pool.query(
			"insert into usuario_empresas(id,idusuario,idempresa) values('v','u','e')",
		);
		await pool.query(
			"insert into contacorrente(id,idempresa,descricao) values('a','e','Caixa'),('c','e','Banco')",
		);
		await pool.query(
			"insert into financeiro(id,idempresa,tipo,status,valor,saldo,valorpagorecebido) values('f','e','R','P',100,0,100)",
		);
		await pool.query(
			"insert into financeirolancamento(id,idfinanceiro,valorbaixa,valor,juros,multa,desconto,cancelado,evento) values('b','f',100,100,0,0,0,0,10)",
		);
		await pool.query(
			"insert into contacorrentelancamento(id,idcontacorrente,tipo,valor,saldoanterior,saldoatual,datahora,evento) values('m1','a','C',40,0,40,'2026-01-01',10),('m2','c','E',60,0,60,'2026-01-01',10)",
		);
	});
	it("consulta sem alterar e estorna a baixa inteira nas duas contas", async () => {
		const contexto = await operarExclusaoMovimentacao({
			alvo: { idmovimento: "m1" },
			idusuario: "u",
			consultar: true,
		});
		expect(contexto).toMatchObject({
			success: true,
			body: {
				operacao: "estornar",
				titulo: { valorReabertura: "100.00" },
				movimentacoes: expect.any(Array),
			},
		});
		expect((await ler()).movimentos).toHaveLength(2);
		expect(
			await operarExclusaoMovimentacao({
				alvo: { idmovimento: "m1" },
				idusuario: "u",
				idempresa: "e",
				versao: contexto.success
					? (contexto.body as { versao: string }).versao
					: undefined,
			}),
		).toMatchObject({ success: true, status: 204 });
		const atual = await ler();
		expect(atual.titulo).toMatchObject({
			status: "A",
			saldo: "100.00",
			valorpagorecebido: "0.000",
			baixa: null,
			pagamento: null,
		});
		expect(atual.baixa.cancelado).toBe(1);
		expect(atual.movimentos).toHaveLength(4);
		expect(atual.movimentos.filter((m) => m.idlancamentoestornado)).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					idlancamentoestornado: "m1",
					tipo: "D",
					valor: "40.00",
					saldoatual: "0.00",
				}),
				expect.objectContaining({
					idlancamentoestornado: "m2",
					tipo: "D",
					valor: "60.00",
					saldoatual: "0.00",
				}),
			]),
		);
		expect(atual.auditorias).toHaveLength(1);
		expect(await excluir()).toMatchObject({ success: false, status: 409 });
		expect(
			await excluir(atual.movimentos.find((m) => m.idlancamentoestornado).id),
		).toMatchObject({ success: false, status: 409 });
	});
	it("preserva a outra baixa e suas datas, com juros, multa e desconto em pagar", async () => {
		await pool.query(
			"update financeiro set tipo='P',valor=200,saldo=50,valorpagorecebido=150",
		);
		await pool.query(
			"update financeirolancamento set valorbaixa=110,juros=10,multa=5,desconto=5 where id='b'",
		);
		await pool.query(
			"insert into financeirolancamento(id,idfinanceiro,valorbaixa,cancelado,evento,pagamento,baixa) values('outra','f',50,0,20,'2026-01-02','2026-01-02')",
		);
		await pool.query(
			"update contacorrentelancamento set tipo='S',saldoatual=-valor",
		);
		expect(
			await estornarFinanceiroLancamentoService({ id: "b", idusuario: "u" }),
		).toMatchObject({ success: true, status: 200 });
		const atual = await ler();
		expect(atual.titulo).toMatchObject({
			tipo: "P",
			status: "A",
			saldo: "150.00",
			valorpagorecebido: "50.000",
			pagamento: "2026-01-02",
			baixa: "2026-01-02",
		});
		expect(
			atual.movimentos
				.filter((m) => m.idlancamentoestornado)
				.every((m) => m.tipo === "C"),
		).toBe(true);
	});
	it("serializa confirmações simultâneas sem duplicar as contrapartidas", async () => {
		const respostas = await Promise.all([excluir("m1"), excluir("m2")]);
		expect(respostas.map((r) => r.status).sort()).toEqual([204, 409]);
		expect((await ler()).movimentos).toHaveLength(4);
	});
	it("mantém os valores quando uma nova baixa acontece ao mesmo tempo que o estorno", async () => {
		await pool.query(
			"update financeiro set status='A',saldo=50,valorpagorecebido=50",
		);
		await pool.query("update financeirolancamento set valorbaixa=50,valor=50");
		await pool.query(
			"update contacorrentelancamento set valor=case when id='m1' then 20 else 30 end,saldoatual=case when id='m1' then 20 else 30 end",
		);
		const [estorno, nova] = await Promise.all([
			excluir(),
			criarFinanceiroLancamentoService({
				idusuario: "u",
				dadosFinanceiroLancamento: {
					id: "nova",
					idfinanceiro: "f",
					valor: "50",
					evento: 20,
					pagamentos: [{ valor: "50", conta: "a" }],
				},
			}),
		]);
		expect(estorno.success).toBe(true);
		expect(nova.success).toBe(true);
		expect((await ler()).titulo).toMatchObject({
			status: "A",
			saldo: "50.00",
			valorpagorecebido: "50.000",
		});
	});
	it("recusa vínculos entre empresas e eventos ambíguos", async () => {
		expect(await excluir("m1", "intruso")).toMatchObject({
			success: false,
			status: 403,
		});
		await pool.query("update contacorrente set idempresa='outra' where id='c'");
		expect(await excluir()).toMatchObject({ success: false, status: 409 });
		await pool.query("update contacorrente set idempresa='e'");
		await pool.query(
			"insert into financeirolancamento(id,idfinanceiro,evento,cancelado) values('duplicada','f',10,0)",
		);
		expect(await excluir()).toMatchObject({ success: false, status: 409 });
		expect((await ler()).baixa.cancelado).toBe(0);
	});
	it("exclui movimentação avulsa com recálculo e auditoria", async () => {
		await pool.query("delete from financeirolancamento");
		expect(await excluir()).toMatchObject({ status: 204 });
		const atual = await ler();
		expect(atual.movimentos.map((m) => m.id)).toEqual(["m2"]);
		expect(atual.titulo.status).toBe("P");
		expect(atual.auditorias[0].acao).toBe("excluir_conta_corrente_lancamento");
	});
	it("reverte título, baixa e contrapartidas se a auditoria falhar", async () => {
		await pool.query(
			"alter table audit_logs add constraint falhar check (acao <> 'estornar_baixa_financeira')",
		);
		try {
			expect(await excluir()).toMatchObject({ success: false, status: 500 });
			const atual = await ler();
			expect(atual.titulo.status).toBe("P");
			expect(atual.baixa.cancelado).toBe(0);
			expect(atual.movimentos).toHaveLength(2);
		} finally {
			await pool.query("alter table audit_logs drop constraint falhar");
		}
	});
	it("recusa confirmação cuja prévia mudou", async () => {
		const res = await operarExclusaoMovimentacao({
			alvo: { idmovimento: "m1" },
			idusuario: "u",
			consultar: true,
		});
		const versao = res.success ? (res.body as { versao: string }).versao : "";
		await pool.query(
			"update contacorrentelancamento set valor=41 where id='m1'",
		);
		expect(
			await operarExclusaoMovimentacao({
				alvo: { idmovimento: "m1" },
				idusuario: "u",
				versao,
			}),
		).toMatchObject({ success: false, status: 409 });
	});
});
