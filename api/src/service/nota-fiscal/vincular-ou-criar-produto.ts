import { v4 as uuidv4 } from "uuid";
import type { Produto } from "@/model/produto-model.js";
import { buscarProdutoFornecedorPorCodigo } from "@/repositories/produto-fornecedor-repositories.js";
import {
	buscarProdutoPorCodigoOuEan,
	buscarProdutoPorId,
	criarProduto,
} from "@/repositories/produtos-repositories.js";
import { buscarProximoCodigoProduto } from "@/repositories/proximo-codigo-repositories.js";
import { persistirValorTotalIbsCbsProduto } from "@/service/produto/valor-total-ibs-cbs-produto.js";
import {
	inteiroValidoParaPostgres,
	normalizarCodigoBarras,
	truncarTexto,
} from "@/util/texto-util.js";

export type DadosProdutoNF = {
	idempresa: string;
	idproduto?: string | undefined;
	codigoproduto?: number | undefined;
	ean?: string | undefined;
	descricaoproduto?: string | undefined;
	idncm?: string | undefined;
	ncm?: string | undefined;
	idunidademedida?: string | undefined;
	idcfopentrada?: string | undefined;
	idcfopsaida?: string | undefined;
	idcfopsaidanfce?: string | undefined;
	tipoproduto?: string | undefined;
	cfopvendaecf?: number | undefined;
	idcest?: string | undefined;
	idfornecedor?: string | undefined;
	idgrupo?: string | undefined;
	idlocalestoque?: string | undefined;
	unidademedida?: string | undefined;
	custoaquisicao?: string | undefined;
	/** Coluna integer. Não recebe a quantidade da NF — o saldo vem do movimento. */
	quantidadepadrao?: number | undefined;
	preco?: string | undefined;
	fatorconversao?: string | undefined;
	origem?: number | undefined;
	situacaotributariaentrada?: string | undefined;
	situacaotributaria?: string | undefined;
	situacaotributariasn?: string | undefined;
	tributacaoespecial?: string | undefined;
	tributacaosn?: string | undefined;
	cstpisentrada?: string | undefined;
	cstcofinsentrada?: string | undefined;
	cstpis?: string | undefined;
	cstcofins?: string | undefined;
	idtaxauf?: string | undefined;
	cstipientrada?: string | undefined;
	cstipisaida?: string | undefined;
	classtributariaibs?: string | undefined;
	idenquadramentoipi?: string | undefined;
	ultimaaliquotaicmsst?: string | undefined;
	ultimovaloricmsst?: string | undefined;
	ultimovaloricmssubstituto?: string | undefined;
	ultimabasefcpst?: string | undefined;
	ultimaaliquotafcpst?: string | undefined;
	ultimovalorfcpst?: string | undefined;
	observacoes?: string | null | undefined;
};

function precoVendaInformado(preco?: string | null): preco is string {
	if (!preco?.trim()) {
		return false;
	}

	const numero = Number.parseFloat(preco.replace(",", "."));
	return !Number.isNaN(numero) && numero > 0;
}

type VincularOuCriarProdutoResultado =
	| { encontrado: true; produto: Produto }
	| { encontrado: false; produto: Produto; criado: true }
	| { encontrado: false; produto: null; criado: false; erro: string };

export async function buscarProdutoParaNf(
	dados: DadosProdutoNF,
): Promise<Produto | null> {
	if (dados.idproduto) {
		const produto = await buscarProdutoPorId(dados.idproduto);

		if (produto && produto.idempresa === dados.idempresa) {
			return produto;
		}
	}

	// Inteligência de De-Para: Busca vínculo prévio com o fornecedor
	if (dados.codigoproduto !== undefined && dados.idfornecedor) {
		const vinculo = await buscarProdutoFornecedorPorCodigo(
			dados.idempresa,
			dados.idfornecedor,
			String(dados.codigoproduto),
		);

		if (vinculo?.idproduto) {
			const produtoVinculado = await buscarProdutoPorId(vinculo.idproduto);
			if (produtoVinculado && produtoVinculado.idempresa === dados.idempresa) {
				return produtoVinculado;
			}
		}
	}

	const eanBusca = normalizarCodigoBarras(dados.ean);

	if (dados.codigoproduto !== undefined || eanBusca) {
		const codigoBusca = inteiroValidoParaPostgres(dados.codigoproduto);
		const produto = await buscarProdutoPorCodigoOuEan(
			dados.idempresa,
			codigoBusca,
			eanBusca ?? undefined,
		);

		if (produto) {
			return produto;
		}
	}

	return null;
}

