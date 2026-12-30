export type LayoutExportacaoProdutos = "grade" | "modelo-importacao";

export const LAYOUT_EXPORTACAO_PRODUTOS_PADRAO: LayoutExportacaoProdutos =
	"grade";

export const OPCOES_LAYOUT_EXPORTACAO_PRODUTOS = [
	{
		valor: "grade",
		rotulo: "Grade (colunas da tela)",
	},
	{
		valor: "modelo-importacao",
		rotulo: "Modelo de importação",
	},
] as const;
