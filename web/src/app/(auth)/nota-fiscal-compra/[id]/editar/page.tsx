"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { IconArrowLeft } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { PageContainer } from "@/app/(auth)/components/page-container";
import { TableSkeleton } from "@/components/table-skeleton";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { TableCell } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useEmpresa } from "@/hooks/use-empresa";
import { useFecharAbaFormulario } from "@/hooks/use-fechar-aba-formulario";
import { useTituloAba } from "@/hooks/use-titulo-aba";
import {
	type NotaFiscalCompraEdicaoFormData,
	notaFiscalCompraEdicaoSchema,
} from "@/schemas/nota-fiscal.schema";
import { notaFiscalService } from "@/services/nota-fiscal.service";
import {
	CampoCondicaoPagamentoCompra,
	CampoFormaPagamentoCompra,
	CampoPlanoContasDespesa,
} from "../../components/campos-financeiros-nf-compra";
import { DialogRevalidarProdutos } from "../../components/dialog-revalidar-produtos";
import { VisualizacaoReformaTributariaProdutoCadastro } from "../../components/importacao/visualizacao-reforma-tributaria-produto";

const STATUS_CANCELADA = 2;
const STATUS_CONFIRMADA = 1;

export default function EditarNotaFiscalCompraPage() {
	const params = useParams<{ id: string }>();
	const { fecharAposSalvar, fecharAposCancelar } = useFecharAbaFormulario();
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const id = params.id;

	const { data, isLoading, isError } = useQuery({
		queryKey: ["nota-fiscal-compra", id],
		queryFn: () => notaFiscalService.buscar(id),
		enabled: !!id,
	});

	useTituloAba(
		data?.notaFiscal?.numero ??
			data?.notaFiscal?.numeronotafiscal ??
			data?.notaFiscal?.chavenfe ??
			undefined,
	);

	const form = useForm<NotaFiscalCompraEdicaoFormData>({
		resolver: zodResolver(notaFiscalCompraEdicaoSchema),
		defaultValues: {
			identidade: "",
			numero: "",
			serie: "",
			modelo: "55",
			chavenfe: "",
			emissao: "",
			entradasaida: "",
			idplanocontas: "",
			idcondicaopagto: "",
			idtipodocumento: "",
			valortotalnota: "",
			observacao: "",
			itens: [],
		},
	});

	const {
		register,
		handleSubmit,
		control,
		reset,
		setValue,
		watch,
		formState: { errors },
	} = form;

	const { fields } = useFieldArray({
		control,
		name: "itens",
	});

	useEffect(() => {
		if (!data) return;
		const nota = data.notaFiscal;
		reset({
			identidade: nota.identidade ?? "",
			numero: nota.numero ?? nota.numeronotafiscal ?? "",
			serie: nota.serie ?? "",
			modelo: nota.modelo ?? "55",
			chavenfe: nota.chavenfe ?? "",
			emissao: nota.emissao?.substring(0, 10) ?? "",
			entradasaida: nota.entradasaida?.substring(0, 10) ?? "",
			idplanocontas: nota.idplanocontas ?? "",
			idcondicaopagto: nota.idcondicaopagto ?? "",
			idtipodocumento: nota.idtipodocumento ?? "",
			valortotalnota: nota.valortotalnota ?? "",
			observacao: nota.observacao ?? "",
			itens: data.itens.map((item) => ({
				id: item.id,
				descricao: item.descricao ?? "",
				quantidade: item.quantidade ?? "0",
				precounitario: item.precounitario ?? "0",
				total: item.total ?? "",
				cfop: item.cfop ?? "",
				ncm: item.ncm ?? "",
				unidade: item.unidade ?? "",
			})),
		});
	}, [data, reset]);

	const { mutate: salvar, isPending } = useMutation({
		mutationFn: async (dados: NotaFiscalCompraEdicaoFormData) => {
			if (!empresa) throw new Error("Empresa não selecionada");

			const itens = dados.itens.map((item) => {
				const qtd = parseFloat(item.quantidade) || 0;
				const preco = parseFloat(item.precounitario) || 0;
				const total = item.total || (qtd * preco).toFixed(2);
				return { ...item, total };
			});

			const totalCalculado = itens.reduce(
				(acc, item) => acc + (parseFloat(String(item.total)) || 0),
				0,
			);

			return notaFiscalService.atualizarCompra(id, {
				idempresa: empresa.id,
				identidade: dados.identidade || null,
				numero: dados.numero || null,
				serie: dados.serie || null,
				modelo: dados.modelo || null,
				chavenfe: dados.chavenfe || null,
				emissao: dados.emissao || null,
				entradasaida: dados.entradasaida || null,
				idplanocontas: dados.idplanocontas || null,
				idcondicaopagto: dados.idcondicaopagto || null,
				idtipodocumento: dados.idtipodocumento || null,
				valortotalnota: dados.valortotalnota || totalCalculado.toFixed(2),
				observacao: dados.observacao || null,
				itens,
				reintegrarEstoqueFinanceiro: true,
			});
		},
		onSuccess: (resultado) => {
			toast.success("Nota fiscal atualizada");
			if (resultado.avisos?.length) {
				for (const aviso of resultado.avisos) {
					toast.warning(aviso);
				}
			}
			queryClient.invalidateQueries({ queryKey: ["notas-fiscais-compra"] });
			queryClient.invalidateQueries({ queryKey: ["nota-fiscal-compra", id] });
			fecharAposSalvar("/nota-fiscal-compra");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao atualizar nota fiscal");
		},
	});

	if (!empresa) {
		return (
			<PageContainer>
				<p className="p-4 text-muted-foreground">Selecione uma empresa.</p>
			</PageContainer>
		);
	}

	if (isLoading) {
		return (
			<PageContainer>
				<TableSkeleton rows={6} columns={4}>
					<TableCell>Campo</TableCell>
				</TableSkeleton>
			</PageContainer>
		);
	}

	if (isError || !data) {
		return (
			<PageContainer>
				<p className="p-4 text-destructive">Nota fiscal não encontrada.</p>
			</PageContainer>
		);
	}

	if (data.notaFiscal.status === STATUS_CANCELADA) {
		return (
			<PageContainer>
				<div className="flex flex-col gap-4 p-4">
					<p className="text-destructive">
						Esta nota está cancelada e não pode ser editada.
					</p>
					<Button
						type="button"
						variant="outline"
						onClick={() => fecharAposCancelar("/nota-fiscal-compra")}
					>
						Voltar
					</Button>
				</div>
			</PageContainer>
		);
	}

	const notaConfirmadaCompra =
		data.notaFiscal.status === STATUS_CONFIRMADA &&
		data.notaFiscal.tipoorigem === 0;

	return (
		<PageContainer>
			<div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
				<div className="flex flex-wrap items-center gap-3 px-4">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Voltar"
						onClick={() => fecharAposCancelar("/nota-fiscal-compra")}
					>
						<IconArrowLeft className="size-5" />
					</Button>
					<div className="min-w-0 flex-1">
						<h1 className="text-2xl font-bold">Editar NF de compra</h1>
						<p className="text-sm text-muted-foreground">
							Ajustes reintegram estoque e financeiro quando a nota já estava
							confirmada.
						</p>
					</div>
					{notaConfirmadaCompra ? (
						<DialogRevalidarProdutos
							idNota={id}
							idempresa={empresa.id}
							numero={
								data.notaFiscal.numero ?? data.notaFiscal.numeronotafiscal
							}
						/>
					) : null}
				</div>

				<form
					className="mx-4 flex flex-col gap-6"
					onSubmit={handleSubmit((dados) => salvar(dados))}
				>
					<section className="rounded-lg border bg-card p-4">
						<h2 className="mb-4 text-lg font-semibold">Cabeçalho</h2>
						<FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							<Field>
								<FieldLabel htmlFor="numero">Número</FieldLabel>
								<Input id="numero" {...register("numero")} />
								{errors.numero ? (
									<FieldError>{errors.numero.message}</FieldError>
								) : null}
							</Field>
							<Field>
								<FieldLabel htmlFor="serie">Série</FieldLabel>
								<Input id="serie" {...register("serie")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="modelo">Modelo</FieldLabel>
								<Input id="modelo" {...register("modelo")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="chavenfe">Chave NF-e</FieldLabel>
								<Input id="chavenfe" {...register("chavenfe")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="emissao">Emissão</FieldLabel>
								<Input id="emissao" type="date" {...register("emissao")} />
							</Field>
							<Field>
								<FieldLabel htmlFor="entradasaida">Entrada</FieldLabel>
								<Input
									id="entradasaida"
									type="date"
									{...register("entradasaida")}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="valortotalnota">Valor total</FieldLabel>
								<Input id="valortotalnota" {...register("valortotalnota")} />
							</Field>
							<CampoPlanoContasDespesa
								value={watch("idplanocontas") ?? ""}
								onChange={(valor) =>
									setValue("idplanocontas", valor, { shouldDirty: true })
								}
							/>
							<CampoFormaPagamentoCompra
								value={watch("idtipodocumento") ?? ""}
								onChange={(valor) =>
									setValue("idtipodocumento", valor, { shouldDirty: true })
								}
							/>
							<CampoCondicaoPagamentoCompra
								value={watch("idcondicaopagto") ?? ""}
								onChange={(valor) =>
									setValue("idcondicaopagto", valor, { shouldDirty: true })
								}
							/>
							<Field className="sm:col-span-2 lg:col-span-3">
								<FieldLabel htmlFor="observacao">Observação</FieldLabel>
								<Textarea id="observacao" {...register("observacao")} />
							</Field>
						</FieldGroup>
					</section>

					{(data.notaFiscal.valoribs ||
						data.notaFiscal.valorcbs ||
						data.notaFiscal.baseibscbs) && (
						<section className="rounded-lg border bg-card p-4">
							<h2 className="mb-4 text-lg font-semibold">IBS / CBS</h2>
							<div className="grid gap-3 text-sm sm:grid-cols-3">
								<div>
									<span className="text-muted-foreground">Base IBS/CBS</span>
									<p>{data.notaFiscal.baseibscbs ?? "-"}</p>
								</div>
								<div>
									<span className="text-muted-foreground">IBS</span>
									<p>{data.notaFiscal.valoribs ?? "-"}</p>
								</div>
								<div>
									<span className="text-muted-foreground">CBS</span>
									<p>{data.notaFiscal.valorcbs ?? "-"}</p>
								</div>
							</div>
						</section>
					)}

					<section className="rounded-lg border bg-card p-4">
						<h2 className="mb-4 text-lg font-semibold">Itens</h2>
						<div className="flex flex-col gap-4">
							{fields.map((field, index) => (
								<div
									key={field.id}
									className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-4"
								>
									<input type="hidden" {...register(`itens.${index}.id`)} />
									<Field className="sm:col-span-2 lg:col-span-4">
										<FieldLabel htmlFor={`itens.${index}.descricao`}>
											Descrição
										</FieldLabel>
										<Input
											id={`itens.${index}.descricao`}
											{...register(`itens.${index}.descricao`)}
										/>
										{errors.itens?.[index]?.descricao ? (
											<FieldError>
												{errors.itens[index]?.descricao?.message}
											</FieldError>
										) : null}
									</Field>
									<Field>
										<FieldLabel htmlFor={`itens.${index}.quantidade`}>
											Quantidade
										</FieldLabel>
										<Input
											id={`itens.${index}.quantidade`}
											{...register(`itens.${index}.quantidade`)}
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor={`itens.${index}.precounitario`}>
											Preço unitário
										</FieldLabel>
										<Input
											id={`itens.${index}.precounitario`}
											{...register(`itens.${index}.precounitario`)}
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor={`itens.${index}.cfop`}>
											CFOP
										</FieldLabel>
										<Input
											id={`itens.${index}.cfop`}
											{...register(`itens.${index}.cfop`)}
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor={`itens.${index}.ncm`}>NCM</FieldLabel>
										<Input
											id={`itens.${index}.ncm`}
											{...register(`itens.${index}.ncm`)}
										/>
									</Field>
									<Field>
										<FieldLabel htmlFor={`itens.${index}.unidade`}>
											Unidade
										</FieldLabel>
										<Input
											id={`itens.${index}.unidade`}
											{...register(`itens.${index}.unidade`)}
										/>
									</Field>
									{(data.itens[index]?.cstibs ||
										data.itens[index]?.classtributariaibs ||
										data.itens[index]?.valoribs ||
										data.itens[index]?.valorcbs ||
										data.itens[index]?.dadosimportacao?.tributacao?.cstibs ||
										data.itens[index]?.dadosimportacao?.tributacao
											?.classtributariaibs) && (
										<>
											<Field>
												<FieldLabel>CST IBS/CBS</FieldLabel>
												<p className="text-sm font-mono">
													{data.itens[index]?.cstibs ??
														data.itens[index]?.dadosimportacao?.tributacao
															?.cstibs ??
														"-"}
												</p>
											</Field>
											<Field>
												<FieldLabel>cClassTrib</FieldLabel>
												<p className="text-sm font-mono">
													{data.itens[index]?.classtributariaibs ??
														data.itens[index]?.dadosimportacao?.tributacao
															?.classtributariaibs ??
														"-"}
												</p>
											</Field>
											<Field>
												<FieldLabel>IBS</FieldLabel>
												<p className="text-sm">
													{data.itens[index]?.valoribs ??
														data.itens[index]?.dadosimportacao?.tributacao
															?.valoribs ??
														"-"}
												</p>
											</Field>
											<Field>
												<FieldLabel>CBS</FieldLabel>
												<p className="text-sm">
													{data.itens[index]?.valorcbs ??
														data.itens[index]?.dadosimportacao?.tributacao
															?.valorcbs ??
														"-"}
												</p>
											</Field>
										</>
									)}
									{data.itens[index]?.idproduto ? (
										<div className="sm:col-span-2 lg:col-span-4">
											<VisualizacaoReformaTributariaProdutoCadastro
												idproduto={data.itens[index]?.idproduto}
											/>
										</div>
									) : null}
								</div>
							))}
						</div>
					</section>

					<div className="flex justify-end gap-2 pb-6">
						<Button
							type="button"
							variant="outline"
							onClick={() => fecharAposCancelar("/nota-fiscal-compra")}
						>
							Cancelar
						</Button>
						<Button type="submit" disabled={isPending}>
							{isPending ? "Salvando..." : "Salvar alterações"}
						</Button>
					</div>
				</form>
			</div>
		</PageContainer>
	);
}
