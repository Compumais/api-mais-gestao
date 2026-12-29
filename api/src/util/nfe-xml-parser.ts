import { XMLParser } from "fast-xml-parser";
import { inteiroValidoParaPostgres, normalizarCodigoBarras } from "@/util/texto-util.js";

export type ItemNFeXml = {
	codigoproduto?: number | undefined;
	ean?: string | undefined;
	descricaoproduto: string;
	ncm?: string | undefined;
	cest?: string | undefined;
	cfop?: string | undefined;
	unidade?: string | undefined;
	unidadeTributavel?: string | undefined;
	quantidade?: string | undefined;
	quantidadeTributavel?: string | undefined;
	precounitario?: string | undefined;
	precounitarioTributavel?: string | undefined;
	total?: string | undefined;
	desconto?: string | undefined;
	situacaotributaria?: string | undefined;
	cstpis?: string | undefined;
	cstcofins?: string | undefined;
	baseicms?: string | undefined;
	percentualicms?: string | undefined;
	icms?: string | undefined;
	baseicmsst?: string | undefined;
	icmsst?: string | undefined;
	mvaicmsst?: string | undefined;
	fcpst?: string | undefined;
	basefcpst?: string | undefined;
	aliquotafcpst?: string | undefined;
	valoricmssubstituto?: string | undefined;
	aliquotapis?: string | undefined;
	pis?: string | undefined;
	aliquotacofins?: string | undefined;
	cofins?: string | undefined;
	ipi?: string | undefined;
	ipiDevolvido?: string | undefined;
	cstipi?: string | undefined;
	enquadramentoipi?: string | undefined;
	origem?: number | undefined;
	basepis?: string | undefined;
	basecofins?: string | undefined;
	aliquotaicmsst?: string | undefined;
	basefcp?: string | undefined;
	valorfcp?: string | undefined;
	cstibs?: string | undefined;
	classtributariaibs?: string | undefined;
	baseibscbs?: string | undefined;
	aliquotibsuf?: string | undefined;
	valoribsuf?: string | undefined;
	aliquotibsmun?: string | undefined;
	valoribsmun?: string | undefined;
	valoribs?: string | undefined;
	aliquotacbs?: string | undefined;
	valorcbs?: string | undefined;
	referenciafornecedor?: string | undefined;
	informacaoadicional?: string | undefined;
	rastros?: RastroNFeXml[] | undefined;
};

export type RastroNFeXml = {
	numeroLote?: string | undefined;
	quantidadeLote?: string | undefined;
	dataFabricacao?: string | undefined;
	dataValidade?: string | undefined;
	codigoAgregacao?: string | undefined;
};

export type DuplicataNFeXml = {
	numero?: string | undefined;
	vencimento?: string | undefined;
	valor?: string | undefined;
};

export type NFeXmlParsed = {
	chavenfe?: string | undefined;
	numero?: string | undefined;
	numeronotafiscal?: string | undefined;
	serie?: string | undefined;
	modelo?: string | undefined;
	emissao?: string | undefined;
	entradasaida?: string | undefined;
	datahoraemissao?: string | undefined;
	datahoraentradasaida?: string | undefined;
	tipodocumento?: string | undefined;
	cnpjemissor?: string | undefined;
	cnpjdestinatario?: string | undefined;
	ufemitente?: string | undefined;
	razaosocial?: string | undefined;
	inscricaoestadual?: string | undefined;
	enderecoemitente?: string | undefined;
	numeroenderecoemitente?: string | undefined;
	bairroemitente?: string | undefined;
	cepemitente?: string | undefined;
	cidadeemitente?: string | undefined;
	cfop?: string | undefined;
	cfopOperacao?: string | undefined;
	natOp?: string | undefined;
	finNFe?: number | undefined;
	chaveReferenciada?: string | undefined;
	totalproduto?: string | undefined;
	valortotalnota?: string | undefined;
	frete?: string | undefined;
	seguro?: string | undefined;
	outrasdespesas?: string | undefined;
	descontoproduto?: string | undefined;
	baseicms?: string | undefined;
	icms?: string | undefined;
	ipi?: string | undefined;
	ipiDevolvido?: string | undefined;
	pis?: string | undefined;
	cofins?: string | undefined;
	baseicmssubstituicao?: string | undefined;
	icmssubstituicao?: string | undefined;
	icmsfundopobreza?: string | undefined;
	icmsfundopobrezast?: string | undefined;
	basecalculoicmsdifal?: string | undefined;
	icmsdestino?: string | undefined;
	icmsremetente?: string | undefined;
	baseibscbs?: string | undefined;
	valoribsuf?: string | undefined;
	valoribsmun?: string | undefined;
	valoribs?: string | undefined;
	valorcbs?: string | undefined;
	pesobruto?: string | undefined;
	pesoliquido?: string | undefined;
	observacao?: string | undefined;
	protocolonfe?: string | undefined;
	duplicatas?: DuplicataNFeXml[] | undefined;
	transportadora?: {
		nome?: string | undefined;
		cnpj?: string | undefined;
		ie?: string | undefined;
		endereco?: string | undefined;
		municipio?: string | undefined;
		uf?: string | undefined;
	} | undefined;
	itens: ItemNFeXml[];
};

