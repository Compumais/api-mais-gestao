/** Unidade global KG (api/drizzle/0016_unidades_medida_globais.sql). */
export const ID_UNIDADE_KG_SISTEMA = "a0000001-0000-4000-8000-000000000002";

const CODIGOS_KG = new Set([
	"kg",
	"kgs",
	"kilo",
	"kilos",
	"kilograma",
	"quilograma",
	"quilogramas",
]);

export type UnidadeProduto = {
	unidademedida?: string | null;
	idunidademedida?: string | null;
	pesavel?: number | null;
};

function normalizarUnidade(valor: string): string {
	return valor
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "");
}

/** True se o produto usa a unidade de sistema KG / Quilograma. */
export function produtoEhKg(produto: UnidadeProduto): boolean {
	const id = (produto.idunidademedida ?? "").trim().toLowerCase();
	if (id === ID_UNIDADE_KG_SISTEMA) return true;

	const bruto = (produto.unidademedida ?? "").trim();
	if (!bruto) return false;
	if (bruto.toLowerCase() === ID_UNIDADE_KG_SISTEMA) return true;

	return CODIGOS_KG.has(normalizarUnidade(bruto));
}

/**
 * Pede peso no PDV web no mesmo critério do PDV desktop (unidade KG)
 * e também quando o cadastro marca o produto como pesável.
 */
export function devePedirPeso(produto: UnidadeProduto): boolean {
	return produtoEhKg(produto) || produto.pesavel === 1;
}

export function parsePesoKg(valor: string): number {
	const normalizado = valor.trim().replace(/\s/g, "").replace(",", ".");
	if (!normalizado) return 0;
	const n = Number.parseFloat(normalizado);
	if (!Number.isFinite(n) || n <= 0) return 0;
	return Math.round(n * 1000) / 1000;
}

export function formatarKg(kg: number): string {
	return kg.toLocaleString("pt-BR", {
		minimumFractionDigits: 3,
		maximumFractionDigits: 3,
	});
}

export function formatarQuantidade(qtd: number): string {
	if (!Number.isFinite(qtd)) return "0";
	const arred = Math.round(qtd * 1000) / 1000;
	if (Number.isInteger(arred)) return String(arred);
	return formatarKg(arred);
}

export function quantidadeParaCarrinho(qtd: number): string {
	return (Math.round(qtd * 1000) / 1000).toFixed(3);
}
