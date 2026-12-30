import { api } from "@/lib/axios";

export interface Produto {
	id: string;
	idempresa: string;
	codigo: number | null;
	ean: number | null;
	eantributavel?: string | null;
	referencia: string | null;
	nome: string;
	descricao: string;
	idunidademedida: string | null;
	fornecedor: string | null;
	idgrupo: string | null;
	idlocalestoque?: string | null;
	localestoque?: string | null;
	idgrupogourmet?: string | null;
	espizza?: number | null;
	exportaBalanca?: number | null;
	pesavel?: number | null;
	controlalote?: number | null;
	controlavalidade?: number | null;
	diasValidade?: number | null;
	preco: string | null;
	valortotalibscbs?: string | null;
	custoaquisicao?: string | null;
	customedioinicial?: string | null;
	precoultimacompra?: string | null;
	tipo: string | null;
	iat: string | null;
	ippt: string | null;
	origem: number | null;
	ncm: string | null;
	derivadopetroleo?: number | null;
	codigoanp?: string | null;
	descricaoanp?: string | null;
	percentualbiodiesel?: string | null;
	tipoproduto?: string | null;
	observacoes: string | null;
	inativo: number | null;
	enviamobile?: number | null;
	exibircardapiodelivery?: number | null;
	datacadastro: string;
	quantidadepadrao?: number | null;
	quantidademinima?: number | null;
	quantidademaxima?: number | null;
	idcfopentrada?: string | null;
	idcfopsaida?: string | null;
	idcfopsaidanfce?: string | null;
	idcfopsaidaexterna?: string | null;
	idcest?: string | null;
	cest?: number | string | null;
	cestCodigo?: string | null;
	unidademedida?: string | null;
	idtaxauf?: string | null;
	situacaotributariasnentrada?: string | null;
	situacaotributaria?: string | null;
	situacaotributariasn?: string | null;
	tributacaoespecial?: string | null;
	tributacaosn?: string | null;
	cstpisentrada?: string | number | null;
	cstcofinsentrada?: string | number | null;
	cstpis?: string | number | null;
	cstcofins?: string | number | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
	cstipientrada?: string | null;
	cstipisaida?: string | null;
	itemrapido?: number | null;
	podeserbrinde?: number | null;
	nomeecf?: string | null;
	decimaispreco?: number | null;
	codigolistalc11603?: string | null;
	codigotributacaonacional?: string | null;
	codigonbs?: string | null;
	cicloposvenda?: number | null;
	idplanocontas?: string | null;
	comissao?: string | null;
	comissaoavista?: string | null;
	comissaoprazo?: string | null;
	percentualcomissaoquitacao?: string | null;
	situacaoiss?: string | null;
	aliquotaiss?: string | null;
	exigibilidadeiss?: string | null;
	processoisencaoiss?: string | null;
	incentivofiscal?: number | null;
	codigomunicipalservico?: string | null;
	tipoimpressaogourmet?: string | null;
	aliquotapis?: string | null;
	aliquotacofins?: string | null;
	percentualmva?: string | null;
	aliquotaicmsinterna?: string | null;
	aliquotaicmsdiferencialentrada?: string | null;
	aliquotareducaoicmsnfcesat?: string | null;
	aliquotafcpnf?: string | null;
	ultimaaliquotaicmsst?: string | null;
	ultimaaliquotafcpst?: string | null;
	aliquotapisentrada?: string | null;
	aliquotaconfinsentrada?: string | null;
	aliquotapisconfinsentradapreco?: string | null;
	aliquotapisconfinssaidapreco?: string | null;
	aliquotaiibs?: string | null;
	aliquotacbs?: string | null;
	aliquotacbsnominal?: string | null;
	aliquotibsuf?: string | null;
	aliquotibsmun?: string | null;
	percentualreducaoibs?: string | null;
	percentualreducaocbs?: string | null;
	percentualdiferimentoibs?: string | null;
	percentualdiferimentocbs?: string | null;
	percentualcreditopresumidoibs?: string | null;
	percentualcreditopresumidocbs?: string | null;
	quantidade?: string | null;
	quantidadefiscal?: string | null;
	quantidadeprovisionada?: string | null;
	saldoprevisto?: string | null;
	estoque?: number | null;
	quantidadeProvisionada?: number | null;
	saldoPrevisto?: number | null;
	divergencia?: string | null;
	possuiSaldo?: boolean;
	imagem?: string | null;
	caminhoimagem?: string | null;
	idbancoimagem?: string | null;
	idprodutopai?: string | null;
	nomepai?: string | null;
	tributacaobloqueada?: boolean | null;
}