export async function criarProdutoParaNf(
	dados: DadosProdutoNF,
): Promise<Produto | null> {
	if (!dados.descricaoproduto) {
		return null;
	}

	const descricaoProduto = truncarTexto(dados.descricaoproduto, 100);
	const nomeProduto =
		truncarTexto(dados.descricaoproduto, 120) ?? descricaoProduto ?? "Produto";
	const ean = normalizarCodigoBarras(dados.ean);
	const codigoInformado = inteiroValidoParaPostgres(dados.codigoproduto);
	const codigo =
		codigoInformado && codigoInformado > 0
			? codigoInformado
			: Number(await buscarProximoCodigoProduto(dados.idempresa));

	const criado =
		(await criarProduto({
			id: uuidv4(),
			idempresa: dados.idempresa,
			nome: nomeProduto,
			descricao: descricaoProduto ?? nomeProduto,
			codigo,
			ean,
			eantributavel: ean,
			idncm: dados.idncm ?? null,
			ncm: dados.ncm ?? null,
			idunidademedida: dados.idunidademedida ?? null,
			unidademedida: truncarTexto(dados.unidademedida, 6) ?? null,
			idcfopentrada: dados.idcfopentrada ?? null,
			idcfopsaida: dados.idcfopsaida ?? null,
			idcfopsaidanfce: dados.idcfopsaidanfce ?? dados.idcfopsaida ?? null,
			tipoproduto: dados.tipoproduto ?? null,
			cfopvendaecf: dados.cfopvendaecf ?? null,
			idcest: dados.idcest ?? null,
			idfornecedor: dados.idfornecedor ?? null,
			idgrupo: dados.idgrupo ?? null,
			...(dados.idlocalestoque !== undefined
				? { idlocalestoque: dados.idlocalestoque ?? null }
				: {}),
			custoaquisicao: dados.custoaquisicao ?? null,
			precoultimacompra: dados.custoaquisicao ?? null,
			quantidadepadrao: null,
			preco: precoVendaInformado(dados.preco) ? dados.preco : null,
			fatorconversao: dados.fatorconversao ?? "1",
			origem: dados.origem ?? null,
			situacaotributariasnentrada: dados.situacaotributariaentrada ?? null,
			situacaotributaria: dados.situacaotributaria ?? null,
			situacaotributariasn: dados.situacaotributariasn ?? null,
			tributacaoespecial: dados.tributacaoespecial ?? null,
			tributacaosn: dados.tributacaosn ?? null,
			cstpisentrada: dados.cstpisentrada ?? null,
			cstcofinsentrada: dados.cstcofinsentrada ?? null,
			cstpis: dados.cstpis ?? null,
			cstcofins: dados.cstcofins ?? null,
			idtaxauf: dados.idtaxauf ?? null,
			cstipientrada: dados.cstipientrada ?? null,
			cstipisaida: dados.cstipisaida ?? null,
			classtributariaibs: dados.classtributariaibs ?? null,
			idenquadramentoipisaida: dados.idenquadramentoipi ?? null,
			ultimaaliquotaicmsst: dados.ultimaaliquotaicmsst ?? null,
			ultimovaloricmsst: dados.ultimovaloricmsst ?? null,
			ultimovaloricmssubstituto: dados.ultimovaloricmssubstituto ?? null,
			ultimabasefcpst: dados.ultimabasefcpst ?? null,
			ultimaaliquotafcpst: dados.ultimaaliquotafcpst ?? null,
			ultimovalorfcpst: dados.ultimovalorfcpst ?? null,
			observacoes: dados.observacoes ?? null,
			tipo: "P",
			inativo: 0,
			datacadastro: new Date().toISOString(),
		}).catch((erro: unknown) => {
			console.error(
				JSON.stringify({
					evento: "cadastro_produto_nf_falhou",
					idempresa: dados.idempresa,
					mensagem: erro instanceof Error ? erro.message : "erro desconhecido",
				}),
			);
			return null;
		})) ?? null;

	if (!criado) return null;
	return persistirValorTotalIbsCbsProduto(criado);
}

