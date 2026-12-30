"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { PageContainer } from "@/app/(auth)/components/page-container";
import { TableSkeleton } from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { useLayoutAlternativoEntrada } from "@/hooks/use-configuracao-nota-entrada";
import { useEmpresa } from "@/hooks/use-empresa";
import { useTituloAba } from "@/hooks/use-titulo-aba";
import { notaFiscalService } from "@/services/nota-fiscal.service";
import { AvisoNotaEntradaJaExistente } from "../../components/importacao/aviso-nota-entrada-ja-existente";
import { BarraFinalizarImportacao } from "../../components/importacao/barra-finalizar-importacao";
import { CabecalhoNfImportacao } from "../../components/importacao/cabecalho-nf-importacao";
import { CampoGrupoPadraoImportacao } from "../../components/importacao/campo-grupo-padrao-importacao";
import { ConferenciaImportacaoLayout } from "../../components/importacao/conferencia-importacao-layout";
import { GridItensImportacao } from "../../components/importacao/grid-itens-importacao";
import { NotaCompraAlternativaLayout } from "../../components/importacao/nota-compra-alternativa-layout";

export default function RascunhoImportacaoPage() {
	const params = useParams<{ id: string }>();
	const searchParams = useSearchParams();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const idRascunho = params.id;
	const { ativo: layoutAlternativo, carregando: carregandoLayout } =
		useLayoutAlternativoEntrada(empresa?.id);
	const etapa = searchParams.get("etapa") ?? "conferencia";

	const { data, isLoading, isError } = useQuery({
		queryKey: ["rascunho-importacao-nf", idRascunho, empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return notaFiscalService.buscarRascunhoImportacao(idRascunho, empresa.id);
		},
		enabled: !!empresa && !!idRascunho,
	});

	useTituloAba(
		data?.nota?.numeronotafiscal != null
			? `NF ${data.nota.numeronotafiscal}`
			: (data?.nota?.chavenfe ?? undefined),
	);

	if (!empresa) {
		return (
			<PageContainer>
				<p className="p-4 text-muted-foreground">
					Selecione uma empresa para revisar o rascunho.
				</p>
			</PageContainer>
		);
	}

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				{layoutAlternativo ? null : (
				<div className="flex items-center gap-3 px-4">
					<Button variant="ghost" size="icon" asChild>
						<Link href="/nota-fiscal-compra" aria-label="Voltar para listagem">
							<IconArrowLeft className="size-5" />
						</Link>
					</Button>
					<div>
						<h1 className="text-2xl font-bold">Revisão da importação NF-e</h1>
						<p className="text-sm text-muted-foreground">
							Vincule produtos, ajuste conversão e tributos antes de confirmar.
						</p>
					</div>
				</div>
				)}

				<div className="mx-4 flex flex-col gap-4">
					{isLoading || carregandoLayout ? (
						<TableSkeleton rows={5} columns={8}>
							<TableCell>Item</TableCell>
						</TableSkeleton>
					) : isError || !data ? (
						<p className="text-destructive">
							Rascunho não encontrado ou indisponível.
						</p>
					) : layoutAlternativo && etapa !== "nota" ? (
						<ConferenciaImportacaoLayout
							idempresa={empresa.id}
							idRascunho={idRascunho}
							dados={data}
						/>
					) : layoutAlternativo ? (
						<NotaCompraAlternativaLayout
							idempresa={empresa.id}
							idRascunho={idRascunho}
							dados={data}
						/>
					) : (
						<>
							{data.notaExistenteConfirmada ? (
								<AvisoNotaEntradaJaExistente
									notaExistente={data.notaExistenteConfirmada}
								/>
							) : null}
							<CabecalhoNfImportacao
								idempresa={empresa.id}
								idRascunho={idRascunho}
								nota={data.nota}
								fornecedor={data.fornecedor}
								quantidadeItens={data.itens.length}
								cfopXmlOperacao={
									data.nota.dadosimportacao?.cfopOperacaoXml ??
									data.itens[0]?.dadosimportacao?.cfopXml ??
									undefined
								}
								natOpXml={data.nota.dadosimportacao?.natOpXml}
								finNFe={data.nota.dadosimportacao?.finNFe}
								ipiDevolvidoXml={data.nota.dadosimportacao?.ipiDevolvidoXml}
							/>

							<section className="min-w-0 rounded-lg border bg-card p-4">
								<h2 className="text-lg font-semibold mb-2">Itens da nota</h2>
								<p className="text-sm text-muted-foreground mb-4">
									Vincule produtos existentes, cadastre os pendentes em massa ou
									revise o CFOP de entrada pré-sugerido pela planilha (CFOP do
									XML → entrada). O CFOP do cabeçalho deve ser escolhido
									manualmente.{" "}
									<span className="inline-flex flex-wrap gap-x-2 gap-y-1">
										<span className="text-green-700 dark:text-green-400">
											Verde: vinculado
										</span>
										<span>·</span>
										<span className="text-red-700 dark:text-red-400">
											Vermelho: pendente
										</span>
										<span>·</span>
										<span className="text-amber-700 dark:text-amber-400">
											Amarelo: novo
										</span>
									</span>
								</p>
								<div className="mb-4">
									<CampoGrupoPadraoImportacao
										idempresa={empresa.id}
										idRascunho={idRascunho}
										idgrupoPadrao={data.nota.dadosimportacao?.idgrupoPadrao}
									/>
								</div>
								<GridItensImportacao
									idempresa={empresa.id}
									idRascunho={idRascunho}
									itens={data.itens}
									idgrupoPadrao={data.nota.dadosimportacao?.idgrupoPadrao}
								/>
							</section>

							<BarraFinalizarImportacao
								idempresa={empresa.id}
								idRascunho={idRascunho}
								dados={data}
							/>
						</>
					)}
				</div>
			</div>
		</PageContainer>
	);
}
