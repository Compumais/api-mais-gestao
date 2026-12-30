export const MENSAGEM_NFE55_OFFLINE =
	"NF-e 55 exige conexão; não há contingência de cupom para este caso.";

export const MENSAGEM_CNPJ_FLAG_DESLIGADA =
	"Cliente com CNPJ exige NF-e modelo 55. Ative a opção Emitir NF-e 55 para CNPJ nas configurações do PDV ou emita a NF-e pela retaguarda antes de concluir. Também é possível remover o cliente ou trocar o documento se a venda for para consumidor.";

export function documentoEhCnpj(documento?: string | null): boolean {
	return (documento ?? "").replace(/\D/g, "").length === 14;
}

export function mensagemBloqueioCnpjOffline(flagLigada: boolean): string {
	return flagLigada ? MENSAGEM_NFE55_OFFLINE : MENSAGEM_CNPJ_FLAG_DESLIGADA;
}
