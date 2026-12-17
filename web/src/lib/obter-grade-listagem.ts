import {
	coletarTodasAsPaginas,
	montarGrade,
	type EscopoExportacaoGrade,
	type GradeExportacao,
} from "@/lib/exportar-grade";

type RespostaPaginada<T> = {
	data: T[];
	paginacao: { totalPages: number };
};

export async function obterGradeListagem<T>(
	escopo: EscopoExportacaoGrade,
	cabecalhos: string[],
	visiveis: T[],
	paraLinha: (item: T) => unknown[],
	buscarPagina?: (page: number, limit: number) => Promise<RespostaPaginada<T>>,
): Promise<GradeExportacao> {
	if (escopo === "visualizada") {
		return montarGrade(cabecalhos, visiveis.map(paraLinha));
	}
	if (buscarPagina) {
		const todos = await coletarTodasAsPaginas(async (page, limit) => {
			const resposta = await buscarPagina(page, limit);
			return {
				registros: resposta.data,
				totalPages: resposta.paginacao.totalPages,
			};
		});
		return montarGrade(cabecalhos, todos.map(paraLinha));
	}
	return montarGrade(cabecalhos, visiveis.map(paraLinha));
}

export function obterGradeMemoria<T>(
	escopo: EscopoExportacaoGrade,
	cabecalhos: string[],
	visiveis: T[],
	completo: T[],
	paraLinha: (item: T) => unknown[],
): GradeExportacao {
	const fonte = escopo === "visualizada" ? visiveis : completo;
	return montarGrade(cabecalhos, fonte.map(paraLinha));
}

export function obterGradeEstatica(
	cabecalhos: string[],
	linhas: unknown[][],
): GradeExportacao {
	return montarGrade(cabecalhos, linhas);
}