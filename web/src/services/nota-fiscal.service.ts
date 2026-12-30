import { api } from "@/lib/axios";

export interface NotaFiscal {
	id: string;
	idempresa: string;
	identidade: string | null;
	numero: string | null;
	numeronotafiscal: string | null;
	serie: string | null;
	modelo: string | null;
	chavenfe: string | null;
	emissao: string | null;
	entradasaida: string | null;
	razaosocial: string | null;
	cnpjemissor: string | null;
	inscricaoestadual?: string | null;
	endereco?: string | null;
	numeroendereco?: string | null;
	bairro?: string | null;
	cep?: string | null;
	cidade?: string | null;
	estado?: string | null;
	valortotalnota: string | null;
	totalproduto: string | null;
	totalservicos?: string | null;
	frete?: string | null;
	seguro?: string | null;
	outrasdespesas?: string | null;
	descontoproduto?: string | null;
	pesobruto?: string | null;
	pesoliquido?: string | null;
	icmsfundopobreza?: string | null;
	icmsfundopobrezast?: string | null;
	nometransportadora?: string | null;
	cnpjcpftransportadora?: string | null;
	status: number | null;
	tipoorigem: number | null;
	datainclusao: string | null;
	observacao: string | null;
	idplanocontas: string | null;
	idcondicaopagto: string | null;
	idtipodocumento?: string | null;
	idcfop: string | null;
	idlocalestoque?: string | null;
	baseicms: string | null;
	icms: string | null;
	ipi: string | null;
	pis: string | null;
	cofins: string | null;
	baseibscbs?: string | null;
	valoribsuf?: string | null;
	valoribsmun?: string | null;
	valoribs?: string | null;
	valorcbs?: string | null;
	dadosimportacao?: {
		cfopOperacaoXml?: string;
		natOpXml?: string;
		finNFe?: number;
		chaveReferenciadaXml?: string;
		ipiDevolvidoXml?: string;
		baseibscbsXml?: string;
		valoribsXml?: string;
		valorcbsXml?: string;
		idgrupoPadrao?: string;
		duplicatas?: Array<{
			numero?: string;
			vencimento?: string;
			valor?: string;
		}>;
		infCplXml?: string;
		observacaoInterna?: string;
		incluirFornecedorAutomatico?: boolean;
		incluirTransportadoraAutomatico?: boolean;
		codigoFornecedorNaReferencia?: boolean;
		desconsiderarEan?: boolean;
		desconsiderarDescricao?: boolean;
		controlarLote?: boolean;
		ufemitente?: string;
		transportadoraXml?: {
			nome?: string;
			cnpj?: string;
			ie?: string;
			endereco?: string;
			municipio?: string;
			uf?: string;
		};
	} | null;
}

export type SituacaoQuantidadeRevalidacao =
	| "quantidade_inserida"
	| "quantidade_divergente"
	| "sem_movimento"
	| "movimento_nota_sem_item";

export type SituacaoEanRevalidacao =
	| "atualizado"
	| "divergente"
	| "nota_sem_ean";
export type SituacaoCestRevalidacao =
	| "atualizado"
	| "divergente"
	| "nota_sem_cest";
export type SituacaoTributacaoEntradaRevalidacao =
	| "atualizada"
	| "divergente"
	| "nota_sem_dados";

export interface RevalidacaoProdutosNota {
	somenteLeitura: true;
	idnotafiscal: string;
	numero: string | null;
	chavenfe: string | null;
	aviso: string;
	resumo: {
		itensComProduto: number;
		quantidadeOk: number;
		semMovimento: number;
		quantidadeDivergente: number;
		movimentoAmbiguo: number;
		eanDivergente: number;
		cestDivergente: number;
		tributacaoDivergente: number;
	};
	itens: Array<{
		iditem: string;
		contador: number | null;
		descricao: string;
		idproduto: string;
		nomeProduto: string | null;
		quantidade: {
			situacao: SituacaoQuantidadeRevalidacao;
			quantidadeEsperada: number | null;
			quantidadeMovimento: number | null;
		};
		ean: SituacaoEanRevalidacao;
		cest: SituacaoCestRevalidacao;
		tributacaoEntrada: SituacaoTributacaoEntradaRevalidacao;
		camposTributacaoDivergentes: string[];
	}>;
}

export type ResultadoEstoqueRevalidacao =
	| "lancado"
	| "ja_inserido"
	| "nao_corrigido";

