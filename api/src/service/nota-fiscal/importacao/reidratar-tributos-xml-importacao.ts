import type { DadosImportacaoItem } from "@/model/nota-fiscal-importacao-model.js";
import type { NotaFiscalItem } from "@/model/nota-fiscal-item-model.js";
import type { NotaFiscal } from "@/model/nota-fiscal-model.js";
import {
	type ItemNFeXml,
	type NFeXmlParsed,
	parseNFeXml,
} from "@/util/nfe-xml-parser.js";

type CampoTributoCabecalho =
	| "baseicms"
	| "icms"
	| "ipi"
	| "pis"
	| "cofins"
	| "baseicmssubstituicao"
	| "icmssubstituicao"
	| "icmsfundopobreza"
	| "icmsfundopobrezast"
	| "basecalculoicmsdifal"
	| "icmsdestino"
	| "icmsremetente"
	| "baseibscbs"
	| "valoribsuf"
	| "valoribsmun"
	| "valoribs"
	| "valorcbs";

function tributoVazio(valor: string | null | undefined): boolean {
	if (valor === null || valor === undefined || valor === "") {
		return true;
	}

	const numero = Number(String(valor).replace(",", "."));
	return !Number.isNaN(numero) && numero === 0;
}

function mesclarTributo(
	valorAtual: string | null | undefined,
	valorXml: string | undefined,
): string | null | undefined {
	if (!tributoVazio(valorAtual)) {
		return valorAtual;
	}

	return valorXml ?? valorAtual;
}

function montarTributacaoItem(itemXml: ItemNFeXml) {
	return {
		situacaotributaria: itemXml.situacaotributaria,
		cstpis: itemXml.cstpis,
		cstcofins: itemXml.cstcofins,
		baseicms: itemXml.baseicms,
		percentualicms: itemXml.percentualicms,
		icms: itemXml.icms,
		aliquotapis: itemXml.aliquotapis,
		aliquotacofins: itemXml.aliquotacofins,
		pis: itemXml.pis,
		cofins: itemXml.cofins,
		ipi: itemXml.ipi,
		origem: itemXml.origem,
		baseicmsst: itemXml.baseicmsst,
		icmsst: itemXml.icmsst,
		fcpst: itemXml.fcpst,
		basefcpst: itemXml.basefcpst,
		aliquotafcpst: itemXml.aliquotafcpst,
		valoricmssubstituto: itemXml.valoricmssubstituto,
		cstipi: itemXml.cstipi,
		basepis: itemXml.basepis,
		basecofins: itemXml.basecofins,
		aliquotaicmsst: itemXml.aliquotaicmsst,
		basefcp: itemXml.basefcp,
		valorfcp: itemXml.valorfcp,
		cstibs: itemXml.cstibs,
		classtributariaibs: itemXml.classtributariaibs,
		baseibscbs: itemXml.baseibscbs,
		aliquotibsuf: itemXml.aliquotibsuf,
		valoribsuf: itemXml.valoribsuf,
		aliquotibsmun: itemXml.aliquotibsmun,
		valoribsmun: itemXml.valoribsmun,
		valoribs: itemXml.valoribs,
		aliquotacbs: itemXml.aliquotacbs,
		valorcbs: itemXml.valorcbs,
	};
}

function tributacaoItemVazia(
	tributacao: DadosImportacaoItem["tributacao"] | undefined,
): boolean {
	if (!tributacao) {
		return true;
	}

	return (
		tributoVazio(tributacao.baseicms) &&
		tributoVazio(tributacao.icms) &&
		tributoVazio(tributacao.pis) &&
		tributoVazio(tributacao.cofins) &&
		tributoVazio(tributacao.ipi) &&
		tributoVazio(tributacao.valoribs) &&
		tributoVazio(tributacao.valorcbs) &&
		!tributacao.classtributariaibs
	);
}