const xmlParser = new XMLParser({
	ignoreAttributes: false,
	attributeNamePrefix: "@_",
	removeNSPrefix: true,
	isArray: (name) => name === "det" || name === "dup" || name === "rastro",
	parseTagValue: false,
	trimValues: true,
});

function paraStr(valor: unknown): string | undefined {
	if (valor === undefined || valor === null) return undefined;
	const texto = String(valor).trim();
	return texto === "" ? undefined : texto;
}

type CampoTributoItem =
	| "baseicms"
	| "icms"
	| "pis"
	| "cofins"
	| "ipi"
	| "baseicmsst"
	| "icmsst"
	| "basepis"
	| "basecofins"
	| "valorfcp"
	| "baseibscbs"
	| "valoribsuf"
	| "valoribsmun"
	| "valoribs"
	| "valorcbs";

function somarTributosItens(
	itens: ItemNFeXml[],
	campo: CampoTributoItem,
): string | undefined {
	let total = 0;
	let encontrouValor = false;

	for (const item of itens) {
		const bruto = item[campo];
		if (bruto === undefined) continue;

		const valor = Number(String(bruto).replace(",", "."));
		if (Number.isNaN(valor)) continue;

		total += valor;
		encontrouValor = true;
	}

	if (!encontrouValor) {
		return undefined;
	}

	return total.toFixed(2);
}

function valorIcmsTot(
	icmsTot: Record<string, unknown> | undefined,
	campo: string,
): string | undefined {
	return paraStr(icmsTot?.[campo]);
}

function valorIcmsTotOuSomaItens(
	icmsTot: Record<string, unknown> | undefined,
	campoTot: string,
	itens: ItemNFeXml[],
	campoItem: CampoTributoItem,
): string | undefined {
	return valorIcmsTot(icmsTot, campoTot) ?? somarTributosItens(itens, campoItem);
}

function toNumber(valor: unknown): number | undefined {
	if (valor === undefined || valor === null) return undefined;
	const n = Number(valor);
	return Number.isNaN(n) ? undefined : n;
}

function comoRegistro(valor: unknown): Record<string, unknown> | undefined {
	if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
		return undefined;
	}

	return valor as Record<string, unknown>;
}

function somarValoresXml(
	...valores: Array<string | undefined>
): string | undefined {
	let total = 0;
	let encontrouValor = false;

	for (const bruto of valores) {
		if (bruto === undefined) continue;
		const valor = Number(String(bruto).replace(",", "."));
		if (Number.isNaN(valor)) continue;
		total += valor;
		encontrouValor = true;
	}

	return encontrouValor ? total.toFixed(2) : undefined;
}

function extrairRastrosItem(prod: Record<string, unknown>): RastroNFeXml[] {
	const rastroRaw = prod.rastro;
	const lista = Array.isArray(rastroRaw)
		? rastroRaw
		: rastroRaw
			? [rastroRaw]
			: [];

	const rastros: RastroNFeXml[] = [];

	for (const item of lista) {
		const registro = item as Record<string, unknown>;
		const numeroLote = paraStr(registro.nLote);
		const quantidadeLote = paraStr(registro.qLote);
		const dataFabricacao = paraStr(registro.dFab);
		const dataValidade = paraStr(registro.dVal);
		const codigoAgregacao = paraStr(registro.cAgreg);

		if (!numeroLote && !dataValidade && !dataFabricacao) continue;

		rastros.push({
			numeroLote,
			quantidadeLote,
			dataFabricacao,
			dataValidade,
			codigoAgregacao,
		});
	}

	return rastros;
}

