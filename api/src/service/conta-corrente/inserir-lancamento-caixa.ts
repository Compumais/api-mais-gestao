import { v4 as uuidv4 } from "uuid";
import { inserirComSaldo } from "@/repositories/saldos-conta-corrente.js";
import { formatarValorMonetario } from "@/util/recebimentos-venda-util.js";

type TransacaoDb = Parameters<
	Parameters<typeof import("@/repositories/connection.js").db.transaction>[0]
>[0];

export async function inserirLancamentoCaixa(
	tx: TransacaoDb,
	parametros: {
		idcontacorrente: string;
		idusuario: string;
		idplanocontas?: string | null;
		valor: number;
		historico: string;
		documento: string;
		datahora: string;
		/** C = crédito/entrada (default), D = débito/saída. */
		tipo?: "C" | "D";
		evento?: number | null;
	},
): Promise<void> {
	const tipo = parametros.tipo ?? "C";
	await inserirComSaldo(tx, {
		id: uuidv4(),
		idcontacorrente: parametros.idcontacorrente,
		datahora: parametros.datahora,
		tipo,
		valor: formatarValorMonetario(parametros.valor),
		historico: parametros.historico,
		idusuario: parametros.idusuario,
		idplanocontas: parametros.idplanocontas ?? null,
		documento: parametros.documento,
		evento: parametros.evento ?? null,
	});
}
