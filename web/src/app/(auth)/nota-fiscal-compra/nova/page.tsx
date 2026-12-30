"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import { PageContainer } from "@/app/(auth)/components/page-container";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLayoutAlternativoEntrada } from "@/hooks/use-configuracao-nota-entrada";
import { useEmpresa } from "@/hooks/use-empresa";
import { useFecharAbaFormulario } from "@/hooks/use-fechar-aba-formulario";
import { FormImportarChaveNotaFiscalCompra } from "../components/form-importar-chave";
import { FormImportarXmlNotaFiscalCompra } from "../components/form-importar-xml";
import { FormManualNotaFiscalCompra } from "../components/form-manual";
import { NotaCompraAlternativaLayout } from "../components/importacao/nota-compra-alternativa-layout";

export default function NovaNotaFiscalCompraPage() {
	const { fecharAposCancelar } = useFecharAbaFormulario();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { ativo: layoutAlternativo, carregando } = useLayoutAlternativoEntrada(
		empresa?.id,
	);

	if (empresa && layoutAlternativo && !carregando) {
		return (
			<PageContainer>
				<div className="flex flex-col gap-4 px-4 py-4 md:gap-6 md:py-6">
					<NotaCompraAlternativaLayout idempresa={empresa.id} />
				</div>
			</PageContainer>
		);
	}

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex items-center gap-3 px-4">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Voltar para listagem"
						onClick={() => fecharAposCancelar("/nota-fiscal-compra")}
					>
						<IconArrowLeft className="size-5" />
					</Button>
					<h1 className="text-2xl font-bold">Nova nota fiscal de compra</h1>
				</div>

				<div className="rounded-lg border bg-card p-4 mx-4">
					<Tabs defaultValue="manual">
						<TabsList className="mb-6">
							<TabsTrigger value="manual">Lançamento manual</TabsTrigger>
							<TabsTrigger value="chave">Importar por chave</TabsTrigger>
							<TabsTrigger value="xml">Importar XML</TabsTrigger>
						</TabsList>
						<TabsContent value="manual">
							<FormManualNotaFiscalCompra />
						</TabsContent>
						<TabsContent value="chave">
							<p className="mb-4 text-sm text-muted-foreground">
								Informe a chave de 44 dígitos para buscar o XML na SEFAZ e criar
								um rascunho de importação.
							</p>
							<FormImportarChaveNotaFiscalCompra />
						</TabsContent>
						<TabsContent value="xml">
							<p className="mb-4 text-sm text-muted-foreground">
								A importação cria um rascunho para revisão de produtos, conversão e
								tributos antes de confirmar a NF.
							</p>
							<FormImportarXmlNotaFiscalCompra />
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</PageContainer>
	);
}