export function montarAtualizacaoProdutoNf(
	dados: DadosProdutoNF,
): Partial<import("@/model/produto-model.js").NovoProduto> {
	const ean = normalizarCodigoBarras(dados.ean);

	return {
		...(precoVendaInformado(dados.preco) ? { preco: dados.preco } : {}),
		fatorconversao: dados.fatorconversao,
		custoaquisicao: dados.custoaquisicao,
		idcfopentrada: dados.idcfopentrada ?? undefined,
		idcfopsaida: dados.idcfopsaida ?? undefined,
		idcfopsaidanfce: dados.idcfopsaidanfce ?? dados.idcfopsaida ?? undefined,
		...(dados.tipoproduto ? { tipoproduto: dados.tipoproduto } : {}),
		cfopvendaecf: dados.cfopvendaecf ?? undefined,
		idcest: dados.idcest ?? undefined,
		idunidademedida: dados.idunidademedida ?? undefined,
		unidademedida: truncarTexto(dados.unidademedida, 6) ?? undefined,
		idgrupo: dados.idgrupo ?? undefined,
		...(dados.idlocalestoque ? { idlocalestoque: dados.idlocalestoque } : {}),
		ean: ean ?? undefined,
		eantributavel: ean ?? undefined,
		idncm: dados.idncm ?? undefined,
		ncm: dados.ncm ?? undefined,
		origem: dados.origem ?? undefined,
		situacaotributariasnentrada: dados.situacaotributariaentrada ?? undefined,
		situacaotributaria: dados.situacaotributaria ?? undefined,
		situacaotributariasn: dados.situacaotributariasn ?? undefined,
		tributacaoespecial: dados.tributacaoespecial ?? undefined,
		tributacaosn: dados.tributacaosn ?? undefined,
		cstpisentrada: dados.cstpisentrada ?? undefined,
		cstcofinsentrada: dados.cstcofinsentrada ?? undefined,
		cstpis: dados.cstpis ?? undefined,
		cstcofins: dados.cstcofins ?? undefined,
		idtaxauf: dados.idtaxauf ?? undefined,
		cstipientrada: dados.cstipientrada ?? undefined,
		cstipisaida: dados.cstipisaida ?? undefined,
		classtributariaibs: dados.classtributariaibs ?? undefined,
		idenquadramentoipisaida: dados.idenquadramentoipi ?? undefined,
		ultimaaliquotaicmsst: dados.ultimaaliquotaicmsst ?? undefined,
		ultimovaloricmsst: dados.ultimovaloricmsst ?? undefined,
		ultimovaloricmssubstituto: dados.ultimovaloricmssubstituto ?? undefined,
		ultimabasefcpst: dados.ultimabasefcpst ?? undefined,
		ultimaaliquotafcpst: dados.ultimaaliquotafcpst ?? undefined,
		ultimovalorfcpst: dados.ultimovalorfcpst ?? undefined,
	};
}

export async function vincularOuCriarProdutoService(
	dados: DadosProdutoNF,
): Promise<VincularOuCriarProdutoResultado> {
	const produtoEncontrado = await buscarProdutoParaNf(dados);

	if (produtoEncontrado) {
		return { encontrado: true, produto: produtoEncontrado };
	}

	if (!dados.descricaoproduto) {
		return {
			encontrado: false,
			produto: null,
			criado: false,
			erro: "Produto não encontrado. Informe idproduto ou descricaoproduto para cadastrar.",
		};
	}

	const novoProduto = await criarProdutoParaNf(dados);

	if (!novoProduto) {
		return {
			encontrado: false,
			produto: null,
			criado: false,
			erro: "Falha ao cadastrar produto automaticamente.",
		};
	}

	return { encontrado: false, produto: novoProduto, criado: true };
}
