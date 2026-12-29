import { normalizarCodigoCest } from "@/util/validar-cest-item-emissao-nfe.js";

/**
 * CEST exibido/exportado do produto: cadastro atual (`idcest` → `cest.codigo`)
 * e, se ausente, o inteiro legado `produtos.cest` com zeros à esquerda.
 */
export function resolverCodigoCestProduto(
	codigoCadastro?: string | number | null,
	codigoLegado?: string | number | null,
): string | null {
	return (
		normalizarCodigoCest(codigoCadastro) ??
		normalizarCodigoCest(codigoLegado) ??
		null
	);
}
