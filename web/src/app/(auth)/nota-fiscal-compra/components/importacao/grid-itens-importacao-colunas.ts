import type { VisibilityState } from "@tanstack/react-table";
import type { NotaFiscalItemImportacao } from "@/services/nota-fiscal.service";

export type ColunaItemImportacao = {
	id: string;
	label: string;
	visivelPadrao: boolean;
	enableHiding?: boolean;
};

const SEMPRE_VISIVEIS = new Set([
	"check",
	"indice",
	"fornecedor",
	"estoque",
	"acoes",
]);

export const COLUNAS_ITENS_IMPORTACAO: ColunaItemImportacao[] = [
	{ id: "check", label: "Seleção", visivelPadrao: true, enableHiding: false },
	{ id: "indice", label: "#", visivelPadrao: true, enableHiding: false },
	{
		id: "fornecedor",
		label: "Produto (fornecedor)",
		visivelPadrao: true,
		enableHiding: false,
	},
	{
		id: "estoque",
		label: "Produto estoque",
		visivelPadrao: true,
		enableHiding: false,
	},
	{ id: "local", label: "Local estoque", visivelPadrao: true },
	{ id: "cfop", label: "CFOP entrada", visivelPadrao: true },
	{ id: "ncm", label: "NCM", visivelPadrao: true },
	{ id: "classtrib", label: "cClassTrib", visivelPadrao: true },
	{ id: "ibs", label: "IBS", visivelPadrao: true },
	{ id: "cbs", label: "CBS", visivelPadrao: true },
	{ id: "qtd", label: "Qtd NF", visivelPadrao: true },
	{ id: "fator", label: "Fator", visivelPadrao: true },
	{ id: "unitario", label: "Unit. estoque", visivelPadrao: true },
	{ id: "total", label: "Total", visivelPadrao: true },
	{ id: "status", label: "Status", visivelPadrao: true },
	{ id: "acoes", label: "Ações", visivelPadrao: true, enableHiding: false },
	{ id: "codigoFornecedor", label: "Código fornecedor", visivelPadrao: false },
	{ id: "ean", label: "EAN", visivelPadrao: false },
	{ id: "unidadeXml", label: "Unidade XML", visivelPadrao: false },
	{ id: "unidadeEstoque", label: "Unidade estoque", visivelPadrao: false },
	{ id: "quantidadeEstoque", label: "Qtd estoque", visivelPadrao: false },
	{ id: "precoXml", label: "Preço unitário XML", visivelPadrao: false },
	{ id: "precoVenda", label: "Preço de venda", visivelPadrao: false },
	{ id: "cfopXml", label: "CFOP XML", visivelPadrao: false },
	{ id: "cest", label: "CEST", visivelPadrao: false },
	{ id: "cst", label: "CST/CSOSN", visivelPadrao: false },
	{ id: "origem", label: "Origem", visivelPadrao: false },
	{ id: "cstibs", label: "CST IBS/CBS", visivelPadrao: false },
	{ id: "baseibscbs", label: "Base IBS/CBS", visivelPadrao: false },
	{ id: "ibsUf", label: "IBS UF", visivelPadrao: false },
	{ id: "ibsMun", label: "IBS municipal", visivelPadrao: false },
	{ id: "aliquotaCbs", label: "Alíquota CBS", visivelPadrao: false },
	{ id: "baseIcms", label: "Base ICMS", visivelPadrao: false },
	{ id: "aliquotaIcms", label: "Alíquota ICMS", visivelPadrao: false },
	{ id: "icms", label: "ICMS", visivelPadrao: false },
	{ id: "baseIcmsSt", label: "Base ICMS ST", visivelPadrao: false },
	{ id: "icmsSt", label: "ICMS ST", visivelPadrao: false },
	{ id: "mvaSt", label: "MVA ST", visivelPadrao: false },
	{ id: "cstPis", label: "CST PIS", visivelPadrao: false },
	{ id: "pis", label: "PIS", visivelPadrao: false },
	{ id: "cstCofins", label: "CST COFINS", visivelPadrao: false },
	{ id: "cofins", label: "COFINS", visivelPadrao: false },
	{ id: "cstIpi", label: "CST IPI", visivelPadrao: false },
	{ id: "ipi", label: "IPI", visivelPadrao: false },
	{ id: "fcp", label: "FCP", visivelPadrao: false },
	{ id: "fcpSt", label: "FCP ST", visivelPadrao: false },
	{ id: "desconto", label: "Desconto", visivelPadrao: false },
	{ id: "frete", label: "Frete", visivelPadrao: false },
	{ id: "seguro", label: "Seguro", visivelPadrao: false },
	{ id: "outras", label: "Outras despesas", visivelPadrao: false },
	{ id: "unidadeTributavel", label: "Unidade tributável", visivelPadrao: false },
	{ id: "quantidadeTributavel", label: "Qtd tributável", visivelPadrao: false },
	{ id: "lote", label: "Lote", visivelPadrao: false },
	{ id: "infoAdicional", label: "Informação adicional", visivelPadrao: false },
	{ id: "tipoProduto", label: "Tipo de produto", visivelPadrao: false },
];

