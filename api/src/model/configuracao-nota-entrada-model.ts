import type { configuracaonotaentrada } from "../../drizzle/tables/configuracao-nota-entrada.js";

export type ConfiguracaoNotaEntrada =
	typeof configuracaonotaentrada.$inferSelect;

export type ConfiguracaoNotaEntradaResposta = {
	sugestoes_vinculo_produto: "0" | "1";
	obrigatoriedade_preco_venda: "0" | "1";
	layout_alternativo_entrada: "0" | "1";
	exigir_lote_entrada: "0" | "1";
};
