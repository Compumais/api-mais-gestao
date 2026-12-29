"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
	useConfiguracaoNotaEntrada,
	useSalvarConfiguracaoNotaEntrada,
} from "@/hooks/use-configuracao-nota-entrada";

type NotaEntradaFormProps = {
	idempresa: string;
};

export function NotaEntradaForm({ idempresa }: NotaEntradaFormProps) {
	const { data, isLoading } = useConfiguracaoNotaEntrada(idempresa);
	const salvar = useSalvarConfiguracaoNotaEntrada();
	const sugestoesLigadas = data?.sugestoes_vinculo_produto !== "0";
	const precoObrigatorio = data?.obrigatoriedade_preco_venda !== "0";
	const layoutAlternativo = data?.layout_alternativo_entrada === "1";
	const exigirLote = data?.exigir_lote_entrada !== "0";

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Sugestões de vínculo de produtos</CardTitle>
					<CardDescription>
						Quando ligada, a revisão da importação sugere produtos por nome,
						NCM, unidade, código ou EAN ambíguo. Quando desligada, só entram
						vínculos certos (de-para do fornecedor e EAN exato); o restante
						fica pendente para vínculo manual. O padrão é ligada.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="sugestoes-vinculo-produto"
							checked={sugestoesLigadas}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: {
										sugestoes_vinculo_produto: checked ? "1" : "0",
									},
								})
							}
						/>
						<Label htmlFor="sugestoes-vinculo-produto">
							Sugerir produtos na importação de nota de entrada
						</Label>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>Preço de venda dos produtos</CardTitle>
					<CardDescription>
						Quando ligada, o cadastro de produto e a finalização da
						importação exigem preço de venda. Quando desligada, o produto
						pode ser cadastrado e a nota finalizada sem esse valor. O padrão
						é ligada.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="obrigatoriedade-preco-venda"
							checked={precoObrigatorio}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: {
										obrigatoriedade_preco_venda: checked ? "1" : "0",
									},
								})
							}
						/>
						<Label htmlFor="obrigatoriedade-preco-venda">
							Exigir preço de venda nos produtos
						</Label>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>Lote na nota de entrada</CardTitle>
					<CardDescription>
						Quando ligada, produto que controla lote só confirma a entrada
						se o XML trouxer o rastro (nLote) ou se o lote for informado no
						item. Quando desligada, a nota confirma sem lote. O padrão é
						ligada.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="exigir-lote-entrada"
							checked={exigirLote}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: {
										exigir_lote_entrada: checked ? "1" : "0",
									},
								})
							}
						/>
						<Label htmlFor="exigir-lote-entrada">
							Exigir lote na nota de entrada
						</Label>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>Layout alternativo de entrada</CardTitle>
					<CardDescription>
						Quando ligado, a nova nota abre em página única, a importação passa
						pela conferência com legenda Localizar / Conferir / Conferido e o
						fator de conversão é editado na própria grade. O padrão permanece o
						fluxo atual de rascunho.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="layout-alternativo-entrada"
							checked={layoutAlternativo}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: {
										layout_alternativo_entrada: checked ? "1" : "0",
									},
								})
							}
						/>
						<Label htmlFor="layout-alternativo-entrada">
							Usar o layout de conferência na entrada de notas
						</Label>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