export function reidratarTributosRascunhoImportacao(
	nota: NotaFiscal,
	itens: Array<NotaFiscalItem & { dadosimportacao: DadosImportacaoItem | null }>,
	xml: string,
): {
	nota: NotaFiscal;
	itens: Array<NotaFiscalItem & { dadosimportacao: DadosImportacaoItem | null }>;
} {
	let dadosXml: NFeXmlParsed;

	try {
		dadosXml = parseNFeXml(xml);
	} catch {
		return { nota, itens };
	}

	const notaReidratada: NotaFiscal = {
		...nota,
		chavenfe: mesclarTributo(nota.chavenfe, dadosXml.chavenfe) ?? nota.chavenfe,
		baseicms:
			mesclarTributo(nota.baseicms, dadosXml.baseicms) ?? nota.baseicms,
		icms: mesclarTributo(nota.icms, dadosXml.icms) ?? nota.icms,
		ipi: mesclarTributo(nota.ipi, dadosXml.ipi) ?? nota.ipi,
		pis: mesclarTributo(nota.pis, dadosXml.pis) ?? nota.pis,
		cofins: mesclarTributo(nota.cofins, dadosXml.cofins) ?? nota.cofins,
		baseicmssubstituicao:
			mesclarTributo(nota.baseicmssubstituicao, dadosXml.baseicmssubstituicao) ??
			nota.baseicmssubstituicao,
		icmssubstituicao:
			mesclarTributo(nota.icmssubstituicao, dadosXml.icmssubstituicao) ??
			nota.icmssubstituicao,
		icmsfundopobreza:
			mesclarTributo(nota.icmsfundopobreza, dadosXml.icmsfundopobreza) ??
			nota.icmsfundopobreza,
		icmsfundopobrezast:
			mesclarTributo(nota.icmsfundopobrezast, dadosXml.icmsfundopobrezast) ??
			nota.icmsfundopobrezast,
		basecalculoicmsdifal:
			mesclarTributo(nota.basecalculoicmsdifal, dadosXml.basecalculoicmsdifal) ??
			nota.basecalculoicmsdifal,
		icmsdestino:
			mesclarTributo(nota.icmsdestino, dadosXml.icmsdestino) ?? nota.icmsdestino,
		icmsremetente:
			mesclarTributo(nota.icmsremetente, dadosXml.icmsremetente) ??
			nota.icmsremetente,
		baseibscbs:
			mesclarTributo(nota.baseibscbs, dadosXml.baseibscbs) ?? nota.baseibscbs,
		valoribsuf:
			mesclarTributo(nota.valoribsuf, dadosXml.valoribsuf) ?? nota.valoribsuf,
		valoribsmun:
			mesclarTributo(nota.valoribsmun, dadosXml.valoribsmun) ?? nota.valoribsmun,
		valoribs: mesclarTributo(nota.valoribs, dadosXml.valoribs) ?? nota.valoribs,
		valorcbs: mesclarTributo(nota.valorcbs, dadosXml.valorcbs) ?? nota.valorcbs,
	};

	const itensReidratados = itens.map((item, indice) => {
		const itemXml = dadosXml.itens[indice];
		if (!itemXml) {
			return item;
		}

		const dadosAtuais = item.dadosimportacao;
		const tributacaoXml = montarTributacaoItem(itemXml);

		const dadosimportacao: DadosImportacaoItem = dadosAtuais
			? {
					...dadosAtuais,
					tributacao: tributacaoItemVazia(dadosAtuais.tributacao)
						? tributacaoXml
						: {
								...dadosAtuais.tributacao,
								situacaotributaria:
									dadosAtuais.tributacao.situacaotributaria ??
									tributacaoXml.situacaotributaria,
								cstpis:
									dadosAtuais.tributacao.cstpis ?? tributacaoXml.cstpis,
								cstcofins:
									dadosAtuais.tributacao.cstcofins ??
									tributacaoXml.cstcofins,
								baseicms:
									mesclarTributo(
										dadosAtuais.tributacao.baseicms,
										tributacaoXml.baseicms,
									) ?? dadosAtuais.tributacao.baseicms,
								percentualicms:
									dadosAtuais.tributacao.percentualicms ??
									tributacaoXml.percentualicms,
								icms:
									mesclarTributo(
										dadosAtuais.tributacao.icms,
										tributacaoXml.icms,
									) ?? dadosAtuais.tributacao.icms,
								aliquotapis:
									dadosAtuais.tributacao.aliquotapis ??
									tributacaoXml.aliquotapis,
								aliquotacofins:
									dadosAtuais.tributacao.aliquotacofins ??
									tributacaoXml.aliquotacofins,
								pis:
									mesclarTributo(
										dadosAtuais.tributacao.pis,
										tributacaoXml.pis,
									) ?? dadosAtuais.tributacao.pis,
								cofins:
									mesclarTributo(
										dadosAtuais.tributacao.cofins,
										tributacaoXml.cofins,
									) ?? dadosAtuais.tributacao.cofins,
								ipi:
									mesclarTributo(
										dadosAtuais.tributacao.ipi,
										tributacaoXml.ipi,
									) ?? dadosAtuais.tributacao.ipi,
								origem:
									dadosAtuais.tributacao.origem ?? tributacaoXml.origem,
								cstibs:
									dadosAtuais.tributacao.cstibs ?? tributacaoXml.cstibs,
								classtributariaibs:
									dadosAtuais.tributacao.classtributariaibs ??
									tributacaoXml.classtributariaibs,
								baseibscbs:
									mesclarTributo(
										dadosAtuais.tributacao.baseibscbs,
										tributacaoXml.baseibscbs,
									) ?? dadosAtuais.tributacao.baseibscbs,
								aliquotibsuf:
									dadosAtuais.tributacao.aliquotibsuf ??
									tributacaoXml.aliquotibsuf,
								valoribsuf:
									mesclarTributo(
										dadosAtuais.tributacao.valoribsuf,
										tributacaoXml.valoribsuf,
									) ?? dadosAtuais.tributacao.valoribsuf,
								aliquotibsmun:
									dadosAtuais.tributacao.aliquotibsmun ??
									tributacaoXml.aliquotibsmun,
								valoribsmun:
									mesclarTributo(
										dadosAtuais.tributacao.valoribsmun,
										tributacaoXml.valoribsmun,
									) ?? dadosAtuais.tributacao.valoribsmun,
								valoribs:
									mesclarTributo(
										dadosAtuais.tributacao.valoribs,
										tributacaoXml.valoribs,
									) ?? dadosAtuais.tributacao.valoribs,
								aliquotacbs:
									dadosAtuais.tributacao.aliquotacbs ??
									tributacaoXml.aliquotacbs,
								valorcbs:
									mesclarTributo(
										dadosAtuais.tributacao.valorcbs,
										tributacaoXml.valorcbs,
									) ?? dadosAtuais.tributacao.valorcbs,
							},
				}
			: {
					descricaoFornecedor: item.descricao ?? itemXml.descricaoproduto,
					statusVinculo: "pendente",
					confirmarCadastro: false,
					fatorConversao: "1",
					quantidadeXml: itemXml.quantidade ?? "0",
					quantidadeEstoque: item.quantidade ?? itemXml.quantidade ?? "0",
					precounitarioXml: itemXml.precounitario ?? "0",
					precounitarioEstoque: item.precounitario ?? itemXml.precounitario ?? "0",
					cfopXml: itemXml.cfop,
					ncmXml: itemXml.ncm,
					tributacao: tributacaoXml,
				};

		return {
			...item,
			situacaotributaria:
				item.situacaotributaria ?? itemXml.situacaotributaria ?? null,
			cstpis: item.cstpis ?? itemXml.cstpis ?? null,
			cstcofins: item.cstcofins ?? itemXml.cstcofins ?? null,
			baseicms:
				mesclarTributo(item.baseicms, itemXml.baseicms) ?? item.baseicms,
			percentualicms: item.percentualicms ?? itemXml.percentualicms ?? null,
			icms: mesclarTributo(item.icms, itemXml.icms) ?? item.icms,
			aliquotapis: item.aliquotapis ?? itemXml.aliquotapis ?? null,
			aliquotacofins: item.aliquotacofins ?? itemXml.aliquotacofins ?? null,
			pis: mesclarTributo(item.pis, itemXml.pis) ?? item.pis,
			cofins: mesclarTributo(item.cofins, itemXml.cofins) ?? item.cofins,
			ipi: mesclarTributo(item.ipi, itemXml.ipi) ?? item.ipi,
			origem: item.origem ?? itemXml.origem ?? 0,
			situacaotributariaipi:
				item.situacaotributariaipi ?? itemXml.cstipi ?? null,
			basepis: mesclarTributo(item.basepis, itemXml.basepis) ?? item.basepis,
			basecofins:
				mesclarTributo(item.basecofins, itemXml.basecofins) ?? item.basecofins,
			baseicmsst:
				mesclarTributo(item.baseicmsst, itemXml.baseicmsst) ?? item.baseicmsst,
			valoricmsst:
				mesclarTributo(item.valoricmsst, itemXml.icmsst) ?? item.valoricmsst,
			aliquotaicmsst: item.aliquotaicmsst ?? itemXml.aliquotaicmsst ?? null,
			basefcp: mesclarTributo(item.basefcp, itemXml.basefcp) ?? item.basefcp,
			valorfcp: mesclarTributo(item.valorfcp, itemXml.valorfcp) ?? item.valorfcp,
			valorfcpst: mesclarTributo(item.valorfcpst, itemXml.fcpst) ?? item.valorfcpst,
			cstibs: item.cstibs ?? itemXml.cstibs ?? null,
			classtributariaibs:
				item.classtributariaibs ?? itemXml.classtributariaibs ?? null,
			baseibscbs:
				mesclarTributo(item.baseibscbs, itemXml.baseibscbs) ?? item.baseibscbs,
			aliquotibsuf: item.aliquotibsuf ?? itemXml.aliquotibsuf ?? null,
			valoribsuf:
				mesclarTributo(item.valoribsuf, itemXml.valoribsuf) ?? item.valoribsuf,
			aliquotibsmun: item.aliquotibsmun ?? itemXml.aliquotibsmun ?? null,
			valoribsmun:
				mesclarTributo(item.valoribsmun, itemXml.valoribsmun) ?? item.valoribsmun,
			valoribs: mesclarTributo(item.valoribs, itemXml.valoribs) ?? item.valoribs,
			aliquotacbs: item.aliquotacbs ?? itemXml.aliquotacbs ?? null,
			valorcbs: mesclarTributo(item.valorcbs, itemXml.valorcbs) ?? item.valorcbs,
			cest: item.cest ?? itemXml.cest?.replace(/\D/g, "").slice(0, 7) ?? null,
			dadosimportacao,
		};
	});

	return {
		nota: notaReidratada,
		itens: itensReidratados,
	};
}