export interface ProdutoImagem {
	id: string;
	idproduto: string;
	idempresa: string;
	ordem: number;
	principal: boolean;
	nomearquivo: string | null;
	tipomime: string | null;
	tamanho: number | null;
	referencia: string;
	origem: "gerenciada" | "legada";
	herdada?: boolean;
	criadoem: string;
	atualizadoem: string;
}

export interface ListarProdutosResponse {
	data: Produto[];
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

type CamposServicoProduto = {
	itemrapido?: number | null;
	podeserbrinde?: number | null;
	inativo?: number | null;
	nomeecf?: string | null;
	decimaispreco?: number | null;
	codigolistalc11603?: string | null;
	codigotributacaonacional?: string | null;
	codigonbs?: string | null;
	cicloposvenda?: number | null;
	idplanocontas?: string | null;
	comissao?: string | null;
	comissaoavista?: string | null;
	comissaoprazo?: string | null;
	percentualcomissaoquitacao?: string | null;
	situacaoiss?: string | null;
	aliquotaiss?: string | null;
	exigibilidadeiss?: string | null;
	processoisencaoiss?: string | null;
	incentivofiscal?: number | null;
	codigomunicipalservico?: string | null;
	tipoimpressaogourmet?: string | null;
	idcfopsaidaexterna?: string | null;
	aliquotapis?: string | null;
	aliquotacofins?: string | null;
};

type CamposAliquotaProduto = {
	percentualmva?: string | null;
	aliquotaicmsinterna?: string | null;
	aliquotaicmsdiferencialentrada?: string | null;
	aliquotareducaoicmsnfcesat?: string | null;
	aliquotafcpnf?: string | null;
	ultimaaliquotaicmsst?: string | null;
	ultimaaliquotafcpst?: string | null;
	aliquotapisentrada?: string | null;
	aliquotaconfinsentrada?: string | null;
	aliquotapisconfinsentradapreco?: string | null;
	aliquotapisconfinssaidapreco?: string | null;
	aliquotaiibs?: string | null;
	aliquotacbs?: string | null;
	aliquotacbsnominal?: string | null;
	aliquotibsuf?: string | null;
	aliquotibsmun?: string | null;
	percentualreducaoibs?: string | null;
	percentualreducaocbs?: string | null;
	percentualdiferimentoibs?: string | null;
	percentualdiferimentocbs?: string | null;
	percentualcreditopresumidoibs?: string | null;
	percentualcreditopresumidocbs?: string | null;
};

export interface CriarProdutoData
	extends CamposServicoProduto,
		CamposAliquotaProduto {
	idempresa: string;
	idprodutopai?: string | null;
	idbancoimagem?: string | null;
	codigo: number;
	ean?: number | null;
	referencia?: string | null;
	nome: string;
	idunidademedida: string;
	fornecedor?: string | null;
	idgrupo?: string | null;
	idlocalestoque?: string | null;
	idgrupogourmet?: string | null;
	espizza?: number | null;
	exportaBalanca?: number | null;
	controlalote?: number | null;
	controlavalidade?: number | null;
	diasValidade?: number | null;
	preco: string | null;
	custoaquisicao?: string | null;
	tipo?: string;
	iat?: string | null;
	ippt?: string | null;
	origem?: number | null;
	ncm?: string | null;
	derivadopetroleo?: number | null;
	codigoanp?: string | null;
	descricaoanp?: string | null;
	percentualbiodiesel?: string | null;
	tipoproduto?: string | null;
	observacoes?: string | null;
	enviamobile?: number | null;
	exibircardapiodelivery?: number | null;
	quantidadepadrao?: number | null;
	quantidademinima?: number | null;
	quantidademaxima?: number | null;
	idcfopentrada?: string | null;
	idcfopsaida?: string | null;
	idcfopsaidanfce?: string | null;
	idcest?: string | null;
	idtaxauf?: string | null;
	situacaotributariasnentrada?: string | null;
	situacaotributaria?: string | null;
	situacaotributariasn?: string | null;
	tributacaoespecial?: string | null;
	tributacaosn?: string | null;
	cstpisentrada?: string | null;
	cstcofinsentrada?: string | null;
	cstpis?: string | null;
	cstcofins?: string | null;
	cstipientrada?: string | null;
	cstipisaida?: string | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
}

export interface TributacaoPorCfopResponse {
	idcfopsaida?: string | null;
	idcfopsaidanfce?: string | null;
	situacaotributaria?: string | null;
	situacaotributariasn?: string | null;
	tributacaoespecial?: string | null;
	tributacaosn?: string | null;
	cfopvendaecf?: number | null;
}

export type FormatoImportacaoProdutos = "csv" | "xlsx";

export interface ImportacaoProdutosData {
	idempresa: string;
	formato: FormatoImportacaoProdutos;
	conteudo: string;
	nomeArquivo?: string;
}

export interface ProdutoPreviewImportacao {
	linha: number;
	codigo: number | null;
	nome: string;
	grupo: string;
	unidade: string;
	preco: string | null;
	acao: "criar" | "atualizar";
	erros: string[];
}

export interface PreviewImportacaoProdutosResponse {
	totalProdutos: number;
	totalCriar: number;
	totalAtualizar: number;
	totalErros: number;
	errosGerais: string[];
	produtos: ProdutoPreviewImportacao[];
}

export interface ImportarProdutosResponse {
	totalImportados: number;
	totalCriados: number;
	totalAtualizados: number;
}

export interface AlterarProdutosEmMassaData {
	idempresa: string;
	ids: string[];
	campos: AtualizarProdutoData;
}

export interface AlterarProdutosEmMassaResponse {
	atualizados: number;
	erros: number;
}

export interface AtualizarProdutoData
	extends CamposServicoProduto,
		CamposAliquotaProduto {
	codigo?: number;
	ean?: number | null;
	referencia?: string | null;
	nome?: string;
	idunidademedida?: string;
	fornecedor?: string | null;
	idgrupo?: string | null;
	idgrupogourmet?: string | null;
	espizza?: number | null;
	exportaBalanca?: number | null;
	controlalote?: number | null;
	controlavalidade?: number | null;
	diasValidade?: number | null;
	preco?: string | null;
	custoaquisicao?: string | null;
	tipo?: string;
	iat?: string | null;
	ippt?: string | null;
	origem?: number | null;
	ncm?: string | null;
	derivadopetroleo?: number | null;
	codigoanp?: string | null;
	descricaoanp?: string | null;
	percentualbiodiesel?: string | null;
	tipoproduto?: string | null;
	observacoes?: string | null;
	enviamobile?: number | null;
	exibircardapiodelivery?: number | null;
	quantidadepadrao?: number | null;
	quantidademinima?: number | null;
	quantidademaxima?: number | null;
	idcfopentrada?: string | null;
	idcfopsaida?: string | null;
	idcfopsaidanfce?: string | null;
	idcest?: string | null;
	idtaxauf?: string | null;
	situacaotributariasnentrada?: string | null;
	situacaotributaria?: string | null;
	situacaotributariasn?: string | null;
	tributacaoespecial?: string | null;
	tributacaosn?: string | null;
	cstpisentrada?: string | null;
	cstcofinsentrada?: string | null;
	cstpis?: string | null;
	cstcofins?: string | null;
	cstipientrada?: string | null;
	cstipisaida?: string | null;
	cstibs?: string | null;
	classtributariaibs?: string | null;
}

export type ListarProdutosParams = {
	idempresa: string;
	page?: number;
	limit?: number;
	nome?: string;
	q?: string;
	inativo?: number;
	tipo?: "P" | "S";
	codigo?: string;
	ean?: string;
	referencia?: string;
	ncm?: string;
	unidademedida?: string;
	tipoproduto?: string;
	fornecedor?: string;
	preco?: string;
	custoaquisicao?: string;
	datacadastro?: string;
	codigolistalc11603?: string;
	codigonbs?: string;
	somenteDivergencia?: boolean;
	idprodutopai?: string;
	filtrosColuna?: string;
	ordenarPor?: string;
	ordem?: "asc" | "desc";
};

export type MetaColunaProdutoListagem = {
	id: string;
	label: string;
	origem: "banco" | "calculada";
	visivelPadrao: boolean;
	filtravel: boolean;
	ordenavel: boolean;
	tipoFiltro: "texto" | "boolean" | "data" | "divergencia";
};

export const produtosService = {
	async metaColunasListagem(): Promise<MetaColunaProdutoListagem[]> {
		const { data } = await api.get<{ colunas: MetaColunaProdutoListagem[] }>(
			"/produtos/meta-colunas-listagem",
		);
		return data.colunas;
	},

	async listar(params: ListarProdutosParams): Promise<ListarProdutosResponse> {
		const { data } = await api.get<ListarProdutosResponse>("/produtos", {
			params,
		});
		return data;
	},

	async listarTodos(params: {
		idempresa: string;
		nome?: string;
		q?: string;
		inativo?: number;
		tipo?: "P" | "S";
	}): Promise<Produto[]> {
		const limite = 100;
		let pagina = 1;
		const registros: Produto[] = [];

		while (true) {
			const resposta = await produtosService.listar({
				...params,
				page: pagina,
				limit: limite,
			});

			registros.push(...resposta.data);

			if (pagina >= resposta.paginacao.totalPages) {
				break;
			}

			pagina += 1;
		}

		return registros;
	},

	async buscar(id: string): Promise<Produto> {
		const { data } = await api.get<Produto>(`/produtos/${id}`);
		return data;
	},

	async criar(dados: CriarProdutoData): Promise<Produto> {
		const { data } = await api.post<Produto>("/produtos", dados);
		return data;
	},

	async atualizar(
		id: string,
		dados: AtualizarProdutoData,
		idempresa: string,
	): Promise<Produto> {
		const { data } = await api.put<Produto>(`/produtos/${id}`, dados, {
			params: { idempresa },
		});
		return data;
	},

	async enviarImagem(id: string, arquivo: File): Promise<Produto> {
		const { data } = await api.put<Produto>(`/produtos/${id}/imagem`, arquivo, {
			headers: { "Content-Type": arquivo.type },
		});
		return data;
	},

	async vincularBancoImagem(
		id: string,
		idbancoimagem: string | null,
	): Promise<Produto> {
		const { data } = await api.put<Produto>(`/produtos/${id}/banco-imagem`, {
			idbancoimagem,
		});
		return data;
	},

	async removerImagem(id: string): Promise<Produto> {
		const { data } = await api.delete<Produto>(`/produtos/${id}/imagem`);
		return data;
	},

	async baixarImagem(id: string, versao?: string | null): Promise<Blob> {
		const { data } = await api.get<Blob>(`/produtos/${id}/imagem`, {
			params: versao ? { v: versao } : undefined,
			responseType: "blob",
		});
		return data;
	},

	async listarImagens(id: string): Promise<ProdutoImagem[]> {
		const { data } = await api.get<ProdutoImagem[]>(`/produtos/${id}/imagens`);
		return data;
	},

	async adicionarImagem(id: string, arquivo: File): Promise<ProdutoImagem> {
		const { data } = await api.post<ProdutoImagem>(
			`/produtos/${id}/imagens`,
			arquivo,
			{
				headers: {
					"Content-Type": arquivo.type,
					"X-File-Name": encodeURIComponent(arquivo.name),
				},
			},
		);
		return data;
	},

	async baixarArquivoImagem(
		id: string,
		idimagem: string,
		versao?: string | null,
	): Promise<Blob> {
		const { data } = await api.get<Blob>(
			`/produtos/${id}/imagens/${idimagem}/arquivo`,
			{
				params: versao ? { v: versao } : undefined,
				responseType: "blob",
			},
		);
		return data;
	},

	async definirImagemPrincipal(
		id: string,
		idimagem: string,
	): Promise<ProdutoImagem> {
		const { data } = await api.patch<ProdutoImagem>(
			`/produtos/${id}/imagens/${idimagem}/principal`,
		);
		return data;
	},

	async removerImagemGaleria(id: string, idimagem: string): Promise<void> {
		await api.delete(`/produtos/${id}/imagens/${idimagem}`);
	},

	async alterarEmMassa(
		dados: AlterarProdutosEmMassaData,
	): Promise<AlterarProdutosEmMassaResponse> {
		const { data } = await api.post<AlterarProdutosEmMassaResponse>(
			"/produtos/alterar-em-massa",
			dados,
		);
		return data;
	},

	async inativar(
		id: string,
		inativo: number,
		idempresa: string,
	): Promise<Produto> {
		const { data } = await api.patch<Produto>(`/produtos/inativar/${id}`, {
			inativo,
			idempresa,
		});
		return data;
	},

	async deletar(id: string, idempresa: string): Promise<void> {
		await api.delete(`/produtos/${id}`, {
			params: { idempresa },
		});
	},

	async buscarProximoCodigo(idempresa: string): Promise<{ codigo: number }> {
		const { data } = await api.get<{ codigo: number }>(
			"/produtos/proximo-codigo",
			{ params: { idempresa } },
		);
		return data;
	},

	async tributacaoPorCfop(
		idempresa: string,
		idcfop: string,
	): Promise<TributacaoPorCfopResponse> {
		const { data } = await api.get<TributacaoPorCfopResponse>(
			"/produtos/tributacao-por-cfop",
			{ params: { idempresa, idcfop } },
		);
		return data;
	},

	async previewImportacao(
		dados: ImportacaoProdutosData,
	): Promise<PreviewImportacaoProdutosResponse> {
		const { data } = await api.post<PreviewImportacaoProdutosResponse>(
			"/produtos/importar/preview",
			dados,
		);
		return data;
	},

	async importar(
		dados: ImportacaoProdutosData,
		onUploadProgress?: (percentual: number) => void,
	): Promise<ImportarProdutosResponse> {
		const { data } = await api.post<ImportarProdutosResponse>(
			"/produtos/importar",
			dados,
			{
				onUploadProgress: (evento) => {
					if (onUploadProgress && evento.total) {
						onUploadProgress(Math.round((evento.loaded / evento.total) * 100));
					}
				},
			},
		);
		return data;
	},

	async baixarTemplate(formato: FormatoImportacaoProdutos): Promise<Blob> {
		const { data } = await api.get<Blob>("/produtos/template", {
			params: { formato },
			responseType: "blob",
		});
		return data;
	},

	async exportar(
		idempresa: string,
		formato: FormatoImportacaoProdutos,
		filtros?: Omit<ListarProdutosParams, "idempresa" | "page" | "limit">,
	): Promise<Blob> {
		const { data } = await api.get<Blob>("/produtos/exportar", {
			params: { idempresa, formato, ...filtros },
			responseType: "blob",
		});
		return data;
	},
};
