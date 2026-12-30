"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useSugestoesVinculoProdutoImportacao } from "@/hooks/use-configuracao-nota-entrada";
import type { BuscarRascunhoImportacaoResponse } from "@/services/nota-fiscal.service";
import { notaFiscalService } from "@/services/nota-fiscal.service";
import { statusConferenciaItem } from "@/util/status-conferencia-importacao-nf";
import { AvisoNotaEntradaJaExistente } from "./aviso-nota-entrada-ja-existente";
import { CabecalhoConferenciaEmitente } from "./cabecalho-conferencia-emitente";
import { CampoGrupoPadraoImportacao } from "./campo-grupo-padrao-importacao";
import { DadosAdicionaisImportacao } from "./dados-adicionais-importacao";
import { GridItensImportacao } from "./grid-itens-importacao";
import {
	LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS,
	TotaisConferenciaImportacao,
} from "./totais-conferencia-importacao";

type ConferenciaImportacaoLayoutProps = {
	idempresa: string;
	idRascunho: string;
	dados: BuscarRascunhoImportacaoResponse;
};

type FlagsConferencia = {
	incluirFornecedorAutomatico?: boolean;
	incluirTransportadoraAutomatico?: boolean;
	codigoFornecedorNaReferencia?: boolean;
	desconsiderarEan?: boolean;
	desconsiderarDescricao?: boolean;
	controlarLote?: boolean;
};