export function extrairTributosCabecalhoXml(
	dadosXml: NFeXmlParsed,
): Pick<NotaFiscal, CampoTributoCabecalho> {
	return {
		baseicms: dadosXml.baseicms ?? null,
		icms: dadosXml.icms ?? null,
		ipi: dadosXml.ipi ?? null,
		pis: dadosXml.pis ?? null,
		cofins: dadosXml.cofins ?? null,
		baseicmssubstituicao: dadosXml.baseicmssubstituicao ?? null,
		icmssubstituicao: dadosXml.icmssubstituicao ?? null,
		icmsfundopobreza: dadosXml.icmsfundopobreza ?? null,
		icmsfundopobrezast: dadosXml.icmsfundopobrezast ?? null,
		basecalculoicmsdifal: dadosXml.basecalculoicmsdifal ?? null,
		icmsdestino: dadosXml.icmsdestino ?? null,
		icmsremetente: dadosXml.icmsremetente ?? null,
		baseibscbs: dadosXml.baseibscbs ?? null,
		valoribsuf: dadosXml.valoribsuf ?? null,
		valoribsmun: dadosXml.valoribsmun ?? null,
		valoribs: dadosXml.valoribs ?? null,
		valorcbs: dadosXml.valorcbs ?? null,
	};
}
