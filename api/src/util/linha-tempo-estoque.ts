import { adicionarDiasIso, inicioFimMesDe } from "@/util/data-hora-brasilia.js";

export type AgrupamentoEstoqueDashboard = "dia" | "mes";

export type DeltaLinhaTempoEstoque = {
	referencia: string;
	deltaQuantidade: number;
	deltaValor: number;
};

export type PontoLinhaTempoEstoque = {
	referencia: string;
	quantidade: number;
	valor: number;
};

export type JanelaEstoqueDashboard = {
	hoje: string;
	inicioMesAtual: string;
	fimMesPassado: string;
	inicioJanela: string;
	referencias: string[];
};

const MESES_LINHA_TEMPO = 12;

export function arredondarNumero(valor: number, casas: number): number {
	if (!Number.isFinite(valor)) return 0;
	const fator = 10 ** casas;
	const arredondado = Math.round((valor + Number.EPSILON) * fator) / fator;
	return Object.is(arredondado, -0) ? 0 : arredondado;
}

export function montarJanelaEstoqueDashboard(
	hoje: string,
	agrupamento: AgrupamentoEstoqueDashboard,
): JanelaEstoqueDashboard {
	const inicioMesAtual = inicioFimMesDe(hoje).inicio;
	const fimMesPassado = adicionarDiasIso(inicioMesAtual, -1);
	const referencias =
		agrupamento === "mes"
			? referenciasMeses(hoje, MESES_LINHA_TEMPO)
			: referenciasDias(inicioMesAtual, hoje);

	const primeira = referencias[0] ?? inicioMesAtual;
	const inicioJanela = agrupamento === "mes" ? `${primeira}-01` : primeira;

	return {
		hoje,
		inicioMesAtual,
		fimMesPassado,
		inicioJanela,
		referencias,
	};
}

export function montarLinhaTempoEstoque(params: {
	referencias: string[];
	aberturaQuantidade: number;
	aberturaValor: number;
	deltas: DeltaLinhaTempoEstoque[];
}): PontoLinhaTempoEstoque[] {
	const porReferencia = new Map(
		params.deltas.map((delta) => [delta.referencia, delta]),
	);

	let quantidade = params.aberturaQuantidade;
	let valor = params.aberturaValor;

	return params.referencias.map((referencia) => {
		const delta = porReferencia.get(referencia);
		if (delta) {
			quantidade += delta.deltaQuantidade;
			valor += delta.deltaValor;
		}

		return {
			referencia,
			quantidade: arredondarNumero(quantidade, 4),
			valor: arredondarNumero(valor, 2),
		};
	});
}

function referenciasDias(inicio: string, fim: string): string[] {
	const referencias: string[] = [];
	let cursor = inicio;
	let guarda = 0;

	while (cursor <= fim && guarda < 400) {
		referencias.push(cursor);
		cursor = adicionarDiasIso(cursor, 1);
		guarda += 1;
	}

	return referencias;
}

function referenciasMeses(hoje: string, quantidade: number): string[] {
	const [anoTexto, mesTexto] = hoje.split("-");
	const ano = Number(anoTexto);
	const mes = Number(mesTexto);
	const inicio = new Date(Date.UTC(ano, mes - quantidade, 1));
	const referencias: string[] = [];

	for (let indice = 0; indice < quantidade; indice += 1) {
		const data = new Date(
			Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + indice, 1),
		);
		const anoRef = data.getUTCFullYear();
		const mesRef = String(data.getUTCMonth() + 1).padStart(2, "0");
		referencias.push(`${anoRef}-${mesRef}`);
	}

	return referencias;
}
