export type ParcelaImportacaoNf = {
	numero?: string;
	vencimento?: string;
	valor?: string;
};

export type ItemFaturamentoImportacaoNf = {
	cfop?: string | null;
	total?: string | null;
	dadosimportacao?: {
		cfopXml?: string | null;
	} | null;
};

const CFOPS_BONIFICACAO = new Set([
	"1910",
	"2910",
	"3910",
	"5910",
	"6910",
	"7910",
]);

export function ehCfopBonificacao(codigo: string | null | undefined): boolean {
	if (!codigo) return false;
	return CFOPS_BONIFICACAO.has(codigo.replace(/\D/g, ""));
}

export function paraNumeroParcela(
	valor: string | number | null | undefined,
): number {
	if (valor === null || valor === undefined || valor === "") return 0;
	const numero = Number.parseFloat(String(valor).replace(",", "."));
	return Number.isNaN(numero) ? 0 : numero;
}

export function somarItensBonificacaoImportacao(
	itens: ItemFaturamentoImportacaoNf[] | undefined,
): number {
	if (!itens || itens.length === 0) return 0;
	const soma = itens.reduce((total, item) => {
		const cfop = item.cfop?.trim() || item.dadosimportacao?.cfopXml?.trim();
		if (!ehCfopBonificacao(cfop)) return total;
		return total + paraNumeroParcela(item.total);
	}, 0);
	return Math.round(soma * 100) / 100;
}

export function calcularTotalNotaParaFaturamento(
	totalNota: string | number | null | undefined,
	itens?: ItemFaturamentoImportacaoNf[],
): number {
	const total = paraNumeroParcela(totalNota);
	const bonificacao = somarItensBonificacaoImportacao(itens);
	if (bonificacao <= 0) return total;
	return Math.max(0, Math.round((total - bonificacao) * 100) / 100);
}

export function somarParcelasImportacao(
	parcelas: ParcelaImportacaoNf[] | undefined,
): number {
	return (parcelas ?? []).reduce(
		(total, parcela) => total + paraNumeroParcela(parcela.valor),
		0,
	);
}

export function diferencaParcelasNota(
	parcelas: ParcelaImportacaoNf[] | undefined,
	totalNota: string | number | null | undefined,
	itens?: ItemFaturamentoImportacaoNf[],
): number {
	const soma = somarParcelasImportacao(parcelas);
	const total = calcularTotalNotaParaFaturamento(totalNota, itens);
	return Math.round((soma - total) * 100) / 100;
}

export function parcelasConferemComTotal(
	parcelas: ParcelaImportacaoNf[] | undefined,
	totalNota: string | number | null | undefined,
	itens?: ItemFaturamentoImportacaoNf[],
): boolean {
	if (!parcelas || parcelas.length === 0) return true;
	return Math.abs(diferencaParcelasNota(parcelas, totalNota, itens)) < 0.01;
}
