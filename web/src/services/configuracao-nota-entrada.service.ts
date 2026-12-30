import { api } from "@/lib/axios";

export interface ConfiguracaoNotaEntrada {
	sugestoes_vinculo_produto: "0" | "1";
	obrigatoriedade_preco_venda: "0" | "1";
	layout_alternativo_entrada: "0" | "1";
	exigir_lote_entrada: "0" | "1";
}

export const configuracaoNotaEntradaService = {
	async buscar(idempresa: string): Promise<ConfiguracaoNotaEntrada> {
		const { data } = await api.get<ConfiguracaoNotaEntrada>(
			"/configuracao-nota-entrada",
			{
				params: { idempresa },
			},
		);
		return data;
	},

	async salvar(
		idempresa: string,
		dados: Partial<ConfiguracaoNotaEntrada>,
	): Promise<ConfiguracaoNotaEntrada> {
		const { data } = await api.put<ConfiguracaoNotaEntrada>(
			"/configuracao-nota-entrada",
			{
				idempresa,
				...dados,
			},
		);
		return data;
	},
};
