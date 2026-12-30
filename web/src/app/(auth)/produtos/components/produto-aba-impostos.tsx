"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useState } from "react";
import {
	type Control,
	Controller,
	type FieldErrors,
	type UseFormRegister,
	type UseFormSetValue,
	type UseFormWatch,
	useForm,
} from "react-hook-form";
import { toast } from "sonner";
import { TabelaComparativoDetalhado } from "@/app/(auth)/tributos/ctributaria/components/ctributaria-comparativo-campos";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
	OPCOES_TIPO_PRODUTO,
	sugerirTipoprodutoPorCodigoCfop,
} from "@/constants/tipo-produto";
import { useAuth } from "@/hooks/use-auth";
import { useCtributariaAcoesRevisao } from "@/hooks/use-ctributaria";
import { useEmpresa } from "@/hooks/use-empresa";
import { hasPerfil } from "@/lib/perfis";
import {
	type CtributariaDesbloqueioFormData,
	ctributariaDesbloqueioFormSchema,
} from "@/schemas/ctributaria.schema";
import type { ProdutoFormData } from "@/schemas/produtos.schema";
import { ConsultaPrecoRtc } from "@/components/composicao-preco/consulta-preco-rtc";
import { cestService } from "@/services/cest.service";
import type { ConsultaProdutoCtributariaResposta } from "@/services/ctributaria.service";
import { ibsCbsService } from "@/services/ibscbs.service";
import { produtosService } from "@/services/produtos.service";
import { taxaUfService } from "@/services/taxauf.service";
import { parseNumeroComposicao } from "@/util/calcular-composicao-preco";
import {
	OPCOES_CSOSN,
	OPCOES_CST_ICMS,
	OPCOES_CST_PIS_COFINS,
	type OpcaoCst,
} from "@/util/cst-produto-util";
import {
	camposReformaVazios,
	preencherReformaDaClassificacao,
} from "../reforma-tributaria-form";
import { CampoCfopProduto } from "./campo-cfop-produto";

type ProdutoAbaImpostosProps = {
	control: Control<ProdutoFormData>;
	register: UseFormRegister<ProdutoFormData>;
	setValue: UseFormSetValue<ProdutoFormData>;
	watch: UseFormWatch<ProdutoFormData>;
	errors: FieldErrors<ProdutoFormData>;
	produtoId?: string | null;
	tributacaobloqueada?: boolean;
};

type CampoCstSelectProps = {
	id: string;
	label: string;
	value?: string | null;
	opcoes: OpcaoCst[];
	onChange: (valor: string | null) => void;
	erro?: string;
};