export function ConferenciaImportacaoLayout({
	idempresa,
	idRascunho,
	dados,
}: ConferenciaImportacaoLayoutProps) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const sugestoesHabilitadas = useSugestoesVinculoProdutoImportacao(idempresa);
	const [dialogPendentes, setDialogPendentes] = useState(false);
	const itensLocalizar = useMemo(
		() =>
			dados.itens.filter(
				(item) =>
					statusConferenciaItem(item, sugestoesHabilitadas) === "localizar",
			),
		[dados.itens, sugestoesHabilitadas],
	);
	const itensConferir = useMemo(
		() =>
			dados.itens.filter(
				(item) =>
					statusConferenciaItem(item, sugestoesHabilitadas) === "conferir",
			),
		[dados.itens, sugestoesHabilitadas],
	);

	const { mutate: incluirTodos, isPending } = useMutation({
		mutationFn: () =>
			notaFiscalService.cadastrarItensEmMassaRascunhoImportacao(idRascunho, {
				idempresa,
				idsItens: itensLocalizar.map((item) => item.id),
			}),
		onSuccess: (resultado) => {
			void queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});
			if (resultado.quantidadeCadastrados > 0) {
				toast.success(
					`${resultado.quantidadeCadastrados} item(ns) marcados para cadastro`,
				);
			}
			if (resultado.quantidadeIgnorados > 0) {
				toast.warning(
					`${resultado.quantidadeIgnorados} item(ns) precisam de grupo ou unidade antes do cadastro`,
				);
			}
			router.push(`/nota-fiscal-compra/rascunho/${idRascunho}?etapa=nota`);
		},
		onError: (error: Error) => toast.error(error.message),
	});

	const { mutate: salvarFlags } = useMutation({
		mutationFn: (payload: FlagsConferencia) =>
			notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
				idempresa,
				...payload,
			}),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			}),
	});

	const avancarParaNota = () => {
		if (itensLocalizar.length > 0 || itensConferir.length > 0) {
			setDialogPendentes(true);
			return;
		}
		router.push(`/nota-fiscal-compra/rascunho/${idRascunho}?etapa=nota`);
	};

	const flags = dados.nota.dadosimportacao;

	return (
		<div className={`flex flex-col gap-4 ${LAYOUT_ENTRADA_COM_TOTAIS_ANCORADOS}`}>
			{dados.notaExistenteConfirmada ? (
				<AvisoNotaEntradaJaExistente
					notaExistente={dados.notaExistenteConfirmada}
				/>
			) : null}

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Conferência da NF-e</h1>
					<p className="text-sm text-muted-foreground">
						Vincule os produtos do fornecedor ao estoque antes de gravar a nota.
					</p>
				</div>
				<Button variant="outline" asChild>
					<Link href="/nota-fiscal-compra">Voltar</Link>
				</Button>
			</div>

			<CabecalhoConferenciaEmitente
				nota={dados.nota}
				fornecedor={dados.fornecedor}
			/>

			<section className="rounded-lg border bg-card p-4">
				<p className="mb-3 text-sm font-medium">
					Descrição dos produtos — opções de conferência
				</p>
				<div className="mb-3 flex flex-wrap gap-4">
					<div className="flex items-center gap-2">
						<Checkbox
							id="codigo-fornecedor-referencia"
							checked={flags?.codigoFornecedorNaReferencia === true}
							onCheckedChange={(checked) =>
								salvarFlags({
									codigoFornecedorNaReferencia: checked === true,
								})
							}
						/>
						<Label htmlFor="codigo-fornecedor-referencia">
							Código do fornecedor na referência dos produtos
						</Label>
					</div>
					<div className="flex items-center gap-2">
						<Checkbox
							id="desconsiderar-ean"
							checked={flags?.desconsiderarEan === true}
							onCheckedChange={(checked) =>
								salvarFlags({ desconsiderarEan: checked === true })
							}
						/>
						<Label htmlFor="desconsiderar-ean">Desconsiderar EAN</Label>
					</div>
					<div className="flex items-center gap-2">
						<Checkbox
							id="desconsiderar-descricao"
							checked={flags?.desconsiderarDescricao === true}
							onCheckedChange={(checked) =>
								salvarFlags({ desconsiderarDescricao: checked === true })
							}
						/>
						<Label htmlFor="desconsiderar-descricao">
							Desconsiderar descrição
						</Label>
					</div>
					<div className="flex items-center gap-2">
						<Checkbox
							id="controlar-lote"
							checked={flags?.controlarLote === true}
							onCheckedChange={(checked) =>
								salvarFlags({ controlarLote: checked === true })
							}
						/>
						<Label htmlFor="controlar-lote">Controlar lote</Label>
					</div>
				</div>
				<div className="mb-3 flex flex-wrap gap-4">
					<div className="flex items-center gap-2">
						<Checkbox
							id="incluir-fornecedor"
							checked={flags?.incluirFornecedorAutomatico !== false}
							onCheckedChange={(checked) =>
								salvarFlags({
									incluirFornecedorAutomatico: checked === true,
								})
							}
						/>
						<Label htmlFor="incluir-fornecedor">
							Incluir fornecedor automaticamente se ainda não existir
						</Label>
					</div>
					<div className="flex items-center gap-2">
						<Checkbox
							id="incluir-transportadora"
							checked={flags?.incluirTransportadoraAutomatico !== false}
							onCheckedChange={(checked) =>
								salvarFlags({
									incluirTransportadoraAutomatico: checked === true,
								})
							}
						/>
						<Label htmlFor="incluir-transportadora">
							Incluir transportadora automaticamente se ainda não existir
						</Label>
					</div>
					{dados.fornecedor.encontrado ? (
						<Badge className="bg-green-600">Fornecedor já cadastrado</Badge>
					) : (
						<Badge variant="outline">Fornecedor novo</Badge>
					)}
				</div>
				<CampoGrupoPadraoImportacao
					idempresa={idempresa}
					idRascunho={idRascunho}
					idgrupoPadrao={flags?.idgrupoPadrao}
				/>
			</section>

			<section className="min-w-0 rounded-lg border bg-card p-4">
				<h2 className="mb-2 text-lg font-semibold">Produtos da nota</h2>
				<GridItensImportacao
					idempresa={idempresa}
					idRascunho={idRascunho}
					itens={dados.itens}
					idgrupoPadrao={flags?.idgrupoPadrao}
					modoConferencia
				/>
			</section>

			<section className="rounded-lg border bg-card p-4">
				<h2 className="mb-2 text-sm font-semibold">Transportadora</h2>
				<div className="grid gap-2 text-sm sm:grid-cols-3">
					<p>
						{dados.nota.nometransportadora ??
							flags?.transportadoraXml?.nome ??
							"-"}
					</p>
					<p>
						CNPJ:{" "}
						{dados.nota.cnpjcpftransportadora ??
							flags?.transportadoraXml?.cnpj ??
							"-"}
					</p>
					<p>
						{flags?.transportadoraXml?.municipio ?? "-"} /{" "}
						{flags?.transportadoraXml?.uf ?? "-"}
					</p>
				</div>
			</section>

			<TotaisConferenciaImportacao nota={dados.nota} />
			<DadosAdicionaisImportacao
				idempresa={idempresa}
				idRascunho={idRascunho}
				nota={dados.nota}
			/>

			<div className="flex justify-end">
				<Button type="button" onClick={avancarParaNota}>
					Importar
				</Button>
			</div>

			<AlertDialog open={dialogPendentes} onOpenChange={setDialogPendentes}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							Há itens pendentes de conferência
						</AlertDialogTitle>
						<AlertDialogDescription>
							{itensLocalizar.length} item(ns) para localizar e{" "}
							{itensConferir.length} para conferir. Você pode incluir todos os
							não vinculados automaticamente ou voltar e resolver um a um.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Não</AlertDialogCancel>
						<Button
							type="button"
							variant="outline"
							onClick={() => {
								setDialogPendentes(false);
								router.push(
									`/nota-fiscal-compra/rascunho/${idRascunho}?etapa=nota`,
								);
							}}
						>
							Seguir mesmo assim
						</Button>
						<AlertDialogAction
							disabled={isPending || itensLocalizar.length === 0}
							onClick={() => incluirTodos()}
						>
							Todos
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
