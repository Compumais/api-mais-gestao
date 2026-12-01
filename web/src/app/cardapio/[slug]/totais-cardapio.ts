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

export function limparRespostasDeCamposOcultos(
	campos: CampoFinalizacao[],
	respostas: Record<string, string>,
): Record<string, string> {
	const proximo = { ...respostas };
	let alterou = true;
	let iteracoes = 0;

	while (alterou && iteracoes < campos.length + 2) {
		alterou = false;
		iteracoes += 1;

		for (const campo of campos) {
			if (campoCheckoutVisivel(campo, campos, proximo)) continue;

			if (proximo[campo.id]) {
				delete proximo[campo.id];
				alterou = true;
			}
			if (campo.tipo === "endereco") {
				for (const chave of [
					"endereco",
					"numero",
					"bairro",
					"complemento",
					"referencia",
				]) {
					if (proximo[chave]) {
						delete proximo[chave];
						alterou = true;
					}
				}
			} else if (campo.tipo === "pagamento" && proximo.pagamento) {
				delete proximo.pagamento;
				alterou = true;
			} else if (campo.tipo === "documento" && proximo.documento) {
				delete proximo.documento;
				alterou = true;
			} else if (campo.tipo === "observacao" && proximo.observacao) {
				delete proximo.observacao;
				alterou = true;
			}
		}
	}

	return proximo;
}

export function ehCampoTroco(campo: CampoFinalizacao): boolean {
	const rotulo = campo.rotulo
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase();
	const id = campo.id.toLowerCase();
	return (
		rotulo.includes("troco") ||
		id.includes("troco") ||
		campo.mascara === "moeda"
	);
}

export function parseValorMonetarioCampo(
	valor: string | null | undefined,
): number | null {
	if (!valor) return null;
	const limpo = valor.replace(/^R\$\s*/i, "").trim();
	if (!limpo) return null;
	const normalizado = limpo.includes(",")
		? limpo.replace(/\./g, "").replace(",", ".")
		: limpo;
	if (!/^\d+(\.\d+)?$/.test(normalizado)) return null;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : null;
}

export function limparRespostasPosPedido(
	campos: CampoFinalizacao[],
	respostas: Record<string, string>,
): Record<string, string> {
	const proximo = { ...respostas };
	delete proximo.observacao;

	for (const campo of campos) {
		if (campo.tipo === "observacao" || ehCampoTroco(campo)) {
			delete proximo[campo.id];
		}
	}

	return limparRespostasDeCamposOcultos(campos, proximo);
}
