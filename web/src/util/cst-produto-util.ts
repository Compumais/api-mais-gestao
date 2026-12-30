export type OpcaoCst = {
	value: string;
	label: string;
};

/**
 * Formata CST/CSOSN para exibição e selects.
 * Colunas numeric no banco (`1.00` = CST 01) exigem truncar a parte inteira,
 * não extrair todos os dígitos (`"1.00"` → `"00"`).
 */
export function formatarCstProduto(
	valor?: string | number | null,
	tamanho = 2,
): string {
	if (valor === null || valor === undefined || valor === "") {
		return "";
	}

	const maxValor = 10 ** tamanho - 1;

	if (typeof valor === "number") {
		if (!Number.isFinite(valor) || valor < 0 || valor > maxValor) {
			return "";
		}
		return String(Math.trunc(valor)).padStart(tamanho, "0").slice(-tamanho);
	}

	const texto = String(valor).trim();
	if (!texto) return "";

	const comPonto = texto.replace(",", ".");
	if (/^-?\d+(\.\d+)?$/.test(comPonto)) {
		const numero = Number(comPonto);
		if (!Number.isFinite(numero) || numero < 0 || numero > maxValor) {
			return "";
		}
		return String(Math.trunc(numero)).padStart(tamanho, "0").slice(-tamanho);
	}

	const digitos = texto.replace(/\D/g, "");
	if (!digitos) return "";

	return digitos.padStart(tamanho, "0").slice(-tamanho);
}

export const OPCOES_CST_ICMS: OpcaoCst[] = [
	{ value: "00", label: "00 - Tributada integralmente" },
	{ value: "10", label: "10 - Tributada com cobrança do ICMS por ST" },
	{ value: "20", label: "20 - Com redução de base de cálculo" },
	{
		value: "30",
		label: "30 - Isenta/não tributada e com cobrança do ICMS por ST",
	},
	{ value: "40", label: "40 - Isenta" },
	{ value: "41", label: "41 - Não tributada" },
	{ value: "50", label: "50 - Suspensão" },
	{ value: "51", label: "51 - Diferimento" },
	{ value: "60", label: "60 - ICMS cobrado anteriormente por ST" },
	{
		value: "70",
		label: "70 - Com redução de BC e cobrança do ICMS por ST",
	},
	{ value: "90", label: "90 - Outras" },
];

export const OPCOES_CSOSN: OpcaoCst[] = [
	{
		value: "101",
		label: "101 - Tributada pelo SN com permissão de crédito",
	},
	{
		value: "102",
		label: "102 - Tributada pelo SN sem permissão de crédito",
	},
	{
		value: "103",
		label: "103 - Isenção do ICMS no SN para faixa de receita bruta",
	},
	{
		value: "201",
		label: "201 - Tributada pelo SN com crédito e cobrança do ICMS por ST",
	},
	{
		value: "202",
		label: "202 - Tributada pelo SN sem crédito e cobrança do ICMS por ST",
	},
	{
		value: "203",
		label:
			"203 - Isenção no SN para faixa de receita e cobrança do ICMS por ST",
	},
	{ value: "300", label: "300 - Imune" },
	{ value: "400", label: "400 - Não tributada pelo Simples Nacional" },
	{
		value: "500",
		label: "500 - ICMS cobrado anteriormente por ST ou antecipação",
	},
	{ value: "900", label: "900 - Outros" },
];

export const OPCOES_CST_PIS_COFINS: OpcaoCst[] = [
	{ value: "01", label: "01 - Operação tributável (alíquota básica)" },
	{ value: "02", label: "02 - Operação tributável (alíquota diferenciada)" },
	{ value: "03", label: "03 - Operação tributável (alíquota por unidade)" },
	{ value: "04", label: "04 - Monofásica (alíquota zero)" },
	{ value: "05", label: "05 - Substituição tributária" },
	{ value: "06", label: "06 - Alíquota zero" },
	{ value: "07", label: "07 - Operação isenta" },
	{ value: "08", label: "08 - Sem incidência" },
	{ value: "09", label: "09 - Suspensão" },
	{ value: "49", label: "49 - Outras operações de saída" },
	{ value: "50", label: "50 - Operação com direito a crédito" },
	{
		value: "51",
		label: "51 - Crédito vinculado à receita tributada no mercado interno",
	},
	{
		value: "53",
		label: "53 - Crédito vinculado à receita não tributada no mercado interno",
	},
	{ value: "60", label: "60 - Crédito presumido de operação de aquisição" },
	{ value: "70", label: "70 - Operação de aquisição sem direito a crédito" },
	{ value: "71", label: "71 - Operação de aquisição com isenção" },
	{ value: "72", label: "72 - Operação de aquisição com suspensão" },
	{ value: "73", label: "73 - Operação de aquisição a alíquota zero" },
	{ value: "74", label: "74 - Operação de aquisição sem incidência" },
	{
		value: "75",
		label: "75 - Operação de aquisição por substituição tributária",
	},
	{ value: "98", label: "98 - Outras operações de entrada" },
	{ value: "99", label: "99 - Outras operações" },
];

export const OPCOES_CST_IPI_SAIDA: OpcaoCst[] = [
	{ value: "50", label: "50 - Saída tributada" },
	{ value: "51", label: "51 - Saída tributável com alíquota zero" },
	{ value: "52", label: "52 - Saída isenta" },
	{ value: "53", label: "53 - Saída não-tributada" },
	{ value: "54", label: "54 - Saída imune" },
	{ value: "55", label: "55 - Saída com suspensão" },
	{ value: "99", label: "99 - Outras saídas" },
];

export function opcoesCstPadraoNatureza(nomeCampo: string): OpcaoCst[] {
	if (nomeCampo === "situacaotributariasn") return OPCOES_CSOSN;
	if (nomeCampo === "cstpis" || nomeCampo === "cstcofins") {
		return OPCOES_CST_PIS_COFINS;
	}
	if (nomeCampo === "cstipisaida") return OPCOES_CST_IPI_SAIDA;
	return OPCOES_CST_ICMS;
}

export function opcoesCstComValorAtual(
	opcoes: OpcaoCst[],
	valor?: string | null,
): OpcaoCst[] {
	const atual = valor?.trim();
	if (!atual) return opcoes;
	if (opcoes.some((opcao) => opcao.value === atual)) return opcoes;
	return [...opcoes, { value: atual, label: atual }];
}

export function tamanhoCstPadraoNatureza(nomeCampo: string): number {
	if (nomeCampo === "situacaotributariasn" || nomeCampo === "cstibs") return 3;
	return 2;
}
