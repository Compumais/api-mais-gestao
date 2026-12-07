import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	detectarTipoImagemPorBytes,
	ErroImagemAjuda,
	lerImagemAjuda,
	salvarImagemAjuda,
} from "./armazenamento-imagem-ajuda.js";

const PNG_MINIMO = Buffer.from([
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe("armazenamento-imagem-ajuda", () => {
	let pastaTemporaria: string;
	const pathOriginal = process.env.AJUDA_IMAGENS_PATH;

	beforeEach(async () => {
		pastaTemporaria = await mkdtemp(join(tmpdir(), "ajuda-imagens-test-"));
		process.env.AJUDA_IMAGENS_PATH = pastaTemporaria;
	});

	afterEach(async () => {
		if (pathOriginal === undefined) {
			delete process.env.AJUDA_IMAGENS_PATH;
		} else {
			process.env.AJUDA_IMAGENS_PATH = pathOriginal;
		}
		await rm(pastaTemporaria, { recursive: true, force: true });
	});

	it("detecta PNG corretamente pelos bytes mágicos", () => {
		expect(detectarTipoImagemPorBytes(PNG_MINIMO)).toBe("image/png");
		expect(detectarTipoImagemPorBytes(Buffer.from("texto comum"))).toBeNull();
	});

	it("salva e lê uma imagem válida retornando URL relativa do CMS", async () => {
		const salvo = await salvarImagemAjuda({ conteudo: PNG_MINIMO });

		expect(salvo.tipo).toBe("image/png");
		expect(salvo.url).toBe(`/ajuda-posts/imagens/${salvo.arquivo}`);
		expect(salvo.arquivo.endsWith(".png")).toBe(true);

		const lido = await lerImagemAjuda(salvo.arquivo);
		expect(lido).not.toBeNull();
		expect(lido?.tipo).toBe("image/png");
		expect(lido?.conteudo.equals(PNG_MINIMO)).toBe(true);
	});

	it("rejeita conteúdo que não seja imagem suportada", async () => {
		await expect(
			salvarImagemAjuda({ conteudo: Buffer.from("nao-eh-imagem-valida") }),
		).rejects.toBeInstanceOf(ErroImagemAjuda);
	});

	it("bloqueia tentativas de path traversal na leitura", async () => {
		expect(await lerImagemAjuda("../segredo.png")).toBeNull();
		expect(await lerImagemAjuda("invalido.png")).toBeNull();
	});
});
