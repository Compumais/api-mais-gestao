export const GRID_IMPORTACAO_SCROLL =
	"max-h-[min(70vh,720px)] overflow-auto rounded-md border [&_[data-slot=table-container]]:overflow-visible";

/** Contém o stacking das colunas sticky e deixa espaço para rolar linhas acima dos totais. */
export const GRID_IMPORTACAO_SCROLL_CONFERENCIA = "isolate z-0 pb-56";

export const GRID_IMPORTACAO_Z_COLUNA_FIXA = 30;
export const GRID_IMPORTACAO_Z_CANTO_CABECALHO = 50;

export const GRID_IMPORTACAO_TABELA =
	"min-w-max border-separate border-spacing-0";

export const GRID_IMPORTACAO_CABECALHO =
	"sticky top-0 z-40 bg-muted dark:bg-muted";

export const GRID_IMPORTACAO_CELULA_CABECALHO =
	"sticky top-0 z-40 bg-muted dark:bg-muted";

export const GRID_IMPORTACAO_CANTO_CABECALHO =
	"z-50 bg-muted dark:bg-muted";

export const GRID_IMPORTACAO_CELULA_FIXA = "z-30";

export const GRID_IMPORTACAO_COL_CHECK =
	"sticky left-0 z-30 w-10 min-w-10 max-w-10";

export const GRID_IMPORTACAO_COL_INDICE =
	"sticky left-10 z-30 w-10 min-w-10 max-w-10";

export const GRID_IMPORTACAO_COL_FORNECEDOR =
	"sticky left-20 z-30 w-60 min-w-60 max-w-60 whitespace-normal";

export const GRID_IMPORTACAO_COL_ESTOQUE =
	"sticky left-80 z-30 w-60 min-w-60 max-w-60 whitespace-normal shadow-[8px_0_12px_-8px_rgb(0_0_0/0.28)]";

export const GRID_IMPORTACAO_COL_ACOES =
	"sticky right-0 z-30 w-72 min-w-72 max-w-72 text-right shadow-[-8px_0_12px_-8px_rgb(0_0_0/0.35)]";

export const GRID_IMPORTACAO_COL_LOCAL = "min-w-44";
export const GRID_IMPORTACAO_COL_CFOP = "min-w-56";
export const GRID_IMPORTACAO_COL_NCM = "min-w-24 whitespace-nowrap";
export const GRID_IMPORTACAO_COL_CLASSTRIB = "min-w-28 whitespace-nowrap";
export const GRID_IMPORTACAO_COL_VALOR = "min-w-28 whitespace-nowrap";
export const GRID_IMPORTACAO_COL_QTD = "min-w-20 whitespace-nowrap";
export const GRID_IMPORTACAO_COL_FATOR = "min-w-40";
export const GRID_IMPORTACAO_COL_STATUS = "min-w-36";

export const GRID_IMPORTACAO_FUNDO_CABECALHO = "bg-muted dark:bg-muted";

export const GRID_IMPORTACAO_OFFSETS_STICKY = {
	check: 0,
	indice: 40,
	fornecedor: 80,
	estoque: 320,
} as const;

export const GRID_IMPORTACAO_LARGURAS_STICKY = {
	check: 40,
	indice: 40,
	fornecedor: 240,
	estoque: 240,
	acoes: 288,
} as const;

export function offsetsStickyConferemComLarguras(): boolean {
	const { check, indice, fornecedor, estoque } =
		GRID_IMPORTACAO_LARGURAS_STICKY;
	return (
		GRID_IMPORTACAO_OFFSETS_STICKY.check === 0 &&
		GRID_IMPORTACAO_OFFSETS_STICKY.indice === check &&
		GRID_IMPORTACAO_OFFSETS_STICKY.fornecedor === check + indice &&
		GRID_IMPORTACAO_OFFSETS_STICKY.estoque === check + indice + fornecedor &&
		estoque === 240
	);
}
