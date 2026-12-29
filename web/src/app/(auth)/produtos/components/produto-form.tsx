"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { usePrecoVendaObrigatorio } from "@/hooks/use-configuracao-nota-entrada";
import { useEmpresa } from "@/hooks/use-empresa";
import { useFecharAbaFormulario } from "@/hooks/use-fechar-aba-formulario";
import { useProximoCodigo } from "@/hooks/use-proximo-codigo";
import { useRascunhoAbaForm } from "@/hooks/use-rascunho-aba-form";
import {
	criarProdutoFormSchema,
	type ProdutoFormData,
} from "@/schemas/produtos.schema";
import { entidadesService } from "@/services/entidades.service";
import { gruposGourmetService } from "@/services/grupos-gourmet.service";
import { hierarquiasService } from "@/services/hierarquias.service";
import { localEstoqueService } from "@/services/local-estoque.service";
import {
	type CriarProdutoData,
	produtosService,
} from "@/services/produtos.service";
import {
	isUnidadeMedidaGlobal,
	unidadeMedidaService,
} from "@/services/unidade-medida.service";
import { ProdutoAbaBalanca } from "./produto-aba-balanca";
import { ProdutoAbaGourmet } from "./produto-aba-gourmet";
import { ProdutoAbaImagens } from "./produto-aba-imagens";
import { ProdutoAbaImpostos } from "./produto-aba-impostos";
import { ProdutoAbaVariacoes } from "./produto-aba-variacoes";
import { formatarValorTotalIbsCbs } from "../valor-total-ibs-cbs-exibicao";

type ProdutoFormProps = {
	modo?: "criar" | "editar";
	produtoId?: string;
	valoresIniciais?: Partial<ProdutoFormData>;
	/** Chave do rascunho da aba; útil ao clonar para não misturar com rascunho de novo produto. */
	chaveRascunho?: string;
	idprodutopai?: string | null;
	nomeProdutoPai?: string | null;
	tributacaobloqueada?: boolean;
	valorTotalIbsCbs?: string | null;
};

function textoOuNulo(valor: string | null | undefined): string | null {
	const texto = valor?.trim();
	return texto ? texto : null;
}

