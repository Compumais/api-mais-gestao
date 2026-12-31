"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowLeft,
	ExternalLink,
	Eye,
	Loader2,
	Pencil,
	Plus,
	RefreshCw,
	Save,
	Send,
	Trash2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { naturezaSugereSemFinanceiro } from "@/constants/cfop-natureza";
import {
	Controller,
	type DefaultValues,
	type FieldErrors,
	type Resolver,
	useFieldArray,
	useForm,
} from "react-hook-form";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
	ID_DEST_NFE,
	IND_PRES_NFE_PADRAO,
	isIdDestNfeValido,
	isIndPresNfeValido,
	OPCOES_ID_DEST_NFE,
	OPCOES_IND_PRES_NFE,
	resolverIdDestNfePreview,
} from "@/constants/ind-pres-nfe";
import {
	emissaoFoiAutorizada,
	NFE_AMBIENTE_LABELS,
	NFE_STATUS,
} from "@/constants/nfe-status";
import { useEmpresa } from "@/hooks/use-empresa";
import { useFecharAbaFormulario } from "@/hooks/use-fechar-aba-formulario";
import { useNfeConfiguracao } from "@/hooks/use-nfe-configuracao";
import { getSessionToken } from "@/lib/auth-token";
import { hojeBrasiliaIsoDate } from "@/lib/date";
import {
	type EmissaoNfeFormData,
	emissaoNfeFormSchema,
	uuidValido,
} from "@/schemas/nfe-emissao.schema";
import type { RelatorioAuditoriaFiscal } from "@/schemas/relatorio-fiscal.schema";
import { extrairRelatorioFiscalErro } from "@/schemas/relatorio-fiscal.schema";
import { cestService } from "@/services/cest.service";
import { cfopService } from "@/services/cfop.service";
import { davService } from "@/services/dav.service";
import { empresaFiscalService } from "@/services/empresa-fiscal.service";
import { entidadesService } from "@/services/entidades.service";
import { localidadesService } from "@/services/localidades.service";
import {
	type NfeSerie,
	nfeConfiguracaoService,
} from "@/services/nfe-configuracao.service";
import type { DocumentoReferenciadoResolvido } from "@/services/nfe-emissao.service";
import {
	abrirDanfeNfe,
	buscarNfeEmitidaComItens,
	calcularObservacoesNfe,
	calcularTributosNfe,
	emitirNfe,
	excluirRascunhoEmissaoNfe,
	previewDanfeNfe,
	resolverReferenciaEmissao,
	salvarRascunhoEmissaoNfe,
} from "@/services/nfe-emissao.service";
import { produtosService } from "@/services/produtos.service";
import { taxaUfService } from "@/services/taxauf.service";
import {
	aplicarTributacaoPadraoNaturezaNoItem,
	naturezaPorCodigoCfop,
} from "@/util/aplicar-tributacao-padrao-natureza-item";
import { aplicarTributosAtuaisDoProdutoNoItem } from "@/util/atualizar-tributos-itens-emissao";
import {
	calcularIcmsItemEmissao,
	calcularTotaisFiscaisEmissaoNfe,
	type TotaisFiscaisEmissaoNfe,
} from "@/util/calcular-totais-fiscais-emissao-nfe";
import {
	detectarTipoDevolucaoPorCfop,
	LABEL_TIPO_DEVOLUCAO,
	type TipoDevolucaoNfe,
} from "@/util/cfop-devolucao-util";
import { inferirIndIeDestEntidade } from "@/util/destinatario-nfe-util";
import { distribuirDescontosEmissaoNfe } from "@/util/distribuir-descontos-emissao-nfe";
import { extrairPrimeiraMensagemErroForm } from "@/util/extrair-mensagem-erro-form";
import {
	descontoGlobalAoReabrirNota,
	empresaUsaCsosn,
	itensVisiveisParaEmissao,
	mapearItemNotaReemissaoParaForm,
	mapearTributacaoCfopParaItem,
	prepararItemEmissaoFormulario,
} from "@/util/mapear-produto-item-nfe";
import { anexarRastrosInformacoesAdicionaisNfe } from "@/util/montar-observacoes-lotes-nfe";
import {
	obterCodigoRejeicaoNota,
	obterMotivoRejeicaoNota,
} from "@/util/nfe-rejeicao-util";
import type { CardErroOperacaoNfe } from "@/util/normalizar-erro-operacao-nfe";
import { normalizarErroOperacaoNfe } from "@/util/normalizar-erro-operacao-nfe";
import { montarPagamentoEmissaoNfe } from "@/util/normalizar-pagamento-emissao-nfe";
import {
	aplicarValorUnitarioRecalculadoItemNfe,
	recalcularItemNotaPorTipoValorPreco,
} from "@/util/recalcular-precos-itens-natureza";
import { resolverContextoReemissaoNfe } from "@/util/resolver-contexto-reemissao-nfe";
import { resolverIcmsItemDeTaxaUf } from "@/util/resolver-icms-taxa-uf";
import { AvisoAmbienteNfe } from "../components/aviso-ambiente-nfe";
import { CampoDescontoTotalNfe } from "../components/campo-desconto-total-nfe";
import { CamposIntegracaoNfVenda } from "../components/campos-integracao-nf-venda";
import { CardErroNfe } from "../components/card-erro-nfe";
import { DialogRelatorioFiscal } from "../components/dialog-relatorio-fiscal";
import { ModalEnviarEmailNfe } from "../components/modal-enviar-email-nfe";
import { ModalItemEmissao } from "../components/modal-item-emissao";
import { ModalPrecoInsercaoItemNfe } from "../components/modal-preco-insercao-item-nfe";
import { ModalPreviewDanfeNfe } from "../components/modal-preview-danfe-nfe";
import { PainelCalculoImpostosEmissao } from "../components/painel-calculo-impostos-emissao";
import { ResumoDestinatarioNfe } from "../components/resumo-destinatario-nfe";
import { SecaoDocumentoReferenciado } from "../components/secao-documento-referenciado";

const FORMAS_PAGAMENTO = [
	{ codigo: "01", descricao: "Dinheiro" },
	{ codigo: "02", descricao: "Cheque" },
	{ codigo: "03", descricao: "Cartão de Crédito" },
	{ codigo: "04", descricao: "Cartão de Débito" },
	{ codigo: "05", descricao: "Crédito Loja" },
	{ codigo: "10", descricao: "Vale Alimentação" },
	{ codigo: "11", descricao: "Vale Refeição" },
	{ codigo: "15", descricao: "Boleto Bancário" },
	{ codigo: "17", descricao: "PIX" },
	{ codigo: "90", descricao: "Sem Pagamento" },
	{ codigo: "99", descricao: "Outros" },
];

const formatarMoeda = (v: number) =>
	new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
		v,
	);

function montarPayloadIntegracaoEmissao(
	dados: EmissaoNfeFormData,
	totalNF: number,
	isOperacaoDevolucao: boolean,
): Pick<
	EmissaoNfeFormData,
	| "idtipodocumento"
	| "idcondicaopagto"
	| "idplanocontas"
	| "idlocalestoque"
	| "formasPagamento"
	| "gerarFinanceiro"
	| "gerarEstoque"
> {
	const gerarEstoque = dados.gerarEstoque ?? true;
	const gerarFinanceiro = isOperacaoDevolucao
		? false
		: (dados.gerarFinanceiro ?? true);

	const payload: Pick<
		EmissaoNfeFormData,
		| "idtipodocumento"
		| "idcondicaopagto"
		| "idplanocontas"
		| "idlocalestoque"
		| "formasPagamento"
		| "gerarFinanceiro"
		| "gerarEstoque"
	> = {
		gerarFinanceiro,
		gerarEstoque,
	};

	if (dados.idlocalestoque) {
		payload.idlocalestoque = dados.idlocalestoque;
	}

	if (!isOperacaoDevolucao && gerarFinanceiro) {
		if (dados.idtipodocumento && !dados.idcondicaopagto) {
			payload.idtipodocumento = dados.idtipodocumento;
			payload.formasPagamento = [
				{
					idtipodocumentofinanceiro: dados.idtipodocumento,
					valor: totalNF,
				},
			];
		} else if (dados.idtipodocumento) {
			payload.idtipodocumento = dados.idtipodocumento;
		}
		if (dados.idcondicaopagto) {
			payload.idcondicaopagto = dados.idcondicaopagto;
		}
		if (dados.idplanocontas) {
			payload.idplanocontas = dados.idplanocontas;
		}
	}

	return payload;
}

