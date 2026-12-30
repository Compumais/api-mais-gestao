"use client";

import { IconArrowLeft, IconFileUpload, IconKey, IconWorld } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageContainer } from "@/app/(auth)/components/page-container";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useLayoutAlternativoEntrada } from "@/hooks/use-configuracao-nota-entrada";
import { useEmpresa } from "@/hooks/use-empresa";
import { FormImportarChaveNotaFiscalCompra } from "../components/form-importar-chave";
import { FormImportarXmlNotaFiscalCompra } from "../components/form-importar-xml";

export default function ConferenciaImportacaoNfePage() {
	const router = useRouter();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { ativo: layoutAlternativo, carregando } = useLayoutAlternativoEntrada(
		empresa?.id,
	);

	useEffect(() => {
		if (!carregando && empresa && !layoutAlternativo) {
			router.replace("/nota-fiscal-compra/nova");
		}
	}, [carregando, empresa, layoutAlternativo, router]);

	if (!empresa || carregando || !layoutAlternativo) {
		return (
			<PageContainer>
				<p className="p-4 text-muted-foreground">
					Carregando caminhos de importação...
				</p>
			</PageContainer>
		);
	}

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex items-center gap-3 px-4">
					<Button variant="ghost" size="icon" asChild>
						<Link
							href="/nota-fiscal-compra/nova"
							aria-label="Voltar para a nota"
						>
							<IconArrowLeft className="size-5" />
						</Link>
					</Button>
					<div>
						<h1 className="text-2xl font-bold">Importar NF-e</h1>
						<p className="text-sm text-muted-foreground">
							Escolha o caminho de importação. A conferência dos itens acontece
							antes de gravar a nota.
						</p>
					</div>
				</div>

				<div className="mx-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-base">
								<IconFileUpload className="size-4" />
								Importar via XML
							</CardTitle>
							<CardDescription>
								Envie o arquivo XML da NF-e de compra.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<FormImportarXmlNotaFiscalCompra />
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-base">
								<IconKey className="size-4" />
								Importação rápida
							</CardTitle>
							<CardDescription>
								Busque o XML pela chave de 44 dígitos.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<FormImportarChaveNotaFiscalCompra />
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Importar via MD-e</CardTitle>
							<CardDescription>
								Notas disponíveis na distribuição DF-e.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<Button asChild className="w-full">
								<Link href="/nota-fiscal-compra/captura-sefaz">
									Abrir notas disponíveis
								</Link>
							</Button>
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-base">
								<IconWorld className="size-4" />
								Importar via site
							</CardTitle>
							<CardDescription>
								O portal público da SEFAZ não devolve o XML completo. Use a
								chave ou o arquivo XML.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<Button asChild variant="outline" className="w-full">
								<a
									href="https://www.nfe.fazenda.gov.br/portal/consultaRecaptcha.aspx"
									target="_blank"
									rel="noreferrer"
								>
									Abrir consulta da NF-e
								</a>
							</Button>
						</CardContent>
					</Card>
				</div>
			</div>
		</PageContainer>
	);
}