export interface AplicacaoRevalidacaoProdutosNota {
	somenteLeitura: false;
	idnotafiscal: string;
	numero: string | null;
	chavenfe: string | null;
	aviso: string;
	resumo: {
		itensComProduto: number;
		cadastrosAtualizados: number;
		cadastrosJaOk: number;
		estoquesLancados: number;
		estoquesJaInseridos: number;
		estoquesNaoCorrigidos: number;
	};
	itens: Array<{
		iditem: string;
		contador: number | null;
		descricao: string;
		idproduto: string;
		nomeProduto: string | null;
		cadastro: "atualizado" | "ja_ok";
		camposAtualizados: string[];
		estoque: ResultadoEstoqueRevalidacao;
		motivoEstoque: string;
		quantidadeEsperada: number | null;
		quantidadeMovimento: number | null;
	}>;
	avisos: string[];
}

export interface NotaFiscalItem {
	id: string;
	idnotafiscal: string;
	idproduto: string | null;
	idlocalestoque?: string | null;
	descricao: string | null;
	quantidade: string | null;
	precounitario: string | null;
	total: string | null;
	cfop: string | null;
	ncm: string | null;
	unidade: string | null;
	contador: number | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
	baseibscbs?: string | null;
	aliquotibsuf?: string | null;
	valoribsuf?: string | null;
	aliquotibsmun?: string | null;
	valoribsmun?: string | null;
	valoribs?: string | null;
	aliquotacbs?: string | null;
	valorcbs?: string | null;
	dadosimportacao?: {
		tributacao?: TributacaoImportacaoItem;
	} | null;
}

