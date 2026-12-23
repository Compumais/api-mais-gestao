import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { app as apiApp } from "../../index.js";
import { directPool, fecharConexoesBanco } from "../../repositories/connection.js";

describe("integração de isolamento multiempresa", () => {
	let app: FastifyInstance;

	beforeAll(async () => {
		app = apiApp;
		await app.ready();
	});

	afterAll(async () => {
		await app.close();
		await fecharConexoesBanco();
	});

	it("expõe health por app.inject sem abrir a porta HTTP", async () => {
		const response = await app.inject({ method: "GET", url: "/health" });
		expect(response.statusCode).toBe(200);
	});

	it("mantém o controle privilegiado local à transação", async () => {
		const client = await directPool.connect();
		const chave = `app.teste_${randomUUID().replaceAll("-", "_")}`;
		try {
			await client.query("BEGIN");
			await client.query("SELECT set_config($1, 'true', true)", [chave]);
			const dentro = await client.query("SELECT current_setting($1, true) AS valor", [chave]);
			expect(dentro.rows[0].valor).toBe("true");
			await client.query("COMMIT");
			const fora = await client.query("SELECT current_setting($1, true) AS valor", [chave]);
			expect(fora.rows[0].valor).toBe("");
		} finally {
			await client.query("ROLLBACK").catch(() => undefined);
			client.release();
		}
	});
});