function buildProdutoPayload(
	data: ProdutoFormData,
): Omit<CriarProdutoData, "idempresa"> {
	const payload: Omit<CriarProdutoData, "idempresa"> = {
		codigo: data.codigo,
		nome: data.nome.trim(),
		idunidademedida: data.idunidademedida,
		idgrupo: data.idgrupo,
		idlocalestoque:
			data.idlocalestoque && data.idlocalestoque !== "none"
				? data.idlocalestoque
				: null,
		idgrupogourmet:
			data.idgrupogourmet && data.idgrupogourmet !== "none"
				? data.idgrupogourmet
				: null,
		espizza: data.espizza ? 1 : 0,
		exibircardapiodelivery: data.exibircardapiodelivery ? 1 : 0,
		exportaBalanca: data.exportaBalanca ? 1 : 0,
		controlalote: data.controlalote ? 1 : 0,
		controlavalidade: data.controlavalidade ? 1 : 0,
		diasValidade: data.diasValidade ?? 0,
		preco: data.preco?.trim() ? data.preco : "",
		tipo: data.tipo,
		ippt: data.ippt,
		origem: data.origem ?? 0,
		ncm: textoOuNulo(data.ncm),
		derivadopetroleo: data.derivadopetroleo ? 1 : 0,
		codigoanp: data.derivadopetroleo
			? textoOuNulo(data.codigoanp)?.replace(/\D/g, "") || null
			: null,
		descricaoanp: data.derivadopetroleo ? textoOuNulo(data.descricaoanp) : null,
		percentualbiodiesel: data.derivadopetroleo
			? textoOuNulo(data.percentualbiodiesel)
			: null,
	};

	if (data.ean != null && !Number.isNaN(data.ean)) {
		payload.ean = data.ean;
	}

	const referencia = data.referencia?.trim();
	if (referencia) {
		payload.referencia = referencia;
	}

	if (data.fornecedor) {
		payload.fornecedor = data.fornecedor;
	}

	if (data.iat) {
		payload.iat = data.iat;
	}

	const observacoes = data.observacoes?.trim();
	if (observacoes) {
		payload.observacoes = observacoes;
	}

	payload.enviamobile = data.enviamobile ? 1 : 0;
	payload.quantidadepadrao = data.quantidadepadrao ?? 0;

	payload.custoaquisicao = data.custoaquisicao?.trim() || null;

	if (data.quantidademinima != null) {
		payload.quantidademinima = data.quantidademinima;
	}
	if (data.quantidademaxima != null && data.quantidademaxima > 0) {
		payload.quantidademaxima = data.quantidademaxima;
	}

	payload.idcfopentrada = data.idcfopentrada || null;
	payload.idcfopsaida = data.idcfopsaida || null;
	payload.idcfopsaidanfce = data.idcfopsaidanfce || null;
	payload.tipoproduto = data.tipoproduto || null;
	payload.idcest = data.idcest || null;
	payload.idtaxauf = data.idtaxauf || null;
	payload.situacaotributariasnentrada = textoOuNulo(
		data.situacaotributariasnentrada,
	);
	payload.situacaotributaria = textoOuNulo(data.situacaotributaria);
	payload.situacaotributariasn = textoOuNulo(data.situacaotributariasn);
	payload.tributacaoespecial = textoOuNulo(data.tributacaoespecial);
	payload.tributacaosn = textoOuNulo(data.tributacaosn);
	payload.cstpisentrada = textoOuNulo(data.cstpisentrada);
	payload.cstcofinsentrada = textoOuNulo(data.cstcofinsentrada);
	payload.cstpis = textoOuNulo(data.cstpis);
	payload.cstcofins = textoOuNulo(data.cstcofins);
	payload.cstipientrada = textoOuNulo(data.cstipientrada);
	payload.cstipisaida = textoOuNulo(data.cstipisaida);
	payload.cstibs = textoOuNulo(data.cstibs);
	payload.classtributariaibs = textoOuNulo(data.classtributariaibs);
	payload.percentualmva = textoOuNulo(data.percentualmva);
	payload.aliquotaicmsinterna = textoOuNulo(data.aliquotaicmsinterna);
	payload.aliquotaicmsdiferencialentrada = textoOuNulo(
		data.aliquotaicmsdiferencialentrada,
	);
	payload.aliquotareducaoicmsnfcesat = textoOuNulo(
		data.aliquotareducaoicmsnfcesat,
	);
	payload.aliquotafcpnf = textoOuNulo(data.aliquotafcpnf);
	payload.ultimaaliquotaicmsst = textoOuNulo(data.ultimaaliquotaicmsst);
	payload.ultimaaliquotafcpst = textoOuNulo(data.ultimaaliquotafcpst);
	payload.aliquotapis = textoOuNulo(data.aliquotapis);
	payload.aliquotapisentrada = textoOuNulo(data.aliquotapisentrada);
	payload.aliquotacofins = textoOuNulo(data.aliquotacofins);
	payload.aliquotaconfinsentrada = textoOuNulo(data.aliquotaconfinsentrada);
	payload.aliquotapisconfinssaidapreco = textoOuNulo(
		data.aliquotapisconfinssaidapreco,
	);
	payload.aliquotapisconfinsentradapreco = textoOuNulo(
		data.aliquotapisconfinsentradapreco,
	);
	payload.aliquotaiibs = textoOuNulo(data.aliquotaiibs);
	payload.aliquotacbs = textoOuNulo(data.aliquotacbs);
	payload.aliquotacbsnominal = textoOuNulo(data.aliquotacbs);
	payload.aliquotibsuf = textoOuNulo(data.aliquotibsuf);
	payload.aliquotibsmun = textoOuNulo(data.aliquotibsmun);
	payload.percentualreducaoibs = textoOuNulo(data.percentualreducaoibs);
	payload.percentualreducaocbs = textoOuNulo(data.percentualreducaocbs);
	payload.percentualdiferimentoibs = textoOuNulo(data.percentualdiferimentoibs);
	payload.percentualdiferimentocbs = textoOuNulo(data.percentualdiferimentocbs);
	payload.percentualcreditopresumidoibs = textoOuNulo(
		data.percentualcreditopresumidoibs,
	);
	payload.percentualcreditopresumidocbs = textoOuNulo(
		data.percentualcreditopresumidocbs,
	);
	payload.aliquotaiss = textoOuNulo(data.aliquotaiss);

	return payload;
}

