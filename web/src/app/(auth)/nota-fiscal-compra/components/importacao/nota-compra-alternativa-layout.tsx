"use client";

import Link from "next/link";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { formatDataCivilBrasilia } from "@/lib/date";
import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";
import { AvisoNotaEntradaJaExistente } from "./aviso-nota-entrada-ja-existente";
import { BarraFinalizarImportacao } from "./barra-finalizar-importacao";
import { CabecalhoNfImportacao } from "./cabecalho-nf-importacao";
import { DadosAdicionaisImportacao } from "./dados-adicionais-importacao";
import { FaturamentoParcelasImportacao } from "./faturamento-parcelas-importacao";
import { GridItensImportacao } from "./grid-itens-importacao";
import {
	LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS,
	TotaisConferenciaImportacao,
} from "./totais-conferencia-importacao";

type NotaCompraAlternativaLayoutProps = {
	idempresa: string;
	idRascunho?: string;
	dados?: BuscarRascunhoImportacaoResponse;
};

function CampoTopo({
	rotulo,
	valor,
	className,
}: {
	rotulo: string;
	valor?: string | null;
	className?: string;
}) {
	return (
		<div className={className}>
			<p className="text-xs text-muted-foreground">{rotulo}</p>
			<p className="text-sm font-medium">{valor?.trim() || "-"}</p>
		</div>
	);
}

