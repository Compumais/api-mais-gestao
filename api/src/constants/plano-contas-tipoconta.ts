/** Classificação gerencial do plano de contas (`planocontas.tipoconta`). */
export const TIPO_CONTA = {
	RECEITA: 1,
	CUSTO_FIXO: 2,
	INVESTIMENTO: 3,
	TRANSFERENCIA: 4,
	CUSTO_VARIAVEL: 5,
} as const;

export type TipoConta = (typeof TIPO_CONTA)[keyof typeof TIPO_CONTA];

export type ClassificacaoDre =
	| "receita"
	| "custo_fixo"
	| "custo_variavel"
	| "custo_nao_classificado"
	| "investimento"
	| "ignorar";

export function classificarMovimentoDre(
	tipoLancamento: string,
	tipoconta: number | null | undefined,
): ClassificacaoDre {
	const tipo = tipoLancamento.trim().toUpperCase();
	const isEntrada = tipo === "E" || tipo === "C";
	const isSaida = tipo === "S" || tipo === "D";

	if (tipoconta === TIPO_CONTA.TRANSFERENCIA) {
		return "ignorar";
	}

	if (isEntrada) {
		return "receita";
	}

	if (isSaida) {
		if (tipoconta === TIPO_CONTA.CUSTO_VARIAVEL) {
			return "custo_variavel";
		}
		if (tipoconta === TIPO_CONTA.INVESTIMENTO) {
			return "investimento";
		}
		if (tipoconta === TIPO_CONTA.CUSTO_FIXO) {
			return "custo_fixo";
		}
		// null, tipoconta 1 legado ou valor desconhecido → não classificado
		return "custo_nao_classificado";
	}

	return "ignorar";
}

export function tipocontaPorCodigoRaiz(codigo: string): TipoConta {
	const raiz = codigo.trim().split(/\s+/)[0];
	switch (raiz) {
		case "1":
			return TIPO_CONTA.RECEITA;
		case "2":
			return TIPO_CONTA.CUSTO_FIXO;
		case "3":
		case "4":
			return TIPO_CONTA.CUSTO_VARIAVEL;
		case "5":
			return TIPO_CONTA.INVESTIMENTO;
		default:
			return TIPO_CONTA.RECEITA;
	}
}
