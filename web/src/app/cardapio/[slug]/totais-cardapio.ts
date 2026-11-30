import type {
	CampoFinalizacao,
	CampoFinalizacaoCondicao,
} from "@/services/cardapio-delivery.service";

export function resolverTaxaEntregaLocal(params: {
	modalidade: "delivery" | "retirada";
	bairro?: string;
	taxaPadrao: number;
	bairros: Array<{ nome: string; taxa: number }>;
}): number {
	if (params.modalidade !== "delivery") return 0;
	const nome = params.bairro?.trim().toLowerCase();
	if (nome) {
		const encontrado = params.bairros.find(
			(item) => item.nome.trim().toLowerCase() === nome,
		);
		if (encontrado) return Number(encontrado.taxa) || 0;
	}
	return Number(params.taxaPadrao) || 0;
}

export function avaliarCondicaoCampo(
	condicao: CampoFinalizacaoCondicao | null | undefined,
	respostas: Record<string, string>,
): boolean {
	if (!condicao?.campoid) return true;
	const atual = (respostas[condicao.campoid] ?? "").trim();
	const operador = condicao.operador ?? "igual";
	if (operador === "preenchido") {
		return atual.length > 0;
	}
	const esperado = (condicao.valor ?? "").trim();
	if (operador === "diferente") {
		return atual !== esperado;
	}
	return atual === esperado;
}

export function campoCheckoutVisivel(
	campo: Pick<CampoFinalizacao, "id" | "condicao">,
	campos: Array<Pick<CampoFinalizacao, "id" | "condicao">>,
	respostas: Record<string, string>,
	visitados: Set<string> = new Set(),
): boolean {
	if (!campo.condicao?.campoid) return true;
	if (visitados.has(campo.id)) return true;
	visitados.add(campo.id);

	const campoOrigem = campos.find(
		(item) => item.id === campo.condicao?.campoid,
	);
	if (
		campoOrigem &&
		!campoCheckoutVisivel(campoOrigem, campos, respostas, visitados)
	) {
		return false;
	}
	return avaliarCondicaoCampo(campo.condicao, respostas);
}

export function corTextoContraste(corHex: string | null | undefined): string {
	if (!corHex) return "#ffffff";
	const limpo = corHex.trim().replace(/^#/, "");
	const expandido =
		limpo.length === 3
			? limpo
					.split("")
					.map((c) => c + c)
					.join("")
			: limpo;
	if (!/^[0-9a-fA-F]{6}$/.test(expandido)) return "#ffffff";
	const r = Number.parseInt(expandido.slice(0, 2), 16);
	const g = Number.parseInt(expandido.slice(2, 4), 16);
	const b = Number.parseInt(expandido.slice(4, 6), 16);
	const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
	return luminancia > 0.62 ? "#0a0a0a" : "#ffffff";
}
