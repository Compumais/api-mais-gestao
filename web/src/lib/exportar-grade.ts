import type { Column, Row, Table } from "@tanstack/react-table";
import { baixarArquivo } from "@/lib/baixar-arquivo";

export type EscopoExportacaoGrade = "visualizada" | "filtrada";
export type FormatoExportacaoGrade = "txt" | "pdf" | "excel";

export type GradeExportacao = {
	cabecalhos: string[];
	linhas: string[][];
};

const COLUNAS_IGNORADAS = new Set([
	"acoes",
	"ações",
	"select",
	"selecao",
	"seleção",
	"drag",
	"actions",
]);

export function rotuloColunaExportacao(coluna: {
	id: string;
	columnDef: { meta?: unknown; header?: unknown };
}): string {
	const meta = coluna.columnDef.meta as { label?: string } | undefined;
	if (meta?.label) return meta.label;
	if (typeof coluna.columnDef.header === "string") return coluna.columnDef.header;
	return coluna.id;
}

function colunaExportavel<T>(coluna: Column<T, unknown>): boolean {
	if (COLUNAS_IGNORADAS.has(coluna.id.toLowerCase())) return false;
	if (!coluna.getIsVisible()) return false;
	return typeof coluna.accessorFn === "function";
}

export function formatarCelulaExportacao(valor: unknown): string {
	if (valor == null) return "";
	if (typeof valor === "string") return valor;
	if (typeof valor === "number") {
		if (!Number.isFinite(valor)) return "";
		return String(valor);
	}
	if (typeof valor === "boolean") return valor ? "Sim" : "Não";
	if (valor instanceof Date) {
		return Number.isNaN(valor.getTime())
			? ""
			: valor.toLocaleString("pt-BR");
	}
	return "";
}

function colunasExportaveis<T>(table: Table<T>): Column<T, unknown>[] {
	return table.getVisibleLeafColumns().filter(colunaExportavel);
}

function linhasParaGrade<T>(
	colunas: Column<T, unknown>[],
	linhas: Row<T>[],
): GradeExportacao {
	return {
		cabecalhos: colunas.map(rotuloColunaExportacao),
		linhas: linhas.map((linha) =>
			colunas.map((coluna) =>
				formatarCelulaExportacao(linha.getValue(coluna.id)),
			),
		),
	};
}

/** Linhas da página atual ou de tudo que já está carregado na tabela. */
export function gradeDaTabela<T>(
	table: Table<T>,
	origem: "pagina" | "memoria",
): GradeExportacao {
	const colunas = colunasExportaveis(table);
	const linhas =
		origem === "pagina"
			? table.getRowModel().rows
			: (table.getPrePaginationRowModel?.().rows ??
				table.getFilteredRowModel().rows);
	return linhasParaGrade(colunas, linhas);
}

/** Aplica as colunas visíveis da grade a uma lista completa de registros. */
export function gradeDeRegistros<T>(
	table: Table<T>,
	registros: T[],
): GradeExportacao {
	const colunas = colunasExportaveis(table);
	return {
		cabecalhos: colunas.map(rotuloColunaExportacao),
		linhas: registros.map((registro, indice) =>
			colunas.map((coluna) =>
				formatarCelulaExportacao(coluna.accessorFn?.(registro, indice)),
			),
		),
	};
}

export function montarGrade(
	cabecalhos: string[],
	linhas: Array<Array<unknown>>,
): GradeExportacao {
	return {
		cabecalhos,
		linhas: linhas.map((linha) => linha.map(formatarCelulaExportacao)),
	};
}

export async function coletarTodasAsPaginas<T>(
	buscar: (
		page: number,
		limit: number,
	) => Promise<{ registros: T[]; totalPages: number }>,
	limite = 100,
): Promise<T[]> {
	const registros: T[] = [];
	let pagina = 1;
	let totalPages = 1;

	do {
		const resposta = await buscar(pagina, limite);
		registros.push(...resposta.registros);
		totalPages = Math.max(1, resposta.totalPages || 1);
		if (resposta.registros.length === 0) break;
		pagina += 1;
	} while (pagina <= totalPages && pagina <= 500);

	return registros;
}

function escaparTxt(valor: string): string {
	if (/[\t\n\r"]/.test(valor)) {
		return `"${valor.replaceAll('"', '""')}"`;
	}
	return valor;
}

function conteudoTxt(grade: GradeExportacao): string {
	const linhas = [
		grade.cabecalhos.map(escaparTxt).join("\t"),
		...grade.linhas.map((linha) => linha.map(escaparTxt).join("\t")),
	];
	return `\uFEFF${linhas.join("\r\n")}`;
}

function planilhaExcelXml(grade: GradeExportacao): string {
	const celula = (valor: string) =>
		`<Cell><Data ss:Type="String">${valor
			.replaceAll("&", "&amp;")
			.replaceAll("<", "&lt;")
			.replaceAll(">", "&gt;")}</Data></Cell>`;
	const linha = (valores: string[]) => `<Row>${valores.map(celula).join("")}</Row>`;
	return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Grade"><Table>
${linha(grade.cabecalhos)}
${grade.linhas.map(linha).join("\n")}
</Table></Worksheet></Workbook>`;
}

export async function baixarGrade(
	grade: GradeExportacao,
	formato: FormatoExportacaoGrade,
	nomeArquivo: string,
): Promise<void> {
	const nome = nomeArquivo.replace(/[^\w.-]+/g, "-").replace(/^-|-$/g, "") || "grade";

	if (formato === "txt") {
		baixarArquivo(
			new Blob([conteudoTxt(grade)], { type: "text/plain;charset=utf-8" }),
			`${nome}.txt`,
		);
		return;
	}

	if (formato === "excel") {
		baixarArquivo(
			new Blob([planilhaExcelXml(grade)], {
				type: "application/vnd.ms-excel;charset=utf-8",
			}),
			`${nome}.xls`,
		);
		return;
	}

	const { jsPDF } = await import("jspdf");
	const { default: autoTable } = await import("jspdf-autotable");
	const documento = new jsPDF({
		orientation: grade.cabecalhos.length > 6 ? "landscape" : "portrait",
		unit: "pt",
		format: "a4",
	});
	autoTable(documento, {
		head: [grade.cabecalhos],
		body: grade.linhas,
		styles: { fontSize: 8, cellPadding: 3 },
		headStyles: { fillColor: [30, 64, 110] },
		margin: { top: 28, right: 24, bottom: 24, left: 24 },
	});
	baixarArquivo(documento.output("blob"), `${nome}.pdf`);
}