function extrairIcmsItem(imposto: Record<string, unknown>): {
	situacaotributaria?: string | undefined;
	baseicms?: string | undefined;
	percentualicms?: string | undefined;
	icms?: string | undefined;
	origem?: number | undefined;
	baseicmsst?: string | undefined;
	icmsst?: string | undefined;
	mvaicmsst?: string | undefined;
	fcpst?: string | undefined;
	basefcpst?: string | undefined;
	aliquotafcpst?: string | undefined;
	valoricmssubstituto?: string | undefined;
	aliquotaicmsst?: string | undefined;
	basefcp?: string | undefined;
	valorfcp?: string | undefined;
} {
	const icmsContainer = imposto?.ICMS as Record<string, unknown> | undefined;
	if (!icmsContainer) return {};

	const grupos = [
		"ICMS00", "ICMS10", "ICMS20", "ICMS30", "ICMS40",
		"ICMS41", "ICMS50", "ICMS51", "ICMS60", "ICMS70", "ICMS90",
		"ICMSSN101", "ICMSSN102", "ICMSSN201", "ICMSSN202",
		"ICMSSN500", "ICMSSN900",
	];

	for (const grupo of grupos) {
		const dados = icmsContainer[grupo] as Record<string, unknown> | undefined;
		if (dados) {
			return {
				situacaotributaria: paraStr(dados.CST ?? dados.CSOSN),
				baseicms: paraStr(dados.vBC),
				percentualicms: paraStr(dados.pICMS),
				icms: paraStr(dados.vICMS),
				origem: toNumber(dados.orig),
				baseicmsst: paraStr(dados.vBCST ?? dados.vBCSTRet),
				icmsst: paraStr(dados.vICMSST ?? dados.vICMSSTRet),
				mvaicmsst: paraStr(dados.pMVAST ?? dados.pRedBCST),
				fcpst: paraStr(dados.vFCPST ?? dados.vFCPSTRet),
				basefcpst: paraStr(dados.vBCFCPST ?? dados.vBCFCPSTRet),
				aliquotafcpst: paraStr(dados.pFCPST ?? dados.pFCPSTRet),
				aliquotaicmsst: paraStr(dados.pICMSST ?? dados.pST),
				valoricmssubstituto: paraStr(dados.vICMSSubstituto),
				basefcp: paraStr(dados.vBCFCP),
				valorfcp: paraStr(dados.vFCP),
			};
		}
	}

	return {};
}

function extrairPisItem(imposto: Record<string, unknown>): {
	cstpis?: string | undefined;
	aliquotapis?: string | undefined;
	pis?: string | undefined;
	basepis?: string | undefined;
} {
	const pisContainer = imposto?.PIS as Record<string, unknown> | undefined;
	if (!pisContainer) return {};

	const grupos = ["PISAliq", "PISQtde", "PISNT", "PISOutr"];
	for (const grupo of grupos) {
		const dados = pisContainer[grupo] as Record<string, unknown> | undefined;
		if (dados) {
			return {
				cstpis: paraStr(dados.CST),
				aliquotapis: paraStr(dados.pPIS),
				pis: paraStr(dados.vPIS),
				basepis: paraStr(dados.vBC),
			};
		}
	}
	return {};
}

function extrairCofinsItem(imposto: Record<string, unknown>): {
	cstcofins?: string | undefined;
	aliquotacofins?: string | undefined;
	cofins?: string | undefined;
	basecofins?: string | undefined;
} {
	const cofinsContainer = imposto?.COFINS as
		| Record<string, unknown>
		| undefined;
	if (!cofinsContainer) return {};

	const grupos = ["COFINSAliq", "COFINSQtde", "COFINSNT", "COFINSOutr"];
	for (const grupo of grupos) {
		const dados = cofinsContainer[grupo] as
			| Record<string, unknown>
			| undefined;
		if (dados) {
			return {
				cstcofins: paraStr(dados.CST),
				aliquotacofins: paraStr(dados.pCOFINS),
				cofins: paraStr(dados.vCOFINS),
				basecofins: paraStr(dados.vBC),
			};
		}
	}
	return {};
}

