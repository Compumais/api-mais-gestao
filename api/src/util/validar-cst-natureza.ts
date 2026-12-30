import z from "zod";

function textoOuNulo(valor: unknown): string | null | undefined {
	if (valor === undefined) return undefined;
	if (valor === null) return null;
	const texto = String(valor).trim();
	return texto ? texto : null;
}

function campoCstNatureza(params: {
	min: number;
	max: number;
	mensagem: string;
	somenteDigitos?: boolean;
}) {
	return z
		.union([z.string(), z.number(), z.null()])
		.optional()
		.transform((valor, ctx) => {
			const texto = textoOuNulo(valor);
			if (texto === undefined || texto === null) return texto;
			const normalizado = params.somenteDigitos
				? texto.replace(/\D/g, "")
				: texto;
			if (
				normalizado.length < params.min ||
				normalizado.length > params.max ||
				(params.somenteDigitos && !/^\d+$/.test(normalizado))
			) {
				ctx.addIssue({ code: "custom", message: params.mensagem });
				return z.NEVER;
			}
			return normalizado;
		});
}

/** CST ICMS: 2 ou 3 dígitos. Vazio vira null. */
export const campoCstIcmsNatureza = campoCstNatureza({
	min: 2,
	max: 3,
	mensagem: "CST ICMS deve ter 2 ou 3 dígitos",
	somenteDigitos: true,
});

/** CSOSN: exatamente 3 dígitos. Vazio vira null. */
export const campoCsosnNatureza = campoCstNatureza({
	min: 3,
	max: 3,
	mensagem: "CSOSN deve ter 3 dígitos",
	somenteDigitos: true,
});

/** CST PIS/COFINS: exatamente 2 dígitos. Vazio vira null. */
export const campoCstPisCofinsNatureza = campoCstNatureza({
	min: 2,
	max: 2,
	mensagem: "CST PIS/COFINS deve ter 2 dígitos",
	somenteDigitos: true,
});

/** CST IPI: 2 ou 3 dígitos. Vazio vira null. */
export const campoCstIpiNatureza = campoCstNatureza({
	min: 2,
	max: 3,
	mensagem: "CST IPI deve ter 2 ou 3 dígitos",
	somenteDigitos: true,
});

/** CST IBS/CBS: exatamente 3 dígitos. Vazio vira null. */
export const campoCstIbsNatureza = campoCstNatureza({
	min: 3,
	max: 3,
	mensagem: "CST IBS/CBS deve ter 3 dígitos",
	somenteDigitos: true,
});

/** Classificação tributária IBS/CBS: exatamente 6 dígitos. Vazio vira null. */
export const campoClassTribNatureza = campoCstNatureza({
	min: 6,
	max: 6,
	mensagem: "Classificação tributária deve ter 6 dígitos",
	somenteDigitos: true,
});

export function campoCstPorNomeNatureza(nome: string) {
	if (nome === "cstibs") return campoCstIbsNatureza;
	if (nome === "situacaotributariasn") return campoCsosnNatureza;
	if (
		nome === "cstpis" ||
		nome === "cstcofins" ||
		nome === "cstpisentrada" ||
		nome === "cstcofinsentrada"
	) {
		return campoCstPisCofinsNatureza;
	}
	if (
		nome === "cstipisaida" ||
		nome === "cstipientrada" ||
		nome === "cstservico"
	) {
		return campoCstIpiNatureza;
	}
	return campoCstIcmsNatureza;
}