export interface ListarNotasFiscaisResponse {
	data: NotaFiscal[];
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

export interface ItemNotaFiscalPayload {
	idproduto?: string;
	idlocalestoque?: string | null;
	codigoproduto?: number;
	ean?: string;
	descricaoproduto?: string;
	descricao?: string;
	quantidade?: string | number;
	precounitario?: string | number;
	total?: string | number;
	desconto?: string | number;
	cfop?: string;
	ncm?: string;
	unidade?: string;
	situacaotributaria?: string;
	cstpis?: string;
	cstcofins?: string;
	baseicms?: string | number;
	percentualicms?: string | number;
	icms?: string | number;
	aliquotapis?: string | number;
	aliquotacofins?: string | number;
	pis?: string | number;
	cofins?: string | number;
	ipi?: string | number;
	origem?: number;
	referenciafornecedor?: string;
	informacaoadicional?: string;
}

export interface CriarNotaFiscalPayload {
	idempresa: string;
	identidade?: string | null;
	numero?: string | null;
	serie?: string | null;
	modelo?: string | null;
	chavenfe?: string | null;
	emissao?: string | null;
	entradasaida?: string | null;
	idlocalestoque?: string | null;
	idplanocontas?: string | null;
	idcondicaopagto?: string | null;
	idtipodocumento?: string | null;
	valortotalnota?: string | number | null;
	totalproduto?: string | number | null;
	frete?: string | number | null;
	observacao?: string | null;
	gerarCustos?: boolean;
	gerarFinanceiro?: boolean;
	itens: ItemNotaFiscalPayload[];
}

export interface ImportarXmlNfPayload {
	idempresa: string;
	xml: string;
	idplanocontas?: string | null;
	idcondicaopagto?: string | null;
	idtipodocumento?: string | null;
	gerarCustos?: boolean;
	gerarFinanceiro?: boolean;
}

export interface ImportarChaveNfPayload {
	idempresa: string;
	chaveNfe: string;
	idplanocontas?: string | null;
	idcondicaopagto?: string | null;
	idtipodocumento?: string | null;
	xmlOpcional?: string;
}

export interface ImportarChaveNfResponse {
	idRascunho: string;
	urlRascunho: string;
	chavenfe: string;
}

export type StatusVinculoImportacao = "pendente" | "vinculado" | "novo";

export interface TributacaoImportacaoItem {
	situacaotributaria?: string;
	cstpis?: string;
	cstcofins?: string;
	baseicms?: string;
	percentualicms?: string;
	icms?: string;
	aliquotapis?: string;
	aliquotacofins?: string;
	pis?: string;
	cofins?: string;
	ipi?: string;
	origem?: number;
	baseicmsst?: string;
	icmsst?: string;
	fcpst?: string;
	percentualdifericms?: string;
	mvaicmsst?: string;
	cstipi?: string;
	valorfcp?: string;
	cstibs?: string;
	classtributariaibs?: string;
	baseibscbs?: string;
	aliquotibsuf?: string;
	valoribsuf?: string;
	aliquotibsmun?: string;
	valoribsmun?: string;
	valoribs?: string;
	aliquotacbs?: string;
	valorcbs?: string;
}

export interface RateioCustoImportacaoItem {
	frete?: string;
	seguro?: string;
	outras?: string;
	desconto?: string;
}

export interface DadosImportacaoItem {
	codigoFornecedor?: string;
	descricaoFornecedor: string;
	eanXml?: string;
	statusVinculo: StatusVinculoImportacao;
	idproduto?: string;
	idlocalestoque?: string | null;
	produtoEncontrado?: { id: string; nome: string; codigo?: number };
	produtoSugerido?: { id: string; nome: string; codigo?: number };
	motivoVinculo?:
		| "vinculo-fornecedor"
		| "ean"
		| "codigo"
		| "descricao"
		| "ambiguo";
	motivoVinculoTexto?: string;
	confiancaVinculo?: "alta" | "baixa";
	vinculoRevisado?: boolean;
	confirmarCadastro: boolean;
	idgrupo?: string;
	unidadeXml?: string;
	unidadeEstoque?: string;
	idunidademedida?: string;
	tipoproduto?: string;
	fatorConversao: string;
	quantidadeXml: string;
	quantidadeEstoque: string;
	precounitarioXml: string;
	precounitarioEstoque: string;
	precoVenda?: string;
	codigoProduto?: number;
	cfopXml?: string;
	idcfop?: string;
	ncmXml?: string;
	idncm?: string;
	cestXml?: string;
	unidadeTributavelXml?: string;
	quantidadeTributavelXml?: string;
	precounitarioTributavelXml?: string;
	rastrosXml?: Array<{
		numeroLote?: string;
		quantidadeLote?: string;
		dataFabricacao?: string;
		dataValidade?: string;
		codigoAgregacao?: string;
	}>;
	tributacao: TributacaoImportacaoItem;
	rateio?: RateioCustoImportacaoItem;
}

export interface FornecedorSugeridoImportacao {
	id?: string;
	cnpj?: string;
	razaosocial?: string;
	inscricaoestadual?: string;
	encontrado: boolean;
}

export interface NotaFiscalItemImportacao extends NotaFiscalItem {
	dadosimportacao: DadosImportacaoItem | null;
}

export interface CriarRascunhoImportacaoResponse {
	idRascunho: string;
	nota: NotaFiscal;
	itens: NotaFiscalItemImportacao[];
	fornecedor: FornecedorSugeridoImportacao;
}

export interface NotaEntradaConfirmadaResumo {
	id: string;
	status: number | null;
	url: string;
	numero: string | null;
	serie: string | null;
	mensagem: string;
}

export interface BuscarRascunhoImportacaoResponse {
	nota: NotaFiscal;
	itens: NotaFiscalItemImportacao[];
	fornecedor: FornecedorSugeridoImportacao;
	notaExistenteConfirmada?: NotaEntradaConfirmadaResumo | null;
}

export interface ItemIgnoradoCadastroEmMassa {
	idItem: string;
	contador: number | null;
	descricao: string;
	motivo: string;
}

export interface CadastrarItensEmMassaResponse {
	quantidadeCadastrados: number;
	quantidadeIgnorados: number;
	ignorados: ItemIgnoradoCadastroEmMassa[];
}

export interface CriarNotaFiscalResponse {
	notaFiscal: NotaFiscal;
	itens: NotaFiscalItem[];
}

export interface BuscarNotaFiscalResponse {
	notaFiscal: NotaFiscal;
	itens: NotaFiscalItem[];
}

export interface BuscarProdutoNfResponse {
	encontrado: boolean;
	produtos: Array<{
		id: string;
		codigo: number | null;
		ean: number | string | null;
		nome: string | null;
		descricao: string | null;
	}>;
}

export const notaFiscalService = {
	async listar(params: {
		idempresa: string;
		page?: number;
		limit?: number;
		q?: string;
		numero?: string;
		serie?: string;
		razaosocial?: string;
		chavenfe?: string;
		status?: number;
		tipoorigem?: number;
		dataInicio?: string;
		dataFim?: string;
		entradasaida?: string;
		ordenarPor?: string;
		ordem?: "asc" | "desc";
	}): Promise<ListarNotasFiscaisResponse> {
		const { data } = await api.get<ListarNotasFiscaisResponse>(
			"/notas-fiscais",
			{ params },
		);
		return data;
	},

	async buscar(id: string): Promise<BuscarNotaFiscalResponse> {
		const { data } = await api.get<BuscarNotaFiscalResponse>(
			`/notas-fiscais/${id}`,
		);
		return data;
	},

	async atualizarCompra(
		id: string,
		payload: {
			idempresa: string;
			identidade?: string | null;
			numero?: string | null;
			serie?: string | null;
			modelo?: string | null;
			chavenfe?: string | null;
			emissao?: string | null;
			entradasaida?: string | null;
			idplanocontas?: string | null;
			idcondicaopagto?: string | null;
			idtipodocumento?: string | null;
			valortotalnota?: string | null;
			observacao?: string | null;
			itens?: Array<{
				id: string;
				descricao?: string | null;
				quantidade?: string | null;
				precounitario?: string | null;
				total?: string | null;
				cfop?: string | null;
				ncm?: string | null;
				unidade?: string | null;
			}>;
			reintegrarEstoqueFinanceiro?: boolean;
		},
	): Promise<{
		notaFiscal: NotaFiscal;
		itens: NotaFiscalItem[];
		avisos: string[];
	}> {
		const { data } = await api.put<{
			notaFiscal: NotaFiscal;
			itens: NotaFiscalItem[];
			avisos: string[];
		}>(`/notas-fiscais/${id}/compra`, payload);
		return data;
	},

	async cancelarCompra(
		id: string,
		payload: { idempresa: string; motivo?: string },
	): Promise<{
		titulosEstornados: number;
		movimentosEstornados: number;
		custosRemovidos: number;
		avisos: string[];
	}> {
		const { data } = await api.post<{
			titulosEstornados: number;
			movimentosEstornados: number;
			custosRemovidos: number;
			avisos: string[];
		}>(`/notas-fiscais/${id}/cancelar`, payload);
		return data;
	},

	async criar(
		payload: CriarNotaFiscalPayload,
	): Promise<CriarNotaFiscalResponse> {
		const { data } = await api.post<CriarNotaFiscalResponse>(
			"/notas-fiscais",
			payload,
		);
		return data;
	},

	async importarXml(
		payload: ImportarXmlNfPayload,
	): Promise<CriarRascunhoImportacaoResponse & { mensagem?: string }> {
		const { data } = await api.post<
			CriarRascunhoImportacaoResponse & { mensagem?: string }
		>("/notas-fiscais/importar-xml", payload);
		return data;
	},

	async consultarDuplicidadeImportacao(params: {
		idempresa: string;
		chave?: string;
		xml?: string;
	}): Promise<{
		duplicada: boolean;
		mensagem?: string;
		notaExistente: {
			id: string;
			status: number | null;
			url: string;
			numero?: string | null;
			serie?: string | null;
		} | null;
	}> {
		if (params.xml) {
			const { data } = await api.post(
				"/notas-fiscais/importar-xml/duplicidade",
				params,
			);
			return data;
		}

		const { data } = await api.get("/notas-fiscais/importar-xml/duplicidade", {
			params,
		});
		return data;
	},

	async criarRascunhoImportacaoXml(
		payload: ImportarXmlNfPayload,
	): Promise<CriarRascunhoImportacaoResponse> {
		const { data } = await api.post<CriarRascunhoImportacaoResponse>(
			"/notas-fiscais/importar-xml/rascunho",
			payload,
		);
		return data;
	},

	async importarNotaPorChave(
		payload: ImportarChaveNfPayload,
	): Promise<ImportarChaveNfResponse> {
		const { data } = await api.post<ImportarChaveNfResponse>(
			"/notas-fiscais/importar-xml/chave",
			payload,
		);
		return data;
	},

	async buscarRascunhoImportacao(
		id: string,
		idempresa: string,
	): Promise<BuscarRascunhoImportacaoResponse> {
		const { data } = await api.get<BuscarRascunhoImportacaoResponse>(
			`/notas-fiscais/rascunhos/${id}`,
			{ params: { idempresa } },
		);
		return data;
	},

	async listarRascunhosImportacao(params: {
		idempresa: string;
		page?: number;
		limit?: number;
	}): Promise<ListarNotasFiscaisResponse> {
		const { data } = await api.get<ListarNotasFiscaisResponse>(
			"/notas-fiscais/rascunhos",
			{ params },
		);
		return data;
	},

	async atualizarRascunhoImportacao(
		id: string,
		payload: {
			idempresa: string;
			identidade?: string | null;
			idcfop?: string | null;
			idlocalestoque?: string | null;
			idplanocontas?: string | null;
			idcondicaopagto?: string | null;
			idtipodocumento?: string | null;
			observacao?: string | null;
			observacaoInterna?: string | null;
			entradasaida?: string | null;
			aplicarCfopItens?: boolean;
			aplicarLocalEstoqueItens?: boolean;
			duplicatas?: Array<{
				numero?: string;
				vencimento?: string;
				valor?: string;
			}>;
			incluirFornecedorAutomatico?: boolean;
			incluirTransportadoraAutomatico?: boolean;
			codigoFornecedorNaReferencia?: boolean;
			desconsiderarEan?: boolean;
			desconsiderarDescricao?: boolean;
			controlarLote?: boolean;
		},
	): Promise<NotaFiscal> {
		const { data } = await api.patch<NotaFiscal>(
			`/notas-fiscais/rascunhos/${id}`,
			payload,
		);
		return data;
	},

	async atualizarItemRascunhoImportacao(
		id: string,
		idItem: string,
		payload: { idempresa: string } & Partial<DadosImportacaoItem>,
	): Promise<NotaFiscalItemImportacao> {
		const { data } = await api.patch<NotaFiscalItemImportacao>(
			`/notas-fiscais/rascunhos/${id}/itens/${idItem}`,
			payload,
		);
		return data;
	},

	async aplicarGrupoPadraoRascunhoImportacao(
		id: string,
		payload: { idempresa: string; idgrupo: string },
	): Promise<{ idgrupoPadrao: string; quantidadeItens: number }> {
		const { data } = await api.post<{
			idgrupoPadrao: string;
			quantidadeItens: number;
		}>(`/notas-fiscais/rascunhos/${id}/grupo-padrao`, payload);
		return data;
	},

	async cadastrarItensEmMassaRascunhoImportacao(
		id: string,
		payload: { idempresa: string; idsItens?: string[] },
	): Promise<CadastrarItensEmMassaResponse> {
		const { data } = await api.post<CadastrarItensEmMassaResponse>(
			`/notas-fiscais/rascunhos/${id}/cadastrar-em-massa`,
			payload,
		);
		return data;
	},

	async finalizarRascunhoImportacao(
		id: string,
		payload: {
			idempresa: string;
			gerarCustos?: boolean;
			gerarFinanceiro?: boolean;
		},
	): Promise<CriarNotaFiscalResponse & { avisos?: string[] }> {
		const { data } = await api.post<
			CriarNotaFiscalResponse & { avisos?: string[] }
		>(`/notas-fiscais/rascunhos/${id}/finalizar`, payload);
		return data;
	},

	async excluirRascunhoImportacao(
		id: string,
		idempresa: string,
	): Promise<void> {
		await api.delete(`/notas-fiscais/rascunhos/${id}`, {
			params: { idempresa },
		});
	},

	async revalidarProdutos(
		id: string,
		idempresa: string,
	): Promise<RevalidacaoProdutosNota> {
		const { data } = await api.get<RevalidacaoProdutosNota>(
			`/notas-fiscais/${id}/revalidar-produtos`,
			{ params: { idempresa } },
		);
		return data;
	},

	async aplicarRevalidacaoProdutos(
		id: string,
		idempresa: string,
	): Promise<AplicacaoRevalidacaoProdutosNota> {
		const { data } = await api.post<AplicacaoRevalidacaoProdutosNota>(
			`/notas-fiscais/${id}/revalidar-produtos`,
			{ idempresa, escopo: "nota" },
		);
		return data;
	},

	async buscarProduto(params: {
		idempresa: string;
		q?: string;
		codigo?: string;
		ean?: string;
	}): Promise<BuscarProdutoNfResponse> {
		const { data } = await api.get<BuscarProdutoNfResponse>(
			"/notas-fiscais/produtos/buscar",
			{ params },
		);
		return data;
	},
};