function extrairIpiItem(imposto: Record<string, unknown>): {
	ipi?: string | undefined;
	cstipi?: string | undefined;
	enquadramentoipi?: string | undefined;
} {
	const ipiContainer = imposto?.IPI as Record<string, unknown> | undefined;
	if (!ipiContainer) return {};

	const grupos = ["IPITrib", "IPINT"];
	for (const grupo of grupos) {
		const dados = ipiContainer[grupo] as Record<string, unknown> | undefined;
		if (dados) {
			return {
				ipi: paraStr(dados.vIPI),
				cstipi: paraStr(dados.CST),
				enquadramentoipi: paraStr(ipiContainer.cEnq ?? dados.cEnq),
			};
		}
	}

	const vIPI = paraStr((ipiContainer as Record<string, unknown>).vIPI);
	return vIPI
		? {
				ipi: vIPI,
				enquadramentoipi: paraStr(ipiContainer.cEnq),
			}
		: {
				enquadramentoipi: paraStr(ipiContainer.cEnq),
			};
}

function extrairIbsCbsItem(imposto: Record<string, unknown>): {
	cstibs?: string | undefined;
	classtributariaibs?: string | undefined;
	baseibscbs?: string | undefined;
	aliquotibsuf?: string | undefined;
	valoribsuf?: string | undefined;
	aliquotibsmun?: string | undefined;
	valoribsmun?: string | undefined;
	valoribs?: string | undefined;
	aliquotacbs?: string | undefined;
	valorcbs?: string | undefined;
} {
	const ibsCbs = comoRegistro(imposto.IBSCBS);
	if (!ibsCbs) return {};

	const grupo = comoRegistro(ibsCbs.gIBSCBS);
	const grupoUf = comoRegistro(grupo?.gIBSUF);
	const grupoMun = comoRegistro(grupo?.gIBSMun);
	const grupoCbs = comoRegistro(grupo?.gCBS);
	const grupoMono = comoRegistro(ibsCbs.gIBSCBSMono);

	const valorIbsUf = paraStr(grupoUf?.vIBSUF);
	const valorIbsMun = paraStr(grupoMun?.vIBSMun);
	const valorIbs =
		paraStr(grupo?.vIBS) ??
		somarValoresXml(valorIbsUf, valorIbsMun) ??
		paraStr(grupoMono?.vTotIBSMonoItem ?? grupoMono?.vIBSMono);
	const valorCbs = paraStr(grupoCbs?.vCBS) ?? paraStr(grupoMono?.vCBSMono);

	return {
		cstibs: paraStr(ibsCbs.CST),
		classtributariaibs: paraStr(ibsCbs.cClassTrib),
		baseibscbs: paraStr(grupo?.vBC ?? grupoMono?.vBCMono ?? grupoMono?.qBCMono),
		aliquotibsuf: paraStr(grupoUf?.pIBSUF),
		valoribsuf: valorIbsUf,
		aliquotibsmun: paraStr(grupoMun?.pIBSMun),
		valoribsmun: valorIbsMun,
		valoribs: valorIbs,
		aliquotacbs: paraStr(grupoCbs?.pCBS),
		valorcbs: valorCbs,
	};
}

