"use client";

import { useQuery } from "@tanstack/react-query";
import { produtosService } from "@/services/produtos.service";
import {
	montarCamposVisualizacaoReformaTributaria,
	type ProdutoReformaTributariaVisualizacao,
} from "@/util/visualizacao-reforma-tributaria-produto";

type VisualizacaoReformaTributariaProdutoProps = {
	produto?: ProdutoReformaTributariaVisualizacao | null;
	carregando?: boolean;
};

export function VisualizacaoReformaTributariaProduto({
	produto,
	carregando = false,
}: VisualizacaoReformaTributariaProdutoProps) {
	if (carregando) {
		return (
			<div
				className="rounded-md border bg-muted/30 p-3 text-sm"
				data-testid="reforma-tributaria-produto-cadastro"
			>
				<p className="font-medium">Reforma tributária do cadastro</p>
				<p className="text-muted-foreground">Carregando dados do produto...</p>
			</div>
		);
	}

	if (!produto) {
		return null;
	}

	const campos = montarCamposVisualizacaoReformaTributaria(produto);

	return (
		<div
			className="rounded-md border bg-muted/30 p-3"
			data-testid="reforma-tributaria-produto-cadastro"
		>
			<p className="mb-3 text-sm font-medium">Reforma tributária do cadastro</p>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{campos.map((campo) => (
					<div key={campo.id}>
						<p className="text-xs text-muted-foreground">{campo.rotulo}</p>
						<p className="font-mono text-sm">{campo.valor}</p>
					</div>
				))}
			</div>
		</div>
	);
}

type VisualizacaoReformaTributariaProdutoCadastroProps = {
	idproduto?: string | null;
};

export function VisualizacaoReformaTributariaProdutoCadastro({
	idproduto,
}: VisualizacaoReformaTributariaProdutoCadastroProps) {
	const { data: produto, isLoading } = useQuery({
		queryKey: ["produto", idproduto],
		queryFn: () => {
			if (!idproduto) {
				throw new Error("Produto não informado");
			}
			return produtosService.buscar(idproduto);
		},
		enabled: !!idproduto,
	});

	if (!idproduto) {
		return null;
	}

	return (
		<VisualizacaoReformaTributariaProduto
			produto={produto}
			carregando={isLoading}
		/>
	);
}