export function ProdutoForm(props: ProdutoFormProps) {
	const { fecharAposSalvar, fecharAposCancelar } = useFecharAbaFormulario();
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const precoObrigatorio = usePrecoVendaObrigatorio(empresa?.id);

	const modo = props.modo ?? "criar";
	const isEdicao = modo === "editar";
	const ehVariacao = Boolean(props.idprodutopai);
	const [idCriado, setIdCriado] = useState<string>();
	const [arquivosImagem, setArquivosImagem] = useState<File[]>([]);
	const [bancoSelecionadoId, setBancoSelecionadoId] = useState<string | null>(
		null,
	);
	const [ignorarBanco, setIgnorarBanco] = useState(false);
	const { data: produtoPai } = useQuery({
		queryKey: ["produto", props.idprodutopai, "pai-variacao"],
		queryFn: () => produtosService.buscar(props.idprodutopai ?? ""),
		enabled: ehVariacao && !props.nomeProdutoPai,
	});
	const nomeProdutoPai = props.nomeProdutoPai ?? produtoPai?.nome;

	const form = useForm<ProdutoFormData>({
		resolver: ((values, context, options) =>
			zodResolver(criarProdutoFormSchema(precoObrigatorio))(
				values,
				context,
				options,
			)) as Resolver<ProdutoFormData>,
		shouldUnregister: false,
		defaultValues: {
			codigo: undefined,
			ean: null,
			referencia: null,
			nome: "",
			idunidademedida: "",
			fornecedor: null,
			idgrupo: "",
			idlocalestoque: null,
			idgrupogourmet: "none",
			espizza: false,
			exibircardapiodelivery: false,
			exportaBalanca: false,
			controlalote: false,
			controlavalidade: false,
			diasValidade: 0,
			preco: "",
			custoaquisicao: "",
			tipo: "P",
			iat: null,
			ippt: "P",
			origem: 0,
			ncm: "",
			derivadopetroleo: false,
			codigoanp: "",
			descricaoanp: "",
			percentualbiodiesel: "",
			tipoproduto: null,
			idcfopentrada: null,
			idcfopsaida: null,
			idcfopsaidanfce: null,
			idcest: null,
			idtaxauf: null,
			situacaotributariasnentrada: null,
			situacaotributaria: null,
			situacaotributariasn: null,
			tributacaoespecial: null,
			tributacaosn: null,
			cstpisentrada: null,
			cstcofinsentrada: null,
			cstpis: null,
			cstcofins: null,
			cstipientrada: null,
			cstipisaida: null,
			cstibs: null,
			classtributariaibs: null,
			percentualmva: null,
			aliquotaicmsinterna: null,
			aliquotaicmsdiferencialentrada: null,
			aliquotareducaoicmsnfcesat: null,
			aliquotafcpnf: null,
			ultimaaliquotaicmsst: null,
			ultimaaliquotafcpst: null,
			aliquotapis: null,
			aliquotapisentrada: null,
			aliquotacofins: null,
			aliquotaconfinsentrada: null,
			aliquotapisconfinssaidapreco: null,
			aliquotapisconfinsentradapreco: null,
			aliquotaiss: null,
			aliquotaiibs: null,
			aliquotacbs: null,
			aliquotibsuf: null,
			aliquotibsmun: null,
			percentualreducaoibs: null,
			percentualreducaocbs: null,
			percentualdiferimentoibs: null,
			percentualdiferimentocbs: null,
			percentualcreditopresumidoibs: null,
			percentualcreditopresumidocbs: null,
			observacoes: null,
			enviamobile: false,
			quantidadepadrao: 0,
			quantidademinima: null,
			quantidademaxima: null,
			...(props.valoresIniciais ?? {}),
		},
	});

	const {
		register,
		handleSubmit,
		setValue,
		watch,
		getValues,
		control,
		formState: { errors },
	} = form;

	const { limparRascunho } = useRascunhoAbaForm(form, {
		chave: props.chaveRascunho,
	});

	const idunidademedida = watch("idunidademedida");
	const fornecedor = watch("fornecedor");
	const idgrupo = watch("idgrupo");
	const idlocalestoque = watch("idlocalestoque");
	const tipo = watch("tipo");
	const tipoproduto = watch("tipoproduto");
	const iat = watch("iat");
	const ippt = watch("ippt");
	const preco = watch("preco");
	const custoaquisicao = watch("custoaquisicao");
	const controlalote = watch("controlalote");
	const controlavalidade = watch("controlavalidade");
	const codigo = watch("codigo");

	useProximoCodigo({
		idempresa: empresa?.id,
		enabled: !isEdicao,
		fetchFn: produtosService.buscarProximoCodigo,
		setValue,
		valorCodigoAtual: codigo,
	});

	useEffect(() => {
		if (tipo === "S" && !tipoproduto) {
			setValue("tipoproduto", "09", { shouldValidate: true });
		}
	}, [tipo, tipoproduto, setValue]);

	const { data: unidadesData } = useQuery({
		queryKey: ["unidades-medida", empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return await unidadeMedidaService.listar({
				idempresa: empresa.id,
				limit: 100,
			});
		},
		enabled: !!empresa,
	});

	const { data: gruposData } = useQuery({
		queryKey: ["hierarquias", empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return await hierarquiasService.listar({
				idempresa: empresa.id,
				limit: 100,
			});
		},
		enabled: !!empresa,
	});

	const { data: locaisEstoqueData } = useQuery({
		queryKey: ["locais-estoque", empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return await localEstoqueService.listar({
				idempresa: empresa.id,
				limit: 100,
			});
		},
		enabled: !!empresa,
	});

	useEffect(() => {
		if (!isEdicao && !idlocalestoque && locaisEstoqueData?.data?.length) {
			const padrao =
				locaisEstoqueData.data.find((l) => l.padrao === 1 && l.inativo !== 1) ??
				locaisEstoqueData.data.find((l) => l.inativo !== 1);
			if (padrao) {
				setValue("idlocalestoque", padrao.id);
			}
		}
	}, [isEdicao, idlocalestoque, locaisEstoqueData, setValue]);

	const idgrupogourmetInicial = props.valoresIniciais?.idgrupogourmet ?? null;

	const { data: gruposGourmet = [] } = useQuery({
		queryKey: ["grupos-gourmet", empresa?.id, "todos", idgrupogourmetInicial],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			const registros = await gruposGourmetService.listarTodos({
				idempresa: empresa.id,
			});
			if (
				idgrupogourmetInicial &&
				idgrupogourmetInicial !== "none" &&
				!registros.some((grupo) => grupo.id === idgrupogourmetInicial)
			) {
				try {
					const grupo = await gruposGourmetService.buscar(
						idgrupogourmetInicial,
					);
					if (grupo.idempresa === empresa.id) {
						return [...registros, grupo];
					}
				} catch {
					// grupo removido ou inacessível
				}
			}
			return registros;
		},
		enabled: !!empresa,
	});

	const { data: fornecedoresData } = useQuery({
		queryKey: ["entidades-fornecedores", empresa?.id],
		queryFn: async () => {
			if (!empresa) throw new Error("Empresa não selecionada");
			return await entidadesService.listar({
				idempresa: empresa.id,
				limit: 100,
			});
		},
		enabled: !!empresa,
	});

	const { mutate: criarProduto, isPending: isPendingCriar } = useMutation({
		mutationFn: async ({
			dados,
			imagens,
		}: {
			dados: CriarProdutoData;
			imagens: File[];
		}) => {
			const produto = idCriado
				? await produtosService.atualizar(idCriado, dados, dados.idempresa)
				: await produtosService.criar(dados);
			if (imagens.length > 0) {
				try {
					for (const imagem of imagens) {
						await produtosService.adicionarImagem(produto.id, imagem);
						setArquivosImagem((atuais) =>
							atuais.filter((arquivo) => arquivo !== imagem),
						);
					}
					return await produtosService.buscar(produto.id);
				} catch (erro) {
					const falha = new Error(
						`Produto cadastrado, mas nem todas as imagens foram enviadas: ${
							erro instanceof Error ? erro.message : "erro desconhecido"
						}`,
					) as Error & { produtoId: string };
					falha.produtoId = produto.id;
					throw falha;
				}
			}
			return produto;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["produtos"] });
			queryClient.invalidateQueries({ queryKey: ["saldos-estoque"] });
			limparRascunho();
			toast.success(
				ehVariacao
					? "Variação cadastrada com sucesso!"
					: "Produto cadastrado com sucesso!",
			);
			fecharAposSalvar("/produtos");
		},
		onError: (error: Error) => {
			toast.error(error.message || "Erro ao cadastrar produto");
			const produtoId = (error as Error & { produtoId?: string }).produtoId;
			if (produtoId) {
				setIdCriado(produtoId);
				void queryClient.invalidateQueries({ queryKey: ["produtos"] });
			}
		},
	});

	const { mutate: atualizarProduto, isPending: isPendingAtualizar } =
		useMutation({
			mutationFn: async ({
				idempresa,
				dados,
			}: {
				idempresa: string;
				dados: Parameters<typeof produtosService.atualizar>[1];
			}) => {
				if (!isEdicao || !props.produtoId) {
					throw new Error("ID do produto é obrigatório para editar");
				}
				return await produtosService.atualizar(
					props.produtoId,
					dados,
					idempresa,
				);
			},
			onSuccess: (produto) => {
				queryClient.invalidateQueries({ queryKey: ["produtos"] });
				queryClient.invalidateQueries({ queryKey: ["saldos-estoque"] });
				if (props.produtoId) {
					queryClient.setQueryData(["produto", props.produtoId], produto);
				}
				limparRascunho();
				toast.success(
					ehVariacao
						? "Variação atualizada com sucesso!"
						: "Produto atualizado com sucesso!",
				);
				fecharAposSalvar("/produtos");
			},
			onError: (error: Error) => {
				toast.error(error.message || "Erro ao atualizar produto");
			},
		});

	const onSubmit = () => {
		if (!empresa) {
			toast.error("Empresa não selecionada");
			return;
		}

		const payloadBase = buildProdutoPayload(getValues());

		if (!isEdicao) {
			const semFotoPendente = arquivosImagem.length === 0;
			criarProduto({
				dados: {
					idempresa: empresa.id,
					...payloadBase,
					...(ehVariacao && props.idprodutopai
						? { idprodutopai: props.idprodutopai }
						: {}),
					...(semFotoPendente && ignorarBanco ? { idbancoimagem: null } : {}),
					...(semFotoPendente && !ignorarBanco && bancoSelecionadoId
						? { idbancoimagem: bancoSelecionadoId }
						: {}),
				},
				imagens: arquivosImagem,
			});
			return;
		}

		atualizarProduto({
			idempresa: empresa.id,
			dados: payloadBase,
		});
	};

	const unidadesGlobais =
		unidadesData?.data.filter((unidade) => isUnidadeMedidaGlobal(unidade)) ??
		[];
	const unidadesEmpresa =
		unidadesData?.data.filter((unidade) => !isUnidadeMedidaGlobal(unidade)) ??
		[];

	const isPending = isPendingCriar || isPendingAtualizar;

	if (!empresa) {
		return (
			<div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
				Selecione uma empresa no menu superior para cadastrar produtos.
			</div>
		);
	}

	return (
		<form
			onSubmit={handleSubmit(onSubmit, (errosValidacao) => {
				const primeira = Object.values(errosValidacao)[0];
				const mensagem =
					primeira && "message" in primeira && primeira.message
						? String(primeira.message)
						: "Verifique os campos do formulário";
				toast.error(mensagem);
			})}
		>
			<Tabs defaultValue="geral" className="w-full">
				{ehVariacao ? (
					<p className="mb-4 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
						A tributação desta variação segue o produto pai
						{nomeProdutoPai ? ` ${nomeProdutoPai}` : ""} e não é editada aqui.
						{props.idprodutopai ? (
							<>
								{" "}
								<Link
									className="font-medium text-primary underline-offset-4 hover:underline"
									href={`/produtos/${props.idprodutopai}/editar`}
								>
									Abrir produto pai
								</Link>
							</>
						) : null}
					</p>
				) : null}
				<TabsList
					className={
						ehVariacao
							? "mb-6 grid w-full grid-cols-2 md:grid-cols-4"
							: "mb-6 grid w-full grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
					}
				>
					<TabsTrigger value="geral">Geral</TabsTrigger>
					<TabsTrigger value="imagens">Imagens</TabsTrigger>
					<TabsTrigger value="gourmet">Gourmet</TabsTrigger>
					<TabsTrigger value="balanca">Balança</TabsTrigger>
					{ehVariacao ? null : (
						<TabsTrigger value="impostos">Impostos</TabsTrigger>
					)}
					{ehVariacao ? null : (
						<TabsTrigger value="variacoes">Variações</TabsTrigger>
					)}
				</TabsList>

				<TabsContent
					value="geral"
					forceMount
					className="data-[state=inactive]:hidden"
				>
					<FieldGroup>
						<div className="space-y-4">
							<h2 className="text-lg font-semibold">Dados do Produto</h2>
							<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Field data-invalid={!!errors.codigo}>
									<FieldLabel htmlFor="codigo">Código *</FieldLabel>
									<Input
										id="codigo"
										type="number"
										min={1}
										placeholder="Código do produto"
										aria-invalid={!!errors.codigo}
										{...register("codigo", {
											valueAsNumber: true,
											validate: (value) =>
												!Number.isNaN(value) || "Código é obrigatório",
										})}
									/>
									<p className="text-sm text-muted-foreground">
										Preenchido automaticamente; pode ser alterado.
									</p>
									<FieldError errors={errors.codigo ? [errors.codigo] : []} />
								</Field>

								<Field data-invalid={!!errors.ean}>
									<FieldLabel htmlFor="ean">Código de Barras</FieldLabel>
									<Input
										id="ean"
										type="number"
										placeholder="Código de barras (EAN)"
										aria-invalid={!!errors.ean}
										{...register("ean", {
											setValueAs: (value) =>
												value === "" || value === null || value === undefined
													? null
													: Number(value),
										})}
									/>
									<FieldError errors={errors.ean ? [errors.ean] : []} />
								</Field>

								<Field data-invalid={!!errors.referencia}>
									<FieldLabel htmlFor="referencia">Referência</FieldLabel>
									<Input
										id="referencia"
										placeholder="Referência do produto"
										aria-invalid={!!errors.referencia}
										{...register("referencia")}
									/>
									<FieldError
										errors={errors.referencia ? [errors.referencia] : []}
									/>
								</Field>

								<Field data-invalid={!!errors.nome}>
									<FieldLabel htmlFor="nome">Nome *</FieldLabel>
									<Input
										id="nome"
										placeholder="Nome do produto"
										aria-invalid={!!errors.nome}
										{...register("nome")}
									/>
									<FieldError errors={errors.nome ? [errors.nome] : []} />
								</Field>

								<Field data-invalid={!!errors.idunidademedida}>
									<FieldLabel htmlFor="idunidademedida">Unidade *</FieldLabel>
									<Select
										value={idunidademedida || undefined}
										onValueChange={(value) =>
											setValue("idunidademedida", value)
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione a unidade" />
										</SelectTrigger>
										<SelectContent>
											{unidadesGlobais.length > 0 && (
												<SelectGroup>
													<SelectLabel>Padrão do sistema</SelectLabel>
													{unidadesGlobais.map((unidade) => (
														<SelectItem key={unidade.id} value={unidade.id}>
															{unidade.nome || unidade.codigo || unidade.id}
														</SelectItem>
													))}
												</SelectGroup>
											)}
											{unidadesEmpresa.length > 0 && (
												<SelectGroup>
													<SelectLabel>Da empresa</SelectLabel>
													{unidadesEmpresa.map((unidade) => (
														<SelectItem key={unidade.id} value={unidade.id}>
															{unidade.nome || unidade.codigo || unidade.id}
														</SelectItem>
													))}
												</SelectGroup>
											)}
										</SelectContent>
									</Select>
									<FieldError
										errors={
											errors.idunidademedida ? [errors.idunidademedida] : []
										}
									/>
								</Field>

								<Field data-invalid={!!errors.fornecedor}>
									<FieldLabel htmlFor="fornecedor">Fornecedor</FieldLabel>
									<Select
										value={fornecedor || "none"}
										onValueChange={(value) =>
											setValue("fornecedor", value === "none" ? null : value)
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione o fornecedor" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">Nenhum</SelectItem>
											{fornecedoresData?.data.map((entidade) => (
												<SelectItem key={entidade.id} value={entidade.id}>
													{entidade.nome}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<FieldError
										errors={errors.fornecedor ? [errors.fornecedor] : []}
									/>
								</Field>

								<Field data-invalid={!!errors.idgrupo}>
									<FieldLabel htmlFor="idgrupo">Grupo *</FieldLabel>
									<Select
										value={idgrupo || undefined}
										onValueChange={(value) => setValue("idgrupo", value)}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione o grupo" />
										</SelectTrigger>
										<SelectContent>
											{gruposData?.data.map((grupo) => (
												<SelectItem key={grupo.id} value={grupo.id}>
													{grupo.nome || grupo.codigo || grupo.id}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<FieldError errors={errors.idgrupo ? [errors.idgrupo] : []} />
								</Field>

								{tipo !== "S" && (
									<Field data-invalid={!!errors.idlocalestoque}>
										<FieldLabel htmlFor="idlocalestoque">
											Local de estoque
										</FieldLabel>
										<Select
											value={idlocalestoque || "none"}
											onValueChange={(value) =>
												setValue(
													"idlocalestoque",
													value === "none" ? null : value,
												)
											}
										>
											<SelectTrigger className="w-full">
												<SelectValue placeholder="Selecione o local de estoque" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="none">Padrão da empresa</SelectItem>
												{locaisEstoqueData?.data
													.filter(
														(local) =>
															local.inativo !== 1 ||
															local.id === idlocalestoque,
													)
													.map((local) => (
														<SelectItem key={local.id} value={local.id}>
															{local.codigo
																? `${local.codigo} - ${local.descricao ?? ""}`
																: (local.descricao ?? local.id)}
															{local.padrao === 1 ? " (Padrão)" : ""}
														</SelectItem>
													))}
											</SelectContent>
										</Select>
										<FieldError
											errors={
												errors.idlocalestoque ? [errors.idlocalestoque] : []
											}
										/>
									</Field>
								)}

								<Field data-invalid={!!errors.preco}>
									<FieldLabel htmlFor="preco">
										Preço de venda{precoObrigatorio ? " *" : ""}
									</FieldLabel>
									<MoneyInput
										id="preco"
										value={preco}
										onChange={(value) =>
											setValue("preco", value, { shouldValidate: true })
										}
										aria-invalid={!!errors.preco}
									/>
									<FieldError errors={errors.preco ? [errors.preco] : []} />
									<p
										className="text-sm text-muted-foreground"
										data-testid="valor-total-ibs-cbs"
									>
										Valor total com IBS/CBS:{" "}
										{formatarValorTotalIbsCbs(props.valorTotalIbsCbs)}
									</p>
								</Field>

								<Field data-invalid={!!errors.custoaquisicao}>
									<FieldLabel htmlFor="custoaquisicao">
										Preço de custo
									</FieldLabel>
									<MoneyInput
										id="custoaquisicao"
										value={custoaquisicao ?? ""}
										onChange={(value) =>
											setValue("custoaquisicao", value, {
												shouldValidate: true,
											})
										}
										aria-invalid={!!errors.custoaquisicao}
									/>
									<FieldError
										errors={
											errors.custoaquisicao ? [errors.custoaquisicao] : []
										}
									/>
								</Field>

								<Field data-invalid={!!errors.tipo}>
									<FieldLabel htmlFor="tipo">Tipo Produto *</FieldLabel>
									<Select
										value={tipo}
										onValueChange={(value) =>
											setValue("tipo", value as ProdutoFormData["tipo"])
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione o tipo" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="P">Produto</SelectItem>
											<SelectItem value="S">Serviço</SelectItem>
										</SelectContent>
									</Select>
									<FieldError errors={errors.tipo ? [errors.tipo] : []} />
								</Field>

								<Field data-invalid={!!errors.iat}>
									<FieldLabel htmlFor="iat">IAT</FieldLabel>
									<Select
										value={iat || "none"}
										onValueChange={(value) =>
											setValue(
												"iat",
												value === "none" ? null : (value as "A" | "T"),
											)
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione o IAT" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="none">Nenhum</SelectItem>
											<SelectItem value="A">Arredondamento</SelectItem>
											<SelectItem value="T">Truncamento</SelectItem>
										</SelectContent>
									</Select>
									<FieldError errors={errors.iat ? [errors.iat] : []} />
								</Field>

								<Field data-invalid={!!errors.ippt}>
									<FieldLabel htmlFor="ippt">IPPT *</FieldLabel>
									<Select
										value={ippt}
										onValueChange={(value) =>
											setValue("ippt", value as ProdutoFormData["ippt"])
										}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Selecione o IPPT" />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="P">Produção própria</SelectItem>
											<SelectItem value="T">Produção por terceiros</SelectItem>
										</SelectContent>
									</Select>
									<FieldError errors={errors.ippt ? [errors.ippt] : []} />
								</Field>
							</div>

							<Field data-invalid={!!errors.observacoes}>
								<FieldLabel htmlFor="observacoes">Observação</FieldLabel>
								<Textarea
									id="observacoes"
									placeholder="Observações sobre o produto"
									aria-invalid={!!errors.observacoes}
									{...register("observacoes")}
								/>
								<FieldError
									errors={errors.observacoes ? [errors.observacoes] : []}
								/>
							</Field>
						</div>

						<div className="mt-6 space-y-4">
							<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
								<Field data-invalid={!!errors.quantidadepadrao}>
									<FieldLabel htmlFor="quantidadepadrao">
										Saldo em estoque
									</FieldLabel>
									<Input
										id="quantidadepadrao"
										type="number"
										min={0}
										step={1}
										placeholder="0"
										aria-invalid={!!errors.quantidadepadrao}
										{...register("quantidadepadrao", {
											valueAsNumber: true,
											setValueAs: (value) =>
												value === "" || value === null || value === undefined
													? null
													: Number(value),
										})}
									/>
									<FieldError
										errors={
											errors.quantidadepadrao ? [errors.quantidadepadrao] : []
										}
									/>
								</Field>

								<Field data-invalid={!!errors.quantidademinima}>
									<FieldLabel htmlFor="quantidademinima">
										Quantidade mínima
									</FieldLabel>
									<Input
										id="quantidademinima"
										type="number"
										min={0}
										step={1}
										placeholder="Opcional"
										aria-invalid={!!errors.quantidademinima}
										{...register("quantidademinima", {
											valueAsNumber: true,
											setValueAs: (value) =>
												value === "" || value === null || value === undefined
													? null
													: Number(value),
										})}
									/>
									<FieldError
										errors={
											errors.quantidademinima ? [errors.quantidademinima] : []
										}
									/>
								</Field>

								<Field data-invalid={!!errors.quantidademaxima}>
									<FieldLabel htmlFor="quantidademaxima">
										Quantidade máxima
									</FieldLabel>
									<Input
										id="quantidademaxima"
										type="number"
										min={0}
										step={1}
										placeholder="Opcional"
										aria-invalid={!!errors.quantidademaxima}
										{...register("quantidademaxima", {
											setValueAs: (value) => {
												if (
													value === "" ||
													value === null ||
													value === undefined
												) {
													return null;
												}
												const numero = Number(value);
												if (Number.isNaN(numero) || numero <= 0) return null;
												return numero;
											},
										})}
									/>
									<FieldError
										errors={
											errors.quantidademaxima ? [errors.quantidademaxima] : []
										}
									/>
								</Field>
							</div>
						</div>

						<div className="mt-6 space-y-4">
							<h2 className="text-lg font-semibold">Controle de lote</h2>
							<div className="space-y-3 rounded-lg border p-4">
								<div className="flex items-center gap-3">
									<Checkbox
										id="controlalote"
										checked={!!controlalote}
										onCheckedChange={(checked) =>
											setValue("controlalote", checked === true, {
												shouldValidate: true,
												shouldDirty: true,
											})
										}
									/>
									<Label
										htmlFor="controlalote"
										className="cursor-pointer font-normal"
									>
										Controla lote
									</Label>
								</div>
								<div className="flex items-center gap-3">
									<Checkbox
										id="controlavalidade"
										checked={!!controlavalidade}
										onCheckedChange={(checked) =>
											setValue("controlavalidade", checked === true, {
												shouldValidate: true,
												shouldDirty: true,
											})
										}
									/>
									<Label
										htmlFor="controlavalidade"
										className="cursor-pointer font-normal"
									>
										Controla validade
									</Label>
								</div>
								<p className="text-sm text-muted-foreground">
									O lote é cadastrado no estoque, não no produto. Independente
									dos dias de validade da balança.
								</p>
							</div>
						</div>
					</FieldGroup>
				</TabsContent>

				<TabsContent
					value="imagens"
					forceMount
					className="data-[state=inactive]:hidden"
				>
					<ProdutoAbaImagens
						produtoId={props.produtoId}
						nomeProduto={watch("nome")}
						ean={watch("ean")}
						arquivosPendentes={arquivosImagem}
						onArquivosPendentesChange={setArquivosImagem}
						bancoSelecionadoId={bancoSelecionadoId}
						ignorarBanco={ignorarBanco}
						onBancoSelecionado={setBancoSelecionadoId}
						onIgnorarBanco={setIgnorarBanco}
					/>
				</TabsContent>

				<TabsContent
					value="gourmet"
					forceMount
					className="data-[state=inactive]:hidden"
				>
					<ProdutoAbaGourmet control={control} gruposGourmet={gruposGourmet} />
				</TabsContent>

				<TabsContent
					value="balanca"
					forceMount
					className="data-[state=inactive]:hidden"
				>
					<ProdutoAbaBalanca
						control={control}
						register={register}
						errors={errors}
					/>
				</TabsContent>

				{ehVariacao ? null : (
					<TabsContent
						value="impostos"
						forceMount
						className="data-[state=inactive]:hidden"
					>
						<ProdutoAbaImpostos
							control={control}
							register={register}
							setValue={setValue}
							watch={watch}
							errors={errors}
							produtoId={props.produtoId}
							tributacaobloqueada={props.tributacaobloqueada}
						/>
					</TabsContent>
				)}
				{ehVariacao ? null : (
					<TabsContent value="variacoes">
						{props.produtoId && empresa ? (
							<ProdutoAbaVariacoes
								produtoId={props.produtoId}
								idempresa={empresa.id}
							/>
						) : (
							<p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
								Salve o produto para cadastrar variações.
							</p>
						)}
					</TabsContent>
				)}
			</Tabs>

			<div className="flex justify-end gap-2 pt-4">
				<Button
					type="button"
					variant="outline"
					onClick={() => fecharAposCancelar("/produtos")}
				>
					Cancelar
				</Button>
				<Button type="submit" disabled={isPending || !empresa}>
					{isPending
						? "Salvando..."
						: isEdicao
							? "Salvar alterações"
							: "Cadastrar produto"}
				</Button>
			</div>
		</form>
	);
}