function extrairIbsCbsTotais(
	total: Record<string, unknown> | undefined,
	itens: ItemNFeXml[],
): {
	baseibscbs?: string | undefined;
	valoribsuf?: string | undefined;
	valoribsmun?: string | undefined;
	valoribs?: string | undefined;
	valorcbs?: string | undefined;
} {
	const ibsCbsTot = comoRegistro(total?.IBSCBSTot);
	const grupoIbs = comoRegistro(ibsCbsTot?.gIBS);
	const grupoIbsUf = comoRegistro(grupoIbs?.gIBSUF);
	const grupoIbsMun = comoRegistro(grupoIbs?.gIBSMun);
	const grupoCbs = comoRegistro(ibsCbsTot?.gCBS);
	const grupoMono = comoRegistro(ibsCbsTot?.gMono);

	return {
		baseibscbs:
			paraStr(ibsCbsTot?.vBCIBSCBS) ?? somarTributosItens(itens, "baseibscbs"),
		valoribsuf:
			paraStr(grupoIbsUf?.vIBSUF) ?? somarTributosItens(itens, "valoribsuf"),
		valoribsmun:
			paraStr(grupoIbsMun?.vIBSMun) ?? somarTributosItens(itens, "valoribsmun"),
		valoribs:
			paraStr(grupoIbs?.vIBS) ??
			paraStr(grupoMono?.vIBSMono) ??
			somarTributosItens(itens, "valoribs"),
		valorcbs:
			paraStr(grupoCbs?.vCBS) ??
			paraStr(grupoMono?.vCBSMono) ??
			somarTributosItens(itens, "valorcbs"),
	};
}

function extrairIpiDevolItem(det: Record<string, unknown>): {
	ipiDevolvido?: string | undefined;
} {
	const impostoDevol = det.impostoDevol as Record<string, unknown> | undefined;
	if (!impostoDevol) return {};

	const ipiDevol = impostoDevol.IPI as Record<string, unknown> | undefined;
	const valor = paraStr(ipiDevol?.vIPIDevol);
	return valor ? { ipiDevolvido: valor } : {};
}

function formatarDataHora(dhEmi: unknown): {
	dataISO?: string;
	dataHoraISO?: string;
} {
	if (!dhEmi) return {};
	const s = String(dhEmi).trim();
	const dataISO = s.substring(0, 10);

	if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) {
		return {};
	}

	if (s.includes("T")) {
		const dataHoraISO = s.replace(/([+-]\d{2}:\d{2}|Z)$/i, "").substring(0, 19);
		const resultado: { dataISO: string; dataHoraISO?: string } = { dataISO };

		if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(dataHoraISO)) {
			resultado.dataHoraISO = dataHoraISO;
		}

		return resultado;
	}

	return { dataISO };
}

function resolverCfopOperacaoXml(itens: ItemNFeXml[]): string | undefined {
	const contagem = new Map<string, number>();

	for (const item of itens) {
		const cfop = item.cfop?.trim();
		if (!cfop) continue;
		contagem.set(cfop, (contagem.get(cfop) ?? 0) + 1);
	}

	let maior = 0;
	let modal: string | undefined;

	for (const [cfop, total] of contagem) {
		if (total > maior) {
			maior = total;
			modal = cfop;
		}
	}

	return modal ?? itens[0]?.cfop;
}

function extrairChaveReferenciadaXml(
	ide: Record<string, unknown> | undefined,
): string | undefined {
	const nfRef = ide?.NFref;
	if (!nfRef) return undefined;

	const refs = Array.isArray(nfRef) ? nfRef : [nfRef];
	for (const ref of refs) {
		const registro = ref as Record<string, unknown>;
		const chave = paraStr(registro.refNFe);
		if (chave?.replace(/\D/g, "").length === 44) {
			return chave.replace(/\D/g, "");
		}
	}

	return undefined;
}