function CampoCstSelect({
	id,
	label,
	value,
	opcoes,
	onChange,
	erro,
}: CampoCstSelectProps) {
	return (
		<Field data-invalid={!!erro}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Select
				value={value ?? "none"}
				onValueChange={(valor) => onChange(valor === "none" ? null : valor)}
			>
				<SelectTrigger id={id} className="w-full">
					<SelectValue placeholder="Selecione" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="none">Nenhum</SelectItem>
					{opcoes.map((opcao) => (
						<SelectItem key={opcao.value} value={opcao.value}>
							{opcao.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<FieldError errors={erro ? [{ message: erro }] : []} />
		</Field>
	);
}

type CampoPercentualProps = {
	id:
		| "percentualmva"
		| "aliquotaicmsinterna"
		| "aliquotaicmsdiferencialentrada"
		| "aliquotareducaoicmsnfcesat"
		| "aliquotafcpnf"
		| "ultimaaliquotaicmsst"
		| "ultimaaliquotafcpst"
		| "aliquotapis"
		| "aliquotapisentrada"
		| "aliquotacofins"
		| "aliquotaconfinsentrada"
		| "aliquotapisconfinssaidapreco"
		| "aliquotapisconfinsentradapreco"
		| "aliquotaiss"
		| "aliquotaiibs"
		| "aliquotacbs"
		| "aliquotibsuf"
		| "aliquotibsmun"
		| "percentualreducaoibs"
		| "percentualreducaocbs"
		| "percentualdiferimentoibs"
		| "percentualdiferimentocbs"
		| "percentualcreditopresumidoibs"
		| "percentualcreditopresumidocbs";
	label: string;
	register: UseFormRegister<ProdutoFormData>;
	erro?: { message?: string };
};

function CampoPercentual({ id, label, register, erro }: CampoPercentualProps) {
	return (
		<Field data-invalid={!!erro}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Input
				id={id}
				placeholder="Ex.: 18,00"
				inputMode="decimal"
				{...register(id)}
			/>
			<FieldError errors={erro ? [erro] : []} />
		</Field>
	);
}

export function ProdutoAbaImpostos({
	control,
	register,
	setValue,
	watch,
	errors,
	produtoId,
	tributacaobloqueada = false,
}: ProdutoAbaImpostosProps) {
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { user } = useAuth();
	const [desbloqueioAberto, setDesbloqueioAberto] = useState(false);
	const [consultaAberta, setConsultaAberta] = useState(false);
	const [resultadoConsulta, setResultadoConsulta] =
		useState<ConsultaProdutoCtributariaResposta | null>(null);

	const {
		desbloquearProduto,
		desbloqueandoProduto,
		consultarProduto,
		consultandoProduto,
	} = useCtributariaAcoesRevisao(empresa?.id ?? null);

	const podeDesbloquear =
		hasPerfil(user?.perfil, "proprietario") || hasPerfil(user?.perfil, "admin");

	const formDesbloqueio = useForm<CtributariaDesbloqueioFormData>({
		resolver: zodResolver(ctributariaDesbloqueioFormSchema),
		defaultValues: { motivo: "" },
	});

	const codigoWatch = watch("codigo");
	const eanWatch = watch("ean");
	const podeConsultarCtributaria = Boolean(
		empresa && (codigoWatch || eanWatch),
	);

	const handleDesbloquear = formDesbloqueio.handleSubmit(async (dados) => {
		if (!produtoId) return;
		try {
			await desbloquearProduto({ id: produtoId, motivo: dados.motivo });
			toast.success("Tributação do produto desbloqueada com sucesso");
			setDesbloqueioAberto(false);
			formDesbloqueio.reset({ motivo: "" });
		} catch (erro) {
			const msg = axios.isAxiosError(erro)
				? (erro.response?.data as { error?: string } | undefined)?.error ||
					erro.message
				: erro instanceof Error
					? erro.message
					: "Erro ao desbloquear tributação";
			toast.error("Não foi possível desbloquear", { description: msg });
		}
	});

	const handleConsultarCtributaria = async () => {
		if (!podeConsultarCtributaria) return;
		setResultadoConsulta(null);
		setConsultaAberta(true);
		try {
			const res = await consultarProduto({
				idproduto: produtoId ?? undefined,
				codigo: codigoWatch ? String(codigoWatch) : undefined,
				ean: eanWatch ? String(eanWatch) : undefined,
			});
			setResultadoConsulta(res);
		} catch (erro) {
			const msg = axios.isAxiosError(erro)
				? (erro.response?.data as { error?: string } | undefined)?.error ||
					erro.message
				: erro instanceof Error
					? erro.message
					: "Erro ao consultar produto na CTributária";
			toast.error("Erro na consulta CTributária", { description: msg });
			setConsultaAberta(false);
		}
	};

	const aplicarCamposReforma = (
		valores: Record<string, string | null>,
	) => {
		const opcoes = { shouldDirty: true, shouldValidate: true };
		for (const [chave, valor] of Object.entries(valores)) {
			setValue(chave as keyof ProdutoFormData, valor, opcoes);
		}
	};

	const idcfopsaida = watch("idcfopsaida");
	const derivadoPetroleo = watch("derivadopetroleo");

	const {
		data: cests = [],
		isLoading: carregandoCests,
		isError: erroCests,
	} = useQuery({
		queryKey: ["cests", empresa?.id, "produto"],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return cestService.listarTodos({ idempresa: empresa.id });
		},
		enabled: !!empresa,
	});

	const { data: taxas = [], isLoading: carregandoTaxas } = useQuery({
		queryKey: ["taxas-uf", empresa?.id, "produto"],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return taxaUfService.listarTodos({ idempresa: empresa.id });
		},
		enabled: !!empresa,
	});

	const cstIbsWatch = watch("cstibs");

	const { data: cstsIbs = [], isLoading: carregandoCstIbs } = useQuery({
		queryKey: ["ibscbs-cst"],
		queryFn: () => ibsCbsService.listarCst(),
	});

	const { data: classificacoesIbs = [], isLoading: carregandoClassIbs } =
		useQuery({
			queryKey: ["ibscbs-classificacoes", cstIbsWatch ?? ""],
			queryFn: () =>
				ibsCbsService.listarClassificacoes({
					cst: cstIbsWatch,
					documento: "nfe",
				}),
			enabled: !!cstIbsWatch,
		});

	const opcoesCstIbs = cstsIbs.map((item) => ({
		value: item.cst,
		label: item.label,
	}));

	const opcoesClassificacaoIbs = classificacoesIbs.map((item) => ({
		value: item.codigo,
		label: `${item.codigo} - ${item.nome}`,
	}));

	const preencherTributacaoMutation = useMutation({
		mutationFn: async () => {
			if (!empresa || !idcfopsaida) {
				throw new Error("CFOP de saída não selecionado");
			}
			return produtosService.tributacaoPorCfop(empresa.id, idcfopsaida);
		},
		onSuccess: (tributacao) => {
			const opcoes = { shouldDirty: true, shouldValidate: true };
			if (tributacao.idcfopsaida) {
				setValue("idcfopsaida", tributacao.idcfopsaida, opcoes);
			}
			setValue("idcfopsaidanfce", tributacao.idcfopsaidanfce ?? null, opcoes);
			setValue(
				"situacaotributaria",
				tributacao.situacaotributaria ?? null,
				opcoes,
			);
			setValue(
				"situacaotributariasn",
				tributacao.situacaotributariasn ?? null,
				opcoes,
			);
			setValue(
				"tributacaoespecial",
				tributacao.tributacaoespecial ?? null,
				opcoes,
			);
			setValue("tributacaosn", tributacao.tributacaosn ?? null, opcoes);
			toast.success("Tributação preenchida automaticamente");
		},
		onError: () => {
			toast.error("Não foi possível obter tributação para o CFOP selecionado");
		},
	});

	const opcoesCest = cests.map((cest) => ({
		value: cest.id,
		label: `${cest.codigo} - ${cest.descricao}`,
	}));

	const opcoesTaxa = taxas.map((taxa) => ({
		value: taxa.id,
		label: `${taxa.codigo} - ${taxa.descricao}`,
	}));

	return (
		<FieldGroup>
			{tributacaobloqueada && (
				<div className="flex flex-col gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-1">
						<p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
							Tributação gerenciada pela CTributária
						</p>
						<p className="text-xs text-muted-foreground">
							Os campos fiscais deste produto estão protegidos contra edição
							manual. Para alterá-los, solicite o desbloqueio ou aprove uma nova
							revisão na tela da CTributária.
						</p>
					</div>
					{podeDesbloquear && produtoId && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => setDesbloqueioAberto(true)}
						>
							Desbloquear tributação
						</Button>
					)}
				</div>
			)}

			{podeConsultarCtributaria && (
				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={consultandoProduto}
						onClick={() => void handleConsultarCtributaria()}
					>
						{consultandoProduto
							? "Consultando CTributária..."
							: "Consultar na CTributária"}
					</Button>
				</div>
			)}

			<fieldset
				disabled={tributacaobloqueada}
				className="min-w-0 disabled:opacity-75"
			>
				<Tabs defaultValue="classificacao" className="w-full">
				<TabsList className="mb-4 h-auto w-full flex-wrap justify-start gap-1">
					<TabsTrigger value="classificacao">Classificação</TabsTrigger>
					<TabsTrigger value="cfop">CFOP</TabsTrigger>
					<TabsTrigger value="icms">ICMS</TabsTrigger>
					<TabsTrigger value="icms-st">ICMS-ST</TabsTrigger>
					<TabsTrigger value="difal">DIFAL</TabsTrigger>
					<TabsTrigger value="fcp">FCP</TabsTrigger>
					<TabsTrigger value="ipi">IPI</TabsTrigger>
					<TabsTrigger value="pis-cofins">PIS / COFINS</TabsTrigger>
					<TabsTrigger value="iss">ISS</TabsTrigger>
					<TabsTrigger value="reforma">Reforma tributária</TabsTrigger>
				</TabsList>

				<TabsContent
					value="classificacao"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">Classificação fiscal</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Field data-invalid={!!errors.ncm}>
								<FieldLabel htmlFor="ncm">
									NCM{" "}
									<span className="font-normal text-muted-foreground">
										(opcional)
									</span>
								</FieldLabel>
								<Input
									id="ncm"
									placeholder="Ex.: 22021000"
									maxLength={10}
									aria-invalid={!!errors.ncm}
									{...register("ncm")}
								/>
								<p className="text-xs text-muted-foreground">
									Informe o código de 8 dígitos da tabela NCM vigente. A
									gravação confere o catálogo oficial.
								</p>
								<FieldError errors={errors.ncm ? [errors.ncm] : []} />
							</Field>

							<div className="md:col-span-2 flex items-start gap-3 rounded-lg border p-3">
								<Checkbox
									id="derivadopetroleo"
									checked={!!derivadoPetroleo}
									onCheckedChange={(checked) => {
										const marcado = checked === true;
										setValue("derivadopetroleo", marcado, {
											shouldDirty: true,
											shouldValidate: true,
										});
										if (!marcado) {
											setValue("codigoanp", "", { shouldDirty: true });
											setValue("descricaoanp", "", { shouldDirty: true });
											setValue("percentualbiodiesel", "", {
												shouldDirty: true,
											});
										}
									}}
								/>
								<div className="space-y-1">
									<FieldLabel htmlFor="derivadopetroleo">
										Derivado de petróleo
									</FieldLabel>
									<p className="text-xs text-muted-foreground">
										Marque para informar o código ANP. Sem ele, a nota com
										CFOP de combustível ou lubrificante é rejeitada.
									</p>
								</div>
							</div>

							{derivadoPetroleo && (
								<>
									<Field data-invalid={!!errors.codigoanp}>
										<FieldLabel htmlFor="codigoanp">Código ANP</FieldLabel>
										<Input
											id="codigoanp"
											placeholder="Ex.: 820101012"
											maxLength={9}
											inputMode="numeric"
											aria-invalid={!!errors.codigoanp}
											{...register("codigoanp")}
										/>
										<FieldError
											errors={errors.codigoanp ? [errors.codigoanp] : []}
										/>
									</Field>

									<Field data-invalid={!!errors.descricaoanp}>
										<FieldLabel htmlFor="descricaoanp">
											Descrição ANP{" "}
											<span className="font-normal text-muted-foreground">
												(opcional)
											</span>
										</FieldLabel>
										<Input
											id="descricaoanp"
											placeholder="Ex.: OLEO DIESEL B S10"
											maxLength={95}
											aria-invalid={!!errors.descricaoanp}
											{...register("descricaoanp")}
										/>
										<FieldError
											errors={
												errors.descricaoanp ? [errors.descricaoanp] : []
											}
										/>
									</Field>

									<Field data-invalid={!!errors.percentualbiodiesel}>
										<FieldLabel htmlFor="percentualbiodiesel">
											Biodiesel % (pBio){" "}
											<span className="font-normal text-muted-foreground">
												(opcional)
											</span>
										</FieldLabel>
										<Input
											id="percentualbiodiesel"
											placeholder="Ex.: 12"
											aria-invalid={!!errors.percentualbiodiesel}
											{...register("percentualbiodiesel")}
										/>
										<FieldError
											errors={
												errors.percentualbiodiesel
													? [errors.percentualbiodiesel]
													: []
											}
										/>
									</Field>
								</>
							)}

							<Controller
								name="origem"
								control={control}
								render={({ field }) => (
									<Field data-invalid={!!errors.origem}>
										<FieldLabel htmlFor="origem">
											Origem da mercadoria{" "}
											<span className="font-normal text-muted-foreground">
												(opcional — padrão 0 Nacional)
											</span>
										</FieldLabel>
										<Select
											value={field.value?.toString()}
											onValueChange={(value) => field.onChange(Number(value))}
										>
											<SelectTrigger className="w-full">
												<SelectValue placeholder="Selecione a origem" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="0">0 - Nacional</SelectItem>
												<SelectItem value="1">
													1 - Estrangeira (importação direta)
												</SelectItem>
												<SelectItem value="2">
													2 - Estrangeira (adquirida no mercado interno)
												</SelectItem>
												<SelectItem value="3">
													3 - Nacional (conteúdo importação {">"} 40%)
												</SelectItem>
												<SelectItem value="4">
													4 - Nacional (processos produtivos básicos)
												</SelectItem>
												<SelectItem value="5">
													5 - Nacional (conteúdo importação ≤ 40%)
												</SelectItem>
												<SelectItem value="6">
													6 - Estrangeira (importação direta, sem similar)
												</SelectItem>
												<SelectItem value="7">
													7 - Estrangeira (mercado interno, sem similar)
												</SelectItem>
												<SelectItem value="8">
													8 - Nacional (conteúdo importação {">"} 70%)
												</SelectItem>
											</SelectContent>
										</Select>
										<FieldError
											errors={errors.origem ? [errors.origem] : []}
										/>
									</Field>
								)}
							/>

							<Controller
								name="idcest"
								control={control}
								render={({ field }) => (
									<Field data-invalid={!!errors.idcest}>
										<FieldLabel htmlFor="idcest">
											CEST <span className="font-normal text-muted-foreground">(opcional)</span>
										</FieldLabel>
										<Combobox
											options={opcoesCest}
											value={field.value ?? ""}
											onChange={(valor) => field.onChange(valor || null)}
											allowEmpty
											emptyLabel="Sem CEST"
											placeholder={
												carregandoCests
													? "Carregando..."
													: erroCests
														? "Erro ao carregar CEST"
														: "Opcional — selecione se aplicável"
											}
											disabled={carregandoCests || erroCests}
											searchPlaceholder="Buscar CEST..."
											emptyMessage="Nenhum CEST encontrado"
										/>
										<FieldError
											errors={errors.idcest ? [errors.idcest] : []}
										/>
									</Field>
								)}
							/>

							<Controller
								name="idtaxauf"
								control={control}
								render={({ field }) => (
									<Field data-invalid={!!errors.idtaxauf}>
										<FieldLabel htmlFor="idtaxauf">Taxa (ECF/PDV)</FieldLabel>
										<Combobox
											options={opcoesTaxa}
											value={field.value ?? ""}
											onChange={(valor) => field.onChange(valor || null)}
											placeholder={
												carregandoTaxas ? "Carregando..." : "Selecione a taxa"
											}
											searchPlaceholder="Buscar taxa..."
											emptyMessage="Nenhuma taxa encontrada"
										/>
										<FieldError
											errors={errors.idtaxauf ? [errors.idtaxauf] : []}
										/>
									</Field>
								)}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="cfop"
					forceMount
					className="space-y-6 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">CFOP de entrada</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="idcfopentrada"
								control={control}
								render={({ field }) => (
									<CampoCfopProduto
										id="idcfopentrada"
										label="CFOP de entrada"
										value={field.value}
										tipomovimento="E"
										onChange={(valor, cfop) => {
											field.onChange(valor || null);
											const tipoproduto =
												cfop?.tipoproduto?.trim() ||
												sugerirTipoprodutoPorCodigoCfop(cfop?.codigo);
											setValue("tipoproduto", tipoproduto, {
												shouldValidate: true,
											});
										}}
										erro={errors.idcfopentrada?.message}
									/>
								)}
							/>

							<Field data-invalid={!!errors.tipoproduto}>
								<FieldLabel htmlFor="tipoproduto">Tipo de produto</FieldLabel>
								<Controller
									name="tipoproduto"
									control={control}
									render={({ field }) => (
										<Select
											value={field.value ?? "none"}
											onValueChange={(valor) =>
												field.onChange(valor === "none" ? null : valor)
											}
										>
											<SelectTrigger id="tipoproduto" className="w-full">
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
									)}
								/>
								<FieldError
									errors={errors.tipoproduto ? [errors.tipoproduto] : []}
								/>
							</Field>

							<Field data-invalid={!!errors.situacaotributariasnentrada}>
								<FieldLabel htmlFor="situacaotributariasnentrada">
									CST/CSOSN entrada
								</FieldLabel>
								<Input
									id="situacaotributariasnentrada"
									placeholder="Ex.: 102 ou 00"
									type="number"
									maxLength={3}
									{...register("situacaotributariasnentrada")}
								/>
								<FieldError
									errors={
										errors.situacaotributariasnentrada
											? [errors.situacaotributariasnentrada]
											: []
									}
								/>
							</Field>
						</div>
					</section>

					<section className="space-y-4">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<h3 className="text-base font-semibold">CFOP de emissão</h3>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={!idcfopsaida || preencherTributacaoMutation.isPending}
								onClick={() => preencherTributacaoMutation.mutate()}
							>
								{preencherTributacaoMutation.isPending
									? "Preenchendo..."
									: "Preencher tributação automaticamente"}
							</Button>
						</div>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="idcfopsaida"
								control={control}
								render={({ field }) => (
									<CampoCfopProduto
										id="idcfopsaida"
										label="CFOP NF (saída)"
										value={field.value}
										tipomovimento="S"
										onChange={(valor) => field.onChange(valor || null)}
										erro={errors.idcfopsaida?.message}
									/>
								)}
							/>
							<Controller
								name="idcfopsaidanfce"
								control={control}
								render={({ field }) => (
									<CampoCfopProduto
										id="idcfopsaidanfce"
										label="CFOP ECF (NFC-e)"
										value={field.value}
										tipomovimento="S"
										onChange={(valor) => field.onChange(valor || null)}
										erro={errors.idcfopsaidanfce?.message}
									/>
								)}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="icms"
					forceMount
					className="space-y-6 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">
							ICMS contribuinte (NFe)
						</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="situacaotributaria"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="situacaotributaria"
										label="CST"
										value={field.value}
										opcoes={OPCOES_CST_ICMS}
										onChange={field.onChange}
										erro={errors.situacaotributaria?.message}
									/>
								)}
							/>
							<Controller
								name="situacaotributariasn"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="situacaotributariasn"
										label="CSOSN"
										value={field.value}
										opcoes={OPCOES_CSOSN}
										onChange={field.onChange}
										erro={errors.situacaotributariasn?.message}
									/>
								)}
							/>
						</div>
					</section>

					<section className="space-y-4">
						<h3 className="text-base font-semibold">
							ICMS não contribuinte (CFe)
						</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="tributacaoespecial"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="tributacaoespecial"
										label="CST"
										value={field.value}
										opcoes={OPCOES_CST_ICMS}
										onChange={field.onChange}
										erro={errors.tributacaoespecial?.message}
									/>
								)}
							/>
							<Controller
								name="tributacaosn"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="tributacaosn"
										label="CSOSN"
										value={field.value}
										opcoes={OPCOES_CSOSN}
										onChange={field.onChange}
										erro={errors.tributacaosn?.message}
									/>
								)}
							/>
						</div>
					</section>

					<section className="space-y-4">
						<h3 className="text-base font-semibold">Alíquotas ICMS</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="aliquotaicmsinterna"
								label="ICMS interna"
								register={register}
								erro={errors.aliquotaicmsinterna}
							/>
							<CampoPercentual
								id="aliquotareducaoicmsnfcesat"
								label="Redução ICMS NFC-e/SAT"
								register={register}
								erro={errors.aliquotareducaoicmsnfcesat}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="icms-st"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">Substituição tributária</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="percentualmva"
								label="MVA (%)"
								register={register}
								erro={errors.percentualmva}
							/>
							<CampoPercentual
								id="ultimaaliquotaicmsst"
								label="Última alíquota ICMS ST"
								register={register}
								erro={errors.ultimaaliquotaicmsst}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="difal"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">DIFAL</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="aliquotaicmsdiferencialentrada"
								label="ICMS diferencial (entrada)"
								register={register}
								erro={errors.aliquotaicmsdiferencialentrada}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="fcp"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">Fundo de Combate à Pobreza</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="aliquotafcpnf"
								label="FCP NF"
								register={register}
								erro={errors.aliquotafcpnf}
							/>
							<CampoPercentual
								id="ultimaaliquotafcpst"
								label="Última alíquota FCP ST"
								register={register}
								erro={errors.ultimaaliquotafcpst}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="ipi"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">IPI</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Field data-invalid={!!errors.cstipientrada}>
								<FieldLabel htmlFor="cstipientrada">CST IPI entrada</FieldLabel>
								<Input
									id="cstipientrada"
									placeholder="Ex.: 50"
									maxLength={3}
									{...register("cstipientrada")}
								/>
								<FieldError
									errors={errors.cstipientrada ? [errors.cstipientrada] : []}
								/>
							</Field>

							<Field data-invalid={!!errors.cstipisaida}>
								<FieldLabel htmlFor="cstipisaida">CST IPI saída</FieldLabel>
								<Input
									id="cstipisaida"
									placeholder="Ex.: 50"
									maxLength={3}
									{...register("cstipisaida")}
								/>
								<FieldError
									errors={errors.cstipisaida ? [errors.cstipisaida] : []}
								/>
							</Field>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="pis-cofins"
					forceMount
					className="space-y-6 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">CST PIS / COFINS</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="cstpisentrada"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="cstpisentrada"
										label="CST PIS entrada"
										value={field.value}
										opcoes={OPCOES_CST_PIS_COFINS}
										onChange={field.onChange}
										erro={errors.cstpisentrada?.message}
									/>
								)}
							/>
							<Controller
								name="cstcofinsentrada"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="cstcofinsentrada"
										label="CST COFINS entrada"
										value={field.value}
										opcoes={OPCOES_CST_PIS_COFINS}
										onChange={field.onChange}
										erro={errors.cstcofinsentrada?.message}
									/>
								)}
							/>
							<Controller
								name="cstpis"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="cstpis"
										label="CST PIS saída"
										value={field.value}
										opcoes={OPCOES_CST_PIS_COFINS}
										onChange={field.onChange}
										erro={errors.cstpis?.message}
									/>
								)}
							/>
							<Controller
								name="cstcofins"
								control={control}
								render={({ field }) => (
									<CampoCstSelect
										id="cstcofins"
										label="CST COFINS saída"
										value={field.value}
										opcoes={OPCOES_CST_PIS_COFINS}
										onChange={field.onChange}
										erro={errors.cstcofins?.message}
									/>
								)}
							/>
						</div>
					</section>

					<section className="space-y-4">
						<h3 className="text-base font-semibold">Alíquotas PIS / COFINS</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="aliquotapis"
								label="PIS saída"
								register={register}
								erro={errors.aliquotapis}
							/>
							<CampoPercentual
								id="aliquotapisentrada"
								label="PIS entrada"
								register={register}
								erro={errors.aliquotapisentrada}
							/>
							<CampoPercentual
								id="aliquotacofins"
								label="COFINS saída"
								register={register}
								erro={errors.aliquotacofins}
							/>
							<CampoPercentual
								id="aliquotaconfinsentrada"
								label="COFINS entrada"
								register={register}
								erro={errors.aliquotaconfinsentrada}
							/>
							<CampoPercentual
								id="aliquotapisconfinssaidapreco"
								label="PIS/COFINS saída (preço)"
								register={register}
								erro={errors.aliquotapisconfinssaidapreco}
							/>
							<CampoPercentual
								id="aliquotapisconfinsentradapreco"
								label="PIS/COFINS entrada (preço)"
								register={register}
								erro={errors.aliquotapisconfinsentradapreco}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="iss"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<h3 className="text-base font-semibold">ISS</h3>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<CampoPercentual
								id="aliquotaiss"
								label="ISS"
								register={register}
								erro={errors.aliquotaiss}
							/>
						</div>
					</section>
				</TabsContent>

				<TabsContent
					value="reforma"
					forceMount
					className="space-y-4 data-[state=inactive]:hidden"
				>
					<section className="space-y-4">
						<div className="space-y-1">
							<h3 className="text-base font-semibold">IBS / CBS</h3>
							<p className="text-sm text-muted-foreground">
								Reforma tributária (LC 214/2025). CST e classificação do grupo
								IBSCBS da NF-e.
							</p>
						</div>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<Controller
								name="cstibs"
								control={control}
								render={({ field }) => (
									<Field data-invalid={!!errors.cstibs}>
										<FieldLabel htmlFor="cstibs">CST IBS/CBS</FieldLabel>
										<Combobox
											options={opcoesCstIbs}
											value={field.value ?? ""}
											onChange={(valor) => {
												const novo = valor || null;
												field.onChange(novo);
												setValue("classtributariaibs", null, {
													shouldDirty: true,
													shouldValidate: true,
												});
												setValue("aliquotaiibs", null, {
													shouldDirty: true,
													shouldValidate: true,
												});
												aplicarCamposReforma(camposReformaVazios());
											}}
											allowEmpty
											emptyLabel="Nenhum"
											placeholder={
												carregandoCstIbs
													? "Carregando..."
													: "Selecione o CST IBS/CBS"
											}
											disabled={carregandoCstIbs}
											searchPlaceholder="Buscar CST..."
											emptyMessage="Nenhum CST encontrado"
										/>
										<FieldError
											errors={errors.cstibs ? [errors.cstibs] : []}
										/>
									</Field>
								)}
							/>
							<Controller
								name="classtributariaibs"
								control={control}
								render={({ field }) => (
									<Field data-invalid={!!errors.classtributariaibs}>
										<FieldLabel htmlFor="classtributariaibs">
											Classificação tributária
										</FieldLabel>
										<Combobox
											options={opcoesClassificacaoIbs}
											value={field.value ?? ""}
											onChange={(valor) => {
												const codigo = valor || null;
												field.onChange(codigo);
												const classificacao = classificacoesIbs.find(
													(item) => item.codigo === codigo,
												);
												if (!classificacao) {
													setValue("aliquotaiibs", null, {
														shouldDirty: true,
														shouldValidate: true,
													});
													aplicarCamposReforma(camposReformaVazios());
													return;
												}
												aplicarCamposReforma(
													preencherReformaDaClassificacao(classificacao),
												);
											}}
											allowEmpty
											emptyLabel="Nenhuma"
											placeholder={
												!cstIbsWatch
													? "Selecione o CST primeiro"
													: carregandoClassIbs
														? "Carregando..."
														: "Selecione a classificação"
											}
											disabled={!cstIbsWatch || carregandoClassIbs}
											searchPlaceholder="Buscar classificação..."
											emptyMessage="Nenhuma classificação para este CST"
										/>
										<FieldError
											errors={
												errors.classtributariaibs
													? [errors.classtributariaibs]
													: []
											}
										/>
									</Field>
								)}
							/>
							<CampoPercentual
								id="aliquotacbs"
								label="Alíquota CBS (%)"
								register={register}
								erro={errors.aliquotacbs}
							/>
							<CampoPercentual
								id="percentualreducaocbs"
								label="% redução alíquota CBS"
								register={register}
								erro={errors.percentualreducaocbs}
							/>
							<CampoPercentual
								id="aliquotibsuf"
								label="Alíquota IBS UF (%)"
								register={register}
								erro={errors.aliquotibsuf}
							/>
							<CampoPercentual
								id="aliquotibsmun"
								label="Alíquota IBS Municipal (%)"
								register={register}
								erro={errors.aliquotibsmun}
							/>
							<CampoPercentual
								id="percentualreducaoibs"
								label="% redução alíquota IBS"
								register={register}
								erro={errors.percentualreducaoibs}
							/>
							<CampoPercentual
								id="percentualdiferimentocbs"
								label="% diferimento CBS"
								register={register}
								erro={errors.percentualdiferimentocbs}
							/>
							<CampoPercentual
								id="percentualdiferimentoibs"
								label="% diferimento IBS"
								register={register}
								erro={errors.percentualdiferimentoibs}
							/>
							<CampoPercentual
								id="percentualcreditopresumidocbs"
								label="% crédito presumido CBS"
								register={register}
								erro={errors.percentualcreditopresumidocbs}
							/>
							<CampoPercentual
								id="percentualcreditopresumidoibs"
								label="% crédito presumido IBS"
								register={register}
								erro={errors.percentualcreditopresumidoibs}
							/>
						</div>
						<ConsultaPrecoRtc
							idproduto={produtoId}
							precoSugerido={parseNumeroComposicao(watch("preco"))}
							resetKey={produtoId ?? "novo-produto"}
							campoId="preco-mercadoria-rtc-cadastro"
							mensagemSemProduto="Salve o produto para consultar o IBS/CBS com a mesma simulação da composição de preço."
							onAceitar={async (precoMercadoria) => {
								setValue("preco", precoMercadoria, {
									shouldDirty: true,
									shouldValidate: true,
								});
							}}
						/>
					</section>
				</TabsContent>
			</Tabs>
			</fieldset>

			<Dialog open={desbloqueioAberto} onOpenChange={setDesbloqueioAberto}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Desbloquear tributação do produto</DialogTitle>
						<DialogDescription>
							Informe o motivo obrigatório para liberar a edição manual da
							tributação deste produto.
						</DialogDescription>
					</DialogHeader>
					<form onSubmit={handleDesbloquear} className="space-y-4">
						<div className="space-y-1">
							<Label htmlFor="motivo-desbloqueio">Motivo</Label>
							<Textarea
								id="motivo-desbloqueio"
								rows={3}
								placeholder="Ex.: Ajuste emergencial orientado pela contabilidade..."
								{...formDesbloqueio.register("motivo")}
							/>
							{formDesbloqueio.formState.errors.motivo && (
								<p className="text-xs text-destructive">
									{formDesbloqueio.formState.errors.motivo.message}
								</p>
							)}
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => setDesbloqueioAberto(false)}
							>
								Cancelar
							</Button>
							<Button type="submit" disabled={desbloqueandoProduto}>
								{desbloqueandoProduto
									? "Desbloqueando..."
									: "Confirmar desbloqueio"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog open={consultaAberta} onOpenChange={setConsultaAberta}>
				<DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Consulta na CTributária</DialogTitle>
						<DialogDescription>
							Comparativo entre o cadastro atual do produto e o retorno da API
							CTributária (sem alterar o cadastro).
						</DialogDescription>
					</DialogHeader>
					{consultandoProduto ? (
						<p className="py-6 text-center text-sm text-muted-foreground">
							Consultando CTributária...
						</p>
					) : resultadoConsulta ? (
						<TabelaComparativoDetalhado
							snapshotAtual={resultadoConsulta.snapshotAtual}
							snapshotCtributaria={resultadoConsulta.snapshotCtributaria}
							camposDivergentes={resultadoConsulta.camposDivergentes}
							alertas={resultadoConsulta.alertas}
							leiFederal={resultadoConsulta.leiFederal}
							leiEstadual={resultadoConsulta.leiEstadual}
						/>
					) : null}
				</DialogContent>
			</Dialog>
		</FieldGroup>
	);
}
