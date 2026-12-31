"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
	useLayoutAlternativoEntrada,
	usePrecoVendaObrigatorio,
} from "@/hooks/use-configuracao-nota-entrada";
import { useFecharAbaFormulario } from "@/hooks/use-fechar-aba-formulario";
import {
	type FinalizarRascunhoFormData,
	finalizarRascunhoSchema,
} from "@/schemas/nota-fiscal.schema";
import {
	ehCfopTransferencia,
	naturezaSugereSemFinanceiro,
} from "@/constants/cfop-natureza";
import { cfopService } from "@/services/cfop.service";
import {
	type BuscarRascunhoImportacaoResponse,
	notaFiscalService,
} from "@/services/nota-fiscal.service";
import {
	diferencaParcelasNota,
	parcelasConferemComTotal,
} from "@/util/parcelas-importacao-nf";
import { contarPendenciasItens } from "@/util/contar-pendencias-vinculo-importacao-nf";
import {
	listarAlertasCfopImportacao,
	listarPendenciasCamposImportacao,
} from "@/util/pendencias-finalizacao-importacao-nf";
import { listarItensSemPrecoVenda } from "@/util/preco-venda-importacao-nf";
import { atualizarCacheAposDescartarRascunhoImportacao } from "../../rascunhos-importacao-cache";
import {
	CampoCondicaoPagamentoCompra,
	CampoFormaPagamentoCompra,
	CampoPlanoContasDespesa,
} from "../campos-financeiros-nf-compra";
import { ModalPrecoVendaImportacao } from "./modal-preco-venda-importacao";
import { ModalResolverPendenciasImportacao } from "./modal-resolver-pendencias-importacao";

type BarraFinalizarImportacaoProps = {
	idempresa: string;
	idRascunho: string;
	dados: BuscarRascunhoImportacaoResponse;
};

