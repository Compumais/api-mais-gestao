export function separarCstCsosn(situacao?: string | null): {
	cst: string;
	csosn: string;
} {
	const codigo = situacao?.replace(/\D/g, "") ?? "";
	if (codigo.length >= 3) {
		return { cst: "", csosn: codigo.slice(0, 3) };
	}
	return { cst: codigo, csosn: "" };
}
