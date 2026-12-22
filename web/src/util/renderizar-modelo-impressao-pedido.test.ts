import assert from "node:assert/strict";
import { test } from "node:test";
import {
	DADOS_AMOSTRA_MODELO_IMPRESSAO_PEDIDO as dados,
	renderizarHtmlModeloImpressaoPedido as renderizar,
} from "./renderizar-modelo-impressao-pedido";

test("imprime entrega e unidades em layout legado com itens", () => {
	const html = renderizar(
		[
			{ tipo: "entrega", id: "a" },
			{ tipo: "itens", id: "b" },
		],
		dados,
	);
	for (const campo of [
		"São Paulo/SP",
		"Rua das Flores, 125",
		"01001-000",
		">KG<",
		">UN<",
	])
		assert.ok(html.includes(campo), campo);
});
test("oculta unidade por opção e omite entrega vazia", () => {
	const html = renderizar(
		[
			{ tipo: "entrega", id: "a" },
			{ tipo: "itens", id: "b", props: { mostrarUnidade: false } },
		],
		{ ...dados, pedido: {}, cidadeEntrega: undefined },
	);
	assert.doesNotMatch(html, /Endereço de entrega|>KG<|>UN<|>Un\.</);
});
test("escapa o endereço e renderiza assinatura com status do pedido", () => {
	const html = renderizar(
		[
			{ tipo: "entrega", id: "a" },
			{
				tipo: "personalizado",
				id: "p",
				props: {
					camposPersonalizados: [
						{
							tipo: "assinatura",
							id: "s",
							rotulo: "Recebedor",
							coluna: "cheia",
						},
						{ tipo: "status", id: "t", rotulo: "Situação", coluna: "direita" },
					],
				},
			},
		],
		{ pedido: { enderecoentrega: "<script>", status: 1 } },
	);
	assert.match(html, /&lt;script&gt;/);
	assert.match(html, /Recebedor/);
	assert.match(html, /Situação/);
	assert.doesNotMatch(html, /<script>/);
});
