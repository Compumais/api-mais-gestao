"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	OPCOES_TIPO_PRODUTO,
	sugerirTipoprodutoPorCodigoCfop,
} from "@/constants/tipo-produto";
import { useExigirLoteNotaEntrada } from "@/hooks/use-configuracao-nota-entrada";
import {
	type ItemImportacaoFormData,
	itemImportacaoSchema,
} from "@/schemas/nota-fiscal.schema";
import { hierarquiasService } from "@/services/hierarquias.service";
import {
	type DadosImportacaoItem,
	type NotaFiscalItemImportacao,
	notaFiscalService,
} from "@/services/nota-fiscal.service";
import { produtosService } from "@/services/produtos.service";
import { DialogCriarGrupoRapido } from "../dialog-criar-grupo-rapido";
import { CampoCfopImportacao } from "./campo-cfop-importacao";
import { CampoLocalEstoqueImportacao } from "./campo-local-estoque-importacao";
import { CampoUnidadeMedidaImportacao } from "./campo-unidade-medida-importacao";
import { VisualizacaoReformaTributariaProduto } from "./visualizacao-reforma-tributaria-produto";

type ModalItemImportacaoProps = {
	idempresa: string;

	idRascunho: string;

	item: NotaFiscalItemImportacao;

	aberto: boolean;

	onAbertoChange: (aberto: boolean) => void;

	sugestoesHabilitadas?: boolean;
};

function calcularConversao(
	quantidadeXml: string,

	precounitarioXml: string,

	fator: string,
) {
	const qtd = parseFloat(quantidadeXml) || 0;

	const preco = parseFloat(precounitarioXml) || 0;

	const f = parseFloat(fator) || 1;

	return {
		quantidadeEstoque: (qtd * f).toString(),

		precounitarioEstoque: f !== 0 ? (preco / f).toString() : preco.toString(),
	};
}

function montarDefaultValues(
	item: NotaFiscalItemImportacao,

	dados: DadosImportacaoItem,
): ItemImportacaoFormData {
	const trib = dados.tributacao;

	return {
		descricaoFornecedor: dados.descricaoFornecedor ?? item.descricao ?? "",
		fatorConversao: dados.fatorConversao ?? "1",
		quantidadeEstoque: dados.quantidadeEstoque ?? item.quantidade ?? "0",
		precounitarioEstoque:
			dados.precounitarioEstoque ?? item.precounitario ?? "0",
		precoVenda: dados.precoVenda ?? "",
		codigoProduto: dados.codigoProduto,
		idcfop: dados.idcfop ?? "",
		cfopXml: dados.cfopXml ?? "",
		ncmXml: dados.ncmXml ?? item.ncm ?? "",
		idncm: dados.idncm ?? "",
		eanXml: dados.eanXml ?? "",
		idgrupo: dados.idgrupo ?? "",
		idlocalestoque: dados.idlocalestoque ?? item.idlocalestoque ?? null,
		idunidademedida: dados.idunidademedida ?? "",
		tipoproduto: dados.tipoproduto ?? "",
		unidadeEstoque: dados.unidadeEstoque ?? "",
		origem: trib.origem !== undefined ? String(trib.origem) : "",

		situacaotributaria: trib.situacaotributaria ?? "",

		baseicms: trib.baseicms ?? "",

		percentualicms: trib.percentualicms ?? "",

		valoricms: trib.icms ?? "",

		cstpis: trib.cstpis ?? "",

		aliquotapis: trib.aliquotapis ?? "",

		valorpis: trib.pis ?? "",

		cstcofins: trib.cstcofins ?? "",

		aliquotacofins: trib.aliquotacofins ?? "",

		valorcofins: trib.cofins ?? "",

		ipi: trib.ipi ?? "",

		cstibs: trib.cstibs ?? item.cstibs ?? "",

		classtributariaibs:
			trib.classtributariaibs ?? item.classtributariaibs ?? "",

		baseibscbs: trib.baseibscbs ?? item.baseibscbs ?? "",

		aliquotibsuf: trib.aliquotibsuf ?? item.aliquotibsuf ?? "",

		valoribsuf: trib.valoribsuf ?? item.valoribsuf ?? "",

		aliquotibsmun: trib.aliquotibsmun ?? item.aliquotibsmun ?? "",

		valoribsmun: trib.valoribsmun ?? item.valoribsmun ?? "",

		valoribs: trib.valoribs ?? item.valoribs ?? "",

		aliquotacbs: trib.aliquotacbs ?? item.aliquotacbs ?? "",

		valorcbs: trib.valorcbs ?? item.valorcbs ?? "",
		numeroLote: dados.rastrosXml?.[0]?.numeroLote ?? "",
		quantidadeLote: dados.rastrosXml?.[0]?.quantidadeLote ?? "",
		dataFabricacao: dados.rastrosXml?.[0]?.dataFabricacao ?? "",
		dataValidade: dados.rastrosXml?.[0]?.dataValidade ?? "",
	};
}

