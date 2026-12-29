export function formatarValorTotalIbsCbs(
	valor: string | number | null | undefined,
): string {
	if (valor == null || valor === "") return "-";
	const numero =
		typeof valor === "number" ? valor : Number.parseFloat(String(valor));
	if (Number.isNaN(numero)) return "-";
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(numero);
}
