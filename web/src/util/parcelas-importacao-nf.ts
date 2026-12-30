export type ParcelaImportacaoNf = {
	numero?: string;
	vencimento?: string;
	valor?: string;
};

function paraNumero(valor: string | number | null | undefined): number {
	if (valor === null || valor === undefined || valor === "") return 0;
	const numero = Number.parseFloat(String(valor).replace(",", "."));
	return Number.isNaN(numero) ? 0 : numero;
}

export function somarParcelasImportacao(
	parcelas: ParcelaImportacaoNf[] | undefined,
): number {
	return (parcelas ?? []).reduce(
		(total, parcela) => total + paraNumero(parcela.valor),
		0,
	);
}

export function diferencaParcelasNota(
	parcelas: ParcelaImportacaoNf[] | undefined,
	totalNota: string | number | null | undefined,
): number {
	const soma = somarParcelasImportacao(parcelas);
	const total = paraNumero(totalNota);
	return Math.round((soma - total) * 100) / 100;
}

export function parcelasConferemComTotal(
	parcelas: ParcelaImportacaoNf[] | undefined,
	totalNota: string | number | null | undefined,
): boolean {
	if (!parcelas || parcelas.length === 0) return true;
	return Math.abs(diferencaParcelasNota(parcelas, totalNota)) < 0.01;
}
