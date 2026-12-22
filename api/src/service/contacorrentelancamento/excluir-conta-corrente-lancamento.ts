import { operarExclusaoMovimentacao } from "./operacao-exclusao-movimentacao.js";
export async function excluirContaCorrenteLancamentoService({
	id,
	idusuario,
	idempresa,
	versao,
}: {
	id: string;
	idusuario: string;
	idempresa: string;
	versao?: string;
}) {
	return operarExclusaoMovimentacao({
		alvo: { idmovimento: id },
		idusuario,
		idempresa,
		versao,
	});
}
