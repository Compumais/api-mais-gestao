import { buscarConfiguracaoPdvPorEmpresa } from "@/repositories/configuracao-pdv-repositories.js";

/** Default ligado: correção fiscal do cupom. Só desliga com valor 0 persistido. */
export async function empresaDestacaIbsCbsDanfce(
	idempresa: string,
): Promise<boolean> {
	const configuracao = await buscarConfiguracaoPdvPorEmpresa(idempresa);
	return configuracao?.destacaribscbsdannfce !== 0;
}
