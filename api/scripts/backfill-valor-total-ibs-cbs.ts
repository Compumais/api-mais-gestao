import { backfillValorTotalIbsCbsProdutos } from "../src/service/produto/valor-total-ibs-cbs-produto.ts";

const resultado = await backfillValorTotalIbsCbsProdutos();
console.log(
	`Backfill valor total com IBS/CBS: ${resultado.processados} produto(s), ${resultado.atualizados} atualizado(s).`,
);
