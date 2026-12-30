"use client";

import { Button } from "@/components/ui/button";
import {
	type PaginacaoProdutosPdv,
	podeIrPaginaAnterior,
	podeIrProximaPagina,
	rotuloPaginacaoProdutosPdv,
} from "@/lib/pdv-paginacao-produtos";

type PdvPaginacaoProdutosProps = {
	paginacao: PaginacaoProdutosPdv;
	onAnterior: () => void;
	onProxima: () => void;
};

export function PdvPaginacaoProdutos({
	paginacao,
	onAnterior,
	onProxima,
}: PdvPaginacaoProdutosProps) {
	if (paginacao.total <= 0) return null;

	return (
		<div
			className="flex shrink-0 flex-col gap-2 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
			data-testid="pdv-paginacao-produtos"
		>
			<p className="text-sm text-muted-foreground">
				{rotuloPaginacaoProdutosPdv(paginacao)}
			</p>
			<div className="flex gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={onAnterior}
					disabled={!podeIrPaginaAnterior(paginacao.page)}
				>
					Anterior
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={onProxima}
					disabled={!podeIrProximaPagina(paginacao.page, paginacao.totalPages)}
				>
					Próxima
				</Button>
			</div>
		</div>
	);
}