export function BarraFinalizarImportacao({
	idempresa,
	idRascunho,
	dados,
}: BarraFinalizarImportacaoProps) {
	const { fecharAposSalvar, fecharAposCancelar } = useFecharAbaFormulario({
		detalheEditavel: true,
	});
	const queryClient = useQueryClient();
	const notaJaConfirmada = Boolean(dados.notaExistenteConfirmada);
	const pendencias = contarPendenciasItens(dados.itens);
	const precoObrigatorio = usePrecoVendaObrigatorio(idempresa);
	const { ativo: layoutAlternativo } = useLayoutAlternativoEntrada(idempresa);
	const itensSemPrecoVenda = useMemo(
		() => (precoObrigatorio ? listarItensSemPrecoVenda(dados.itens) : []),
		[dados.itens, precoObrigatorio],
	);
	const itensComCamposFaltando = useMemo(
		() => listarPendenciasCamposImportacao(dados.itens),
		[dados.itens],
	);
	const alertasCfop = useMemo(
		() => listarAlertasCfopImportacao(dados.itens),
		[dados.itens],
	);
	const itensCstIpiSaida = useMemo(
		() =>
			dados.itens.filter((item) => {
				const cst = item.dadosimportacao?.tributacao?.cstipi ?? "";
				return /^5\d$/.test(cst);
			}),
		[dados.itens],
	);
	const [perguntasAgrupadasAbertas, setPerguntasAgrupadasAbertas] =
		useState(false);
	const [modalPrecoVendaAberto, setModalPrecoVendaAberto] = useState(false);
	const [modalPendenciasAberto, setModalPendenciasAberto] = useState(false);
	const [formDataPendente, setFormDataPendente] =
		useState<FinalizarRascunhoFormData | null>(null);
	const [erroFinalizacao, setErroFinalizacao] = useState<string | null>(null);

	const form = useForm<FinalizarRascunhoFormData>({
		resolver: zodResolver(finalizarRascunhoSchema),
		defaultValues: {
			gerarCustos: true,
			gerarFinanceiro:
				!!dados.nota.idcondicaopagto ||
				Boolean(dados.nota.dadosimportacao?.duplicatas?.length),
			idcondicaopagto: dados.nota.idcondicaopagto ?? undefined,
			idplanocontas: dados.nota.idplanocontas ?? undefined,
			idtipodocumento: dados.nota.idtipodocumento ?? undefined,
		},
	});

	const { watch, setValue, handleSubmit } = form;
	const gerarCustos = watch("gerarCustos");
	const gerarFinanceiro = watch("gerarFinanceiro");
	const idplanocontas = watch("idplanocontas");
	const idcondicaopagto = watch("idcondicaopagto");
	const idtipodocumento = watch("idtipodocumento");

	const { data: cfopsEntrada = [] } = useQuery({
		queryKey: ["cfops", idempresa, "E", "importacao"],
		queryFn: () =>
			cfopService.listarTodos({
				idempresa,
				tipomovimento: "E",
			}),
		enabled: !!idempresa,
	});

	const cfopNota = useMemo(
		() => cfopsEntrada.find((c) => c.id === dados.nota.idcfop),
		[cfopsEntrada, dados.nota.idcfop],
	);

	const ehNotaTransferencia = useMemo(() => {
		if (
			ehCfopTransferencia(
				cfopNota?.codigo ?? dados.nota.dadosimportacao?.cfopOperacaoXml,
			)
		) {
			return true;
		}
		return (
			dados.itens.length > 0 &&
			dados.itens.every((item) =>
				ehCfopTransferencia(item.cfop || item.dadosimportacao?.cfopXml),
			)
		);
	}, [cfopNota?.codigo, dados.itens, dados.nota.dadosimportacao?.cfopOperacaoXml]);

	const semIntegracaoNatureza = cfopNota?.integracao === 0;
	const sugerirSemFinanceiro =
		naturezaSugereSemFinanceiro(cfopNota) ||
		(cfopNota?.integracao == null && ehNotaTransferencia);

	useEffect(() => {
		if (sugerirSemFinanceiro) {
			setValue("gerarFinanceiro", false);
		}
	}, [setValue, sugerirSemFinanceiro]);

	const { mutate: salvarCabecalho } = useMutation({
		mutationFn: () =>
			notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
				idempresa,
				idplanocontas: idplanocontas ?? null,
				idcondicaopagto: idcondicaopagto ?? null,
				idtipodocumento: idtipodocumento ?? null,
			}),
	});

	const { mutate: finalizar, isPending } = useMutation({
		mutationFn: (formData: FinalizarRascunhoFormData) =>
			notaFiscalService.finalizarRascunhoImportacao(idRascunho, {
				idempresa,
				gerarCustos: formData.gerarCustos,
				gerarFinanceiro: formData.gerarFinanceiro,
			}),
		onSuccess: (resultado) => {
			setErroFinalizacao(null);
			toast.success("Nota fiscal confirmada com sucesso");
			for (const aviso of resultado.avisos ?? []) {
				toast.warning(aviso);
			}
			queryClient.invalidateQueries({ queryKey: ["notas-fiscais-compra"] });
			queryClient.invalidateQueries({ queryKey: ["rascunhos-importacao-nf"] });
			fecharAposSalvar("/nota-fiscal-compra");
		},
		onError: (error: Error) => {
			const mensagem = error.message || "Erro ao finalizar a importação";
			setErroFinalizacao(mensagem);
			toast.error(mensagem);
		},
	});

	const executarFinalizacao = (formData: FinalizarRascunhoFormData) => {
		salvarCabecalho(undefined, {
			onSuccess: () => finalizar(formData),
		});
	};

	const continuarAposPendencias = (formData: FinalizarRascunhoFormData) => {
		if (itensSemPrecoVenda.length > 0) {
			setFormDataPendente(formData);
			setModalPrecoVendaAberto(true);
			return;
		}

		executarFinalizacao(formData);
	};

	const onFinalizar = handleSubmit((formData) => {
		if (notaJaConfirmada) {
			toast.error(
				dados.notaExistenteConfirmada?.mensagem ??
					"Esta nota já está no sistema. A finalização foi bloqueada.",
			);
			return;
		}

		if (pendencias.length > 0) {
			toast.error("Existem produtos pendentes de vínculo ou cadastro", {
				description: pendencias.slice(0, 3).join("\n"),
			});
			return;
		}

		const duplicatas = dados.nota.dadosimportacao?.duplicatas;
		if (
			formData.gerarFinanceiro &&
			!idcondicaopagto &&
			!(duplicatas && duplicatas.length > 0)
		) {
			toast.error(
				"Informe a condição de pagamento ou as parcelas da nota para gerar financeiro",
			);
			return;
		}

		if (
			formData.gerarFinanceiro &&
			duplicatas &&
			duplicatas.length > 0 &&
			!parcelasConferemComTotal(duplicatas, dados.nota.valortotalnota, dados.itens)
		) {
			toast.error("A soma das parcelas difere do total da nota", {
				description: `Diferença de ${diferencaParcelasNota(duplicatas, dados.nota.valortotalnota, dados.itens).toFixed(2)}`,
			});
			return;
		}

		if (
			layoutAlternativo &&
			itensCstIpiSaida.length > 0 &&
			!perguntasAgrupadasAbertas
		) {
			setFormDataPendente(formData);
			setPerguntasAgrupadasAbertas(true);
			return;
		}

		if (itensComCamposFaltando.length > 0) {
			setFormDataPendente(formData);
			setModalPendenciasAberto(true);
			return;
		}

		continuarAposPendencias(formData);
	});

	const { mutate: excluir, isPending: excluindo } = useMutation({
		mutationFn: () =>
			notaFiscalService.excluirRascunhoImportacao(idRascunho, idempresa),
		onSuccess: async () => {
			toast.success("Rascunho descartado");
			await atualizarCacheAposDescartarRascunhoImportacao(queryClient, {
				idRascunho,
				idempresa,
			});
			fecharAposCancelar("/nota-fiscal-compra");
		},
		onError: (error: Error) => toast.error(error.message),
	});

	const aplicarCstIpiEntrada = async () => {
		for (const item of itensCstIpiSaida) {
			await notaFiscalService.atualizarItemRascunhoImportacao(
				idRascunho,
				item.id,
				{
					idempresa,
					tributacao: {
						...item.dadosimportacao?.tributacao,
						cstipi: "49",
						cstpis: item.dadosimportacao?.tributacao.cstpis ?? "50",
						cstcofins: item.dadosimportacao?.tributacao.cstcofins ?? "50",
					},
				},
			);
		}
		await queryClient.invalidateQueries({
			queryKey: ["rascunho-importacao-nf", idRascunho],
		});
	};

	return (
		<>
			<AlertDialog
				open={perguntasAgrupadasAbertas}
				onOpenChange={setPerguntasAgrupadasAbertas}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>CST IPI incompatível com entrada</AlertDialogTitle>
						<AlertDialogDescription>
							{itensCstIpiSaida.length} item(ns) vieram com CST IPI de saída.
							Alterar para 49 e ajustar PIS/COFINS de entrada?
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel
							onClick={() => {
								setPerguntasAgrupadasAbertas(false);
								if (formDataPendente) continuarAposPendencias(formDataPendente);
							}}
						>
							Manter como está
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								void aplicarCstIpiEntrada().then(() => {
									setPerguntasAgrupadasAbertas(false);
									if (formDataPendente) {
										if (itensComCamposFaltando.length > 0) {
											setModalPendenciasAberto(true);
											return;
										}
										continuarAposPendencias(formDataPendente);
									}
								});
							}}
						>
							Alterar para 49
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
			<ModalResolverPendenciasImportacao
				idempresa={idempresa}
				idRascunho={idRascunho}
				itens={itensComCamposFaltando}
				aberto={modalPendenciasAberto}
				onAbertoChange={setModalPendenciasAberto}
				onResolvido={() => {
					if (formDataPendente) {
						continuarAposPendencias(formDataPendente);
					}
				}}
			/>
			<ModalPrecoVendaImportacao
				idempresa={idempresa}
				idRascunho={idRascunho}
				itens={itensSemPrecoVenda}
				aberto={modalPrecoVendaAberto}
				onAbertoChange={setModalPrecoVendaAberto}
				onConfirmado={() => {
					if (formDataPendente) {
						executarFinalizacao(formDataPendente);
						setFormDataPendente(null);
					}
				}}
			/>
			<section className="rounded-lg border bg-card p-4">
				<h2 className="mb-4 text-lg font-semibold">Financeiro e finalização</h2>

				<div className="mb-4 grid gap-4 md:grid-cols-2">
					<CampoPlanoContasDespesa
						id="idplanocontas-rascunho"
						value={idplanocontas}
						onChange={(value) => {
							setValue("idplanocontas", value);
							void notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
								idempresa,
								idplanocontas: value || null,
							});
						}}
					/>
					<CampoFormaPagamentoCompra
						id="idtipodocumento-rascunho"
						value={idtipodocumento}
						onChange={(value) => {
							setValue("idtipodocumento", value);
							void notaFiscalService.atualizarRascunhoImportacao(idRascunho, {
								idempresa,
								idtipodocumento: value || null,
							});
						}}
					/>
					<CampoCondicaoPagamentoCompra
						id="idcondicaopagto-rascunho"
						value={idcondicaopagto}
						onChange={(value) => setValue("idcondicaopagto", value)}
					/>
				</div>

				<div className="mb-4 flex flex-col gap-3 sm:flex-row sm:gap-6">
					<div className="flex items-center gap-2">
						<Checkbox
							id="gerarCustos-rascunho"
							checked={gerarCustos}
							onCheckedChange={(checked) =>
								setValue("gerarCustos", checked === true)
							}
						/>
						<Label htmlFor="gerarCustos-rascunho">
							Registrar custos dos produtos
						</Label>
					</div>
					<div className="flex flex-col gap-1">
						<div className="flex items-center gap-2">
							<Checkbox
								id="gerarFinanceiro-rascunho"
								checked={gerarFinanceiro}
								disabled={semIntegracaoNatureza}
								onCheckedChange={(checked) =>
									setValue("gerarFinanceiro", checked === true)
								}
							/>
							<Label htmlFor="gerarFinanceiro-rascunho">
								Gerar contas a pagar automaticamente
							</Label>
						</div>
						{semIntegracaoNatureza ? (
							<span className="text-xs text-muted-foreground">
								Natureza configurada como Sem integração financeira.
							</span>
						) : null}
					</div>
				</div>

				{erroFinalizacao ? (
					<Alert variant="destructive" className="mb-4">
						<AlertTitle>A nota não foi confirmada</AlertTitle>
						<AlertDescription>{erroFinalizacao}</AlertDescription>
					</Alert>
				) : null}

				{alertasCfop.length > 0 ? (
					<p className="mb-3 text-sm text-amber-700 dark:text-amber-400">
						Alerta: {alertasCfop.length} item(ns) com ST usando CFOP tributado.
						Isso não impede a finalização da nota.
					</p>
				) : null}

				{pendencias.length > 0 ? (
					<p className="mb-4 text-sm text-destructive">
						{pendencias.length} produto(s) pendente(s) de vínculo ou cadastro.
						Resolva antes de finalizar.
					</p>
				) : itensComCamposFaltando.length > 0 ? (
					<p className="mb-4 text-sm text-amber-700 dark:text-amber-400">
						{itensComCamposFaltando.length} item(ns) com campos faltando
						(unidade, grupo ou CFOP). Ao finalizar, você poderá preenchê-los de
						uma vez.
					</p>
				) : itensSemPrecoVenda.length > 0 ? (
					<p className="mb-4 text-sm text-amber-700 dark:text-amber-400">
						{itensSemPrecoVenda.length} produto(s) sem preço de venda. Ao
						finalizar, você poderá informar os valores ou aplicar uma margem.
					</p>
				) : (
					<p className="mb-4 text-sm text-green-700 dark:text-green-400">
						Todos os itens estão prontos para finalização.
					</p>
				)}

				<div className="flex flex-wrap justify-end gap-3">
					<Button
						type="button"
						variant="outline"
						disabled={excluindo}
						onClick={() => excluir()}
					>
						Descartar rascunho
					</Button>
					<Button
						type="button"
						disabled={isPending || pendencias.length > 0 || notaJaConfirmada}
						onClick={onFinalizar}
					>
						{isPending ? "Finalizando..." : "Finalizar importação"}
					</Button>
				</div>
			</section>
		</>
	);
}
