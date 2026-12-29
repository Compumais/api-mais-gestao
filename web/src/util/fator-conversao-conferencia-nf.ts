function paraNumero(valor: string | number | null | undefined): number {
	if (valor === null || valor === undefined || valor === "") return 0;
	const numero = Number.parseFloat(String(valor).replace(",", "."));
	return Number.isNaN(numero) ? 0 : numero;
}

export function preverConversaoEstoque(params: {
	quantidadeXml: string;
	precounitarioXml: string;
	fatorConversao: string;
}): {
	quantidadeEstoque: string;
	custoEstoque: string;
} {
	const quantidadeXml = paraNumero(params.quantidadeXml);
	const precounitarioXml = paraNumero(params.precounitarioXml);
	const fator = paraNumero(params.fatorConversao) || 1;

	return {
		quantidadeEstoque: (quantidadeXml * fator).toFixed(4).replace(/\.?0+$/, ""),
		custoEstoque: (precounitarioXml / fator).toFixed(4).replace(/\.?0+$/, ""),
	};
}

export function rotuloUnidadeConversao(params: {
	unidadeXml?: string;
	unidadeEstoque?: string;
	fatorConversao: string;
}): string {
	const unidade = params.unidadeEstoque || params.unidadeXml || "UN";
	const fator = paraNumero(params.fatorConversao) || 1;
	return `${unidade} ${fator.toFixed(4).replace(".", ",")}`;
}