export default function NovaEmissaoNfePage() {
	const router = useRouter();
	const { fecharAposSalvar, fecharAposCancelar } = useFecharAbaFormulario();
	const searchParams = useSearchParams();
	const reemitirId = searchParams.get("reemitir");
	const clonarId = searchParams.get("clonar");
	const rascunhoId = searchParams.get("rascunho");
	const pedidoId = searchParams.get("pedido");
	const pedidosParam = searchParams.get("pedidos");
	const pedidosIds = useMemo(
		() =>
			pedidosParam
				?.split(",")
				.map((id) => id.trim())
				.filter(Boolean) ?? [],
		[pedidosParam],
	);
	const isLotePedidos = pedidosIds.length > 0;
	const devolverEntradaId = searchParams.get("devolverEntrada");
	const devolverVendaId = searchParams.get("devolverVenda");
	const origemNotaId = clonarId || reemitirId;
	const queryClient = useQueryClient();
	const { localStorageEmpresa: empresa } = useEmpresa();
	const { nfeConfiguracao, carregando: carregandoNfeConfig } =
		useNfeConfiguracao(empresa?.id);

	const { data: empresaFiscal } = useQuery({
		queryKey: ["empresa-fiscal", empresa?.id],
		queryFn: () => empresaFiscalService.buscar(empresa!.id),
		enabled: !!empresa?.id,
	});
	const [modalPreviewAberto, setModalPreviewAberto] = useState(false);
	const [relatorioFiscal, setRelatorioFiscal] =
		useState<RelatorioAuditoriaFiscal | null>(null);
	const [pdfPreview, setPdfPreview] = useState<Blob | null>(null);
	const [erroPreview, setErroPreview] = useState<CardErroOperacaoNfe | null>(
		null,
	);
	const [modalEmailAberto, setModalEmailAberto] = useState(false);
	const [notaEmitidaId, setNotaEmitidaId] = useState<string | null>(null);
	const [emailClientePosEmissao, setEmailClientePosEmissao] = useState<
		string | null
	>(null);
	const [modalItemAberto, setModalItemAberto] = useState(false);
	const [itemEditando, setItemEditando] = useState<{ index: number } | null>(
		null,
	);
	const [formaPagamento, setFormaPagamento] = useState("01");
	const [revisaoCarga, setRevisaoCarga] = useState(0);
	const [cfopSaida, setCfopSaida] = useState("");
	const [cfopDialogAberto, setCfopDialogAberto] = useState(false);
	const [cfopPendente, setCfopPendente] = useState<string | null>(null);
	const [atualizarTributosAberto, setAtualizarTributosAberto] = useState(false);
	const [atualizandoTributos, setAtualizandoTributos] = useState(false);
	const [recalcPrecoPendente, setRecalcPrecoPendente] = useState<{
		cfopAnterior: string;
		natOpAnterior: string;
		itensOriginais: EmissaoNfeFormData["itens"];
		itensAtuais: EmissaoNfeFormData["itens"];
		fila: number[];
	} | null>(null);
	const reemitirAplicadoRef = useRef<string | null>(null);
	const clonarAplicadoRef = useRef<string | null>(null);
	const rascunhoAplicadoRef = useRef<string | null>(null);
	const pedidoAplicadoRef = useRef<string | null>(null);
	const devolucaoAplicadaRef = useRef<string | null>(null);
	const ultimaPreferenciaAplicadaRef = useRef(false);
	const idDestAutoKeyAplicadoRef = useRef<string | null>(null);

	const { data: entidadesLista } = useQuery({
		queryKey: ["entidades-para-nfe", empresa?.id],
		queryFn: () =>
			entidadesService.listarTodos({
				idempresa: empresa?.id ?? "",
			}),
		enabled: !!empresa,
		staleTime: 0,
		refetchOnWindowFocus: true,
	});

	const { data: cfopsSaida } = useQuery({
		queryKey: ["cfops-saida-nfe", empresa?.id],
		queryFn: () =>
			cfopService.listarTodos({
				idempresa: empresa?.id ?? "",
				tipomovimento: "S",
			}),
		enabled: !!empresa,
	});

	const { data: cfopsEntrada } = useQuery({
		queryKey: ["cfops-entrada-nfe", empresa?.id],
		queryFn: () =>
			cfopService.listarTodos({
				idempresa: empresa?.id ?? "",
				tipomovimento: "E",
			}),
		enabled: !!empresa,
	});

	const { data: seriesData } = useQuery({
		queryKey: ["nfe-series", empresa?.id, nfeConfiguracao?.ambiente],
		queryFn: () =>
			nfeConfiguracaoService.listarSeries(
				empresa?.id ?? "",
				"55",
				nfeConfiguracao?.ambiente === 1 ? 1 : 2,
			),
		enabled: Boolean(empresa && nfeConfiguracao),
	});

	const { data: dadosOrigemNota, isLoading: carregandoOrigemNota } = useQuery({
		queryKey: ["nfe-origem-emissao", origemNotaId],
		queryFn: async () => {
			if (!origemNotaId) {
				throw new Error("NF-e de origem não informada");
			}
			return buscarNfeEmitidaComItens(origemNotaId);
		},
		enabled: !!origemNotaId,
		staleTime: 0,
		refetchOnMount: "always",
	});

	const dadosReemitir = reemitirId ? dadosOrigemNota : undefined;
	const carregandoReemissao = Boolean(reemitirId && carregandoOrigemNota);
	const dadosClonar = clonarId ? dadosOrigemNota : undefined;
	const carregandoClone = Boolean(clonarId && carregandoOrigemNota);

	const { data: dadosRascunho, isLoading: carregandoRascunho } = useQuery({
		queryKey: ["nfe-rascunho", rascunhoId],
		queryFn: async () => {
			if (!rascunhoId) {
				throw new Error("Rascunho não informado");
			}
			return buscarNfeEmitidaComItens(rascunhoId);
		},
		enabled: !!rascunhoId && !origemNotaId,
		staleTime: 0,
		refetchOnMount: "always",
	});

	const {
		data: contextoPedido,
		isLoading: carregandoPedido,
		isError: erroContextoPedido,
	} = useQuery({
		queryKey: ["pedido-contexto-emissao", pedidoId, empresa?.id],
		queryFn: async () => {
			if (!pedidoId || !empresa) {
				throw new Error("Pedido não informado");
			}
			return davService.resolverContextoEmissaoNfe(pedidoId, empresa.id);
		},
		enabled: !!pedidoId && !isLotePedidos && !!empresa?.id,
		staleTime: 0,
		refetchOnMount: "always",
		retry: false,
	});

	const {
		data: contextoLote,
		isLoading: carregandoLote,
		isError: erroContextoLote,
	} = useQuery({
		queryKey: [
			"pedido-contexto-emissao-lote",
			pedidosIds.join(","),
			empresa?.id,
		],
		queryFn: async () => {
			if (pedidosIds.length === 0 || !empresa) {
				throw new Error("Pedidos não informados");
			}
			return davService.resolverContextoEmissaoNfeLote(pedidosIds, empresa.id);
		},
		enabled: isLotePedidos && !!empresa?.id,
		staleTime: 0,
		refetchOnMount: "always",
		retry: false,
	});

	const form = useForm<EmissaoNfeFormData>({
		resolver: zodResolver(emissaoNfeFormSchema) as Resolver<EmissaoNfeFormData>,
		defaultValues: {
			idempresa: empresa?.id ?? "",
			idnotafiscal: undefined,
			confirmarProducao: false,
			natOp: "",
			indPres: IND_PRES_NFE_PADRAO,
			idDest: ID_DEST_NFE.INTERNA,
			itens: [],
			totais: { frete: 0, seguro: 0, desconto: 0, outrasDespesas: 0 },
			informarEnderecoEntregaManual: false,
			gerarFinanceiro: true,
			gerarEstoque: true,
			dataFaturamento: hojeBrasiliaIsoDate(),
			diasPagamento: undefined,
		},
	});

	const {
		fields: itensFields,
		append: appendItem,
		remove: removeItem,
		update: updateItem,
		replace: replaceItens,
	} = useFieldArray({
		control: form.control,
		name: "itens",
	});

	function referenciasCfopEmissao() {
		return [...(cfopsSaida ?? []), ...(cfopsEntrada ?? [])].flatMap((cfop) =>
			cfop.codigo ? [{ id: cfop.id, codigo: cfop.codigo }] : [],
		);
	}

	function resetarFormularioEmissao(
		valores: DefaultValues<EmissaoNfeFormData> & {
			itens: EmissaoNfeFormData["itens"];
		},
	) {
		const itens = valores.itens ?? [];
		form.reset(valores);
		replaceItens(itens);
	}

	function lerItensGravados(): EmissaoNfeFormData["itens"] {
		const control = form.control as unknown as {
			_state?: { mount?: boolean };
			_formValues?: { itens?: EmissaoNfeFormData["itens"] };
		};
		if (control._state?.mount !== true) return [];
		const lista = control._formValues?.itens;
		return Array.isArray(lista) ? lista : [];
	}

	function concluirCargaItens(
		ref: { current: string | null },
		chave: string,
		quantidadeFonte: number,
		itens: EmissaoNfeFormData["itens"],
	) {
		const aplicar = () => {
			if (quantidadeFonte > 0 && lerItensGravados().length === 0) {
				replaceItens(itens);
			}
		};
		aplicar();
		if (quantidadeFonte === 0 || lerItensGravados().length > 0) {
			ref.current = chave;
			return;
		}

		queueMicrotask(() => {
			aplicar();
			if (lerItensGravados().length > 0) {
				ref.current = chave;
				return;
			}
			ref.current = null;
			setRevisaoCarga((atual) => (atual < 2 ? atual + 1 : atual));
		});
	}

	const {
		formState: { errors },
	} = form;
	const itensObservados = form.watch("itens") ?? [];
	const itensFieldsRef = useRef(itensFields);
	itensFieldsRef.current = itensFields;
	// Campos por último: um watch vazio, ou só com o id interno, não esconde
	// os produtos que o useFieldArray já está mostrando.
	const itensValue = itensVisiveisParaEmissao(
		itensObservados,
		itensFields as EmissaoNfeFormData["itens"],
	);
	const itensEmissaoRef = useRef<EmissaoNfeFormData["itens"]>([]);
	itensEmissaoRef.current = itensValue;
	const informacoesAdicionaisWatch = form.watch("informacoesAdicionais");
	const localEntregaWatch = form.watch("localEntrega");
	const observacoesComLotes = useMemo(
		() =>
			anexarRastrosInformacoesAdicionaisNfe(
				informacoesAdicionaisWatch,
				(itensValue ?? []).map((item) => ({
					descricao: item.descricao,
					codigoProduto: item.codigoProduto,
					rastros: item.rastros,
				})),
			),
		[informacoesAdicionaisWatch, itensValue],
	);
	const chaveObservacoesLegais = useMemo(
		() =>
			JSON.stringify({
				itens: (itensValue ?? []).map((item) => ({
					idproduto: item.idproduto,
					ncm: item.ncm,
					orig: item.orig,
					quantidade: item.quantidade,
					valorUnitario: item.valorUnitario,
					cst: item.cst,
					csosn: item.csosn,
					descricao: item.descricao,
					codigoProduto: item.codigoProduto,
					cfop: item.cfop,
					unidade: item.unidade,
					rastros: item.rastros,
				})),
				informacoesAdicionais: informacoesAdicionaisWatch ?? "",
				localEntrega: localEntregaWatch,
				crt: empresaFiscal?.crt ?? 3,
				uf: empresaFiscal?.uf ?? "",
			}),
		[
			itensValue,
			informacoesAdicionaisWatch,
			localEntregaWatch,
			empresaFiscal?.crt,
			empresaFiscal?.uf,
		],
	);
	const [chaveObservacoesDebounced, setChaveObservacoesDebounced] = useState(
		chaveObservacoesLegais,
	);
	useEffect(() => {
		const timer = window.setTimeout(
			() => setChaveObservacoesDebounced(chaveObservacoesLegais),
			400,
		);
		return () => window.clearTimeout(timer);
	}, [chaveObservacoesLegais]);
	const [freteWatch, seguroWatch, descontoWatch, outrasDespesasWatch] =
		form.watch([
			"totais.frete",
			"totais.seguro",
			"totais.desconto",
			"totais.outrasDespesas",
		]);
	const idDestinatario = form.watch("iddestinatario");
	const idSerie = form.watch("idserienfe");
	const localEntregaUf = form.watch("localEntrega.uf") ?? "";
	const localEntregaMunicipioCodigo =
		form.watch("localEntrega.codigoMunicipio") ?? "";
	const informarEnderecoEntregaManual =
		form.watch("informarEnderecoEntregaManual") ?? false;
	const indPres = form.watch("indPres");
	const idDestForm = form.watch("idDest");
	const modFreteForm = form.watch("transporte.modFrete");
	const enderecoEntregaUf = form.watch("enderecoEntrega.uf") ?? "";
	const enderecoEntregaMunicipioCodigo =
		form.watch("enderecoEntrega.codigoMunicipio") ?? "";

	const { data: estadosLocalEntrega } = useQuery({
		queryKey: ["localidades", "estados"],
		queryFn: () => localidadesService.listarEstados(),
	});

	const { data: municipiosLocalEntrega } = useQuery({
		queryKey: ["localidades", "municipios", localEntregaUf],
		queryFn: () => localidadesService.listarMunicipios(localEntregaUf),
		enabled: localEntregaUf.length === 2,
		staleTime: 24 * 60 * 60 * 1000,
	});
	const { data: municipiosEnderecoEntrega } = useQuery({
		queryKey: ["localidades", "municipios", "entrega", enderecoEntregaUf],
		queryFn: () => localidadesService.listarMunicipios(enderecoEntregaUf),
		enabled: informarEnderecoEntregaManual && enderecoEntregaUf.length === 2,
		staleTime: 24 * 60 * 60 * 1000,
	});
	const documentoReferenciado = form.watch("documentoReferenciado");
	const [
		idtipodocumentoWatch,
		idcondicaopagtoWatch,
		idplanocontasWatch,
		idlocalestoqueWatch,
		gerarFinanceiroWatch,
		gerarEstoqueWatch,
	] = form.watch([
		"idtipodocumento",
		"idcondicaopagto",
		"idplanocontas",
		"idlocalestoque",
		"gerarFinanceiro",
		"gerarEstoque",
	]);

	useEffect(() => {
		if (empresa?.id) {
			form.setValue("idempresa", empresa.id, { shouldValidate: true });
		}
	}, [empresa?.id, form]);

	const tipoDevolucaoForcado = useMemo<TipoDevolucaoNfe | null>(() => {
		if (devolverVendaId) return "venda";
		if (devolverEntradaId) return "compra";
		return null;
	}, [devolverEntradaId, devolverVendaId]);

	const tipoDevolucao = useMemo<TipoDevolucaoNfe | null>(() => {
		if (tipoDevolucaoForcado) return tipoDevolucaoForcado;
		if (cfopSaida) {
			const detectado = detectarTipoDevolucaoPorCfop(cfopSaida);
			if (detectado) return detectado;
		}
		for (const item of itensValue ?? []) {
			const detectado = detectarTipoDevolucaoPorCfop(item.cfop);
			if (detectado) return detectado;
		}
		return documentoReferenciado?.tipoDevolucao ?? null;
	}, [
		tipoDevolucaoForcado,
		cfopSaida,
		itensValue,
		documentoReferenciado?.tipoDevolucao,
	]);

	const isOperacaoDevolucao =
		tipoDevolucao !== null || tipoDevolucaoForcado !== null;
	const isDevolucaoVenda = (tipoDevolucao ?? tipoDevolucaoForcado) === "venda";
	const tipoDevolucaoAtivo = tipoDevolucao ?? tipoDevolucaoForcado;

	useEffect(() => {
		if (isOperacaoDevolucao && formaPagamento !== "90") {
			setFormaPagamento("90");
		}
	}, [isOperacaoDevolucao, formaPagamento]);

	const entidades = useMemo(
		() =>
			(entidadesLista ?? []).filter((e) =>
				isDevolucaoVenda
					? Number(e.cliente) === 1
					: isOperacaoDevolucao
						? Number(e.fornecedor) === 1
						: Number(e.cliente) === 1,
			),
		[entidadesLista, isOperacaoDevolucao, isDevolucaoVenda],
	);
	const seriesAtivas = useMemo(
		() =>
			(seriesData ?? []).filter((s: NfeSerie) => s.ativo && s.modelo === "55"),
		[seriesData],
	);

	const opcoesCfopOperacao = useMemo(() => {
		const lista = isDevolucaoVenda ? cfopsEntrada : cfopsSaida;
		const porCodigo = new Map<string, { value: string; label: string }>();

		for (const c of lista ?? []) {
			if (!c.codigo || porCodigo.has(c.codigo)) continue;
			porCodigo.set(c.codigo, {
				value: c.codigo,
				label: `${c.codigo} — ${c.descricao ?? ""}`,
			});
		}

		return Array.from(porCodigo.values()).sort((a, b) =>
			a.value.localeCompare(b.value),
		);
	}, [cfopsSaida, cfopsEntrada, isDevolucaoVenda]);

	useEffect(() => {
		if (
			reemitirId ||
			clonarId ||
			rascunhoId ||
			pedidoId ||
			isLotePedidos ||
			devolverEntradaId ||
			devolverVendaId
		)
			return;
		if (ultimaPreferenciaAplicadaRef.current) return;
		if (carregandoNfeConfig || !nfeConfiguracao) return;
		if (!cfopsSaida?.length || seriesData === undefined) return;

		const { ultimacfopsaida, ultimanatop, ultimaidserie, ultimoindpres } =
			nfeConfiguracao;
		if (
			!ultimacfopsaida &&
			!ultimanatop &&
			!ultimaidserie &&
			ultimoindpres == null
		)
			return;

		ultimaPreferenciaAplicadaRef.current = true;

		if (ultimacfopsaida) {
			const cfopCadastrado = cfopsSaida.find(
				(c) => c.codigo === ultimacfopsaida,
			);
			if (cfopCadastrado) {
				setCfopSaida(ultimacfopsaida);
				form.setValue(
					"natOp",
					(
						ultimanatop?.trim() ||
						cfopCadastrado.descricao ||
						ultimacfopsaida
					).slice(0, 60),
					{ shouldValidate: true },
				);
			} else if (ultimanatop?.trim()) {
				form.setValue("natOp", ultimanatop.trim().slice(0, 60), {
					shouldValidate: true,
				});
			}
		} else if (ultimanatop?.trim()) {
			form.setValue("natOp", ultimanatop.trim().slice(0, 60), {
				shouldValidate: true,
			});
		}

		if (ultimaidserie && seriesAtivas.some((s) => s.id === ultimaidserie)) {
			form.setValue("idserienfe", ultimaidserie, { shouldValidate: true });
		}

		if (ultimoindpres != null && isIndPresNfeValido(ultimoindpres)) {
			form.setValue("indPres", ultimoindpres, { shouldValidate: true });
		}
	}, [
		reemitirId,
		clonarId,
		rascunhoId,
		pedidoId,
		isLotePedidos,
		devolverEntradaId,
		devolverVendaId,
		carregandoNfeConfig,
		nfeConfiguracao,
		cfopsSaida,
		seriesData,
		seriesAtivas,
		form,
	]);

	const entidadeSelecionada = useMemo(
		() => entidades.find((e) => e.id === idDestinatario),
		[entidades, idDestinatario],
	);

	const indIeDestEfetivo = useMemo(
		() =>
			entidadeSelecionada
				? inferirIndIeDestEntidade({
						cnpjcpf: entidadeSelecionada.cnpjcpf,
						inscricaoestadual: entidadeSelecionada.inscricaoestadual,
						indiedest: entidadeSelecionada.indiedest,
					})
				: null,
		[entidadeSelecionada],
	);

	const cfopSelecionadoDestino = (
		isDevolucaoVenda ? cfopsEntrada : cfopsSaida
	)?.find((cfop) => cfop.codigo === cfopSaida);

	useEffect(() => {
		if (cfopSelecionadoDestino?.integracao === 0 && gerarFinanceiroWatch) {
			form.setValue("gerarFinanceiro", false);
		}
	}, [cfopSelecionadoDestino?.integracao, form, gerarFinanceiroWatch]);
	const destinatarioMesmaUf =
		!!empresaFiscal?.uf &&
		!!entidadeSelecionada?.idestado &&
		empresaFiscal.uf.toUpperCase() ===
			entidadeSelecionada.idestado.toUpperCase();
	const exigeLocalEntregaInterestadual =
		destinatarioMesmaUf &&
		cfopSaida.replace(/\D/g, "").startsWith("6") &&
		cfopSelecionadoDestino?.interestadualdestmesmauf === 1;
	const ufEntregaExplicitaForm =
		(exigeLocalEntregaInterestadual ? localEntregaUf : undefined) ||
		(informarEnderecoEntregaManual ? enderecoEntregaUf : undefined);
	const destinatarioOutraUfSemEntregaExplicita =
		!!empresaFiscal?.uf &&
		!!entidadeSelecionada?.idestado &&
		empresaFiscal.uf.toUpperCase() !==
			entidadeSelecionada.idestado.toUpperCase() &&
		!(
			ufEntregaExplicitaForm &&
			ufEntregaExplicitaForm.toUpperCase() !== empresaFiscal.uf.toUpperCase()
		);
	const valorFreteForm = Number(freteWatch ?? 0);
	const modFreteEfetivo =
		valorFreteForm > 0 && (modFreteForm == null || modFreteForm === 9)
			? 0
			: (modFreteForm ?? 9);
	const avisoPresencialContribuinteOutraUf =
		indPres === 1 &&
		destinatarioOutraUfSemEntregaExplicita &&
		indIeDestEfetivo === 1;
	const retiradaPresencialSemFrete =
		avisoPresencialContribuinteOutraUf && modFreteEfetivo === 9;

	const idDestSugerido = useMemo(
		() =>
			resolverIdDestNfePreview({
				ufEmitente: empresaFiscal?.uf,
				ufDestinatario: entidadeSelecionada?.idestado,
				ufLocalEntrega: ufEntregaExplicitaForm,
				paisDestinatario: entidadeSelecionada?.pais,
				indPres,
				modFrete: modFreteEfetivo,
				valorFrete: valorFreteForm,
				indIEDest: indIeDestEfetivo,
			}),
		[
			empresaFiscal?.uf,
			entidadeSelecionada?.idestado,
			entidadeSelecionada?.pais,
			indIeDestEfetivo,
			ufEntregaExplicitaForm,
			indPres,
			modFreteEfetivo,
			valorFreteForm,
		],
	);

	const cfopPrincipalDigito = cfopSaida.replace(/\D/g, "").charAt(0);
	const idDestIncompativelCfop =
		idDestForm != null &&
		cfopPrincipalDigito.length === 1 &&
		((idDestForm === 1 &&
			cfopPrincipalDigito === "6" &&
			!exigeLocalEntregaInterestadual) ||
			(idDestForm === 2 && cfopPrincipalDigito === "5") ||
			(idDestForm === 3 && cfopPrincipalDigito !== "7") ||
			(idDestForm !== 3 && cfopPrincipalDigito === "7"));

	const idDestAutoKey = [
		empresaFiscal?.uf ?? "",
		entidadeSelecionada?.idestado ?? "",
		indIeDestEfetivo ?? "",
		entidadeSelecionada?.pais ?? "",
		indPres ?? "",
		modFreteEfetivo,
		valorFreteForm,
		exigeLocalEntregaInterestadual ? (localEntregaUf ?? "") : "",
		informarEnderecoEntregaManual ? (enderecoEntregaUf ?? "") : "",
	].join("|");

	useEffect(() => {
		const sugerido = idDestSugerido?.idDest;
		if (sugerido == null || !isIdDestNfeValido(sugerido)) return;
		if (idDestAutoKeyAplicadoRef.current === idDestAutoKey) return;
		idDestAutoKeyAplicadoRef.current = idDestAutoKey;
		form.setValue("idDest", sugerido, { shouldValidate: true });
	}, [idDestAutoKey, idDestSugerido?.idDest, form]);

	const serieSelecionada = useMemo(
		() =>
			seriesAtivas.find((s) => s.id === idSerie) ??
			seriesAtivas.find((s) => s.padrao),
		[seriesAtivas, idSerie],
	);

	const notaReemitir = dadosReemitir?.notaFiscal;

	const reemitirProntoKey = useMemo(() => {
		if (
			!reemitirId ||
			!dadosReemitir?.notaFiscal?.id ||
			!empresa?.id ||
			!empresaFiscal ||
			seriesData === undefined ||
			cfopsSaida === undefined ||
			cfopsEntrada === undefined
		) {
			return null;
		}

		return [
			reemitirId,
			dadosReemitir.notaFiscal.id,
			empresa.id,
			empresaFiscal.crt,
			dadosReemitir.notaFiscal.codigostatusprotocolonfe ?? "",
			dadosReemitir.notaFiscal.codigostatustransmissaonfe ?? "",
			dadosReemitir.notaFiscal.mensagemtransmissaonfe ?? "",
			dadosReemitir.notaFiscal.datahoraemissao ?? "",
			dadosReemitir.notaFiscal.frete ?? "",
			dadosReemitir.notaFiscal.tipofrete ?? "",
			JSON.stringify(dadosReemitir.notaFiscal.dadosimportacao ?? null),
			dadosReemitir.itens.length,
		].join(":");
	}, [
		reemitirId,
		dadosReemitir?.notaFiscal?.id,
		dadosReemitir?.notaFiscal?.codigostatusprotocolonfe,
		dadosReemitir?.notaFiscal?.codigostatustransmissaonfe,
		dadosReemitir?.notaFiscal?.mensagemtransmissaonfe,
		dadosReemitir?.notaFiscal?.datahoraemissao,
		dadosReemitir?.notaFiscal?.frete,
		dadosReemitir?.notaFiscal?.tipofrete,
		dadosReemitir?.notaFiscal?.dadosimportacao,
		dadosReemitir?.itens.length,
		empresa?.id,
		empresaFiscal,
		seriesData,
		cfopsSaida,
		cfopsEntrada,
	]);

	useEffect(() => {
		if (!reemitirProntoKey || !dadosReemitir || !empresa || !empresaFiscal) {
			return;
		}

		const { notaFiscal, itens } = dadosReemitir;

		if (reemitirAplicadoRef.current === reemitirProntoKey) return;

		if (notaFiscal.status === NFE_STATUS.AUTORIZADA) {
			toast.error("Esta NF-e já foi autorizada e não pode ser reemitida.");
			router.replace(`/nota-fiscal-venda/${notaFiscal.id}`);
			return;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal.crt);
		const seriesAtivasReemissao = (seriesData ?? []).filter(
			(s) => s.ativo && s.modelo === "55",
		);

		const itensForm = itens.map((item) =>
			mapearItemNotaReemissaoParaForm(item, usaCsosn, referenciasCfopEmissao()),
		);

		const primeiroCfop = itensForm[0]?.cfop;
		if (primeiroCfop) setCfopSaida(primeiroCfop);

		const contextoReemissao = resolverContextoReemissaoNfe(notaFiscal);
		const ehDevolucaoReemissao =
			notaFiscal.finalidadeemissaonfe === 4 ||
			!!notaFiscal.chavedocumentoreferenciado ||
			!!contextoReemissao.documentoReferenciado;
		setFormaPagamento(
			ehDevolucaoReemissao ? "90" : contextoReemissao.formaPagamento,
		);

		const cfopReemissao =
			cfopsSaida?.find((c) => c.codigo === primeiroCfop) ??
			cfopsEntrada?.find((c) => c.codigo === primeiroCfop);
		const natOpReemissao = (
			contextoReemissao.natOp?.trim() ||
			cfopReemissao?.descricao?.trim() ||
			(primeiroCfop ? `Venda CFOP ${primeiroCfop}` : "VENDA")
		).slice(0, 60);

		const serieEncontrada =
			(contextoReemissao.idserienfe
				? seriesAtivasReemissao.find(
						(s) => s.id === contextoReemissao.idserienfe,
					)
				: undefined) ??
			seriesAtivasReemissao.find((s) => {
				if (s.serie === notaFiscal.serie) return true;
				const numeroSerie = Number(s.serie);
				const numeroNota = Number(notaFiscal.serie);
				return (
					Number.isFinite(numeroSerie) &&
					Number.isFinite(numeroNota) &&
					numeroSerie === numeroNota
				);
			});

		resetarFormularioEmissao({
			idempresa: empresa.id,
			idnotafiscal: notaFiscal.id,
			iddestinatario: notaFiscal.identidade ?? undefined,
			idserienfe: serieEncontrada?.id,
			confirmarProducao: false,
			natOp: natOpReemissao,
			indPres:
				contextoReemissao.indPres != null &&
				isIndPresNfeValido(contextoReemissao.indPres)
					? contextoReemissao.indPres
					: IND_PRES_NFE_PADRAO,
			idDest:
				contextoReemissao.idDest != null &&
				isIdDestNfeValido(contextoReemissao.idDest)
					? contextoReemissao.idDest
					: undefined,
			itens: itensForm,
			totais: {
				...contextoReemissao.totais,
				desconto: descontoGlobalAoReabrirNota(
					contextoReemissao.totais.desconto ?? 0,
					Number(notaFiscal.descontosubtotal ?? 0),
					itensForm,
				),
			},
			transporte: contextoReemissao.transporte,
			informarEnderecoEntregaManual:
				contextoReemissao.informarEnderecoEntregaManual,
			enderecoEntrega: contextoReemissao.enderecoEntrega,
			localEntrega: contextoReemissao.localEntrega,
			informacoesAdicionais: contextoReemissao.informacoesAdicionais,
			documentoReferenciado: contextoReemissao.documentoReferenciado,
			idtipodocumento: contextoReemissao.idtipodocumento,
			idcondicaopagto: contextoReemissao.idcondicaopagto,
			idplanocontas: contextoReemissao.idplanocontas,
			idlocalestoque: contextoReemissao.idlocalestoque,
			gerarFinanceiro: ehDevolucaoReemissao
				? false
				: contextoReemissao.gerarFinanceiro,
			gerarEstoque: contextoReemissao.gerarEstoque,
			dataFaturamento:
				contextoReemissao.dataFaturamento ?? hojeBrasiliaIsoDate(),
			diasPagamento: contextoReemissao.diasPagamento,
		});
		concluirCargaItens(
			reemitirAplicadoRef,
			reemitirProntoKey,
			itens.length,
			itensForm,
		);
		// Executa uma vez quando todos os dados da reemissão estiverem prontos.
		// eslint-disable-next-line react-hooks/exhaustive-deps -- chave estável evita reexecução em refetch.
	}, [reemitirProntoKey, revisaoCarga]);

	const notaClonar = dadosClonar?.notaFiscal;

	const clonarProntoKey = useMemo(() => {
		if (
			!clonarId ||
			!dadosClonar?.notaFiscal?.id ||
			!empresa?.id ||
			!empresaFiscal ||
			seriesData === undefined ||
			cfopsSaida === undefined ||
			cfopsEntrada === undefined
		) {
			return null;
		}

		return [
			clonarId,
			dadosClonar.notaFiscal.id,
			empresa.id,
			empresaFiscal.crt,
			dadosClonar.itens.length,
			dadosClonar.notaFiscal.datahoraemissao ?? "",
			dadosClonar.notaFiscal.frete ?? "",
			dadosClonar.notaFiscal.tipofrete ?? "",
			JSON.stringify(dadosClonar.notaFiscal.dadosimportacao ?? null),
		].join(":");
	}, [
		clonarId,
		dadosClonar?.notaFiscal?.id,
		dadosClonar?.itens.length,
		dadosClonar?.notaFiscal?.datahoraemissao,
		dadosClonar?.notaFiscal?.frete,
		dadosClonar?.notaFiscal?.tipofrete,
		dadosClonar?.notaFiscal?.dadosimportacao,
		empresa?.id,
		empresaFiscal,
		seriesData,
		cfopsSaida,
		cfopsEntrada,
	]);

	useEffect(() => {
		if (!clonarProntoKey || !dadosClonar || !empresa || !empresaFiscal) {
			return;
		}

		const { notaFiscal, itens } = dadosClonar;

		if (clonarAplicadoRef.current === clonarProntoKey) return;

		if (!itens.length) {
			toast.error("A NF-e de origem não possui itens para clonar.");
			router.replace(`/nota-fiscal-venda/${notaFiscal.id}`);
			return;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal.crt);
		const seriesAtivasClone = (seriesData ?? []).filter(
			(s) => s.ativo && s.modelo === "55",
		);

		const itensForm = itens.map((item) =>
			mapearItemNotaReemissaoParaForm(item, usaCsosn, referenciasCfopEmissao()),
		);

		const primeiroCfop = itensForm[0]?.cfop;
		if (primeiroCfop) setCfopSaida(primeiroCfop);

		const contextoClone = resolverContextoReemissaoNfe(notaFiscal);
		const ehDevolucaoClone =
			notaFiscal.finalidadeemissaonfe === 4 ||
			!!notaFiscal.chavedocumentoreferenciado ||
			!!contextoClone.documentoReferenciado;
		setFormaPagamento(ehDevolucaoClone ? "90" : contextoClone.formaPagamento);

		const cfopClone =
			cfopsSaida?.find((c) => c.codigo === primeiroCfop) ??
			cfopsEntrada?.find((c) => c.codigo === primeiroCfop);
		const natOpClone = (
			contextoClone.natOp?.trim() ||
			cfopClone?.descricao?.trim() ||
			(primeiroCfop ? `Venda CFOP ${primeiroCfop}` : "VENDA")
		).slice(0, 60);

		const serieEncontrada =
			(contextoClone.idserienfe
				? seriesAtivasClone.find((s) => s.id === contextoClone.idserienfe)
				: undefined) ??
			seriesAtivasClone.find((s) => {
				if (s.serie === notaFiscal.serie) return true;
				const numeroSerie = Number(s.serie);
				const numeroNota = Number(notaFiscal.serie);
				return (
					Number.isFinite(numeroSerie) &&
					Number.isFinite(numeroNota) &&
					numeroSerie === numeroNota
				);
			}) ??
			seriesAtivasClone.find((s) => s.padrao);

		const origemLabel = [notaFiscal.serie, notaFiscal.numeronotafiscal]
			.filter(Boolean)
			.join("-");
		const infoBase = contextoClone.informacoesAdicionais?.trim() ?? "";
		const infoClone = (
			origemLabel
				? infoBase
					? `${infoBase}\nClonada a partir da NF-e ${origemLabel}.`
					: `Clonada a partir da NF-e ${origemLabel}.`
				: infoBase
		).slice(0, 2000);

		resetarFormularioEmissao({
			idempresa: empresa.id,
			iddestinatario: notaFiscal.identidade ?? undefined,
			idserienfe: serieEncontrada?.id,
			confirmarProducao: false,
			natOp: natOpClone,
			indPres:
				contextoClone.indPres != null &&
				isIndPresNfeValido(contextoClone.indPres)
					? contextoClone.indPres
					: IND_PRES_NFE_PADRAO,
			idDest:
				contextoClone.idDest != null && isIdDestNfeValido(contextoClone.idDest)
					? contextoClone.idDest
					: undefined,
			itens: itensForm,
			totais: {
				...contextoClone.totais,
				desconto: descontoGlobalAoReabrirNota(
					contextoClone.totais.desconto ?? 0,
					Number(notaFiscal.descontosubtotal ?? 0),
					itensForm,
				),
			},
			transporte: contextoClone.transporte,
			informarEnderecoEntregaManual:
				contextoClone.informarEnderecoEntregaManual,
			enderecoEntrega: contextoClone.enderecoEntrega,
			localEntrega: contextoClone.localEntrega,
			informacoesAdicionais: infoClone || undefined,
			documentoReferenciado: contextoClone.documentoReferenciado,
			idtipodocumento: contextoClone.idtipodocumento,
			idcondicaopagto: contextoClone.idcondicaopagto,
			idplanocontas: contextoClone.idplanocontas,
			idlocalestoque: contextoClone.idlocalestoque,
			gerarFinanceiro: ehDevolucaoClone ? false : contextoClone.gerarFinanceiro,
			gerarEstoque: contextoClone.gerarEstoque,
			dataFaturamento: contextoClone.dataFaturamento ?? hojeBrasiliaIsoDate(),
			diasPagamento: contextoClone.diasPagamento,
		});
		concluirCargaItens(
			clonarAplicadoRef,
			clonarProntoKey,
			itens.length,
			itensForm,
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- chave estável evita reexecução em refetch.
	}, [clonarProntoKey, revisaoCarga]);

	const notaRascunho = dadosRascunho?.notaFiscal;

	const rascunhoProntoKey = useMemo(() => {
		if (
			!rascunhoId ||
			!dadosRascunho?.notaFiscal?.id ||
			!empresa?.id ||
			!empresaFiscal ||
			seriesData === undefined ||
			cfopsSaida === undefined ||
			cfopsEntrada === undefined
		) {
			return null;
		}

		return [
			rascunhoId,
			dadosRascunho.notaFiscal.id,
			empresa.id,
			JSON.stringify(dadosRascunho.notaFiscal.dadosimportacao ?? null),
			dadosRascunho.itens.length,
		].join(":");
	}, [
		rascunhoId,
		dadosRascunho?.notaFiscal?.id,
		dadosRascunho?.notaFiscal?.dadosimportacao,
		dadosRascunho?.itens.length,
		empresa?.id,
		empresaFiscal,
		seriesData,
		cfopsSaida,
		cfopsEntrada,
	]);

	useEffect(() => {
		if (!rascunhoProntoKey || !dadosRascunho || !empresa || !empresaFiscal) {
			return;
		}

		const { notaFiscal, itens } = dadosRascunho;

		if (rascunhoAplicadoRef.current === rascunhoProntoKey) return;

		if (notaFiscal.status !== NFE_STATUS.RASCUNHO) {
			toast.error("Esta nota não é um rascunho editável.");
			router.replace(`/nota-fiscal-venda/${notaFiscal.id}`);
			return;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal.crt);
		const itensForm = itens.map((item) =>
			mapearItemNotaReemissaoParaForm(item, usaCsosn, referenciasCfopEmissao()),
		);

		const primeiroCfop = itensForm[0]?.cfop;
		if (primeiroCfop) setCfopSaida(primeiroCfop);

		const contexto = resolverContextoReemissaoNfe(notaFiscal);
		const ehDevolucao =
			notaFiscal.finalidadeemissaonfe === 4 ||
			!!notaFiscal.chavedocumentoreferenciado ||
			!!contexto.documentoReferenciado;
		setFormaPagamento(ehDevolucao ? "90" : contexto.formaPagamento);

		const cfopReemissao =
			cfopsSaida?.find((c) => c.codigo === primeiroCfop) ??
			cfopsEntrada?.find((c) => c.codigo === primeiroCfop);
		const natOpRascunho = (
			contexto.natOp?.trim() ||
			cfopReemissao?.descricao?.trim() ||
			(primeiroCfop ? `Venda CFOP ${primeiroCfop}` : "Rascunho NF-e")
		).slice(0, 60);

		resetarFormularioEmissao({
			idempresa: empresa.id,
			idnotafiscal: notaFiscal.id,
			iddestinatario: notaFiscal.identidade ?? undefined,
			idserienfe: uuidValido(contexto.idserienfe)
				? contexto.idserienfe
				: undefined,
			confirmarProducao: false,
			natOp: natOpRascunho,
			indPres:
				contexto.indPres != null && isIndPresNfeValido(contexto.indPres)
					? contexto.indPres
					: IND_PRES_NFE_PADRAO,
			idDest:
				contexto.idDest != null && isIdDestNfeValido(contexto.idDest)
					? contexto.idDest
					: undefined,
			itens: itensForm,
			totais: {
				...contexto.totais,
				desconto: descontoGlobalAoReabrirNota(
					contexto.totais.desconto ?? 0,
					Number(notaFiscal.descontosubtotal ?? 0),
					itensForm,
				),
			},
			transporte: contexto.transporte,
			informarEnderecoEntregaManual: contexto.informarEnderecoEntregaManual,
			enderecoEntrega: contexto.enderecoEntrega,
			localEntrega: contexto.localEntrega,
			informacoesAdicionais: contexto.informacoesAdicionais,
			documentoReferenciado: contexto.documentoReferenciado,
			idtipodocumento: contexto.idtipodocumento,
			idcondicaopagto: contexto.idcondicaopagto,
			idplanocontas: contexto.idplanocontas,
			idlocalestoque: contexto.idlocalestoque,
			gerarFinanceiro: ehDevolucao ? false : contexto.gerarFinanceiro,
			gerarEstoque: contexto.gerarEstoque,
			dataFaturamento: contexto.dataFaturamento ?? hojeBrasiliaIsoDate(),
			diasPagamento: contexto.diasPagamento,
		});
		concluirCargaItens(
			rascunhoAplicadoRef,
			rascunhoProntoKey,
			itens.length,
			itensForm,
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- chave estável evita reexecução em refetch.
	}, [rascunhoProntoKey, revisaoCarga]);

	const pedidoProntoKey = useMemo(() => {
		if (
			!pedidoId ||
			!contextoPedido?.iddav ||
			!empresa?.id ||
			!empresaFiscal ||
			cfopsSaida === undefined
		) {
			return null;
		}

		return [
			pedidoId,
			contextoPedido.iddav,
			empresa.id,
			contextoPedido.itens.length,
			contextoPedido.pendencias.join("|"),
		].join(":");
	}, [
		pedidoId,
		contextoPedido?.iddav,
		contextoPedido?.itens.length,
		contextoPedido?.pendencias,
		empresa?.id,
		empresaFiscal,
		cfopsSaida,
	]);

	useEffect(() => {
		if (!pedidoProntoKey || !contextoPedido || !empresa || !empresaFiscal) {
			return;
		}

		if (pedidoAplicadoRef.current === pedidoProntoKey) return;

		if (contextoPedido.pendencias.length > 0) {
			toast.error("Pedido com pendências para emissão", {
				description: contextoPedido.pendencias.join("; "),
			});
		}

		if (contextoPedido.itens.length === 0) {
			return;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal.crt);
		const itensForm = contextoPedido.itens.map((item) =>
			prepararItemEmissaoFormulario(
				{
					idproduto: item.idproduto,
					codigoProduto: item.codigoProduto,
					descricao: item.descricao,
					ncm: item.ncm,
					cfop: item.cfop,
					unidade: item.unidade,
					quantidade: item.quantidade,
					valorUnitario: item.valorUnitario,
					desconto: item.desconto ?? 0,
					cst: item.cst,
					csosn: item.csosn,
					orig: item.orig ?? 0,
				},
				usaCsosn,
			),
		);

		const primeiroCfop = itensForm[0]?.cfop;
		if (primeiroCfop) {
			setCfopSaida(primeiroCfop);
			const cfop = cfopsSaida?.find((c) => c.codigo === primeiroCfop);
			form.setValue(
				"natOp",
				(cfop?.descricao?.trim() || `Venda CFOP ${primeiroCfop}`).slice(0, 60),
				{ shouldValidate: true },
			);
		}

		if (contextoPedido.formaPagamentoNfe) {
			setFormaPagamento(contextoPedido.formaPagamentoNfe);
		}

		resetarFormularioEmissao({
			idempresa: empresa.id,
			iddav: contextoPedido.iddav,
			iddavs: [contextoPedido.iddav],
			iddestinatario: contextoPedido.iddestinatario,
			confirmarProducao: false,
			natOp: form.getValues("natOp"),
			indPres:
				nfeConfiguracao?.ultimoindpres != null &&
				isIndPresNfeValido(nfeConfiguracao.ultimoindpres)
					? nfeConfiguracao.ultimoindpres
					: IND_PRES_NFE_PADRAO,
			itens: itensForm,
			totais: {
				frete: 0,
				seguro: 0,
				desconto: contextoPedido.totais?.desconto ?? 0,
				outrasDespesas: 0,
			},
			informacoesAdicionais: contextoPedido.informacoesAdicionais ?? "",
			idtipodocumento: contextoPedido.idtipodocumento,
			idcondicaopagto: contextoPedido.idcondicaopagto,
			idlocalestoque: contextoPedido.idlocalestoque,
			gerarFinanceiro: contextoPedido.gerarFinanceiro,
			gerarEstoque: contextoPedido.gerarEstoque,
		});
		concluirCargaItens(
			pedidoAplicadoRef,
			pedidoProntoKey,
			contextoPedido.itens.length,
			itensForm,
		);
		form.setValue(
			"informacoesAdicionais",
			contextoPedido.informacoesAdicionais ?? "",
			{ shouldDirty: false },
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- chave estável evita reexecução em refetch.
	}, [pedidoProntoKey, revisaoCarga]);

	const loteProntoKey = useMemo(() => {
		if (
			!isLotePedidos ||
			!contextoLote?.iddavs?.length ||
			!empresa?.id ||
			!empresaFiscal ||
			cfopsSaida === undefined
		) {
			return null;
		}

		return [
			contextoLote.iddavs.join(","),
			empresa.id,
			contextoLote.itens.length,
			contextoLote.pendencias.join("|"),
		].join(":");
	}, [
		isLotePedidos,
		contextoLote?.iddavs,
		contextoLote?.itens.length,
		contextoLote?.pendencias,
		empresa?.id,
		empresaFiscal,
		cfopsSaida,
	]);

	useEffect(() => {
		if (!loteProntoKey || !contextoLote || !empresa || !empresaFiscal) {
			return;
		}

		if (pedidoAplicadoRef.current === loteProntoKey) return;

		if (contextoLote.pendencias.length > 0) {
			toast.error("Pedidos com pendências para emissão", {
				description: contextoLote.pendencias.join("; "),
			});
		}

		if (contextoLote.avisos && contextoLote.avisos.length > 0) {
			toast.warning("Atenção nos pedidos selecionados", {
				description: contextoLote.avisos.join("; "),
			});
		}

		if (contextoLote.itens.length === 0) {
			return;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal.crt);
		const itensForm = contextoLote.itens.map((item) =>
			prepararItemEmissaoFormulario(
				{
					idproduto: item.idproduto,
					codigoProduto: item.codigoProduto,
					descricao: item.descricao,
					ncm: item.ncm,
					cfop: item.cfop,
					unidade: item.unidade,
					quantidade: item.quantidade,
					valorUnitario: item.valorUnitario,
					desconto: item.desconto ?? 0,
					cst: item.cst,
					csosn: item.csosn,
					orig: item.orig ?? 0,
				},
				usaCsosn,
			),
		);

		const primeiroCfop = itensForm[0]?.cfop;
		if (primeiroCfop) {
			setCfopSaida(primeiroCfop);
			const cfop = cfopsSaida?.find((c) => c.codigo === primeiroCfop);
			form.setValue(
				"natOp",
				(cfop?.descricao?.trim() || `Venda CFOP ${primeiroCfop}`).slice(0, 60),
				{ shouldValidate: true },
			);
		}

		if (contextoLote.formaPagamentoNfe) {
			setFormaPagamento(contextoLote.formaPagamentoNfe);
		}

		resetarFormularioEmissao({
			idempresa: empresa.id,
			iddav: contextoLote.iddavs[0],
			iddavs: contextoLote.iddavs,
			codigosPedidos: contextoLote.codigosPedidos,
			iddestinatario: contextoLote.iddestinatario,
			confirmarProducao: false,
			natOp: form.getValues("natOp"),
			indPres:
				nfeConfiguracao?.ultimoindpres != null &&
				isIndPresNfeValido(nfeConfiguracao.ultimoindpres)
					? nfeConfiguracao.ultimoindpres
					: IND_PRES_NFE_PADRAO,
			itens: itensForm,
			totais: {
				frete: 0,
				seguro: 0,
				desconto: contextoLote.totais?.desconto ?? 0,
				outrasDespesas: 0,
			},
			informacoesAdicionais: contextoLote.informacoesAdicionais ?? "",
			idtipodocumento: contextoLote.idtipodocumento,
			idcondicaopagto: contextoLote.idcondicaopagto,
			idlocalestoque: contextoLote.idlocalestoque,
			gerarFinanceiro: contextoLote.gerarFinanceiro,
			gerarEstoque: contextoLote.gerarEstoque,
		});
		concluirCargaItens(
			pedidoAplicadoRef,
			loteProntoKey,
			contextoLote.itens.length,
			itensForm,
		);
		form.setValue(
			"informacoesAdicionais",
			contextoLote.informacoesAdicionais ?? "",
			{ shouldDirty: false },
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- chave estável evita reexecução em refetch.
	}, [loteProntoKey, revisaoCarga]);

	const cfopsOperacao = isDevolucaoVenda ? cfopsEntrada : cfopsSaida;

	const codigoRejeicaoAnterior = notaReemitir
		? obterCodigoRejeicaoNota(notaReemitir)
		: null;
	const motivoRejeicaoAnterior = notaReemitir
		? obterMotivoRejeicaoNota(notaReemitir)
		: null;

	const opcoesDestinatario = useMemo(
		() => [
			{ value: "_nenhum", label: "Consumidor Final (sem identificação)" },
			...entidades.map((e) => ({
				value: e.id,
				label: `${e.razaosocial ?? e.nome} — ${e.cnpjcpf}`,
			})),
		],
		[entidades],
	);

	async function recalcularPrecosItensAposNatureza(
		codigoNovo: string,
		snapshot: {
			cfopAnterior: string;
			natOpAnterior: string;
			itensOriginais: EmissaoNfeFormData["itens"];
		},
	) {
		const itens = form.getValues("itens") ?? [];
		if (itens.length === 0) return;

		const cfopNovo = cfopsOperacao?.find((c) => c.codigo === codigoNovo);
		const tipovalorpreco = cfopNovo?.tipovalorpreco ?? null;
		const cacheProdutos = new Map<
			string,
			Awaited<ReturnType<typeof produtosService.buscar>>
		>();
		const proximos = [...itens];
		const fila: number[] = [];

		for (let indice = 0; indice < proximos.length; indice += 1) {
			const item = proximos[indice];
			if (!item?.idproduto) continue;

			let produto = cacheProdutos.get(item.idproduto);
			if (!produto) {
				try {
					produto = await produtosService.buscar(item.idproduto);
					cacheProdutos.set(item.idproduto, produto);
				} catch {
					toast.error(
						`Não foi possível recarregar o produto ${item.descricao} para atualizar o preço.`,
					);
					continue;
				}
			}

			const resultado = recalcularItemNotaPorTipoValorPreco({
				item,
				produto,
				tipovalorpreco,
			});
			if (resultado.precisaPrecoInsercao) {
				fila.push(indice);
				continue;
			}
			proximos[indice] = resultado.item;
		}

		replaceItens(proximos);

		if (fila.length > 0) {
			setRecalcPrecoPendente({
				...snapshot,
				itensAtuais: proximos,
				fila,
			});
		}
	}

	async function aplicarCfopNatureza(codigo: string, propagarItens: boolean) {
		const snapshot = {
			cfopAnterior: cfopSaida,
			natOpAnterior: form.getValues("natOp") ?? "",
			itensOriginais: [...(form.getValues("itens") ?? [])],
		};
		setCfopSaida(codigo);
		const cfop = cfopsOperacao?.find((c) => c.codigo === codigo);
		form.setValue("natOp", (cfop?.descricao ?? codigo).slice(0, 60), {
			shouldValidate: true,
		});
		if (!tipoDevolucao && naturezaSugereSemFinanceiro(cfop)) {
			form.setValue("gerarFinanceiro", false);
		}
		if (tipoDevolucao) {
			form.setValue("documentoReferenciado", {
				...form.getValues("documentoReferenciado"),
				tipoDevolucao,
			});
		}
		if (propagarItens) {
			const itens = form.getValues("itens") ?? [];
			if (itens.length > 0) {
				const usaCsosn = empresaUsaCsosn(empresaFiscal?.crt ?? 3);
				const natureza = naturezaPorCodigoCfop(codigo, cfopsOperacao ?? []);
				replaceItens(
					itens.map((item) =>
						aplicarTributacaoPadraoNaturezaNoItem(
							{ ...item, cfop: codigo },
							natureza,
							usaCsosn,
						),
					),
				);
			}
		}
		await recalcularPrecosItensAposNatureza(codigo, snapshot);
	}

	function selecionarCfopSaida(codigo: string) {
		const itens = form.getValues("itens") ?? [];
		const itensComCfopDiferente = itens.filter((item) => item.cfop !== codigo);

		if (itens.length > 0 && itensComCfopDiferente.length > 0) {
			setCfopPendente(codigo);
			setCfopDialogAberto(true);
			return;
		}

		void aplicarCfopNatureza(codigo, false);
	}

	async function resolverCestCodigoProduto(produto: {
		cestCodigo?: string | null;
		idcest?: string | null;
		cest?: string | number | null;
	}): Promise<string | undefined> {
		const direto = produto.cestCodigo?.replace(/\D/g, "");
		if (direto && direto.length === 7 && !/^0+$/.test(direto)) {
			return direto;
		}

		if (produto.idcest) {
			try {
				const cest = await cestService.buscar(produto.idcest);
				const codigo = cest.codigo?.replace(/\D/g, "") ?? "";
				if (codigo.length === 7 && !/^0+$/.test(codigo)) {
					return codigo;
				}
			} catch {
				// Continua tentando o campo legado abaixo.
			}
		}

		const legado = String(produto.cest ?? "").replace(/\D/g, "");
		if (legado.length === 7 && !/^0+$/.test(legado)) {
			return legado;
		}

		return undefined;
	}

	async function atualizarTributosDosItens() {
		if (!empresa?.id) return;

		const itens = form.getValues("itens") ?? [];
		if (itens.length === 0) {
			toast.error("Adicione itens para atualizar os tributos.");
			return;
		}

		setAtualizandoTributos(true);
		const usaCsosn = empresaUsaCsosn(empresaFiscal?.crt ?? 3);
		const cacheProdutos = new Map<
			string,
			Awaited<ReturnType<typeof produtosService.buscar>>
		>();
		const proximos = [...itens];
		let atualizados = 0;
		let semProduto = 0;
		let falhas = 0;

		try {
			for (let indice = 0; indice < proximos.length; indice += 1) {
				const item = proximos[indice];
				if (!item?.idproduto) {
					semProduto += 1;
					continue;
				}

				let produto = cacheProdutos.get(item.idproduto);
				if (!produto) {
					try {
						produto = await produtosService.buscar(item.idproduto);
						cacheProdutos.set(item.idproduto, produto);
					} catch {
						falhas += 1;
						toast.error(
							`Não foi possível recarregar o produto ${item.descricao} para atualizar os tributos.`,
						);
						continue;
					}
				}

				const cestCodigo = await resolverCestCodigoProduto(produto);
				const natureza = naturezaPorCodigoCfop(
					item.cfop || cfopSaida,
					cfopsOperacao ?? [],
				);
				let itemAtualizado = aplicarTributosAtuaisDoProdutoNoItem({
					item,
					produto,
					usaCsosn,
					natureza,
					cestCodigo,
				});

				const idCfopTributacao = natureza?.id || produto.idcfopsaida;
				if (!itemAtualizado.cst && !itemAtualizado.csosn && idCfopTributacao) {
					try {
						const tributacaoCfop = await produtosService.tributacaoPorCfop(
							empresa.id,
							idCfopTributacao,
						);
						itemAtualizado = {
							...itemAtualizado,
							...mapearTributacaoCfopParaItem(tributacaoCfop, usaCsosn),
						};
					} catch {
						// Mantém o item sem CST quando o CFOP não tiver padrão.
					}
				}

				if (produto.idtaxauf && empresaFiscal?.uf && !usaCsosn) {
					try {
						const taxa = await taxaUfService.buscar(
							produto.idtaxauf,
							empresa.id,
						);
						const valorProduto =
							(itemAtualizado.quantidade || 0) *
							(itemAtualizado.valorUnitario || 0);
						const icmsTaxa = resolverIcmsItemDeTaxaUf(
							taxa,
							empresaFiscal.uf,
							valorProduto,
						);
						itemAtualizado = {
							...itemAtualizado,
							...icmsTaxa,
							...(icmsTaxa.aliquotaIcms != null
								? {
										valorIcms:
											Math.round(
												((icmsTaxa.baseIcms * icmsTaxa.aliquotaIcms) / 100) *
													100,
											) / 100,
									}
								: {}),
						};
					} catch {
						// Mantém ICMS do cadastro quando a taxa UF não estiver disponível.
					}
				}

				proximos[indice] = prepararItemEmissaoFormulario(
					itemAtualizado,
					usaCsosn,
				);
				atualizados += 1;
			}

			replaceItens(proximos);
			await queryClient.invalidateQueries({
				queryKey: ["produtos-emissao"],
			});

			if (atualizados > 0) {
				toast.success(
					atualizados === 1
						? "Tributos do item atualizados com o cadastro do produto."
						: `Tributos de ${atualizados} itens atualizados com o cadastro dos produtos.`,
				);
			}
			if (semProduto > 0) {
				toast.error(
					semProduto === 1
						? "1 item sem produto vinculado não teve os tributos atualizados."
						: `${semProduto} itens sem produto vinculado não tiveram os tributos atualizados.`,
				);
			}
			if (falhas > 0 && atualizados === 0) {
				toast.error("Não foi possível atualizar os tributos dos itens.");
			}
		} finally {
			setAtualizandoTributos(false);
			setAtualizarTributosAberto(false);
		}
	}

	function confirmarPropagacaoCfop(propagar: boolean) {
		if (cfopPendente) {
			void aplicarCfopNatureza(cfopPendente, propagar);
		}
		setCfopDialogAberto(false);
		setCfopPendente(null);
	}

	function confirmarPrecoRecalculoNatureza(valorUnitario: number) {
		if (!recalcPrecoPendente) return;
		const indice = recalcPrecoPendente.fila[0];
		if (indice == null) {
			setRecalcPrecoPendente(null);
			return;
		}
		const itensAtuais = [...recalcPrecoPendente.itensAtuais];
		const itemAtual = itensAtuais[indice];
		if (!itemAtual) {
			setRecalcPrecoPendente(null);
			return;
		}
		itensAtuais[indice] = aplicarValorUnitarioRecalculadoItemNfe(
			itemAtual,
			valorUnitario,
		);
		replaceItens(itensAtuais);
		const filaRestante = recalcPrecoPendente.fila.slice(1);
		if (filaRestante.length === 0) {
			setRecalcPrecoPendente(null);
			return;
		}
		setRecalcPrecoPendente({
			...recalcPrecoPendente,
			itensAtuais,
			fila: filaRestante,
		});
	}

	function cancelarPrecoRecalculoNatureza() {
		if (!recalcPrecoPendente) return;
		setCfopSaida(recalcPrecoPendente.cfopAnterior);
		form.setValue("natOp", recalcPrecoPendente.natOpAnterior, {
			shouldValidate: true,
		});
		replaceItens(recalcPrecoPendente.itensOriginais);
		setRecalcPrecoPendente(null);
	}

	function aplicarReferenciaResolvida(dados: DocumentoReferenciadoResolvido) {
		if (dados.iddestinatarioSugerido) {
			form.setValue("iddestinatario", dados.iddestinatarioSugerido);
		}

		if (dados.itensSugeridos && dados.itensSugeridos.length > 0) {
			const itensImportados = dados.itensSugeridos.map((item) => ({
				idproduto: item.idproduto,
				codigoProduto: item.codigoProduto,
				descricao: item.descricao,
				ncm: item.ncm,
				cfop: item.cfop,
				unidade: item.unidade,
				quantidade: item.quantidade,
				valorUnitario: item.valorUnitario,
				orig: item.orig ?? 0,
				cst: item.situacaotributaria,
				cstPis: item.cstpis,
				cstCofins: item.cstcofins,
				valorIpi: item.valorIpi,
				valorIpiDevol: item.valorIpiDevol,
				baseIcms: item.baseIcms,
				aliquotaIcms: item.aliquotaIcms,
				valorIcms: item.valorIcms,
				baseIcmsSt: item.baseIcmsSt,
				valorIcmsSt: item.valorIcmsSt,
				valorFcpSt: item.valorFcpSt,
				valorFcpStRet: item.valorFcpStRet,
				valorIcmsDesonerado: item.valorIcmsDesonerado,
				valorIcmsMonoRet: item.valorIcmsMonoRet,
				valorIcmsMonoReten: item.valorIcmsMonoReten,
			}));

			replaceItens(itensImportados);

			const cfopAtual = cfopSaida;
			const diverge =
				!!cfopAtual && itensImportados.some((item) => item.cfop !== cfopAtual);

			if (diverge) {
				setCfopPendente(cfopAtual);
				setCfopDialogAberto(true);
			} else {
				const primeiroCfop = itensImportados[0]?.cfop;
				if (primeiroCfop) {
					void aplicarCfopNatureza(primeiroCfop, false);
				}
			}

			toast.info("Itens importados da nota referenciada", {
				description: `${itensImportados.length} item(ns) adicionados.`,
			});
		}
	}

	useEffect(() => {
		if (!empresa?.id) return;

		const notaId = devolverEntradaId ?? devolverVendaId;
		const tipo = devolverVendaId ? "venda" : "compra";
		if (!notaId) return;
		if (devolucaoAplicadaRef.current === notaId) return;

		devolucaoAplicadaRef.current = notaId;

		void resolverReferenciaEmissao({
			idempresa: empresa.id,
			tipoDevolucao: tipo,
			idnotafiscalReferenciada: notaId,
		})
			.then((dados) => {
				form.setValue("documentoReferenciado", {
					tipoDevolucao: tipo,
					idnotafiscalReferenciada: dados.idnotafiscalReferenciada,
					chaveNfe: dados.chave,
				});
				aplicarReferenciaResolvida(dados);
				setFormaPagamento("90");
			})
			.catch((erro) => {
				toast.error("Erro ao carregar nota para devolução", {
					description:
						erro instanceof Error ? erro.message : "Erro desconhecido",
				});
			});
	}, [devolverEntradaId, devolverVendaId, empresa?.id, form]);

	function adicionarItem(
		novoItem: import("@/schemas/nfe-emissao.schema").ItemNfe,
	) {
		if (itemEditando !== null) {
			updateItem(itemEditando.index, novoItem);
			setItemEditando(null);
		} else {
			appendItem(novoItem);
		}
		void form.trigger("itens");
	}

	function removerItem(index: number) {
		removeItem(index);
		void form.trigger("itens");
	}

	function lerItensParaEmissao(): EmissaoNfeFormData["itens"] {
		const daTela = itensVisiveisParaEmissao(itensEmissaoRef.current);
		if (daTela.length > 0) return daTela;
		return itensVisiveisParaEmissao(
			itensFieldsRef.current as EmissaoNfeFormData["itens"],
			lerItensGravados(),
			form.getValues("itens"),
		);
	}

	function resolverItensEmissaoFormulario(
		dados: EmissaoNfeFormData,
	): EmissaoNfeFormData {
		const daTela = itensVisiveisParaEmissao(itensEmissaoRef.current);
		const itens =
			daTela.length > 0
				? daTela
				: itensVisiveisParaEmissao(
						dados.itens,
						itensFieldsRef.current as EmissaoNfeFormData["itens"],
						form.getValues("itens"),
					);
		return { ...dados, itens };
	}

	function abrirEdicao(index: number) {
		setItemEditando({ index });
		setModalItemAberto(true);
	}

	function abrirModalItem() {
		if (!cfopSaida) {
			toast.error("Selecione o CFOP de saída antes de adicionar itens.");
			return;
		}
		setItemEditando(null);
		setModalItemAberto(true);
	}

	const itensImpostosKey = useMemo(
		() =>
			JSON.stringify(
				(itensValue ?? []).map((item) => ({
					idproduto: item.idproduto,
					quantidade: item.quantidade,
					valorUnitario: item.valorUnitario,
					desconto: item.desconto,
					cst: item.cst,
					csosn: item.csosn,
					cstPis: item.cstPis,
					cstCofins: item.cstCofins,
					aliquotaPis: item.aliquotaPis,
					aliquotaCofins: item.aliquotaCofins,
					baseIcms: item.baseIcms,
					aliquotaIcms: item.aliquotaIcms,
					aliquotaIcmsProprioSt: item.aliquotaIcmsProprioSt,
					valorIcms: item.valorIcms,
					valorIpi: item.valorIpi,
					valorIpiDevol: item.valorIpiDevol,
					baseIcmsSt: item.baseIcmsSt,
					valorIcmsSt: item.valorIcmsSt,
					percentualMvaSt: item.percentualMvaSt,
					aliquotaIcmsSt: item.aliquotaIcmsSt,
					aliquotaFcpSt: item.aliquotaFcpSt,
					valorFcpSt: item.valorFcpSt,
					valorFcpStRet: item.valorFcpStRet,
					valorIcmsDesonerado: item.valorIcmsDesonerado,
					valorIcmsMonoRet: item.valorIcmsMonoRet,
					valorIcmsMonoReten: item.valorIcmsMonoReten,
				})),
			),
		[itensValue],
	);

	const totaisComerciaisKey = useMemo(
		() =>
			JSON.stringify({
				frete: freteWatch,
				seguro: seguroWatch,
				desconto: descontoWatch,
				outrasDespesas: outrasDespesasWatch,
			}),
		[freteWatch, seguroWatch, descontoWatch, outrasDespesasWatch],
	);

	const [chaveCalculoDebounced, setChaveCalculoDebounced] = useState(
		`${itensImpostosKey}|${totaisComerciaisKey}`,
	);

	useEffect(() => {
		const chave = `${itensImpostosKey}|${totaisComerciaisKey}`;
		const timer = window.setTimeout(() => setChaveCalculoDebounced(chave), 400);
		return () => window.clearTimeout(timer);
	}, [itensImpostosKey, totaisComerciaisKey]);

	const totaisFiscaisLocais = useMemo(
		() =>
			calcularTotaisFiscaisEmissaoNfe(
				empresaFiscal?.crt ?? 3,
				itensValue ?? [],
				{
					frete: freteWatch,
					seguro: seguroWatch,
					desconto: descontoWatch,
					outrasDespesas: outrasDespesasWatch,
				},
			),
		[
			empresaFiscal?.crt,
			itensImpostosKey,
			freteWatch,
			seguroWatch,
			descontoWatch,
			outrasDespesasWatch,
		],
	);

	const { data: calculoTributosApi } = useQuery({
		queryKey: ["nfe-calcular-tributos", empresa?.id, chaveCalculoDebounced],
		queryFn: () =>
			calcularTributosNfe({
				idempresa: empresa!.id,
				itens: itensValue ?? [],
				totais: {
					frete: freteWatch,
					seguro: seguroWatch,
					desconto: descontoWatch,
					outrasDespesas: outrasDespesasWatch,
				},
			}),
		enabled:
			!!empresa?.id &&
			(itensValue?.length ?? 0) > 0 &&
			chaveCalculoDebounced.length > 0,
		placeholderData: (anterior) => anterior,
		retry: 1,
	});

	const paramsObservacoesDebounced = useMemo(() => {
		try {
			return JSON.parse(chaveObservacoesDebounced) as {
				itens: EmissaoNfeFormData["itens"];
				informacoesAdicionais?: string;
				localEntrega?: EmissaoNfeFormData["localEntrega"];
			};
		} catch {
			return null;
		}
	}, [chaveObservacoesDebounced]);

	const { data: calculoObservacoesApi } = useQuery({
		queryKey: [
			"nfe-calcular-observacoes",
			empresa?.id,
			chaveObservacoesDebounced,
		],
		queryFn: () =>
			calcularObservacoesNfe({
				idempresa: empresa!.id,
				informacoesAdicionais:
					paramsObservacoesDebounced?.informacoesAdicionais,
				itens: paramsObservacoesDebounced?.itens ?? [],
				localEntrega: paramsObservacoesDebounced?.localEntrega,
			}),
		enabled:
			!!empresa?.id &&
			(paramsObservacoesDebounced?.itens?.length ?? 0) > 0 &&
			chaveObservacoesDebounced.length > 0,
		placeholderData: (anterior) => anterior,
		retry: 1,
	});

	const previewObservacoesLegais =
		calculoObservacoesApi?.informacoesAdicionais ?? observacoesComLotes;

	const totaisFiscais: TotaisFiscaisEmissaoNfe =
		calculoTributosApi?.totaisFiscais ?? totaisFiscaisLocais;

	const distribuicaoDescontos = useMemo(
		() => distribuirDescontosEmissaoNfe(itensValue ?? [], descontoWatch ?? 0),
		[itensValue, descontoWatch],
	);
	const totalProdutos = totaisFiscais.totalProdutos;
	const totalFrete = totaisFiscais.frete;
	const totalDesconto = totaisFiscais.desconto;
	const totalNF = totaisFiscais.totalNota;

	const { mutate: gerarPreview, isPending: isPreviewPending } = useMutation({
		mutationFn: previewDanfeNfe,
		onSuccess: (blob) => {
			setErroPreview(null);
			setPdfPreview(blob);
			setModalPreviewAberto(true);
		},
		onError: (erro: Error) => {
			const relatorio = extrairRelatorioFiscalErro(erro);
			if (relatorio) {
				setRelatorioFiscal(relatorio);
			}
			const normalizado = normalizarErroOperacaoNfe(erro.message, "preview");
			setErroPreview(normalizado.card);
			toast.error(normalizado.tituloToast, {
				description: normalizado.descricaoToast,
			});
		},
	});

	const { mutate: emitir, isPending } = useMutation({
		mutationFn: emitirNfe,
		onSuccess: (resultado) => {
			if (resultado.pendencias && resultado.pendencias.length > 0) {
				toast.error("Pré-requisitos incompletos", {
					description: resultado.pendencias.map((p) => p.mensagem).join("; "),
				});
				return;
			}

			void queryClient.invalidateQueries({ queryKey: ["nfe-emitidas"] });
			void queryClient.invalidateQueries({
				queryKey: ["rascunhos-emissao-nfe", empresa?.id],
			});
			void queryClient.invalidateQueries({
				queryKey: ["nfe-configuracao", empresa?.id],
			});
			void queryClient.invalidateQueries({
				queryKey: ["nfe-reemitir", resultado.idnotafiscal],
			});
			void queryClient.invalidateQueries({
				queryKey: ["nfe-detalhe", resultado.idnotafiscal],
			});
			void queryClient.invalidateQueries({
				queryKey: ["nfe-itens", resultado.idnotafiscal],
			});
			if (pedidoId) {
				void queryClient.invalidateQueries({ queryKey: ["pedido", pedidoId] });
				void queryClient.invalidateQueries({ queryKey: ["pedidos"] });
				void queryClient.invalidateQueries({
					queryKey: ["pedido-itens", pedidoId],
				});
			}
			if (isLotePedidos) {
				void queryClient.invalidateQueries({ queryKey: ["pedidos"] });
				for (const id of pedidosIds) {
					void queryClient.invalidateQueries({ queryKey: ["pedido", id] });
					void queryClient.invalidateQueries({
						queryKey: ["pedido-itens", id],
					});
				}
			}

			if (!emissaoFoiAutorizada(resultado)) {
				toast.error(
					`NF-e rejeitada${resultado.cStat ? ` (código ${resultado.cStat})` : ""}`,
					{
						description:
							resultado.xMotivo ?? "Verifique os dados e tente novamente.",
					},
				);

				return;
			}

			toast.success("NF-e emitida com sucesso!", {
				description: resultado.chave ? `Chave: ${resultado.chave}` : undefined,
			});

			if (resultado.integracao) {
				const { parcelasGeradas, lancamentosCaixa, movimentosGerados, avisos } =
					resultado.integracao;
				const partes: string[] = [];
				if (movimentosGerados > 0) {
					partes.push(`${movimentosGerados} movimento(s) de estoque`);
				}
				if (parcelasGeradas > 0) {
					partes.push(`${parcelasGeradas} parcela(s) a receber`);
				}
				if (lancamentosCaixa > 0) {
					partes.push(`${lancamentosCaixa} lançamento(s) no caixa`);
				}
				if (partes.length > 0) {
					toast.info("Integração operacional concluída", {
						description: partes.join("; "),
					});
				}
				if (avisos.length > 0) {
					toast.warning("Integração com avisos", {
						description: avisos.join("; "),
					});
				}
			}

			void abrirDanfeNfe(resultado.idnotafiscal).catch((erro) => {
				toast.warning("NF-e emitida, mas não foi possível abrir o DANFE", {
					description:
						erro instanceof Error ? erro.message : "Erro desconhecido",
				});
			});

			const idDest = form.getValues("iddestinatario");
			setNotaEmitidaId(resultado.idnotafiscal);
			setEmailClientePosEmissao(null);

			if (idDest) {
				void entidadesService
					.buscar(idDest)
					.then((entidade) => {
						setEmailClientePosEmissao(entidade.email?.trim() || null);
						setModalEmailAberto(true);
					})
					.catch(() => {
						setModalEmailAberto(true);
					});
			} else {
				setModalEmailAberto(true);
			}
		},
		onError: (erro) => {
			const relatorio = extrairRelatorioFiscalErro(erro);
			if (relatorio) {
				setRelatorioFiscal(relatorio);
			}
			toast.error("Erro ao emitir NF-e", {
				description: erro instanceof Error ? erro.message : "Erro desconhecido",
			});
		},
	});

	const { mutate: salvarRascunho, isPending: isSalvandoRascunho } = useMutation(
		{
			mutationFn: salvarRascunhoEmissaoNfe,
			onSuccess: () => {
				void queryClient.invalidateQueries({
					queryKey: ["rascunhos-emissao-nfe", empresa?.id],
				});
				toast.success("Rascunho salvo");
				fecharAposSalvar("/nota-fiscal-venda");
			},
			onError: (erro: Error) => {
				toast.error("Erro ao salvar rascunho", {
					description: erro.message,
				});
			},
		},
	);

	const { mutate: descartarRascunho, isPending: isDescartandoRascunho } =
		useMutation({
			mutationFn: async () => {
				if (!empresa || !rascunhoId) {
					throw new Error("Rascunho não identificado");
				}
				await excluirRascunhoEmissaoNfe(rascunhoId, empresa.id);
			},
			onSuccess: () => {
				void queryClient.invalidateQueries({
					queryKey: ["rascunhos-emissao-nfe", empresa?.id],
				});
				toast.success("Rascunho descartado");
				fecharAposCancelar("/nota-fiscal-venda");
			},
			onError: (erro: Error) => {
				toast.error("Erro ao descartar rascunho", {
					description: erro.message,
				});
			},
		});

	function validarDadosVisiveisEmissao(): EmissaoNfeFormData | null {
		const itens = lerItensParaEmissao();

		if (itens.length === 0) {
			toast.error("Informe ao menos um item na nota.", {
				description: "Adicione produtos na seção Itens antes de emitir.",
			});
			return null;
		}

		const gravados = form.getValues("itens");
		if (!Array.isArray(gravados) || gravados.length === 0) {
			form.setValue("itens", itens, {
				shouldValidate: false,
				shouldDirty: false,
			});
		}

		form.clearErrors("itens");
		const valores = form.getValues();
		const parsed = emissaoNfeFormSchema.safeParse({
			...valores,
			idempresa: empresa?.id || valores.idempresa,
			itens,
		});

		if (!parsed.success) {
			const issue = parsed.error.issues[0];
			const caminho = issue?.path.length ? `${issue.path.join(".")}: ` : "";
			toast.error("Não foi possível emitir a NF-e", {
				description: issue
					? `${caminho}${issue.message}`
					: "Verifique os campos obrigatórios da nota.",
			});
			return null;
		}

		return parsed.data;
	}

	function montarDadosEmissaoFormulario(
		dadosEntrada: EmissaoNfeFormData,
	): EmissaoNfeFormData | null {
		const dados = resolverItensEmissaoFormulario(dadosEntrada);

		if ((dados.itens?.length ?? 0) === 0) {
			toast.error("Informe ao menos um item na nota.", {
				description: "Adicione produtos na seção Itens antes de emitir.",
			});
			return null;
		}

		if (!cfopSaida) {
			toast.error("Selecione o CFOP de saída (natureza da operação).");
			return null;
		}

		if (!empresa?.id) {
			toast.error("Selecione uma empresa para emitir a NF-e.");
			return null;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal?.crt ?? 3);
		const dadosNormalizados: EmissaoNfeFormData = {
			...dados,
			idempresa: empresa.id,
			idserienfe: serieSelecionada?.id,
			idnotafiscal: clonarId
				? undefined
				: reemitirId
					? (dados.idnotafiscal ?? reemitirId)
					: rascunhoId
						? (dados.idnotafiscal ?? rascunhoId)
						: dados.idnotafiscal,
			itens: dados.itens.map((item) =>
				prepararItemEmissaoFormulario(item, usaCsosn),
			),
			localEntrega: dados.localEntrega
				? {
						...dados.localEntrega,
						uf: dados.localEntrega.uf.trim().toUpperCase(),
						cep: dados.localEntrega.cep.replace(/\D/g, ""),
					}
				: undefined,
		};

		if (exigeLocalEntregaInterestadual) {
			const local = dadosNormalizados.localEntrega;
			if (
				!local?.nomeEvento?.trim() ||
				!local.dataInicioEvento?.trim() ||
				!local.dataFimEvento?.trim() ||
				!local.fundamentoLegal?.trim() ||
				!local?.logradouro?.trim() ||
				!local.numero?.trim() ||
				!local.bairro?.trim() ||
				!local.codigoMunicipio?.trim() ||
				!local.municipio?.trim() ||
				!local.uf?.trim()
			) {
				toast.error(
					"Informe o endereço completo da feira para a remessa interestadual.",
				);
				return null;
			}

			if (local.dataFimEvento < local.dataInicioEvento) {
				toast.error(
					"A data final da feira deve ser igual ou posterior à data inicial.",
				);
				return null;
			}

			if (
				local.uf.trim().toUpperCase() ===
				empresaFiscal?.uf?.trim().toUpperCase()
			) {
				toast.error(
					"A UF da feira deve ser diferente da UF do emitente para o CFOP interestadual.",
				);
				return null;
			}
		}

		if (isOperacaoDevolucao) {
			const chave =
				dadosNormalizados.documentoReferenciado?.chaveNfe?.replace(/\D/g, "") ??
				"";
			if (
				chave.length !== 44 &&
				!dadosNormalizados.documentoReferenciado?.idnotafiscalReferenciada
			) {
				toast.error(
					`${
						LABEL_TIPO_DEVOLUCAO[tipoDevolucaoAtivo ?? "compra"]
					} exige referência à NF-e original. Valide a nota, chave ou XML.`,
				);
				return null;
			}
		}

		const cfopSelecionado = cfopsOperacao?.find((c) => c.codigo === cfopSaida);
		const natOp =
			dadosNormalizados.natOp?.trim() ||
			cfopSelecionado?.descricao?.trim()?.slice(0, 60) ||
			`Venda CFOP ${cfopSaida}`.slice(0, 60);

		return {
			...dadosNormalizados,
			natOp,
			totaisInformados: {
				vProd: totaisFiscais.totalProdutos,
				vNF: totaisFiscais.totalNota,
				vDesc: totaisFiscais.desconto,
				vFrete: totaisFiscais.frete,
				vSeg: totaisFiscais.seguro,
				vOutro: totaisFiscais.outrasDespesas,
			},
			documentoReferenciado: isOperacaoDevolucao
				? {
						...dadosNormalizados.documentoReferenciado,
						tipoDevolucao: tipoDevolucaoAtivo ?? undefined,
					}
				: dadosNormalizados.documentoReferenciado,
			pagamento: montarPagamentoEmissaoNfe(formaPagamento, totalNF, {
				forcarSemPagamento: isOperacaoDevolucao,
			}),
			...montarPayloadIntegracaoEmissao(
				dadosNormalizados,
				totalNF,
				isOperacaoDevolucao,
			),
		};
	}

	function handlePreview() {
		const dadosValidos = validarDadosVisiveisEmissao();
		if (!dadosValidos) return;
		const dados = montarDadosEmissaoFormulario(dadosValidos);
		if (!dados) return;
		setErroPreview(null);
		gerarPreview(dados);
	}

	function handleSubmit(dadosBrutos: EmissaoNfeFormData) {
		const dados = resolverItensEmissaoFormulario(dadosBrutos);
		const dadosComPagamento = montarDadosEmissaoFormulario(dados);
		if (!dadosComPagamento) return;

		if (
			!isOperacaoDevolucao &&
			dadosComPagamento.gerarFinanceiro &&
			!dadosComPagamento.idtipodocumento &&
			!dadosComPagamento.idcondicaopagto
		) {
			toast.error(
				"Informe o meio de pagamento (ERP) ou a condição de pagamento para gerar o financeiro.",
			);
			return;
		}

		emitir({ ...dadosComPagamento, confirmarProducao: true });
	}

	function montarDadosRascunhoFormulario(
		dados: EmissaoNfeFormData,
	): EmissaoNfeFormData | null {
		if (!empresa?.id) {
			toast.error("Selecione uma empresa para salvar o rascunho.");
			return null;
		}

		const usaCsosn = empresaUsaCsosn(empresaFiscal?.crt ?? 3);
		const cfopSelecionado = cfopSaida
			? cfopsOperacao?.find((c) => c.codigo === cfopSaida)
			: undefined;
		const natOp =
			dados.natOp?.trim() ||
			cfopSelecionado?.descricao?.trim()?.slice(0, 60) ||
			(dados.itens[0]?.cfop
				? `Venda CFOP ${dados.itens[0].cfop}`.slice(0, 60)
				: "Rascunho NF-e");

		return {
			...dados,
			idempresa: empresa.id,
			idnotafiscal: rascunhoId
				? (dados.idnotafiscal ?? rascunhoId)
				: dados.idnotafiscal,
			idserienfe: serieSelecionada?.id,
			totais: {
				frete: Number(dados.totais?.frete ?? 0),
				seguro: Number(dados.totais?.seguro ?? 0),
				desconto: Number(dados.totais?.desconto ?? 0),
				outrasDespesas: Number(dados.totais?.outrasDespesas ?? 0),
			},
			natOp,
			itens: dados.itens.map((item) =>
				prepararItemEmissaoFormulario(item, usaCsosn),
			),
			pagamento: montarPagamentoEmissaoNfe(formaPagamento, totalNF, {
				forcarSemPagamento: isOperacaoDevolucao,
			}),
			...montarPayloadIntegracaoEmissao(dados, totalNF, isOperacaoDevolucao),
		};
	}

	function handleSalvarRascunho() {
		const dados = montarDadosRascunhoFormulario(
			resolverItensEmissaoFormulario(form.getValues()),
		);
		if (!dados) return;
		salvarRascunho(dados);
	}

	if (!empresa) {
		return (
			<div className="flex flex-1 items-center justify-center py-16">
				<p className="text-muted-foreground">
					Selecione uma empresa para emitir uma NF-e.
				</p>
			</div>
		);
	}

	const ambienteLabel = nfeConfiguracao?.ambiente
		? (NFE_AMBIENTE_LABELS[nfeConfiguracao.ambiente] ?? "—")
		: "Configuração pendente";

	return (
		<div className="flex flex-1 flex-col">
			{/* ── Cabeçalho da página ─────────────────────────────────────────── */}
			<div className="border-b bg-background px-4 sm:px-6 lg:px-8 py-4">
				<div className="max-w-7xl mx-auto flex items-center gap-3">
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Voltar"
						onClick={() =>
							fecharAposCancelar(
								pedidoId
									? `/pedidos/${pedidoId}`
									: isLotePedidos
										? "/pedidos"
										: "/nota-fiscal-venda",
							)
						}
					>
						<ArrowLeft className="h-5 w-5" />
					</Button>
					<div className="flex-1 min-w-0">
						<h1 className="text-lg font-semibold leading-tight">
							{rascunhoId && notaRascunho
								? "Continuar rascunho de NF-e"
								: clonarId && notaClonar
									? `Clonar NF-e ${[notaClonar.serie, notaClonar.numeronotafiscal].filter(Boolean).join("-")}`
									: reemitirId && notaReemitir
										? `Reemitir NF-e ${notaReemitir.serie}-${notaReemitir.numeronotafiscal}`
										: isLotePedidos
											? `Emitir NF-e de ${pedidosIds.length} pedidos`
											: pedidoId
												? "Emitir NF-e do pedido"
												: "Nova NF-e — Modelo 55"}
						</h1>
						<p className="text-xs text-muted-foreground truncate">
							{rascunhoId && notaRascunho
								? "Rascunho salvo — revise e emita quando estiver pronto"
								: clonarId && notaClonar
									? `Nova numeração · origem série ${notaClonar.serie}, nº ${notaClonar.numeronotafiscal}`
									: reemitirId && notaReemitir
										? `Mesma numeração: série ${notaReemitir.serie}, nº ${notaReemitir.numeronotafiscal}`
										: isLotePedidos
											? contextoLote?.codigosPedidos?.length
												? `Pedidos ${contextoLote.codigosPedidos.join(", ")} · revise e transmita a NF-e`
												: `${pedidosIds.length} pedidos · revise e transmita a NF-e`
											: pedidoId
												? `Pedido ${pedidoId.slice(0, 8)} · revise e transmita a NF-e`
												: serieSelecionada
													? `Série ${serieSelecionada.serie} · Próximo nº ${serieSelecionada.numeroproximo}`
													: "Nenhuma série selecionada"}
							{" · "}
							<span
								className={
									nfeConfiguracao?.ambiente === 1
										? "text-red-600 font-medium"
										: "text-yellow-600 font-medium"
								}
							>
								{ambienteLabel}
							</span>
						</p>
					</div>
				</div>
			</div>

			{/* ── Conteúdo rolável ────────────────────────────────────────────── */}
			<div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-24 space-y-0">
				{(pedidoId || isLotePedidos) && (
					<div
						className={`mb-6 rounded-lg border p-4 text-sm space-y-2 ${
							(
								pedidoId &&
									(erroContextoPedido ||
										(!carregandoPedido && contextoPedido?.itens.length === 0))
							) ||
							(
								isLotePedidos &&
									(erroContextoLote ||
										(!carregandoLote && contextoLote?.itens.length === 0))
							)
								? "border-destructive/40 bg-destructive/5 text-destructive"
								: "border-blue-200 bg-blue-50 text-blue-950"
						}`}
					>
						<p className="font-medium">
							{pedidoId
								? carregandoPedido
									? "Carregando dados do pedido..."
									: erroContextoPedido
										? "Não foi possível carregar o pedido"
										: contextoPedido?.itens.length === 0
											? "Pedido sem itens válidos para emissão"
											: "Dados importados do pedido"
								: carregandoLote
									? "Carregando dados dos pedidos..."
									: erroContextoLote
										? "Não foi possível carregar os pedidos"
										: contextoLote?.itens.length === 0
											? "Pedidos sem itens válidos para emissão"
											: `Dados importados de ${pedidosIds.length} pedidos`}
						</p>
						{pedidoId && !carregandoPedido && erroContextoPedido && (
							<p>
								Verifique se o pedido está salvo e tente novamente pelo botão
								Faturar.
							</p>
						)}
						{isLotePedidos && !carregandoLote && erroContextoLote && (
							<p>
								Verifique se os pedidos pertencem ao mesmo cliente, não estão
								cancelados/faturados e tente novamente.
							</p>
						)}
						{pedidoId &&
						!carregandoPedido &&
						!erroContextoPedido &&
						contextoPedido?.pendencias.length ? (
							<p className="text-destructive">
								{contextoPedido.pendencias.join("; ")}
							</p>
						) : null}
						{isLotePedidos &&
						!carregandoLote &&
						!erroContextoLote &&
						contextoLote?.pendencias.length ? (
							<p className="text-destructive">
								{contextoLote.pendencias.join("; ")}
							</p>
						) : null}
						{isLotePedidos &&
						!carregandoLote &&
						!erroContextoLote &&
						contextoLote?.codigosPedidos?.length ? (
							<p>
								Pedidos: {contextoLote.codigosPedidos.join(", ")}. Os códigos
								serão anexados nas observações da NF-e e no contas a receber.
							</p>
						) : null}
						{((pedidoId &&
							!carregandoPedido &&
							!erroContextoPedido &&
							(contextoPedido?.itens.length ?? 0) > 0) ||
							(isLotePedidos &&
								!carregandoLote &&
								!erroContextoLote &&
								(contextoLote?.itens.length ?? 0) > 0)) && (
							<p className="text-blue-800">
								Revise cliente, itens, pagamento e tributação antes de emitir.
								Ao autorizar,{" "}
								{isLotePedidos
									? "os pedidos serão vinculados à NF-e."
									: "o pedido será vinculado à NF-e."}
							</p>
						)}
					</div>
				)}
				{clonarId && (
					<div className="mb-6 rounded-lg border border-blue-300 bg-blue-50 p-4 text-sm text-blue-950 space-y-2">
						<p className="font-medium">
							{carregandoClone
								? "Carregando dados da NF-e para clonagem..."
								: "Você está clonando uma NF-e existente. Será gerada uma nota nova, com numeração própria."}
						</p>
						{!carregandoClone && notaClonar && (
							<p className="text-xs leading-relaxed">
								Origem: série {notaClonar.serie} nº{" "}
								{notaClonar.numeronotafiscal}
								{notaClonar.razaosocial ? ` — ${notaClonar.razaosocial}` : ""}.
							</p>
						)}
					</div>
				)}
				{reemitirId && (
					<div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-2">
						<p className="font-medium">
							{carregandoReemissao
								? "Carregando dados da NF-e para reemissão..."
								: "Você está corrigindo e reemitindo a mesma NF-e. A numeração será mantida."}
						</p>
						{!carregandoReemissao &&
							(codigoRejeicaoAnterior || motivoRejeicaoAnterior) && (
								<div className="text-xs leading-relaxed">
									{codigoRejeicaoAnterior && (
										<p>
											<span className="font-medium">Rejeição anterior:</span>{" "}
											código {codigoRejeicaoAnterior}
										</p>
									)}
									{motivoRejeicaoAnterior && <p>{motivoRejeicaoAnterior}</p>}
								</div>
							)}
					</div>
				)}
				<AvisoAmbienteNfe
					ambiente={nfeConfiguracao?.ambiente}
					className="mb-6"
				/>

				{erroPreview && (
					<CardErroNfe
						titulo={erroPreview.titulo}
						motivo={erroPreview.motivo}
						codigo={erroPreview.codigo}
						instrucao={erroPreview.instrucao}
						className="mb-6"
					/>
				)}

				<form
					id="form-emissao-nfe"
					onSubmit={(evento) => {
						evento.preventDefault();
						const dadosValidos = validarDadosVisiveisEmissao();
						if (!dadosValidos) return;
						handleSubmit(dadosValidos);
					}}
					className="space-y-0"
				>
					{/* ── 1. IDENTIFICAÇÃO ──────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>1. Identificação</FieldLegend>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
								<div className="lg:col-span-4">
									<Field>
										<FieldLabel>Série NF-e</FieldLabel>
										<Controller
											control={form.control}
											name="idserienfe"
											render={({ field }) => (
												<Select
													value={
														uuidValido(field.value) ? field.value : "_padrao"
													}
													onValueChange={(valor) =>
														field.onChange(
															uuidValido(valor) ? valor : undefined,
														)
													}
												>
													<SelectTrigger>
														<SelectValue placeholder="Usar série padrão" />
													</SelectTrigger>
													<SelectContent>
														<SelectItem value="_padrao">
															Usar série padrão
														</SelectItem>
														{seriesAtivas.map((s) => (
															<SelectItem key={s.id} value={s.id}>
																Série {s.serie}
																{s.padrao && " (padrão)"}
																{" — próximo nº "}
																{s.numeroproximo}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											)}
										/>
									</Field>
								</div>

								<div className="lg:col-span-8">
									<Field data-invalid={!cfopSaida}>
										<FieldLabel>
											{isDevolucaoVenda
												? "Natureza da operação (CFOP de entrada — devolução)"
												: "Natureza da operação (CFOP de saída)"}
										</FieldLabel>
										<Combobox
											options={opcoesCfopOperacao}
											value={cfopSaida}
											onChange={selecionarCfopSaida}
											placeholder="Selecionar CFOP de saída..."
											searchPlaceholder="Buscar por código ou descrição..."
											emptyMessage="Nenhum CFOP de saída encontrado."
										/>
										{form.watch("natOp") && (
											<p className="text-xs text-muted-foreground mt-1">
												{form.watch("natOp")}
											</p>
										)}
										{!cfopSaida && (
											<p className="text-xs text-destructive mt-1">
												Selecione o CFOP de saída para definir a natureza da
												operação.
											</p>
										)}
									</Field>
								</div>
							</div>

							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 mt-4">
								<div className="lg:col-span-6">
									<Field>
										<FieldLabel>
											Forma de realização da venda (indPres)
										</FieldLabel>
										<Controller
											control={form.control}
											name="indPres"
											render={({ field }) => (
												<Select
													value={String(field.value ?? IND_PRES_NFE_PADRAO)}
													onValueChange={(valor) =>
														field.onChange(Number(valor))
													}
												>
													<SelectTrigger>
														<SelectValue placeholder="Selecionar forma da venda" />
													</SelectTrigger>
													<SelectContent>
														{OPCOES_IND_PRES_NFE.map((opcao) => (
															<SelectItem key={opcao.value} value={opcao.value}>
																{opcao.label}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											)}
										/>
										<p className="text-xs text-muted-foreground mt-1">
											Indica como a venda ocorreu (balcão, internet, telefone
											etc.). Contribuinte de outra UF só fica em operação
											interna com presencial (indPres=1) e frete 9 — sem
											transporte. Com frete ou venda não presencial, use
											idDest=2 e CFOP 6xxx.
										</p>
									</Field>
								</div>

								<div className="lg:col-span-6">
									<Field>
										<FieldLabel>Destino da operação (idDest)</FieldLabel>
										<Controller
											control={form.control}
											name="idDest"
											render={({ field }) => (
												<Select
													value={String(
														field.value ??
															idDestSugerido?.idDest ??
															ID_DEST_NFE.INTERNA,
													)}
													onValueChange={(valor) =>
														field.onChange(Number(valor))
													}
												>
													<SelectTrigger>
														<SelectValue placeholder="Selecionar destino" />
													</SelectTrigger>
													<SelectContent>
														{OPCOES_ID_DEST_NFE.map((opcao) => (
															<SelectItem key={opcao.value} value={opcao.value}>
																{opcao.label}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
											)}
										/>
										<p className="text-xs text-muted-foreground mt-1">
											Preenchido automaticamente conforme presença, entrega e
											UF. Você pode alterar manualmente; a API valida a
											coerência com o CFOP.
										</p>
										{idDestSugerido &&
											idDestForm != null &&
											idDestForm !== idDestSugerido.idDest && (
												<p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
													Sugestão automática: {idDestSugerido.idDest} —{" "}
													{idDestSugerido.label}
												</p>
											)}
										{idDestIncompativelCfop && (
											<p className="text-xs text-destructive mt-1">
												{idDestForm === 2
													? "CFOP 5xxx incompatível com operação interestadual. Use CFOP 6xxx (ex.: 6102). Retirada no local só com indPres=1, frete 9 (sem transporte) e CFOP 5xxx."
													: idDestForm === 1
														? "CFOP incompatível com operação interna. Use CFOP 5xxx (ex.: 5102) ou ajuste o idDest."
														: "CFOP incompatível com o idDest selecionado."}
											</p>
										)}
									</Field>
								</div>
							</div>

							{exigeLocalEntregaInterestadual && (
								<div className="mt-4 rounded-md border border-amber-500/50 bg-amber-500/5 p-4">
									<div className="mb-4">
										<h3 className="font-medium">
											Local de entrega diferente do destinatário
										</h3>
										<p className="text-xs text-muted-foreground mt-1">
											O destinatário permanece sendo a própria empresa. Este
											endereço será enviado no grupo entrega da NF-e e definirá
											a operação como interestadual.
										</p>
									</div>

									<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
										<Field
											className="md:col-span-2 lg:col-span-2"
											data-invalid={!!errors.localEntrega?.nomeEvento}
										>
											<FieldLabel htmlFor="local-entrega-evento">
												Nome do evento
											</FieldLabel>
											<Input
												id="local-entrega-evento"
												placeholder="Ex.: Festival da Cachaça de Brasília"
												{...form.register("localEntrega.nomeEvento")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.nomeEvento
														? [errors.localEntrega.nomeEvento]
														: []
												}
											/>
										</Field>

										<Field
											data-invalid={!!errors.localEntrega?.dataInicioEvento}
										>
											<FieldLabel htmlFor="local-entrega-data-inicio">
												Início do evento
											</FieldLabel>
											<Input
												id="local-entrega-data-inicio"
												type="date"
												{...form.register("localEntrega.dataInicioEvento")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.dataInicioEvento
														? [errors.localEntrega.dataInicioEvento]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.dataFimEvento}>
											<FieldLabel htmlFor="local-entrega-data-fim">
												Final do evento
											</FieldLabel>
											<Input
												id="local-entrega-data-fim"
												type="date"
												{...form.register("localEntrega.dataFimEvento")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.dataFimEvento
														? [errors.localEntrega.dataFimEvento]
														: []
												}
											/>
										</Field>

										<Field
											className="md:col-span-2 lg:col-span-4"
											data-invalid={!!errors.localEntrega?.fundamentoLegal}
										>
											<FieldLabel htmlFor="local-entrega-fundamento">
												Fundamento legal/tratamento tributário
											</FieldLabel>
											<Textarea
												id="local-entrega-fundamento"
												rows={3}
												placeholder="Informe a legislação validada para a UF de origem, por exemplo: operação com suspensão do ICMS conforme..."
												{...form.register("localEntrega.fundamentoLegal")}
											/>
											<p className="text-xs text-muted-foreground">
												Este texto é de responsabilidade do emitente e será
												incluído nas informações complementares da NF-e.
											</p>
											<FieldError
												errors={
													errors.localEntrega?.fundamentoLegal
														? [errors.localEntrega.fundamentoLegal]
														: []
												}
											/>
										</Field>

										<Field
											className="col-span-1 lg:col-span-2"
											data-invalid={!!errors.localEntrega?.nome}
										>
											<FieldLabel htmlFor="local-entrega-nome">
												Nome do local/recebedor
											</FieldLabel>
											<Input
												id="local-entrega-nome"
												placeholder="Opcional"
												{...form.register("localEntrega.nome")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.nome
														? [errors.localEntrega.nome]
														: []
												}
											/>
										</Field>

										<Field
											className="col-span-1 lg:col-span-2"
											data-invalid={!!errors.localEntrega?.cnpjcpf}
										>
											<FieldLabel htmlFor="local-entrega-documento">
												CNPJ/CPF do recebedor
											</FieldLabel>
											<Input
												id="local-entrega-documento"
												placeholder="Opcional"
												{...form.register("localEntrega.cnpjcpf")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.cnpjcpf
														? [errors.localEntrega.cnpjcpf]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.cep}>
											<FieldLabel htmlFor="local-entrega-cep">CEP</FieldLabel>
											<Input
												id="local-entrega-cep"
												placeholder="00000000"
												maxLength={9}
												{...form.register("localEntrega.cep")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.cep
														? [errors.localEntrega.cep]
														: []
												}
											/>
										</Field>

										<Field
											className="md:col-span-2 lg:col-span-2"
											data-invalid={!!errors.localEntrega?.logradouro}
										>
											<FieldLabel htmlFor="local-entrega-logradouro">
												Logradouro
											</FieldLabel>
											<Input
												id="local-entrega-logradouro"
												{...form.register("localEntrega.logradouro")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.logradouro
														? [errors.localEntrega.logradouro]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.numero}>
											<FieldLabel htmlFor="local-entrega-numero">
												Número
											</FieldLabel>
											<Input
												id="local-entrega-numero"
												{...form.register("localEntrega.numero")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.numero
														? [errors.localEntrega.numero]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.complemento}>
											<FieldLabel htmlFor="local-entrega-complemento">
												Complemento
											</FieldLabel>
											<Input
												id="local-entrega-complemento"
												{...form.register("localEntrega.complemento")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.complemento
														? [errors.localEntrega.complemento]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.bairro}>
											<FieldLabel htmlFor="local-entrega-bairro">
												Bairro
											</FieldLabel>
											<Input
												id="local-entrega-bairro"
												{...form.register("localEntrega.bairro")}
											/>
											<FieldError
												errors={
													errors.localEntrega?.bairro
														? [errors.localEntrega.bairro]
														: []
												}
											/>
										</Field>

										<Field data-invalid={!!errors.localEntrega?.uf}>
											<FieldLabel>UF da feira</FieldLabel>
											<Select
												value={localEntregaUf}
												onValueChange={(valor) => {
													form.setValue("localEntrega.uf", valor, {
														shouldValidate: true,
													});
													form.setValue("localEntrega.codigoMunicipio", "");
													form.setValue("localEntrega.municipio", "");
												}}
											>
												<SelectTrigger>
													<SelectValue placeholder="Selecione a UF" />
												</SelectTrigger>
												<SelectContent>
													{estadosLocalEntrega?.data.map((estado) => (
														<SelectItem
															key={estado.idestado}
															value={estado.idestado}
															disabled={
																estado.idestado ===
																empresaFiscal?.uf?.toUpperCase()
															}
														>
															{estado.idestado} — {estado.nome}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<FieldError
												errors={
													errors.localEntrega?.uf
														? [errors.localEntrega.uf]
														: []
												}
											/>
										</Field>

										<Field
											data-invalid={!!errors.localEntrega?.codigoMunicipio}
										>
											<FieldLabel>Município da feira</FieldLabel>
											<Select
												value={localEntregaMunicipioCodigo}
												onValueChange={(valor) => {
													const municipio = municipiosLocalEntrega?.data.find(
														(item) => item.idcidade === valor,
													);
													form.setValue("localEntrega.codigoMunicipio", valor, {
														shouldValidate: true,
													});
													form.setValue(
														"localEntrega.municipio",
														municipio?.nome ?? "",
														{ shouldValidate: true },
													);
												}}
												disabled={!localEntregaUf}
											>
												<SelectTrigger>
													<SelectValue placeholder="Selecione o município" />
												</SelectTrigger>
												<SelectContent>
													{municipiosLocalEntrega?.data.map((municipio) => (
														<SelectItem
															key={municipio.idcidade}
															value={municipio.idcidade}
														>
															{municipio.nome}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<FieldError
												errors={
													errors.localEntrega?.codigoMunicipio
														? [errors.localEntrega.codigoMunicipio]
														: []
												}
											/>
										</Field>
									</div>
								</div>
							)}
						</FieldSet>
					</FieldGroup>

					{isOperacaoDevolucao && empresa?.id && tipoDevolucaoAtivo && (
						<>
							<Separator className="my-6" />
							<SecaoDocumentoReferenciado
								idempresa={empresa.id}
								tipoDevolucao={tipoDevolucaoAtivo}
								notaReferenciadaInicial={
									devolverEntradaId ?? devolverVendaId ?? undefined
								}
								valor={documentoReferenciado}
								onChange={(valor) =>
									form.setValue("documentoReferenciado", valor)
								}
								onResolvido={aplicarReferenciaResolvida}
							/>
						</>
					)}

					<Separator className="my-6" />

					{/* ── 2. DESTINATÁRIO ────────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>
								2. Destinatário
								{isOperacaoDevolucao && (
									<span className="ml-2 text-xs font-normal text-muted-foreground">
										({isDevolucaoVenda ? "cliente" : "fornecedor"})
									</span>
								)}
							</FieldLegend>
							<Field data-invalid={!!errors.iddestinatario}>
								<FieldLabel>
									{isDevolucaoVenda
										? "Cliente"
										: isOperacaoDevolucao
											? "Fornecedor"
											: "Cliente / Destinatário"}
								</FieldLabel>
								<div className="flex gap-2 items-start">
									<div className="min-w-0 flex-1">
										<Controller
											control={form.control}
											name="iddestinatario"
											render={({ field }) => (
												<Combobox
													options={opcoesDestinatario}
													value={field.value ?? "_nenhum"}
													onChange={(v) =>
														field.onChange(v === "_nenhum" ? undefined : v)
													}
													placeholder={
														isDevolucaoVenda
															? "Selecionar cliente..."
															: isOperacaoDevolucao
																? "Selecionar fornecedor..."
																: "Selecionar destinatário..."
													}
													searchPlaceholder="Buscar por nome ou CNPJ..."
													emptyMessage={
														isDevolucaoVenda
															? "Nenhum cliente encontrado."
															: isOperacaoDevolucao
																? "Nenhum fornecedor encontrado."
																: "Nenhum cliente encontrado."
													}
												/>
											)}
										/>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="shrink-0 gap-1.5"
										onClick={() => {
											getSessionToken();
											const url =
												isOperacaoDevolucao && !isDevolucaoVenda
													? "/fornecedores/novo"
													: "/clientes/novo";
											window.open(url, "_blank", "noopener,noreferrer");
										}}
									>
										<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
										{isOperacaoDevolucao && !isDevolucaoVenda
											? "Cadastrar fornecedor"
											: "Cadastrar cliente"}
									</Button>
								</div>
								<FieldError errors={[errors.iddestinatario]} />
							</Field>

							{entidadeSelecionada && (
								<div
									className={
										avisoPresencialContribuinteOutraUf
											? "rounded-lg border border-amber-500/50 bg-amber-500/5 px-4 py-3"
											: "rounded-lg border bg-muted/40 px-4 py-3"
									}
								>
									<ResumoDestinatarioNfe
										dados={{
											...entidadeSelecionada,
											indiedest:
												indIeDestEfetivo ?? entidadeSelecionada.indiedest,
										}}
										variant="compact"
									/>
									{avisoPresencialContribuinteOutraUf && (
										<p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
											{retiradaPresencialSemFrete ? (
												<>
													Cliente contribuinte de outra UF em retirada no local
													(indPres=1 e frete 9, sem transporte): use{" "}
													<span className="font-medium">idDest=1</span> e CFOP{" "}
													<span className="font-medium">5xxx</span> (ex.: 5102).
												</>
											) : (
												<>
													Cliente contribuinte de outra UF com frete: a SEFAZ
													rejeita operação interna (521). Use{" "}
													<span className="font-medium">idDest=2</span> e CFOP{" "}
													<span className="font-medium">6xxx</span> (ex.: 6102).
													Retirada no local só vale com indPres=1 e modalidade
													de frete 9.
												</>
											)}
										</p>
									)}
								</div>
							)}
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── 3. PRODUTOS / SERVIÇOS ─────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>3. Produtos / Serviços</FieldLegend>

							{/* Lista de itens com rolagem sincronizada de cabeçalho e linhas */}
							<div className="overflow-x-auto -mx-1 px-1">
								<div
									className={
										empresaUsaCsosn(empresaFiscal?.crt)
											? "min-w-[720px] space-y-2"
											: "min-w-[940px] space-y-2"
									}
								>
									{/* Cabeçalho da tabela */}
									{itensValue.length > 0 && (
										<div
											className={
												empresaUsaCsosn(empresaFiscal?.crt)
													? "grid grid-cols-[2.5rem_minmax(12rem,1fr)_3.5rem_5rem_6.5rem_7rem_4.5rem] gap-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide"
													: "grid grid-cols-[2.5rem_minmax(12rem,1fr)_3.5rem_5rem_6.5rem_6.5rem_6.5rem_7rem_4.5rem] gap-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide"
											}
										>
											<span>#</span>
											<span>Produto</span>
											<span className="text-center">UN</span>
											<span className="text-right">Qtd</span>
											<span className="text-right">Vlr Unit.</span>
											{!empresaUsaCsosn(empresaFiscal?.crt) && (
												<>
													<span className="text-right">BC ICMS</span>
													<span className="text-right">ICMS</span>
												</>
											)}
											<span className="text-right">Líquido</span>
											<span />
										</div>
									)}

									{itensValue.length === 0 && (
										<div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
											Nenhum item adicionado.{" "}
											<button
												type="button"
												className="underline hover:text-foreground transition-colors"
												onClick={abrirModalItem}
											>
												Adicionar primeiro item
											</button>
										</div>
									)}

									{itensValue.map((item, index) => {
										const linhaDesconto = distribuicaoDescontos.linhas[index];
										const bruto =
											linhaDesconto?.bruto ??
											(item.quantidade || 0) * (item.valorUnitario || 0);
										const liquido = linhaDesconto?.liquido ?? bruto;
										const descontoLinha = linhaDesconto?.descontoEfetivo ?? 0;
										const usaCsosn = empresaUsaCsosn(empresaFiscal?.crt);
										const icms = calcularIcmsItemEmissao(
											empresaFiscal?.crt ?? 3,
											item,
											liquido,
										);
										return (
											<div
												// biome-ignore lint/suspicious/noArrayIndexKey: itens não têm id estável
												key={index}
												className={
													usaCsosn
														? "grid grid-cols-[2.5rem_minmax(12rem,1fr)_3.5rem_5rem_6.5rem_7rem_4.5rem] gap-2 items-center rounded-lg border bg-card px-3 py-2"
														: "grid grid-cols-[2.5rem_minmax(12rem,1fr)_3.5rem_5rem_6.5rem_6.5rem_6.5rem_7rem_4.5rem] gap-2 items-center rounded-lg border bg-card px-3 py-2"
												}
											>
												<span className="text-xs text-muted-foreground font-medium text-center">
													{index + 1}
												</span>
												<div className="min-w-0">
													<p className="text-sm font-medium truncate">
														{item.descricao}
													</p>
													{(item.cfop ||
														item.ncm ||
														item.csosn ||
														item.cst) && (
														<p className="text-xs text-muted-foreground">
															{[
																item.cfop ? `CFOP ${item.cfop}` : null,
																item.ncm ? `NCM ${item.ncm}` : null,
																usaCsosn && item.csosn
																	? `CSOSN ${item.csosn}`
																	: !usaCsosn && item.cst
																		? `CST ${item.cst}`
																		: null,
															]
																.filter(Boolean)
																.join(" · ")}
														</p>
													)}
													{descontoLinha > 0 && (
														<p className="text-xs text-muted-foreground">
															Bruto {formatarMoeda(bruto)} · Desconto{" "}
															{formatarMoeda(descontoLinha)}
														</p>
													)}
												</div>
												<span className="text-sm text-center text-muted-foreground">
													{item.unidade}
												</span>
												<span className="text-sm text-right">
													{item.quantidade}
												</span>
												<span className="text-sm text-right">
													{formatarMoeda(item.valorUnitario)}
												</span>
												{!usaCsosn && (
													<>
														<span className="text-sm text-right text-muted-foreground">
															{formatarMoeda(icms.base)}
														</span>
														<span className="text-sm text-right text-muted-foreground">
															{formatarMoeda(icms.valor)}
														</span>
													</>
												)}
												<span className="text-sm font-semibold text-right">
													{formatarMoeda(liquido)}
												</span>
												<div className="flex items-center justify-end gap-1">
													<Button
														type="button"
														variant="ghost"
														size="icon"
														aria-label="Editar item"
														className="h-7 w-7 text-muted-foreground hover:text-foreground"
														onClick={() => abrirEdicao(index)}
													>
														<Pencil className="h-3.5 w-3.5" />
													</Button>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														aria-label="Remover item"
														className="h-7 w-7 text-muted-foreground hover:text-destructive"
														onClick={() => removerItem(index)}
													>
														<Trash2 className="h-3.5 w-3.5" />
													</Button>
												</div>
											</div>
										);
									})}
								</div>
							</div>

							{/* Botão adicionar */}
							<div className="flex items-center justify-between gap-2">
								<div className="flex flex-wrap items-center gap-2">
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="gap-2"
										onClick={abrirModalItem}
									>
										<Plus className="h-4 w-4" />
										Adicionar item
									</Button>
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="gap-2"
										disabled={itensValue.length === 0 || atualizandoTributos}
										onClick={() => setAtualizarTributosAberto(true)}
									>
										{atualizandoTributos ? (
											<Loader2 className="h-4 w-4 animate-spin" />
										) : (
											<RefreshCw className="h-4 w-4" />
										)}
										Atualizar tributos dos produtos
									</Button>
								</div>
								{itensValue.length > 0 && (
									<span className="text-sm text-muted-foreground">
										Subtotal:{" "}
										<strong className="text-foreground">
											{formatarMoeda(totalProdutos)}
										</strong>
									</span>
								)}
							</div>

							{errors.itens && (
								<p className="text-sm text-destructive">
									{errors.itens.message ??
										extrairPrimeiraMensagemErroForm(
											errors.itens as FieldErrors<EmissaoNfeFormData>,
											"itens",
										)}
								</p>
							)}
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── 4. CÁLCULO DOS IMPOSTOS ─────────────────────────────────────── */}
					{itensValue.length > 0 && (
						<div className="mb-6">
							<PainelCalculoImpostosEmissao
								totaisFiscais={totaisFiscais}
								ocultarIcmsProprio={empresaUsaCsosn(empresaFiscal?.crt)}
							/>
						</div>
					)}

					{/* ── 5. TOTAIS ───────────────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>5. Totais</FieldLegend>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
								<Field>
									<FieldLabel>Frete</FieldLabel>
									<Controller
										control={form.control}
										name="totais.frete"
										render={({ field }) => (
											<MoneyInput
												value={String(field.value ?? 0)}
												onChange={(v) => field.onChange(v ? parseFloat(v) : 0)}
											/>
										)}
									/>
								</Field>
								<Field>
									<FieldLabel>Seguro</FieldLabel>
									<Controller
										control={form.control}
										name="totais.seguro"
										render={({ field }) => (
											<MoneyInput
												value={String(field.value ?? 0)}
												onChange={(v) => field.onChange(v ? parseFloat(v) : 0)}
											/>
										)}
									/>
								</Field>
								<Field className="sm:col-span-2 lg:col-span-1">
									<FieldLabel>Outras Despesas</FieldLabel>
									<Controller
										control={form.control}
										name="totais.outrasDespesas"
										render={({ field }) => (
											<MoneyInput
												value={String(field.value ?? 0)}
												onChange={(v) => field.onChange(v ? parseFloat(v) : 0)}
											/>
										)}
									/>
								</Field>
								<Controller
									control={form.control}
									name="totais.desconto"
									render={({ field }) => (
										<CampoDescontoTotalNfe
											className="sm:col-span-2 lg:col-span-2"
											desconto={field.value ?? 0}
											onDescontoChange={field.onChange}
											crt={empresaFiscal?.crt ?? 3}
											itens={itensValue ?? []}
											frete={freteWatch ?? 0}
											seguro={seguroWatch ?? 0}
											outrasDespesas={outrasDespesasWatch ?? 0}
											erro={errors.totais?.desconto?.message}
											descontoItens={distribuicaoDescontos.descontoItens}
											descontoTotal={distribuicaoDescontos.descontoTotal}
										/>
									)}
								/>
							</div>

							{itensValue.length > 0 && (
								<div className="rounded-lg bg-muted/40 border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
									<div className="flex flex-wrap gap-4 text-muted-foreground">
										<span>
											Produtos:{" "}
											<strong className="text-foreground">
												{formatarMoeda(totalProdutos)}
											</strong>
										</span>
										{totalFrete > 0 && (
											<span>
												Frete:{" "}
												<strong className="text-foreground">
													{formatarMoeda(totalFrete)}
												</strong>
											</span>
										)}
										{totaisFiscais.seguro > 0 && (
											<span>
												Seguro:{" "}
												<strong className="text-foreground">
													{formatarMoeda(totaisFiscais.seguro)}
												</strong>
											</span>
										)}
										{totaisFiscais.outrasDespesas > 0 && (
											<span>
												Outras Despesas:{" "}
												<strong className="text-foreground">
													{formatarMoeda(totaisFiscais.outrasDespesas)}
												</strong>
											</span>
										)}
										{totalDesconto > 0 && (
											<span className="text-red-600">
												Desconto:{" "}
												<strong>- {formatarMoeda(totalDesconto)}</strong>
											</span>
										)}
									</div>
									<span className="font-semibold text-base text-foreground whitespace-nowrap">
										Total NF-e: {formatarMoeda(totalNF)}
									</span>
								</div>
							)}
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── 6. TRANSPORTE ──────────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>6. Transporte</FieldLegend>
							<Field className="w-full max-w-md">
								<FieldLabel>Modalidade do frete</FieldLabel>
								<Controller
									control={form.control}
									name="transporte.modFrete"
									render={({ field }) => (
										<Select
											value={
												field.value !== undefined ? String(field.value) : "9"
											}
											onValueChange={(v) => field.onChange(Number(v))}
										>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="0">
													0 — Contratação pelo Emitente (CIF)
												</SelectItem>
												<SelectItem value="1">
													1 — Contratação pelo Destinatário (FOB)
												</SelectItem>
												<SelectItem value="2">
													2 — Contratação por Terceiros
												</SelectItem>
												<SelectItem value="3">
													3 — Próprio por conta do Emitente
												</SelectItem>
												<SelectItem value="4">
													4 — Próprio por conta do Destinatário
												</SelectItem>
												<SelectItem value="9">
													9 — Sem Ocorrência de Transporte
												</SelectItem>
											</SelectContent>
										</Select>
									)}
								/>
							</Field>
							<div className="mt-4 space-y-3">
								<label className="flex items-center gap-2 text-sm">
									<Checkbox
										checked={informarEnderecoEntregaManual}
										onCheckedChange={(marcado) => {
											form.setValue(
												"informarEnderecoEntregaManual",
												marcado === true,
												{ shouldValidate: true },
											);
											if (marcado !== true) {
												form.setValue("enderecoEntrega", undefined, {
													shouldValidate: true,
												});
											}
										}}
									/>
									Informar endereço de entrega manualmente
								</label>
								{!informarEnderecoEntregaManual && (
									<p className="text-xs text-muted-foreground">
										Se o destinatário tiver endereço completo, ele será usado
										como local de entrega. Caso contrário, o DANFE não exibe
										endereço de entrega.
									</p>
								)}
								{informarEnderecoEntregaManual && (
									<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
										<Field data-invalid={!!errors.enderecoEntrega?.cep}>
											<FieldLabel htmlFor="endereco-entrega-cep">
												CEP
											</FieldLabel>
											<Input
												id="endereco-entrega-cep"
												{...form.register("enderecoEntrega.cep")}
											/>
											<FieldError
												errors={
													errors.enderecoEntrega?.cep
														? [errors.enderecoEntrega.cep]
														: []
												}
											/>
										</Field>
										<Field
											className="sm:col-span-2 lg:col-span-2"
											data-invalid={!!errors.enderecoEntrega?.logradouro}
										>
											<FieldLabel htmlFor="endereco-entrega-logradouro">
												Logradouro
											</FieldLabel>
											<Input
												id="endereco-entrega-logradouro"
												{...form.register("enderecoEntrega.logradouro")}
											/>
											<FieldError
												errors={
													errors.enderecoEntrega?.logradouro
														? [errors.enderecoEntrega.logradouro]
														: []
												}
											/>
										</Field>
										<Field data-invalid={!!errors.enderecoEntrega?.numero}>
											<FieldLabel htmlFor="endereco-entrega-numero">
												Número
											</FieldLabel>
											<Input
												id="endereco-entrega-numero"
												{...form.register("enderecoEntrega.numero")}
											/>
											<FieldError
												errors={
													errors.enderecoEntrega?.numero
														? [errors.enderecoEntrega.numero]
														: []
												}
											/>
										</Field>
										<Field>
											<FieldLabel htmlFor="endereco-entrega-complemento">
												Complemento
											</FieldLabel>
											<Input
												id="endereco-entrega-complemento"
												{...form.register("enderecoEntrega.complemento")}
											/>
										</Field>
										<Field data-invalid={!!errors.enderecoEntrega?.bairro}>
											<FieldLabel htmlFor="endereco-entrega-bairro">
												Bairro
											</FieldLabel>
											<Input
												id="endereco-entrega-bairro"
												{...form.register("enderecoEntrega.bairro")}
											/>
											<FieldError
												errors={
													errors.enderecoEntrega?.bairro
														? [errors.enderecoEntrega.bairro]
														: []
												}
											/>
										</Field>
										<Field data-invalid={!!errors.enderecoEntrega?.uf}>
											<FieldLabel>UF</FieldLabel>
											<Select
												value={enderecoEntregaUf}
												onValueChange={(valor) => {
													form.setValue("enderecoEntrega.uf", valor, {
														shouldValidate: true,
													});
													form.setValue("enderecoEntrega.codigoMunicipio", "");
													form.setValue("enderecoEntrega.municipio", "");
												}}
											>
												<SelectTrigger>
													<SelectValue placeholder="Selecione a UF" />
												</SelectTrigger>
												<SelectContent>
													{estadosLocalEntrega?.data.map((estado) => (
														<SelectItem
															key={estado.idestado}
															value={estado.idestado}
														>
															{estado.idestado} — {estado.nome}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</Field>
										<Field
											data-invalid={!!errors.enderecoEntrega?.codigoMunicipio}
										>
											<FieldLabel>Município</FieldLabel>
											<Select
												value={enderecoEntregaMunicipioCodigo}
												onValueChange={(valor) => {
													const municipio =
														municipiosEnderecoEntrega?.data.find(
															(item) => item.idcidade === valor,
														);
													form.setValue(
														"enderecoEntrega.codigoMunicipio",
														valor,
														{ shouldValidate: true },
													);
													form.setValue(
														"enderecoEntrega.municipio",
														municipio?.nome ?? "",
														{ shouldValidate: true },
													);
												}}
												disabled={!enderecoEntregaUf}
											>
												<SelectTrigger>
													<SelectValue placeholder="Selecione o município" />
												</SelectTrigger>
												<SelectContent>
													{municipiosEnderecoEntrega?.data.map((municipio) => (
														<SelectItem
															key={municipio.idcidade}
															value={municipio.idcidade}
														>
															{municipio.nome}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</Field>
									</div>
								)}
								{errors.enderecoEntrega?.message && (
									<p className="text-sm text-destructive">
										{errors.enderecoEntrega.message}
									</p>
								)}
							</div>
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── 6. PAGAMENTO ───────────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>7. Pagamento</FieldLegend>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
								<Field>
									<FieldLabel>Forma de pagamento</FieldLabel>
									<Select
										value={formaPagamento}
										onValueChange={setFormaPagamento}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{FORMAS_PAGAMENTO.map((f) => (
												<SelectItem key={f.codigo} value={f.codigo}>
													{f.codigo} — {f.descricao}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</Field>

								<Field>
									<FieldLabel>Valor</FieldLabel>
									<MoneyInput
										value={String(
											formaPagamento === "90" ? 0 : totalNF.toFixed(2),
										)}
										onChange={() => {}}
										disabled
										className="bg-muted"
									/>
								</Field>

								{!isOperacaoDevolucao && (
									<>
										<Field>
											<FieldLabel htmlFor="dataFaturamento">
												Data de faturamento
											</FieldLabel>
											<Input
												id="dataFaturamento"
												type="date"
												disabled={isOperacaoDevolucao}
												{...form.register("dataFaturamento")}
											/>
											<p className="text-xs text-muted-foreground">
												Base dos vencimentos no quadro FATURA do DANFE (não
												altera a data de emissão fiscal).
											</p>
										</Field>

										<Field>
											<FieldLabel htmlFor="diasPagamento">
												Dias até o pagamento
											</FieldLabel>
											<Input
												id="diasPagamento"
												type="number"
												min={0}
												step={1}
												placeholder="Ex.: 30"
												disabled={
													isOperacaoDevolucao || Boolean(idcondicaopagtoWatch)
												}
												{...form.register("diasPagamento", {
													setValueAs: (v) =>
														v === "" || v == null ? undefined : Number(v),
												})}
											/>
											<p className="text-xs text-muted-foreground">
												{idcondicaopagtoWatch
													? "Com condição de pagamento, os prazos da condição definem as duplicatas."
													: "Usado quando não há condição de pagamento (cobrança a prazo)."}
											</p>
										</Field>
									</>
								)}
							</div>
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── INTEGRAÇÃO ERP ─────────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>8. Integração (estoque e financeiro)</FieldLegend>
							<CamposIntegracaoNfVenda
								idtipodocumento={idtipodocumentoWatch}
								idcondicaopagto={idcondicaopagtoWatch}
								idplanocontas={idplanocontasWatch}
								idlocalestoque={idlocalestoqueWatch}
								gerarFinanceiro={gerarFinanceiroWatch ?? true}
								gerarEstoque={gerarEstoqueWatch ?? true}
								desabilitado={isOperacaoDevolucao}
								onIdtipodocumentoChange={(value) =>
									form.setValue("idtipodocumento", value || undefined)
								}
								onIdcondicaopagtoChange={(value) =>
									form.setValue("idcondicaopagto", value || undefined)
								}
								onIdplanocontasChange={(value) =>
									form.setValue("idplanocontas", value || undefined)
								}
								onIdlocalestoqueChange={(value) =>
									form.setValue("idlocalestoque", value || undefined)
								}
								onGerarFinanceiroChange={(value) =>
									form.setValue("gerarFinanceiro", value)
								}
								onGerarEstoqueChange={(value) =>
									form.setValue("gerarEstoque", value)
								}
								onFormaPagamentoNfeSugerida={(codigo) => {
									if (!isOperacaoDevolucao) {
										setFormaPagamento(codigo);
									}
								}}
							/>
						</FieldSet>
					</FieldGroup>

					<Separator className="my-6" />

					{/* ── 7. DADOS ADICIONAIS ─────────────────────────────────────────── */}
					<FieldGroup>
						<FieldSet>
							<FieldLegend>9. Dados Adicionais</FieldLegend>
							<Field>
								<FieldLabel>Informações complementares</FieldLabel>
								{(calculoObservacoesApi?.legendaSimples ||
									calculoObservacoesApi?.textoIbpt) && (
									<p className="text-xs text-muted-foreground mb-2">
										Observações legais incluídas automaticamente
										{calculoObservacoesApi.legendaSimples ? " (Simples)" : ""}
										{calculoObservacoesApi.textoIbpt ? " (IBPT)" : ""}.
									</p>
								)}
								<Textarea
									placeholder="Informações de interesse do Fisco e do contribuinte..."
									rows={3}
									maxLength={2000}
									{...form.register("informacoesAdicionais")}
								/>
								{previewObservacoesLegais && (
									<div className="rounded-md border bg-muted/40 p-3 text-sm">
										<p className="text-xs text-muted-foreground mb-2">
											Prévia das informações complementares na NF-e (texto livre
											+ observações legais e lotes):
										</p>
										<p className="whitespace-pre-wrap">
											{previewObservacoesLegais}
										</p>
									</div>
								)}
								{calculoObservacoesApi?.pendencias &&
									calculoObservacoesApi.pendencias.length > 0 && (
										<p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
											{calculoObservacoesApi.pendencias.join(" ")}
										</p>
									)}
								{calculoObservacoesApi?.tributosIbpt &&
									calculoObservacoesApi.tributosIbpt.totalAproximado > 0 && (
										<p className="text-xs text-muted-foreground mt-1">
											Tributos aproximados: R${" "}
											{calculoObservacoesApi.tributosIbpt.totalAproximado.toLocaleString(
												"pt-BR",
												{
													minimumFractionDigits: 2,
													maximumFractionDigits: 2,
												},
											)}
										</p>
									)}
								{(pedidoId || isLotePedidos) && (
									<p className="text-xs text-muted-foreground">
										Pré-preenchido com o(s) DAV(s) de origem da NF-e. Você pode
										editar antes de emitir.
									</p>
								)}
							</Field>
						</FieldSet>
					</FieldGroup>
				</form>
			</div>

			{/* ── Barra de ação sticky (rodapé) ───────────────────────────────── */}
			<div className="sticky bottom-0 z-20 bg-background/95 backdrop-blur border-t px-4 sm:px-6 lg:px-8 py-3">
				<div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
					<div className="text-sm text-muted-foreground">
						{itensValue.length > 0 ? (
							<>
								<span className="text-foreground font-semibold text-base">
									{formatarMoeda(totalNF)}
								</span>{" "}
								<span className="hidden sm:inline">
									({itensValue.length}{" "}
									{itensValue.length === 1 ? "item" : "itens"})
								</span>
							</>
						) : (
							<span className="italic">Adicione itens à nota</span>
						)}
					</div>
					<div className="flex items-center gap-2">
						{rascunhoId ? (
							<Button
								type="button"
								variant="outline"
								className="gap-2 text-destructive"
								disabled={
									isDescartandoRascunho || isPending || isSalvandoRascunho
								}
								onClick={() => descartarRascunho()}
							>
								<Trash2 className="h-4 w-4" />
								{isDescartandoRascunho ? "Descartando..." : "Descartar"}
							</Button>
						) : null}
						<Button
							type="button"
							variant="outline"
							onClick={() => fecharAposCancelar("/nota-fiscal-venda")}
						>
							Cancelar
						</Button>
						<Button
							type="button"
							variant="outline"
							className="gap-2"
							disabled={
								isPending ||
								isPreviewPending ||
								isSalvandoRascunho ||
								isDescartandoRascunho ||
								carregandoRascunho
							}
							onClick={handleSalvarRascunho}
						>
							<Save className="h-4 w-4" />
							{isSalvandoRascunho ? "Salvando..." : "Salvar rascunho"}
						</Button>
						<Button
							type="button"
							variant="outline"
							className="gap-2"
							disabled={
								isPending ||
								isPreviewPending ||
								isSalvandoRascunho ||
								itensValue.length === 0
							}
							onClick={handlePreview}
						>
							<Eye className="h-4 w-4" />
							{isPreviewPending ? "Gerando..." : "Pré-visualizar"}
						</Button>
						<Button
							type="button"
							className="gap-2"
							disabled={
								isPending ||
								isPreviewPending ||
								isSalvandoRascunho ||
								itensValue.length === 0
							}
							onClick={() => {
								const dadosValidos = validarDadosVisiveisEmissao();
								if (!dadosValidos) return;
								handleSubmit(dadosValidos);
							}}
						>
							<Send className="h-4 w-4" />
							{isPending ? "Emitindo..." : "Emitir NF-e"}
						</Button>
					</div>
				</div>
			</div>

			<ModalItemEmissao
				open={modalItemAberto}
				onClose={() => {
					setModalItemAberto(false);
					setItemEditando(null);
				}}
				onConfirmar={adicionarItem}
				idempresa={empresa.id}
				crt={empresaFiscal?.crt ?? 3}
				cfopSaidaPadrao={cfopSaida}
				cfopOpcoes={opcoesCfopOperacao}
				cfopsReferencia={(cfopsOperacao ?? [])
					.filter((cfop): cfop is typeof cfop & { codigo: string } =>
						Boolean(cfop.codigo),
					)
					.map((cfop) => ({
						id: cfop.id,
						codigo: cfop.codigo,
						tipovalorpreco: cfop.tipovalorpreco ?? null,
						situacaotributaria:
							typeof cfop.situacaotributaria === "string" ||
							typeof cfop.situacaotributaria === "number"
								? cfop.situacaotributaria
								: null,
						situacaotributariasn:
							typeof cfop.situacaotributariasn === "string" ||
							typeof cfop.situacaotributariasn === "number"
								? cfop.situacaotributariasn
								: null,
						cstpis:
							typeof cfop.cstpis === "string" || typeof cfop.cstpis === "number"
								? cfop.cstpis
								: null,
						cstcofins:
							typeof cfop.cstcofins === "string" ||
							typeof cfop.cstcofins === "number"
								? cfop.cstcofins
								: null,
						cstipisaida:
							typeof cfop.cstipisaida === "string" ||
							typeof cfop.cstipisaida === "number"
								? cfop.cstipisaida
								: null,
					}))}
				ufEmpresa={empresaFiscal?.uf ?? null}
				devolucaoCompra={tipoDevolucaoAtivo === "compra"}
				idlocalestoque={idlocalestoqueWatch || undefined}
				itemParaEditar={
					itemEditando !== null ? itensValue[itemEditando.index] : null
				}
			/>

			<DialogRelatorioFiscal
				aberto={relatorioFiscal != null}
				onAbertoChange={(aberto) => {
					if (!aberto) setRelatorioFiscal(null);
				}}
				relatorio={relatorioFiscal}
			/>

			{notaEmitidaId && empresa && (
				<ModalEnviarEmailNfe
					open={modalEmailAberto}
					idempresa={empresa.id}
					idnotafiscal={notaEmitidaId}
					emailInicial={emailClientePosEmissao}
					onConcluir={() => {
						setModalEmailAberto(false);
						fecharAposSalvar("/nota-fiscal-venda");
					}}
				/>
			)}

			<ModalPreviewDanfeNfe
				open={modalPreviewAberto}
				onClose={() => {
					setModalPreviewAberto(false);
					setPdfPreview(null);
				}}
				pdfBlob={pdfPreview}
			/>

			<ModalPrecoInsercaoItemNfe
				open={recalcPrecoPendente != null}
				contexto="recalcular"
				nomeProduto={
					recalcPrecoPendente
						? recalcPrecoPendente.itensAtuais[recalcPrecoPendente.fila[0] ?? -1]
								?.descricao
						: undefined
				}
				onConfirmar={confirmarPrecoRecalculoNatureza}
				onCancelar={cancelarPrecoRecalculoNatureza}
			/>

			<AlertDialog
				open={atualizarTributosAberto}
				onOpenChange={setAtualizarTributosAberto}
			>
				<AlertDialogContent className="sm:max-w-md lg:max-w-lg">
					<AlertDialogHeader>
						<AlertDialogTitle>
							Atualizar tributos dos produtos?
						</AlertDialogTitle>
						<AlertDialogDescription>
							Os itens vão receber NCM, CEST, CST/CSOSN, PIS/COFINS, ICMS, ST e
							IBS/CBS atuais do cadastro. Quantidade, preço, desconto e CFOP da
							operação permanecem.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={atualizandoTributos}>
							Cancelar
						</AlertDialogCancel>
						<AlertDialogAction
							disabled={atualizandoTributos}
							onClick={(evento) => {
								evento.preventDefault();
								void atualizarTributosDosItens();
							}}
						>
							Atualizar tributos
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog open={cfopDialogAberto} onOpenChange={setCfopDialogAberto}>
				<AlertDialogContent className="sm:max-w-md lg:max-w-lg">
					<AlertDialogHeader>
						<AlertDialogTitle>
							Aplicar CFOP da natureza aos itens?
						</AlertDialogTitle>
						<AlertDialogDescription>
							Os itens possuem CFOP diferente do selecionado na natureza da
							operação ({cfopPendente}). Deseja atualizar o CFOP de todos os
							itens para coincidir com a natureza?
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel onClick={() => confirmarPropagacaoCfop(false)}>
							Não, manter CFOP dos itens
						</AlertDialogCancel>
						<AlertDialogAction onClick={() => confirmarPropagacaoCfop(true)}>
							Sim, aplicar a todos
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