export function ModalItemImportacao({
	idempresa,

	idRascunho,

	item,

	aberto,

	onAbertoChange,

	sugestoesHabilitadas = true,
}: ModalItemImportacaoProps) {
	const queryClient = useQueryClient();
	const [dialogGrupoAberto, setDialogGrupoAberto] = useState(false);
	const dados = item.dadosimportacao;
	const exigirLote = useExigirLoteNotaEntrada(idempresa);

	const form = useForm<ItemImportacaoFormData>({
		resolver: zodResolver(
			itemImportacaoSchema,
		) as Resolver<ItemImportacaoFormData>,

		defaultValues: dados ? montarDefaultValues(item, dados) : undefined,
	});

	const {
		register,
		handleSubmit,
		watch,
		setValue,
		reset,
		formState: { errors },
	} = form;
	const fatorConversao = watch("fatorConversao");
	const statusVinculo = dados?.statusVinculo;
	const precisaDadosProduto =
		statusVinculo === "novo" || statusVinculo === "pendente";

	const {
		data: grupos = [],
		isLoading: carregandoGrupos,
		isError: erroGrupos,
	} = useQuery({
		queryKey: ["hierarquias", idempresa, "importacao-nf"],
		queryFn: () => hierarquiasService.listarTodos({ idempresa }),
		enabled: aberto && !!idempresa,
	});

	const idprodutoVinculado = dados?.idproduto;
	const idprodutoVisualizacao =
		idprodutoVinculado ??
		(sugestoesHabilitadas ? dados?.produtoSugerido?.id : undefined);
	const { data: produtoVinculado, isLoading: carregandoProdutoVinculado } =
		useQuery({
			queryKey: ["produto", idprodutoVisualizacao],
			queryFn: () => {
				if (!idprodutoVisualizacao) {
					throw new Error("Produto não informado");
				}
				return produtosService.buscar(idprodutoVisualizacao);
			},
			enabled: aberto && !!idprodutoVisualizacao,
		});
	const xmlTemLote = (dados?.rastrosXml ?? []).some((rastro) =>
		Boolean(rastro.numeroLote?.trim()),
	);
	const mostrarCamposLote =
		(!!idprodutoVinculado && produtoVinculado?.controlalote === 1) ||
		xmlTemLote ||
		Boolean(dados?.rastrosXml?.[0]?.numeroLote);

	useEffect(() => {
		if (dados && aberto) {
			reset(montarDefaultValues(item, dados));
		}
	}, [dados, item, aberto, reset]);

	useEffect(() => {
		if (!dados) return;

		const { quantidadeEstoque, precounitarioEstoque } = calcularConversao(
			dados.quantidadeXml,

			dados.precounitarioXml,

			fatorConversao,
		);

		setValue("quantidadeEstoque", quantidadeEstoque);

		setValue("precounitarioEstoque", precounitarioEstoque);
	}, [fatorConversao, dados, setValue]);

	const { mutate: salvar, isPending } = useMutation({
		mutationFn: (formData: ItemImportacaoFormData) => {
			if (!dados) {
				return Promise.reject(new Error("Dados de importação indisponíveis"));
			}

			if (statusVinculo === "novo" && !formData.idgrupo) {
				return Promise.reject(new Error("Informe o grupo do produto"));
			}

			if (statusVinculo === "novo" && !formData.idunidademedida) {
				return Promise.reject(
					new Error("Informe a unidade de medida do produto"),
				);
			}

			if (
				exigirLote &&
				!!idprodutoVinculado &&
				produtoVinculado?.controlalote === 1 &&
				!formData.numeroLote?.trim()
			) {
				return Promise.reject(
					new Error(
						"Informe o número do lote. O XML não trouxe o rastro (nLote).",
					),
				);
			}

			const origemNum =
				formData.origem !== undefined && formData.origem !== ""
					? parseInt(formData.origem, 10)
					: undefined;

			const payload: Partial<DadosImportacaoItem> = {
				descricaoFornecedor: formData.descricaoFornecedor.trim(),
				fatorConversao: formData.fatorConversao,
				quantidadeEstoque: formData.quantidadeEstoque,
				precounitarioEstoque: formData.precounitarioEstoque,
				precoVenda: formData.precoVenda,
				codigoProduto: formData.codigoProduto,
				idcfop: formData.idcfop || undefined,
				ncmXml: formData.ncmXml,
				idncm: formData.idncm || undefined,
				eanXml: formData.eanXml || dados.eanXml,
				idgrupo: formData.idgrupo || undefined,
				idlocalestoque: formData.idlocalestoque || undefined,
				idunidademedida: formData.idunidademedida || undefined,
				tipoproduto: formData.tipoproduto || undefined,
				unidadeEstoque: formData.unidadeEstoque || undefined,
				tributacao: {
					situacaotributaria: formData.situacaotributaria,

					baseicms: formData.baseicms,

					percentualicms: formData.percentualicms,

					icms: formData.valoricms,

					cstpis: formData.cstpis,

					aliquotapis: formData.aliquotapis,

					pis: formData.valorpis,

					cstcofins: formData.cstcofins,

					aliquotacofins: formData.aliquotacofins,

					cofins: formData.valorcofins,

					ipi: formData.ipi,

					origem: Number.isNaN(origemNum ?? NaN) ? undefined : origemNum,

					cstibs: formData.cstibs,

					classtributariaibs: formData.classtributariaibs,

					baseibscbs: formData.baseibscbs,

					aliquotibsuf: formData.aliquotibsuf,

					valoribsuf: formData.valoribsuf,

					aliquotibsmun: formData.aliquotibsmun,

					valoribsmun: formData.valoribsmun,

					valoribs: formData.valoribs,

					aliquotacbs: formData.aliquotacbs,

					valorcbs: formData.valorcbs,
				},
			};

			const numeroLote = formData.numeroLote?.trim();
			if (numeroLote) {
				payload.rastrosXml = [
					{
						numeroLote,
						quantidadeLote:
							formData.quantidadeLote?.trim() ||
							formData.quantidadeEstoque ||
							dados.quantidadeEstoque,
						dataFabricacao: formData.dataFabricacao?.trim() || undefined,
						dataValidade: formData.dataValidade?.trim() || undefined,
					},
				];
			} else if (mostrarCamposLote) {
				payload.rastrosXml = [];
			}

			return notaFiscalService.atualizarItemRascunhoImportacao(
				idRascunho,

				item.id,

				{ idempresa, ...payload },
			);
		},

		onSuccess: () => {
			toast.success("Item atualizado");

			queryClient.invalidateQueries({
				queryKey: ["rascunho-importacao-nf", idRascunho],
			});

			onAbertoChange(false);
		},

		onError: (error: Error) => toast.error(error.message),
	});

	if (!dados) return null;

	return (
		<>
			<Dialog open={aberto} onOpenChange={onAbertoChange}>
				<DialogContent className="max-h-[90vh] w-[95vw] max-w-6xl sm:max-w-6xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Lançamento do produto</DialogTitle>
					</DialogHeader>

					{dados.produtoEncontrado ? (
						<div className="rounded-md border bg-muted/40 p-3 text-sm">
							<p className="font-medium">Produto vinculado</p>
							<p>{dados.produtoEncontrado.nome}</p>
							{dados.produtoEncontrado.codigo != null ? (
								<p className="text-muted-foreground">
									Cód. {dados.produtoEncontrado.codigo}
								</p>
							) : null}
							{dados.motivoVinculoTexto ? (
								<p className="text-muted-foreground">
									{dados.motivoVinculoTexto}
								</p>
							) : null}
						</div>
					) : sugestoesHabilitadas && dados.produtoSugerido ? (
						<div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
							<p className="font-medium">Sugestão ainda não confirmada</p>
							<p>{dados.produtoSugerido.nome}</p>
							{dados.motivoVinculoTexto ? (
								<p className="text-muted-foreground">
									{dados.motivoVinculoTexto}
								</p>
							) : null}
						</div>
					) : null}

					{idprodutoVisualizacao ? (
						<VisualizacaoReformaTributariaProduto
							produto={produtoVinculado}
							carregando={carregandoProdutoVinculado}
						/>
					) : null}

					<form
						onSubmit={handleSubmit((formData) => salvar(formData))}
						className="flex flex-col gap-4"
					>
						<Field data-invalid={!!errors.descricaoFornecedor}>
							<FieldLabel htmlFor="descricaoFornecedor">
								Nome do produto
							</FieldLabel>
							<Input
								id="descricaoFornecedor"
								maxLength={120}
								placeholder="Nome que será cadastrado no estoque"
								{...register("descricaoFornecedor")}
							/>
							{dados.descricaoFornecedor &&
							watch("descricaoFornecedor") !== dados.descricaoFornecedor ? (
								<p className="text-xs text-muted-foreground mt-1">
									Original na NF: {dados.descricaoFornecedor}
								</p>
							) : null}
							{errors.descricaoFornecedor ? (
								<p className="text-xs text-destructive mt-1">
									{errors.descricaoFornecedor.message}
								</p>
							) : null}
						</Field>
						{statusVinculo === "novo" ? (
							<Field data-invalid={!!errors.codigoProduto}>
								<FieldLabel htmlFor="codigoProduto">
									Código do produto
								</FieldLabel>
								<Input
									id="codigoProduto"
									type="number"
									min={1}
									placeholder="Preenchido automaticamente"
									{...register("codigoProduto", { valueAsNumber: true })}
								/>
								<p className="mt-1 text-xs text-muted-foreground">
									Próximo código da empresa; pode ser alterado.
								</p>
								{errors.codigoProduto ? (
									<p className="mt-1 text-xs text-destructive">
										{errors.codigoProduto.message}
									</p>
								) : null}
							</Field>
						) : null}
						{dados.eanXml ? (
							<p className="text-sm text-muted-foreground">
								Código de barras (XML):{" "}
								<span className="font-mono">{dados.eanXml}</span>
							</p>
						) : null}
						<p className="text-xs text-muted-foreground">
							Unidade NF: {dados.unidadeXml ?? "-"} | Qtd. NF:{" "}
							{dados.quantidadeXml} | Preço NF: {dados.precounitarioXml}
						</p>

						<Tabs defaultValue="compra">
							<TabsList>
								<TabsTrigger value="compra">Compra</TabsTrigger>

								<TabsTrigger value="tributacao">Tributação</TabsTrigger>
							</TabsList>

							<TabsContent value="compra" className="mt-4">
								<FieldGroup>
									<Field>
										<FieldLabel htmlFor="fatorConversao">
											Unidade de conversão / fator
										</FieldLabel>
										<Input
											id="fatorConversao"
											{...register("fatorConversao")}
										/>
										<p className="text-xs text-muted-foreground mt-1">
											Relaciona a unidade da nota com a unidade de estoque. Ex.:
											caixa com 12 unidades → fator 12. Qtd. estoque = qtd. NF ×
											fator. Preço estoque = preço NF ÷ fator.
										</p>
									</Field>
									<div className="grid grid-cols-2 gap-3">
										<Field>
											<FieldLabel htmlFor="quantidadeEstoque">
												Quantidade (entrada estoque)
											</FieldLabel>
											<Input
												id="quantidadeEstoque"
												readOnly
												{...register("quantidadeEstoque")}
											/>
										</Field>
										<Field>
											<FieldLabel htmlFor="precounitarioEstoque">
												Preço custo estoque (calculado)
											</FieldLabel>
											<Input
												id="precounitarioEstoque"
												readOnly
												{...register("precounitarioEstoque")}
											/>
										</Field>
									</div>
									<Field>
										<FieldLabel htmlFor="precoVenda">Preço de venda</FieldLabel>
										<Input id="precoVenda" {...register("precoVenda")} />
									</Field>
									<Field>
										<div className="mb-2 flex items-center justify-between gap-2">
											<FieldLabel htmlFor="idgrupo">
												Grupo do produto{precisaDadosProduto ? " *" : ""}
											</FieldLabel>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												className="h-8 gap-1 px-2"
												onClick={() => setDialogGrupoAberto(true)}
											>
												<Plus className="size-3.5" aria-hidden="true" />
												Cadastrar
											</Button>
										</div>
										<Select
											value={watch("idgrupo") || undefined}
											onValueChange={(value) =>
												setValue("idgrupo", value, { shouldDirty: true })
											}
											disabled={carregandoGrupos}
										>
											<SelectTrigger id="idgrupo" className="w-full">
												<SelectValue
													placeholder={
														carregandoGrupos
															? "Carregando grupos..."
															: "Selecione o grupo"
													}
												/>
											</SelectTrigger>
											<SelectContent position="popper" className="z-[200]">
												{grupos.length === 0 ? (
													<SelectItem value="__vazio" disabled>
														{erroGrupos
															? "Erro ao carregar grupos"
															: "Nenhum grupo cadastrado"}
													</SelectItem>
												) : (
													grupos.map((grupo) => (
														<SelectItem key={grupo.id} value={grupo.id}>
															{grupo.nome || grupo.codigo || grupo.id}
														</SelectItem>
													))
												)}
											</SelectContent>
										</Select>
										{precisaDadosProduto && statusVinculo === "pendente" ? (
											<p className="mt-1 text-xs text-muted-foreground">
												Obrigatório ao marcar o item como cadastro novo.
											</p>
										) : null}
									</Field>
									<CampoUnidadeMedidaImportacao
										idempresa={idempresa}
										habilitado={aberto}
										value={watch("idunidademedida")}
										codigoXml={dados.unidadeXml}
										obrigatorio={statusVinculo === "novo"}
										onChange={(id, codigo) => {
											setValue("idunidademedida", id, { shouldDirty: true });
											if (codigo) {
												setValue("unidadeEstoque", codigo, {
													shouldDirty: true,
												});
											}
										}}
									/>
									<CampoLocalEstoqueImportacao
										idempresa={idempresa}
										id="idlocalestoque-item-modal"
										label="Local de estoque"
										value={watch("idlocalestoque")}
										onChange={(idlocal) => {
											setValue("idlocalestoque", idlocal, {
												shouldDirty: true,
											});
										}}
									/>
									<Field>
										<FieldLabel htmlFor="tipoproduto-item">
											Tipo de produto
										</FieldLabel>
										<Select
											value={watch("tipoproduto") || "none"}
											onValueChange={(valor) =>
												setValue("tipoproduto", valor === "none" ? "" : valor, {
													shouldDirty: true,
												})
											}
										>
											<SelectTrigger id="tipoproduto-item" className="w-full">
												<SelectValue placeholder="Selecione o tipo" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="none">Não informado</SelectItem>
												{OPCOES_TIPO_PRODUTO.map((opcao) => (
													<SelectItem key={opcao.value} value={opcao.value}>
														{opcao.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</Field>
									{mostrarCamposLote ? (
										<div className="space-y-3 rounded-md border p-3">
											<p className="text-sm font-medium">Lote / rastro</p>
											<p className="text-xs text-muted-foreground">
												{xmlTemLote
													? "Rastro informado no XML. Pode ajustar o número, a quantidade e as datas se precisar."
													: "O XML não informou nLote. Informe o lote para confirmar a nota quando o produto controla lote."}
											</p>
											<Field data-invalid={!!errors.numeroLote}>
												<FieldLabel htmlFor="numeroLote">
													Número do lote
													{exigirLote &&
													!!idprodutoVinculado &&
													produtoVinculado?.controlalote === 1
														? " *"
														: ""}
												</FieldLabel>
												<Input
													id="numeroLote"
													maxLength={20}
													placeholder="Número do lote"
													{...register("numeroLote")}
												/>
											</Field>
											<div className="grid grid-cols-2 gap-3">
												<Field>
													<FieldLabel htmlFor="quantidadeLote">
														Quantidade do lote
													</FieldLabel>
													<Input
														id="quantidadeLote"
														placeholder={dados.quantidadeEstoque}
														{...register("quantidadeLote")}
													/>
												</Field>
												<Field>
													<FieldLabel htmlFor="dataValidade">
														Validade
													</FieldLabel>
													<Input
														id="dataValidade"
														type="date"
														{...register("dataValidade")}
													/>
												</Field>
											</div>
											<Field>
												<FieldLabel htmlFor="dataFabricacao">
													Fabricação
												</FieldLabel>
												<Input
													id="dataFabricacao"
													type="date"
													{...register("dataFabricacao")}
												/>
											</Field>
										</div>
									) : null}
									<CampoCfopImportacao
										id="idcfop-item"
										label="CFOP de entrada"
										value={watch("idcfop")}
										codigoXml={dados.cfopXml}
										onChange={(idcfop, codigo, tipoprodutoCfop) => {
											setValue("idcfop", idcfop, { shouldDirty: true });
											const tipoproduto =
												tipoprodutoCfop?.trim() ||
												sugerirTipoprodutoPorCodigoCfop(codigo);
											setValue("tipoproduto", tipoproduto, {
												shouldDirty: true,
											});
										}}
									/>
									<p className="text-xs text-muted-foreground -mt-2">
										Pré-sugerido pela planilha de depara (CFOP do XML → entrada
										de revenda). Ajuste se a finalidade for uso/consumo ou
										ativo. O CFOP do XML permanece só como histórico.
									</p>
									<Field>
										<FieldLabel htmlFor="ncmXml">NCM</FieldLabel>
										<Input id="ncmXml" {...register("ncmXml")} />
									</Field>
								</FieldGroup>
							</TabsContent>

							<TabsContent value="tributacao" className="mt-4">
								<FieldGroup>
									<div className="grid grid-cols-2 gap-3">
										<Field>
											<FieldLabel htmlFor="origem">Origem</FieldLabel>

											<Input id="origem" {...register("origem")} />
										</Field>

										<Field>
											<FieldLabel htmlFor="situacaotributaria">
												CST ICMS
											</FieldLabel>

											<Input
												id="situacaotributaria"
												{...register("situacaotributaria")}
											/>
										</Field>
									</div>

									<h4 className="text-sm font-semibold">ICMS</h4>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="baseicms">Base ICMS</FieldLabel>

											<Input id="baseicms" {...register("baseicms")} />
										</Field>

										<Field>
											<FieldLabel htmlFor="percentualicms">% ICMS</FieldLabel>

											<Input
												id="percentualicms"
												{...register("percentualicms")}
											/>
										</Field>

										<Field>
											<FieldLabel htmlFor="valoricms">Valor ICMS</FieldLabel>

											<Input id="valoricms" {...register("valoricms")} />
										</Field>
									</div>

									<h4 className="text-sm font-semibold">PIS</h4>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="cstpis">CST PIS</FieldLabel>

											<Input id="cstpis" {...register("cstpis")} />
										</Field>

										<Field>
											<FieldLabel htmlFor="aliquotapis">% PIS</FieldLabel>

											<Input id="aliquotapis" {...register("aliquotapis")} />
										</Field>

										<Field>
											<FieldLabel htmlFor="valorpis">Valor PIS</FieldLabel>

											<Input id="valorpis" {...register("valorpis")} />
										</Field>
									</div>

									<h4 className="text-sm font-semibold">COFINS</h4>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="cstcofins">CST COFINS</FieldLabel>

											<Input id="cstcofins" {...register("cstcofins")} />
										</Field>

										<Field>
											<FieldLabel htmlFor="aliquotacofins">% COFINS</FieldLabel>

											<Input
												id="aliquotacofins"
												{...register("aliquotacofins")}
											/>
										</Field>

										<Field>
											<FieldLabel htmlFor="valorcofins">
												Valor COFINS
											</FieldLabel>

											<Input id="valorcofins" {...register("valorcofins")} />
										</Field>
									</div>

									<h4 className="text-sm font-semibold">IPI</h4>

									<Field>
										<FieldLabel htmlFor="ipi">Valor IPI</FieldLabel>

										<Input id="ipi" {...register("ipi")} />
									</Field>

									<h4 className="text-sm font-semibold">IBS / CBS</h4>

									<div className="grid grid-cols-2 gap-3">
										<Field>
											<FieldLabel htmlFor="cstibs">CST IBS/CBS</FieldLabel>
											<Input id="cstibs" {...register("cstibs")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="classtributariaibs">
												cClassTrib
											</FieldLabel>
											<Input
												id="classtributariaibs"
												{...register("classtributariaibs")}
											/>
										</Field>
									</div>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="baseibscbs">Base IBS/CBS</FieldLabel>
											<Input id="baseibscbs" {...register("baseibscbs")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="valoribs">Valor IBS</FieldLabel>
											<Input id="valoribs" {...register("valoribs")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="valorcbs">Valor CBS</FieldLabel>
											<Input id="valorcbs" {...register("valorcbs")} />
										</Field>
									</div>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="aliquotibsuf">% IBS UF</FieldLabel>
											<Input id="aliquotibsuf" {...register("aliquotibsuf")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="valoribsuf">Valor IBS UF</FieldLabel>
											<Input id="valoribsuf" {...register("valoribsuf")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="aliquotibsmun">% IBS Mun</FieldLabel>
											<Input
												id="aliquotibsmun"
												{...register("aliquotibsmun")}
											/>
										</Field>
									</div>

									<div className="grid grid-cols-3 gap-3">
										<Field>
											<FieldLabel htmlFor="valoribsmun">
												Valor IBS Mun
											</FieldLabel>
											<Input id="valoribsmun" {...register("valoribsmun")} />
										</Field>
										<Field>
											<FieldLabel htmlFor="aliquotacbs">% CBS</FieldLabel>
											<Input id="aliquotacbs" {...register("aliquotacbs")} />
										</Field>
									</div>
								</FieldGroup>
							</TabsContent>
						</Tabs>

						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => onAbertoChange(false)}
							>
								Cancelar
							</Button>

							<Button type="submit" disabled={isPending}>
								{isPending ? "Salvando..." : "Salvar item"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
			<DialogCriarGrupoRapido
				aberto={dialogGrupoAberto}
				onAbertoChange={setDialogGrupoAberto}
				onCriado={(id) => {
					void queryClient.invalidateQueries({
						queryKey: ["hierarquias", idempresa],
					});
					setValue("idgrupo", id, { shouldDirty: true });
				}}
			/>
		</>
	);
}