export const IDS_COLUNAS_PADRAO_ITENS_IMPORTACAO = COLUNAS_ITENS_IMPORTACAO.filter(
	(coluna) => coluna.visivelPadrao && coluna.enableHiding !== false,
).map((coluna) => coluna.id);

export const IDS_COLUNAS_EXTRAS_ITENS_IMPORTACAO = COLUNAS_ITENS_IMPORTACAO.filter(
	(coluna) => !coluna.visivelPadrao,
).map((coluna) => coluna.id);

export function visibilidadePadraoColunasItensImportacao(): VisibilityState {
	const state: VisibilityState = {};
	for (const coluna of COLUNAS_ITENS_IMPORTACAO) {
		if (coluna.enableHiding === false) continue;
		state[coluna.id] = coluna.visivelPadrao;
	}
	return state;
}

export function restaurarVisibilidadePadraoColunasItensImportacao(
	visibilidadeAtual: VisibilityState,
	visibilidadePadrao: VisibilityState,
): VisibilityState {
	const restaurada: VisibilityState = { ...visibilidadePadrao };
	for (const id of Object.keys(visibilidadeAtual)) {
		if (!(id in restaurada) && !SEMPRE_VISIVEIS.has(id)) {
			restaurada[id] = false;
		}
	}
	return restaurada;
}

export function colunaItemImportacaoVisivel(
	visibilidade: VisibilityState,
	id: string,
): boolean {
	const coluna = COLUNAS_ITENS_IMPORTACAO.find((item) => item.id === id);
	if (!coluna || coluna.enableHiding === false) return true;
	return visibilidade[id] !== false;
}

type ItemComCamposFiscais = NotaFiscalItemImportacao & {
	desconto?: string | null;
	situacaotributaria?: string | null;
	cstpis?: string | null;
	cstcofins?: string | null;
	baseicms?: string | null;
	percentualicms?: string | null;
	icms?: string | null;
	baseicmsst?: string | null;
	valoricmsst?: string | null;
	aliquotaicmsst?: string | null;
	aliquotapis?: string | null;
	pis?: string | null;
	aliquotacofins?: string | null;
	cofins?: string | null;
	ipi?: string | null;
	situacaotributariaipi?: string | null;
	origem?: number | null;
	basefcp?: string | null;
	valorfcp?: string | null;
	valorfcpst?: string | null;
	cstibs?: string | null;
	baseibscbs?: string | null;
	aliquotibsuf?: string | null;
	valoribsuf?: string | null;
	aliquotibsmun?: string | null;
	valoribsmun?: string | null;
	aliquotacbs?: string | null;
	cest?: string | null;
	informacaoadicional?: string | null;
	referenciafornecedor?: string | null;
};

function texto(valor: string | number | null | undefined): string {
	if (valor === null || valor === undefined || valor === "") return "-";
	return String(valor);
}

function moeda(valor: string | number | null | undefined): string {
	if (valor === null || valor === undefined || valor === "") return "-";
	const numero = Number.parseFloat(String(valor).replace(",", "."));
	if (Number.isNaN(numero)) return String(valor);
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency: "BRL",
	}).format(numero);
}

