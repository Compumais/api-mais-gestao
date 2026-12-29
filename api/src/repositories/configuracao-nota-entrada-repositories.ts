import { eq } from "drizzle-orm";
import type { ConfiguracaoNotaEntrada } from "@/model/configuracao-nota-entrada-model.js";
import { configuracaonotaentrada } from "@/repositories/schema.js";
import { db } from "./connection";

export async function buscarConfiguracaoNotaEntradaPorEmpresa(
	idempresa: string,
) {
	const [configuracao] = await db
		.select()
		.from(configuracaonotaentrada)
		.where(eq(configuracaonotaentrada.idempresa, idempresa))
		.limit(1);

	return configuracao;
}

export async function salvarConfiguracaoNotaEntrada(
	dados: ConfiguracaoNotaEntrada,
) {
	const [configuracao] = await db
		.insert(configuracaonotaentrada)
		.values(dados)
		.onConflictDoUpdate({
			target: configuracaonotaentrada.idempresa,
			set: {
				sugestoesvinculoproduto: dados.sugestoesvinculoproduto,
				obrigatoriedadeprecovenda: dados.obrigatoriedadeprecovenda,
				layoutalternativoentrada: dados.layoutalternativoentrada,
				exigirloteentrada: dados.exigirloteentrada,
				atualizadoem: dados.atualizadoem,
			},
		})
		.returning();

	return configuracao;
}