export function parseNFeXml(xmlString: string): NFeXmlParsed {
	const parsed = xmlParser.parse(xmlString) as Record<string, unknown>;

	const raiz =
		(parsed.nfeProc as Record<string, unknown>) ??
		(parsed.NFe as Record<string, unknown>) ??
		parsed;

	const nfe = (raiz.NFe as Record<string, unknown>) ?? raiz;
	const infNFe = nfe.infNFe as Record<string, unknown>;

	if (!infNFe) {
		throw new Error("XML inválido: elemento <infNFe> não encontrado.");
	}

	const ide = infNFe.ide as Record<string, unknown>;
	const emit = infNFe.emit as Record<string, unknown>;
	const dest = infNFe.dest as Record<string, unknown> | undefined;
	const enderEmit = emit?.enderEmit as Record<string, unknown> | undefined;
	const total = infNFe.total as Record<string, unknown>;
	const icmsTot = total?.ICMSTot as Record<string, unknown> | undefined;
	const transp = infNFe.transp as Record<string, unknown> | undefined;
	const volBruto = transp?.vol;
	const vol = (Array.isArray(volBruto) ? volBruto[0] : volBruto) as
		| Record<string, unknown>
		| undefined;
	const transporta = transp?.transporta as Record<string, unknown> | undefined;
	const infAdic = infNFe.infAdic as Record<string, unknown> | undefined;

	const protNFe = (raiz.protNFe as Record<string, unknown>) ?? undefined;
	const infProt = protNFe?.infProt as Record<string, unknown> | undefined;

	const { dataISO: emissaoISO, dataHoraISO: dhEmissao } = formatarDataHora(
		ide?.dhEmi,
	);
	const { dataISO: entradaISO, dataHoraISO: dhEntrada } = formatarDataHora(
		ide?.dhSaiEnt,
	);

	const detArray = (infNFe.det ?? []) as Array<Record<string, unknown>>;
	const detNormalizado = Array.isArray(detArray) ? detArray : [detArray];

	const itens: ItemNFeXml[] = detNormalizado.map((det) => {
		const prod = det.prod as Record<string, unknown>;
		const imposto = (det.imposto as Record<string, unknown>) ?? {};

		const icmsItem = extrairIcmsItem(imposto);
		const pisItem = extrairPisItem(imposto);
		const cofinsItem = extrairCofinsItem(imposto);
		const ipiItem = extrairIpiItem(imposto);
		const ipiDevolItem = extrairIpiDevolItem(det);
		const ibsCbsItem = extrairIbsCbsItem(imposto);

		const codigoBarras = (valor: unknown) => {
			const bruto = paraStr(valor);
			if (!bruto || bruto.toUpperCase() === "SEM GTIN") return undefined;
			return normalizarCodigoBarras(bruto) ?? undefined;
		};
		const ean = codigoBarras(prod.cEAN) ?? codigoBarras(prod.cEANTrib);

		const codigoStr = paraStr(prod.cProd);
		const codigoNum = codigoStr ? toNumber(codigoStr) : undefined;
		const rastros = extrairRastrosItem(prod);

		return {
			codigoproduto: inteiroValidoParaPostgres(codigoNum),
			ean,
			descricaoproduto: paraStr(prod.xProd) ?? "Produto",
			ncm: paraStr(prod.NCM),
			cest: paraStr(prod.CEST),
			cfop: paraStr(prod.CFOP),
			unidade: paraStr(prod.uCom),
			unidadeTributavel: paraStr(prod.uTrib),
			quantidade: paraStr(prod.qCom),
			quantidadeTributavel: paraStr(prod.qTrib),
			precounitario: paraStr(prod.vUnCom),
			precounitarioTributavel: paraStr(prod.vUnTrib),
			total: paraStr(prod.vProd),
			desconto: paraStr(prod.vDesc),
			referenciafornecedor: codigoStr,
			informacaoadicional: paraStr(det.infAdProd),
			rastros: rastros.length > 0 ? rastros : undefined,
			...icmsItem,
			...pisItem,
			...cofinsItem,
			...ipiItem,
			...ipiDevolItem,
			...ibsCbsItem,
		};
	});

	const ibsCbsTotais = extrairIbsCbsTotais(total, itens);

	const dupArray = (infNFe.cobr as Record<string, unknown> | undefined)?.dup;
	const dupNormalizado = Array.isArray(dupArray)
		? dupArray
		: dupArray
			? [dupArray]
			: [];
	const duplicatas: DuplicataNFeXml[] = [];

	for (const dup of dupNormalizado) {
		const registro = dup as Record<string, unknown>;
		const vencimento = paraStr(registro.dVenc);
		const valor = paraStr(registro.vDup);
		const numero = paraStr(registro.nDup);
		if (!vencimento && !valor) continue;
		duplicatas.push({ numero, vencimento, valor });
	}

	const idAttr = (nfe.infNFe as Record<string, unknown>)?.["@_Id"];
	const chaveDoAttr =
		typeof idAttr === "string" ? idAttr.replace(/^NFe/, "") : undefined;

	const cfopOperacao = resolverCfopOperacaoXml(itens);
	const natOp = paraStr(ide?.natOp);
	const finNFeRaw = ide?.finNFe;
	const finNFe =
		finNFeRaw !== undefined && finNFeRaw !== null
			? Number(finNFeRaw)
			: undefined;
	const chaveReferenciada = extrairChaveReferenciadaXml(ide);

	return {
		chavenfe: paraStr(infProt?.chNFe ?? chaveDoAttr),
		protocolonfe: paraStr(infProt?.nProt),
		numero: paraStr(ide?.nNF),
		numeronotafiscal: paraStr(ide?.nNF),
		serie: paraStr(ide?.serie),
		modelo: paraStr(ide?.mod),
		emissao: emissaoISO,
		datahoraemissao: dhEmissao,
		entradasaida: entradaISO,
		datahoraentradasaida: dhEntrada,
		tipodocumento: paraStr(ide?.mod),
		cnpjemissor: paraStr(emit?.CNPJ ?? emit?.CPF),
		cnpjdestinatario: paraStr(dest?.CNPJ ?? dest?.CPF),
		ufemitente: paraStr(enderEmit?.UF)?.toUpperCase(),
		razaosocial: paraStr(emit?.xNome),
		inscricaoestadual: paraStr(emit?.IE),
		enderecoemitente: paraStr(enderEmit?.xLgr),
		numeroenderecoemitente: paraStr(enderEmit?.nro),
		bairroemitente: paraStr(enderEmit?.xBairro),
		cepemitente: paraStr(enderEmit?.CEP),
		cidadeemitente: paraStr(enderEmit?.xMun),
		cfop: cfopOperacao,
		cfopOperacao,
		natOp,
		finNFe: Number.isFinite(finNFe) ? finNFe : undefined,
		chaveReferenciada,
		totalproduto: paraStr(icmsTot?.vProd),
		frete: paraStr(icmsTot?.vFrete),
		seguro: paraStr(icmsTot?.vSeg),
		outrasdespesas: paraStr(icmsTot?.vOutro),
		descontoproduto: paraStr(icmsTot?.vDesc),
		baseicms: valorIcmsTotOuSomaItens(icmsTot, "vBC", itens, "baseicms"),
		icms: valorIcmsTotOuSomaItens(icmsTot, "vICMS", itens, "icms"),
		ipi: valorIcmsTotOuSomaItens(icmsTot, "vIPI", itens, "ipi"),
		ipiDevolvido: paraStr(icmsTot?.vIPIDevol),
		pis: valorIcmsTotOuSomaItens(icmsTot, "vPIS", itens, "pis"),
		cofins: valorIcmsTotOuSomaItens(icmsTot, "vCOFINS", itens, "cofins"),
		baseicmssubstituicao: valorIcmsTotOuSomaItens(
			icmsTot,
			"vBCST",
			itens,
			"baseicmsst",
		),
		icmssubstituicao: valorIcmsTotOuSomaItens(icmsTot, "vST", itens, "icmsst"),
		icmsfundopobreza: valorIcmsTotOuSomaItens(icmsTot, "vFCP", itens, "valorfcp"),
		icmsfundopobrezast: paraStr(icmsTot?.vFCPST),
		basecalculoicmsdifal: paraStr(icmsTot?.vBCUFDest),
		icmsdestino: paraStr(icmsTot?.vICMSUFDest),
		icmsremetente: paraStr(icmsTot?.vICMSUFRemet),
		baseibscbs: ibsCbsTotais.baseibscbs,
		valoribsuf: ibsCbsTotais.valoribsuf,
		valoribsmun: ibsCbsTotais.valoribsmun,
		valoribs: ibsCbsTotais.valoribs,
		valorcbs: ibsCbsTotais.valorcbs,
		valortotalnota: paraStr(icmsTot?.vNF),
		pesobruto: paraStr(vol?.pesoB),
		pesoliquido: paraStr(vol?.pesoL),
		observacao: paraStr(infAdic?.infCpl),
		duplicatas: duplicatas.length > 0 ? duplicatas : undefined,
		...(transporta
			? {
					transportadora: {
						nome: paraStr(transporta.xNome),
						cnpj: paraStr(transporta.CNPJ ?? transporta.CPF),
						ie: paraStr(transporta.IE),
						endereco: paraStr(transporta.xEnder),
						municipio: paraStr(transporta.xMun),
						uf: paraStr(transporta.UF)?.toUpperCase(),
					},
				}
			: {}),
		itens,
	};
}
