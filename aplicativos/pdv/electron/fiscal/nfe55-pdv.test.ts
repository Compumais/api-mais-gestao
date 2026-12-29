import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	documentoEhCnpj,
	MENSAGEM_NFE55_OFFLINE,
	mensagemBloqueioCnpjOffline,
} from "./nfe55-pdv";

describe("NF-e 55 no PDV", () => {
	it("reconhece CNPJ com 14 dígitos", () => {
		assert.equal(documentoEhCnpj("04.252.011/0001-10"), true);
		assert.equal(documentoEhCnpj("390.533.447-05"), false);
		assert.equal(documentoEhCnpj(""), false);
	});

	it("bloqueia contingência quando a flag está ligada e o caixa está offline", () => {
		assert.equal(mensagemBloqueioCnpjOffline(true), MENSAGEM_NFE55_OFFLINE);
		assert.match(mensagemBloqueioCnpjOffline(false), /NF-e modelo 55/);
	});
});
