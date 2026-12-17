import { operarExclusaoMovimentacao } from "@/service/contacorrentelancamento/operacao-exclusao-movimentacao.js";
export async function estornarFinanceiroLancamentoService({
	id,
	idusuario,
}: {
	id: string;
	idusuario: string;
}) {
	return operarExclusaoMovimentacao({ alvo: { idbaixa: id }, idusuario });
}
