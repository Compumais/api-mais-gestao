type MontarIdentificacaoFinanceiroNfParametros = {
	numero?: string | null | undefined;
	serie?: string | null | undefined;
	parcela: number;
	totalParcelas: number;
	nomeFornecedor?: string | null | undefined;
	nomeCliente?: string | null | undefined;
	tipo?: "compra" | "venda";
	codigosPedidos?: number[] | undefined;
	modelo?: string | null | undefined;
};

function truncarTexto(texto: string, maximo: number): string {
	if (texto.length <= maximo) return texto;
	return texto.substring(0, maximo);
}

export function montarIdentificacaoFinanceiroNf({
	numero,
	serie,
	parcela,
	totalParcelas,
	nomeFornecedor,
	nomeCliente,
	tipo = "compra",
	codigosPedidos,
	modelo,
}: MontarIdentificacaoFinanceiroNfParametros): {
	documento: string;
	emitente: string;
	historico: string;
} {
	const numeroExibicao = numero?.trim() || "S/N";
	const serieTexto = serie?.trim();
	const modeloTexto = modelo?.trim();
	const serieParte = serieTexto ? `/${serieTexto}` : "";
	const modeloParte =
		tipo === "compra" && modeloTexto ? `/${modeloTexto}` : "";
	const parcelaTexto =
		totalParcelas > 1 ? ` Parc. ${parcela}/${totalParcelas}` : "";
	const entidadeTexto =
		tipo === "venda"
			? nomeCliente?.trim()
			: nomeFornecedor?.trim();
	const rotuloNf = tipo === "venda" ? "NF Venda" : "NF Compra";
	const pedidosTexto =
		codigosPedidos && codigosPedidos.length > 0
			? `DAV(s): ${codigosPedidos.join(", ")}`
			: null;

	const documento = truncarTexto(
		`NF ${numeroExibicao}${serieParte}${modeloParte}${parcelaTexto}`.trim(),
		60,
	);

	const emitente = truncarTexto(
		entidadeTexto
			? `NF ${numeroExibicao} - ${entidadeTexto}`
			: `NF ${numeroExibicao}${serieParte}`,
		60,
	);

	const partesHistorico = [
		tipo === "compra" && modeloTexto
			? `Ref. NF ${numeroExibicao}${serieParte}${modeloParte}`
			: `${rotuloNf} nº ${numeroExibicao}${serieParte}`,
		entidadeTexto
			? `${tipo === "venda" ? "Cliente" : "Fornecedor"}: ${entidadeTexto}`
			: null,
		totalParcelas > 1 ? `Parcela ${parcela} de ${totalParcelas}` : null,
		pedidosTexto,
	];

	return {
		documento,
		emitente,
		historico: partesHistorico.filter(Boolean).join(" - "),
	};
}
