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
	useConfiguracaoPdv,
	useSalvarConfiguracaoPdv,
} from "@/hooks/use-configuracao-pdv";

type VendaSemEstoqueFormProps = {
	idempresa: string;
};

export function VendaSemEstoqueForm({ idempresa }: VendaSemEstoqueFormProps) {
	const { data, isLoading } = useConfiguracaoPdv(idempresa);
	const salvar = useSalvarConfiguracaoPdv();
	const habilitada = data?.venda_sem_estoque === "1";
	const emitirNfe55 = data?.emitir_nfe55_cnpj === "1";
	const destacarIbsCbs = data?.destacar_ibs_cbs_danfce !== "0";

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Venda sem estoque</CardTitle>
					<CardDescription>
						Quando habilitada, PDV, gourmet e garçom vendem mesmo com saldo zero
						ou negativo. A baixa de estoque continua e o saldo pode ficar
						negativo.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="venda-sem-estoque"
							checked={habilitada}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: { venda_sem_estoque: checked ? "1" : "0" },
								})
							}
						/>
						<Label htmlFor="venda-sem-estoque">Permitir venda sem estoque</Label>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>NF-e 55 para cliente com CNPJ</CardTitle>
					<CardDescription>
						Quando ligada, o PDV emite NF-e modelo 55 direto para cliente com
						CNPJ, sem cupom NFC-e. Quando desligada, a venda fiscal com CNPJ é
						bloqueada. O padrão é desligada. Exige série 55, configuração NF-e e
						certificado.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="emitir-nfe55-cnpj"
							checked={emitirNfe55}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: { emitir_nfe55_cnpj: checked ? "1" : "0" },
								})
							}
						/>
						<Label htmlFor="emitir-nfe55-cnpj">
							Emitir NF-e 55 para CNPJ no PDV
						</Label>
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>Destaque IBS/CBS no cupom NFC-e</CardTitle>
					<CardDescription>
						Quando ligado, o cupom destaca IBS e CBS do XML autorizado e o
						total da Lei 12.741/2012 usa o vTotTrib da nota. O padrão é
						ligado. Desligar volta ao layout antigo, sem essas linhas.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-3">
						<Switch
							id="destacar-ibs-cbs-danfce"
							checked={destacarIbsCbs}
							disabled={isLoading || salvar.isPending}
							onCheckedChange={(checked) =>
								salvar.mutate({
									idempresa,
									dados: { destacar_ibs_cbs_danfce: checked ? "1" : "0" },
								})
							}
						/>
						<Label htmlFor="destacar-ibs-cbs-danfce">
							Destacar IBS/CBS e tributos no DANFC-e
						</Label>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