export function NotaCompraAlternativaLayout({
	idempresa,
	idRascunho,
	dados,
}: NotaCompraAlternativaLayoutProps) {
	const preenchida = Boolean(dados && idRascunho);
	const nota = dados?.nota;

	return (
		<div className={`flex flex-col gap-4 ${LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS}`}>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Nota fiscal de compra</h1>
					<p className="text-sm text-muted-foreground">
						Importe a NF-e, confira os itens e finalize em uma única página.
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" asChild>
						<Link href="/nota-fiscal-compra">Voltar</Link>
					</Button>
					<Button asChild>
						<Link
							href={
								idRascunho
									? `/nota-fiscal-compra/rascunho/${idRascunho}?etapa=conferencia`
									: "/nota-fiscal-compra/conferencia"
							}
						>
							Importar NFe
						</Link>
					</Button>
				</div>
			</div>

			{dados?.notaExistenteConfirmada ? (
				<AvisoNotaEntradaJaExistente
					notaExistente={dados.notaExistenteConfirmada}
				/>
			) : null}

			{nota ? (
				<section className="rounded-lg border bg-card p-4">
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
						<CampoTopo
							rotulo="Natureza da operação"
							valor={nota.dadosimportacao?.natOpXml}
							className="lg:col-span-2"
						/>
						<CampoTopo
							rotulo="Chave de acesso"
							valor={nota.chavenfe}
							className="lg:col-span-2"
						/>
						<CampoTopo
							rotulo="Número"
							valor={nota.numero ?? nota.numeronotafiscal}
						/>
						<CampoTopo rotulo="Série" valor={nota.serie} />
						<CampoTopo rotulo="Modelo" valor={nota.modelo ?? "55"} />
					</div>
				</section>
			) : null}

			<Accordion
				type="multiple"
				defaultValue={[
					"natureza",
					"fornecedor",
					"produtos",
					"impostos",
					"transporte",
					"faturamento",
					"adicionais",
				]}
			>
				<AccordionItem value="natureza">
					<AccordionTrigger>Natureza da operação</AccordionTrigger>
					<AccordionContent>
						{preenchida && dados && idRascunho ? (
							<CabecalhoNfImportacao
								idempresa={idempresa}
								idRascunho={idRascunho}
								nota={dados.nota}
								fornecedor={dados.fornecedor}
								quantidadeItens={dados.itens.length}
								cfopXmlOperacao={dados.nota.dadosimportacao?.cfopOperacaoXml}
								natOpXml={dados.nota.dadosimportacao?.natOpXml}
								finNFe={dados.nota.dadosimportacao?.finNFe}
								ipiDevolvidoXml={dados.nota.dadosimportacao?.ipiDevolvidoXml}
								variante="operacao"
							/>
						) : (
							<p className="text-sm text-muted-foreground">
								A natureza e o CFOP de entrada serão preenchidos após a
								importação do XML.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="fornecedor">
					<AccordionTrigger>Fornecedor</AccordionTrigger>
					<AccordionContent>
						{dados ? (
							<div className="grid gap-3 text-sm sm:grid-cols-3">
								<CampoTopo
									rotulo="Nome / razão social"
									valor={dados.nota.razaosocial}
								/>
								<CampoTopo
									rotulo="CNPJ"
									valor={dados.nota.cnpjemissor ?? dados.fornecedor.cnpj}
								/>
								<CampoTopo
									rotulo="Data de emissão"
									valor={formatDataCivilBrasilia(dados.nota.emissao)}
								/>
							</div>
						) : (
							<p className="text-sm text-muted-foreground">
								O fornecedor será identificado pelo XML.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="produtos">
					<AccordionTrigger>Produtos / serviços</AccordionTrigger>
					<AccordionContent>
						{preenchida && dados && idRascunho ? (
							<GridItensImportacao
								idempresa={idempresa}
								idRascunho={idRascunho}
								itens={dados.itens}
								idgrupoPadrao={dados.nota.dadosimportacao?.idgrupoPadrao}
								modoNotaAlternativa
							/>
						) : (
							<p className="text-sm text-muted-foreground">
								Os itens aparecem depois da conferência da importação.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="impostos">
					<AccordionTrigger>Cálculo dos impostos</AccordionTrigger>
					<AccordionContent>
						{dados ? (
							<TotaisConferenciaImportacao nota={dados.nota} ancorado={false} />
						) : (
							<p className="text-sm text-muted-foreground">
								Os totais fiscais vêm do XML importado.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="transporte">
					<AccordionTrigger>Transportador / volumes</AccordionTrigger>
					<AccordionContent>
						{dados ? (
							<div className="grid gap-2 text-sm sm:grid-cols-2">
								<p>
									Transportadora:{" "}
									{dados.nota.nometransportadora ??
										dados.nota.dadosimportacao?.transportadoraXml?.nome ??
										"-"}
								</p>
								<p>
									CNPJ:{" "}
									{dados.nota.cnpjcpftransportadora ??
										dados.nota.dadosimportacao?.transportadoraXml?.cnpj ??
										"-"}
								</p>
								<p>Peso bruto: {dados.nota.pesobruto ?? "-"}</p>
								<p>Peso líquido: {dados.nota.pesoliquido ?? "-"}</p>
							</div>
						) : (
							<p className="text-sm text-muted-foreground">
								Transportador e pesos serão lidos do XML.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="faturamento">
					<AccordionTrigger>Faturamento</AccordionTrigger>
					<AccordionContent>
						{preenchida && dados && idRascunho ? (
							<FaturamentoParcelasImportacao
								idempresa={idempresa}
								idRascunho={idRascunho}
								nota={dados.nota}
								itens={dados.itens}
							/>
						) : (
							<p className="text-sm text-muted-foreground">
								As duplicatas do XML aparecem após a importação.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="adicionais">
					<AccordionTrigger>Dados adicionais</AccordionTrigger>
					<AccordionContent>
						{preenchida && dados && idRascunho ? (
							<DadosAdicionaisImportacao
								idempresa={idempresa}
								idRascunho={idRascunho}
								nota={dados.nota}
							/>
						) : (
							<p className="text-sm text-muted-foreground">
								As informações complementares do XML ficam editáveis aqui.
							</p>
						)}
					</AccordionContent>
				</AccordionItem>
			</Accordion>

			{dados ? <TotaisConferenciaImportacao nota={dados.nota} /> : null}

			{preenchida && dados && idRascunho ? (
				<BarraFinalizarImportacao
					idempresa={idempresa}
					idRascunho={idRascunho}
					dados={dados}
				/>
			) : null}
		</div>
	);
}
