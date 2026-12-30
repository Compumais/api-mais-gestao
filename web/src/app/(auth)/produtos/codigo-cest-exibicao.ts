type ProdutoCestExibicao = {
	cestCodigo?: string | null;
	cest?: number | string | null;
};

function normalizarCodigoCestExibicao(
	valor?: string | number | null,
): string | null {
	if (valor == null) return null;
	const digitos = String(valor).replace(/\D/g, "");
	if (!digitos || /^0+$/.test(digitos)) return null;
	if (digitos.length === 7) return digitos;
	if (
		typeof valor === "number" &&
		valor > 0 &&
		digitos.length > 0 &&
		digitos.length < 7
	) {
		const padded = digitos.padStart(7, "0");
		return /^0+$/.test(padded) ? null : padded;
	}
	return null;
}

/** CEST da grade/exportação: mesmo código resolvido da edição (`cestCodigo`). */
export function codigoCestExibicao(
	produto: ProdutoCestExibicao,
): string | null {
	return (
		normalizarCodigoCestExibicao(produto.cestCodigo) ??
		normalizarCodigoCestExibicao(produto.cest) ??
		null
	);
}