export function textoColunaExtraItemImportacao(
	item: NotaFiscalItemImportacao,
	id: string,
): string {
	const fiscal = item as ItemComCamposFiscais;
	const dados = item.dadosimportacao;
	const trib = dados?.tributacao;
	const rateio = dados?.rateio;
	const lote = dados?.rastrosXml?.[0]?.numeroLote;

	switch (id) {
		case "codigoFornecedor":
			return texto(dados?.codigoFornecedor ?? fiscal.referenciafornecedor);
		case "ean":
			return texto(dados?.eanXml);
		case "unidadeXml":
			return texto(dados?.unidadeXml ?? item.unidade);
		case "unidadeEstoque":
			return texto(dados?.unidadeEstoque);
		case "quantidadeEstoque":
			return texto(dados?.quantidadeEstoque);
		case "precoXml":
			return moeda(dados?.precounitarioXml ?? item.precounitario);
		case "precoVenda":
			return moeda(dados?.precoVenda);
		case "cfopXml":
			return texto(dados?.cfopXml);
		case "cest":
			return texto(dados?.cestXml ?? fiscal.cest);
		case "cst":
			return texto(trib?.situacaotributaria ?? fiscal.situacaotributaria);
		case "origem":
			return texto(trib?.origem ?? fiscal.origem);
		case "cstibs":
			return texto(trib?.cstibs ?? fiscal.cstibs ?? item.cstibs);
		case "baseibscbs":
			return moeda(trib?.baseibscbs ?? fiscal.baseibscbs ?? item.baseibscbs);
		case "ibsUf":
			return moeda(trib?.valoribsuf ?? fiscal.valoribsuf ?? item.valoribsuf);
		case "ibsMun":
			return moeda(trib?.valoribsmun ?? fiscal.valoribsmun ?? item.valoribsmun);
		case "aliquotaCbs":
			return texto(trib?.aliquotacbs ?? fiscal.aliquotacbs ?? item.aliquotacbs);
		case "baseIcms":
			return moeda(trib?.baseicms ?? fiscal.baseicms);
		case "aliquotaIcms":
			return texto(trib?.percentualicms ?? fiscal.percentualicms);
		case "icms":
			return moeda(trib?.icms ?? fiscal.icms);
		case "baseIcmsSt":
			return moeda(trib?.baseicmsst ?? fiscal.baseicmsst);
		case "icmsSt":
			return moeda(trib?.icmsst ?? fiscal.valoricmsst);
		case "mvaSt":
			return texto(trib?.mvaicmsst ?? fiscal.aliquotaicmsst);
		case "cstPis":
			return texto(trib?.cstpis ?? fiscal.cstpis);
		case "pis":
			return moeda(trib?.pis ?? fiscal.pis);
		case "cstCofins":
			return texto(trib?.cstcofins ?? fiscal.cstcofins);
		case "cofins":
			return moeda(trib?.cofins ?? fiscal.cofins);
		case "cstIpi":
			return texto(trib?.cstipi ?? fiscal.situacaotributariaipi);
		case "ipi":
			return moeda(trib?.ipi ?? fiscal.ipi);
		case "fcp":
			return moeda(trib?.valorfcp ?? fiscal.valorfcp);
		case "fcpSt":
			return moeda(trib?.fcpst ?? fiscal.valorfcpst);
		case "desconto":
			return moeda(rateio?.desconto ?? fiscal.desconto);
		case "frete":
			return moeda(rateio?.frete);
		case "seguro":
			return moeda(rateio?.seguro);
		case "outras":
			return moeda(rateio?.outras);
		case "unidadeTributavel":
			return texto(dados?.unidadeTributavelXml);
		case "quantidadeTributavel":
			return texto(dados?.quantidadeTributavelXml);
		case "lote":
			return texto(lote);
		case "infoAdicional":
			return texto(fiscal.informacaoadicional);
		case "tipoProduto":
			return texto(dados?.tipoproduto);
		default:
			return "-";
	}
}
