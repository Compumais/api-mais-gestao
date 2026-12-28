import type { NovoProduto, Produto } from "@/model/produto-model.js";
import { parseNumeroDecimal } from "@/util/campos-impostos-produto.js";
import { normalizarCstPisCofins } from "@/util/montar-grupo-pis-cofins-item-nfe.js";
import { empresaUsaCsosn } from "@/util/normalizar-tributacao-item-emissao-nfe.js";
import { normalizarCodigoCest } from "@/util/validar-cest-item-emissao-nfe.js";

export type PayloadItemEnvioCtributaria = {
	codProd: number | string;
	descricao: string;
	ean: string;
	impFederais: {
		cstPisCofinsEntrada: string;
		cstPisCofinsSaida: string;
		naturezaReceita: string;
		codNcm: string;
		codCest: string;
	};
	impEstaduais: {
		cstIcmsSaida: string;
		aliqIcmsInterna: string;
		perAliqPDVSaida: string;
		perReducaoSaida: string;
		perFcp: string;
		MotivoDesoneracao: string;
		CodBenefDesonerado: string;
	};
	IBSCBS: {
		CST: string;
		cClassTrib: string;
		IBSUF: {
			pIBSUF: string;
			pRedAliq_IBSUF: string;
			pAliqEfet_IBSUF: string;
		};
		IBSMun: {
			pIBSMun: string;
			pRedAliq_IBSMun: string;
			pAliqEfet_IBSMun: string;
		};
		CBS: {
			pCBS: string;
			pRedAliq_CBS: string;
			pAliqEfet_CBS: string;
		};
		IS: {
			CSTIS: string;
			cClassTribIS: string;
			pIS: string;
		};
	};
};

export type ContextoFiscalEmpresaCtributaria = {
	crt?: number | null | undefined;
	regimeTributario?: string | null | undefined;
};

export type MontarItemEnvioCtributariaParametros =
	ContextoFiscalEmpresaCtributaria & {
		produto: Partial<Produto>;
		codigoCestResolvido?: string | null | undefined;
		naturezaReceitaResolvida?: string | null | undefined;
		codigoNcmResolvido?: string | null | undefined;
	};

export type SnapshotTributarioProduto = {
	ncm: string | null;
	cest: string | null;
	origem: number;
	cstIcms: string | null;
	aliquotaIcmsInterna: string | null;
	aliquotaIcmsNf: string | null;
	aliquotaIcmsPdv: string | null;
	reducaoBcIcms: string | null;
	fcp: string | null;
	mva: string | null;
	motivoDesoneracao: number | null;
	codBeneficio: string | null;
	aliquotaIcmsDesonerado: string | null;
	cstPisCofinsEntrada: string | null;
	aliquotaPisEntrada: string | null;
	aliquotaCofinsEntrada: string | null;
	cstPisCofinsSaida: string | null;
	aliquotaPisSaida: string | null;
	aliquotaCofinsSaida: string | null;
	naturezaReceita: string | null;
	ibsCbsCst: string | null;
	ibsCbsClassTrib: string | null;
	aliquotaIbsUf: string | null;
	reducaoIbsUf: string | null;
	aliquotaIbsMun: string | null;
	reducaoIbsMun: string | null;
	aliquotaCbs: string | null;
	reducaoCbs: string | null;
	isCst: string | null;
	isClassTrib: string | null;
	aliquotaIs: string | null;
	leiFederal: string | null;
	leiEstadual: string | null;
	cfopSugerido: string | null;
};

export type ClassificacaoMercadologicaRetornoCtributaria = {
	codigosecao: string;
	descricaosecao: string;
	codigogrupo: string;
	descricaogrupo: string;
	codigosubgrupo: string;
	descricaosubgrupo: string;
	codigofamilia: string;
	descricaofamilia: string;
};

export type ItemRetornoNormalizadoCtributaria = {
	codProd: string;
	ean: string | null;
	descricaoApi: string | null;
	limparCest: boolean;
	codCestNormalizado: string | null;
	limparNaturezaReceita: boolean;
	naturezaReceitaNormalizada: string | null;
	patchProduto: Partial<NovoProduto>;
	snapshot: SnapshotTributarioProduto;
	classificacaoMercadologica: ClassificacaoMercadologicaRetornoCtributaria | null;
};

export type CategoriaCampoDivergenteCtributaria =
	| "CADASTRO"
	| "ICMS"
	| "PIS_COFINS"
	| "IBS_CBS"
	| "IS";

export type CampoDivergenteCtributaria = {
	campo: keyof SnapshotTributarioProduto;
	rotulo: string;
	categoria: CategoriaCampoDivergenteCtributaria;
	valorAtual: string | number | null;
	valorNovo: string | number | null;
};

export type AlertaRevisaoCtributaria = {
	codigo: string;
	nivel: "info" | "aviso" | "atencao";
	mensagem: string;
};

export type ResultadoDiffCtributaria = {
	possuiDivergencia: boolean;
	camposDivergentes: CampoDivergenteCtributaria[];
	alertas: AlertaRevisaoCtributaria[];
};

const CSTS_SEM_REDUCAO_BC = new Set([
	"00",
	"10",
	"30",
	"40",
	"41",
	"50",
	"60",
]);

const CSOSNS_SEM_REDUCAO_BC = new Set([
	"101",
	"102",
	"103",
	"201",
	"203",
	"300",
	"400",
	"500",
]);

const CSTS_SEM_DESTAQUE_ICMS_PROPRIO = new Set(["40", "41", "50", "60"]);
const CSOSNS_SEM_DESTAQUE_ICMS_PROPRIO = new Set([
	"101",
	"102",
	"103",
	"300",
	"400",
	"500",
]);

const CODIGOS_COM_ST = new Set([
	"10",
	"30",
	"60",
	"70",
	"201",
	"202",
	"203",
	"500",
]);

function ehRegimeSimples(contexto?: ContextoFiscalEmpresaCtributaria): boolean {
	if (empresaUsaCsosn(contexto?.crt)) return true;
	const regime = contexto?.regimeTributario?.trim().toUpperCase();
	return regime === "SN" || regime === "1" || regime === "2" || regime === "4";
}

function normalizarDigitoOrigem(origem: unknown): number {
	if (origem === null || origem === undefined || origem === "") return 0;
	const numero = Number(origem);
	if (!Number.isInteger(numero) || numero < 0 || numero > 8) return 0;
	return numero;
}

function formatarDecimalEnvio(
	valor: string | number | null | undefined,
	casas = 2,
): string {
	const numero = parseNumeroDecimal(valor);
	if (numero === null || numero < 0) {
		return (0).toFixed(casas);
	}
	return numero.toFixed(casas);
}

function formatarDecimalBanco(
	valor: number | null | undefined,
	casas: 2 | 4,
): string | null {
	if (valor === null || valor === undefined || !Number.isFinite(valor)) {
		return null;
	}
	return valor.toFixed(casas);
}

function limparDigitos(valor: unknown): string {
	if (valor === null || valor === undefined) return "";
	return String(valor).replace(/\D/g, "");
}

/**
 * Regra obrigatória do EAN (Guia V5, pág. 6):
 * Limpar espaços; se vazio, nulo, só zeros, contiver letras (ex.: "SEMGTIN", "SEM GTIN")
 * ou não for estritamente numérico -> enviar `String(codigoProduto)`.
 */
export function normalizarEanEnvioCtributaria(
	ean: string | number | null | undefined,
	codigoProduto: string | number,
): string {
	const fallback = String(codigoProduto).trim();
	if (ean === null || ean === undefined) return fallback;

	const semEspacos = String(ean).replace(/\s+/g, "");
	if (!semEspacos) return fallback;
	if (!/^\d+$/.test(semEspacos)) return fallback;
	if (/^0+$/.test(semEspacos)) return fallback;

	return semEspacos;
}

export function montarCstIcmsSaidaCtributaria(
	produto: Pick<
		Partial<Produto>,
		"origem" | "situacaotributaria" | "situacaotributariasn" | "tributacaosn"
	>,
	contexto?: ContextoFiscalEmpresaCtributaria,
): string {
	const origem = normalizarDigitoOrigem(produto.origem);

	if (ehRegimeSimples(contexto)) {
		const csosnBruto = limparDigitos(
			produto.situacaotributariasn || produto.tributacaosn,
		);
		let csosn = "102";
		if (csosnBruto.length === 3) {
			csosn = csosnBruto;
		} else if (csosnBruto.length === 4) {
			csosn = csosnBruto.slice(1);
		}
		return `${origem}${csosn}`;
	}

	const cstBruto = limparDigitos(produto.situacaotributaria);
	let cst = "00";
	if (cstBruto.length === 1) {
		cst = cstBruto.padStart(2, "0");
	} else if (cstBruto.length === 2) {
		cst = cstBruto;
	} else if (cstBruto.length === 3) {
		cst = cstBruto.slice(1);
	}

	return `${origem}${cst}`;
}

export function montarItemEnvioCtributaria({
	produto,
	crt,
	regimeTributario,
	codigoCestResolvido,
	naturezaReceitaResolvida,
	codigoNcmResolvido,
}: MontarItemEnvioCtributariaParametros): PayloadItemEnvioCtributaria {
	if (produto.codigo === null || produto.codigo === undefined) {
		throw new Error(
			"Produto sem código interno (codigo) não pode ser serializado para a CTributária",
		);
	}

	const contextoFiscal: ContextoFiscalEmpresaCtributaria = {
		crt,
		regimeTributario,
	};

	const descricao = (produto.nome || produto.descricao || "").trim();
	const ean = normalizarEanEnvioCtributaria(produto.ean, produto.codigo);

	const ncmDigitos = limparDigitos(codigoNcmResolvido ?? produto.ncm);
	const codNcm = ncmDigitos ? ncmDigitos.padStart(8, "0").slice(-8) : "";

	const cestNormalizado =
		normalizarCodigoCest(codigoCestResolvido) ??
		normalizarCodigoCest(produto.cest);
	const codCest = cestNormalizado ?? "";

	const cstPisCofinsEntrada =
		normalizarCstPisCofins(
			produto.cstpisentrada ?? produto.cstcofinsentrada ?? null,
		) ?? "";
	const cstPisCofinsSaida =
		normalizarCstPisCofins(produto.cstpis ?? produto.cstcofins ?? null) ?? "";
	const naturezaReceita = (
		naturezaReceitaResolvida ??
		produto.naturezareceitapiscofins ??
		""
	).trim();

	const cstIcmsSaida = montarCstIcmsSaidaCtributaria(produto, contextoFiscal);
	const sufixoIcms = cstIcmsSaida.slice(1);
	const semDestaqueIcms =
		CSTS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoIcms) ||
		CSOSNS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoIcms);

	const aliqIcmsInterna = formatarDecimalEnvio(produto.aliquotaicmsinterna, 2);
	const perAliqPDVSaida = semDestaqueIcms
		? formatarDecimalEnvio(produto.icmssaida ?? "0.00", 2)
		: formatarDecimalEnvio(
				produto.icmssaida ?? produto.aliquotaicmsinterna,
				2,
			);
	const perReducaoSaida =
		CSTS_SEM_REDUCAO_BC.has(sufixoIcms) || CSOSNS_SEM_REDUCAO_BC.has(sufixoIcms)
			? "0.00"
			: formatarDecimalEnvio(
					produto.percentualreducaoicms ?? produto.aliquotareducaoicmsnfcesat,
					2,
				);
	const perFcp = formatarDecimalEnvio(produto.aliquotafcpnf, 2);

	const motivoDesonNumero =
		produto.motivodesoneracaoicms ?? produto.motivodesoneracaonf ?? null;
	const MotivoDesoneracao =
		motivoDesonNumero && Number(motivoDesonNumero) > 0
			? String(motivoDesonNumero)
			: "";
	const CodBenefDesonerado = (produto.codigobeneficiofiscal ?? "").trim();

	const pIBSUF = formatarDecimalEnvio(
		produto.aliquotaibsuf ??
			(produto.aliquotaibsmun == null ? produto.aliquotaiibs : "0"),
		4,
	);
	const pRedAliq_IBSUF = formatarDecimalEnvio(
		produto.percentualreducaoibsuf,
		4,
	);
	const pAliqEfet_IBSUF = formatarDecimalEnvio(
		produto.aliquotaefetivaibsuf ?? pIBSUF,
		4,
	);

	const pIBSMun = formatarDecimalEnvio(produto.aliquotaibsmun, 4);
	const pRedAliq_IBSMun = formatarDecimalEnvio(
		produto.percentualreducaoibsmun,
		4,
	);
	const pAliqEfet_IBSMun = formatarDecimalEnvio(
		produto.aliquotaefetivaibsmun ?? pIBSMun,
		4,
	);

	const pCBS = formatarDecimalEnvio(produto.aliquotacbs, 4);
	const pRedAliq_CBS = formatarDecimalEnvio(produto.percentualreducaocbs, 4);
	const pAliqEfet_CBS = formatarDecimalEnvio(
		produto.aliquotaefetivacbs ?? pCBS,
		4,
	);

	return {
		codProd: produto.codigo,
		descricao,
		ean,
		impFederais: {
			cstPisCofinsEntrada,
			cstPisCofinsSaida,
			naturezaReceita,
			codNcm,
			codCest,
		},
		impEstaduais: {
			cstIcmsSaida,
			aliqIcmsInterna,
			perAliqPDVSaida,
			perReducaoSaida,
			perFcp,
			MotivoDesoneracao,
			CodBenefDesonerado,
		},
		IBSCBS: {
			CST: (produto.cstibs ?? "").trim(),
			cClassTrib: (produto.classtributariaibs ?? "").trim(),
			IBSUF: {
				pIBSUF,
				pRedAliq_IBSUF,
				pAliqEfet_IBSUF,
			},
			IBSMun: {
				pIBSMun,
				pRedAliq_IBSMun,
				pAliqEfet_IBSMun,
			},
			CBS: {
				pCBS,
				pRedAliq_CBS,
				pAliqEfet_CBS,
			},
			IS: {
				CSTIS: (produto.cstis ?? "").trim(),
				cClassTribIS: (produto.classtributariais ?? "").trim(),
				pIS: formatarDecimalEnvio(produto.aliquotais, 4),
			},
		},
	};
}

// ============================================================================
// Normalização de Retorno + Matriz de Limpeza (Seção 5.2)
// ============================================================================

function comoRegistro(valor: unknown): Record<string, unknown> | null {
	if (valor && typeof valor === "object" && !Array.isArray(valor)) {
		return valor as Record<string, unknown>;
	}
	return null;
}

function valorPreenchido(valor: unknown): boolean {
	if (valor === undefined || valor === null) return false;
	if (typeof valor === "string" && valor.trim() === "") return false;
	return true;
}

function obterCampoInsensivel(
	objeto: Record<string, unknown> | null | undefined,
	...nomes: string[]
): unknown {
	if (!objeto) return undefined;

	const encontrados: unknown[] = [];

	for (const nome of nomes) {
		if (nome in objeto && objeto[nome] !== undefined) {
			if (valorPreenchido(objeto[nome])) {
				return objeto[nome];
			}
			encontrados.push(objeto[nome]);
		}
	}

	const nomesAlvoMinusculos = new Set(nomes.map((n) => n.toLowerCase()));
	for (const [chave, valor] of Object.entries(objeto)) {
		if (valor !== undefined && nomesAlvoMinusculos.has(chave.toLowerCase())) {
			if (valorPreenchido(valor)) {
				return valor;
			}
			encontrados.push(valor);
		}
	}

	return encontrados[0];
}

function obterTextoLimpo(valor: unknown): string | null {
	if (valor === null || valor === undefined) return null;
	const texto = String(valor).trim();
	return texto ? texto : null;
}

function obterNumeroApi(valor: unknown): number | null {
	if (valor === null || valor === undefined) return null;
	if (typeof valor === "string" || typeof valor === "number") {
		return parseNumeroDecimal(valor);
	}
	return null;
}

/**
 * Normaliza códigos CST (3 dígitos) e cClassTrib (6 dígitos) de IBS/CBS/IS.
 * Trata placeholders não classificados da API como `"0.0"`, `"0,0"`, `""` -> `null`.
 */
export function normalizarCodigoRtcCtributaria(
	valor: unknown,
	tamanho: 3 | 6,
): string | null {
	if (valor === null || valor === undefined) return null;
	const texto = String(valor).trim();
	if (!texto) return null;

	// Exemplos do PDF trazem "0.0" quando o item ainda não foi classificado na RTC.
	if (texto.includes(".") || texto.includes(",")) {
		return null;
	}

	if (!/^\d+$/.test(texto)) {
		return null;
	}

	// Em cClassTrib (6 dígitos), códigos zerados ("0", "000000") indicam ausência de classificação.
	if (tamanho === 6 && /^0+$/.test(texto)) {
		return null;
	}

	// Em CST de 3 dígitos, "0" isolado (1 dígito) costuma ser placeholder; "000" explícito é Tributação Integral.
	if (tamanho === 3 && texto === "0") {
		return null;
	}

	return texto.padStart(tamanho, "0").slice(-tamanho);
}

function extrairClassificacaoMercadologica(
	bruto: Record<string, unknown>,
): ClassificacaoMercadologicaRetornoCtributaria | null {
	const bloco =
		comoRegistro(
			obterCampoInsensivel(
				bruto,
				"classificacaoMercadologica",
				"marketingClassification",
				"mercadologica",
			),
		) ?? bruto;

	const codigosecao = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"codSecao",
			"codigoSecao",
			"sectionCode",
			"idSecao",
		),
	);
	const descricaosecao = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"descSecao",
			"descricaoSecao",
			"sectionDescription",
			"secao",
		),
	);
	const codigogrupo = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"codGrupo",
			"codigoGrupo",
			"groupCode",
			"idGrupo",
		),
	);
	const descricaogrupo = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"descGrupo",
			"descricaoGrupo",
			"groupDescription",
			"grupo",
		),
	);
	const codigosubgrupo = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"codSubgrupo",
			"codSubGrupo",
			"codigoSubgrupo",
			"subgroupCode",
			"idSubgrupo",
		),
	);
	const descricaosubgrupo = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"descSubgrupo",
			"descSubGrupo",
			"descricaoSubgrupo",
			"subgroupDescription",
			"subgrupo",
		),
	);
	const codigofamilia = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"codFamilia",
			"codigoFamilia",
			"familyCode",
			"idFamilia",
		),
	);
	const descricaofamilia = obterTextoLimpo(
		obterCampoInsensivel(
			bloco,
			"descFamilia",
			"descricaoFamilia",
			"familyDescription",
			"familia",
		),
	);

	if (
		!codigosecao &&
		!descricaosecao &&
		!codigogrupo &&
		!descricaogrupo
	) {
		return null;
	}

	return {
		codigosecao: (codigosecao ?? "0").slice(0, 30),
		descricaosecao: (descricaosecao ?? "Geral").slice(0, 120),
		codigogrupo: (codigogrupo ?? "0").slice(0, 30),
		descricaogrupo: (descricaogrupo ?? "Geral").slice(0, 120),
		codigosubgrupo: (codigosubgrupo ?? "0").slice(0, 30),
		descricaosubgrupo: (descricaosubgrupo ?? "Geral").slice(0, 120),
		codigofamilia: (codigofamilia ?? "0").slice(0, 30),
		descricaofamilia: (descricaofamilia ?? "Geral").slice(0, 120),
	};
}

export function normalizarItemRetornoCtributaria(
	payloadBruto: Record<string, unknown>,
	contexto?: ContextoFiscalEmpresaCtributaria,
): ItemRetornoNormalizadoCtributaria {
	const impFederais = comoRegistro(
		obterCampoInsensivel(payloadBruto, "impFederais", "impostosFederais"),
	);
	const impEstaduais = comoRegistro(
		obterCampoInsensivel(payloadBruto, "impEstaduais", "impostosEstaduais"),
	);
	const ibscbs = comoRegistro(
		obterCampoInsensivel(payloadBruto, "IBSCBS", "ibscbs", "ibsCbs"),
	);

	const codProdBruto = obterCampoInsensivel(
		payloadBruto,
		"codProd",
		"codprod",
		"codigo",
		"code",
	);
	const codProd =
		codProdBruto !== undefined && codProdBruto !== null
			? String(codProdBruto).trim()
			: "";

	const eanBruto = obterTextoLimpo(
		obterCampoInsensivel(payloadBruto, "ean", "gtin"),
	);
	const ean =
		eanBruto && /^\d{8,14}$/.test(eanBruto) && !/^0+$/.test(eanBruto)
			? eanBruto
			: eanBruto;

	const descricaoApi = obterTextoLimpo(
		obterCampoInsensivel(
			payloadBruto,
			"descricao",
			"descricaoProduto",
			"nome",
		),
	);

	const patchProduto: Partial<NovoProduto> = {};

	// 1. NCM e CEST
	const ncmDigitos = limparDigitos(
		obterCampoInsensivel(impFederais, "codNcm", "ncm") ??
			obterCampoInsensivel(payloadBruto, "codNcm", "ncm"),
	);
	const ncmNormalizado =
		ncmDigitos.length > 0 ? ncmDigitos.padStart(8, "0").slice(-8) : null;
	if (ncmNormalizado) {
		patchProduto.ncm = ncmNormalizado;
	}

	const cestBruto =
		obterCampoInsensivel(impFederais, "codCest", "cest") ??
		obterCampoInsensivel(impEstaduais, "codCest", "cest") ??
		obterCampoInsensivel(payloadBruto, "codCest", "cest");
	const cestDigitos = limparDigitos(cestBruto);
	const cestPossuiValor =
		cestDigitos.length > 0 && !/^0+$/.test(cestDigitos);
	const codCestNormalizado = cestPossuiValor
		? cestDigitos.padStart(7, "0").slice(-7)
		: null;
	const limparCest = codCestNormalizado === null;

	if (limparCest) {
		patchProduto.idcest = null;
		patchProduto.cest = null;
	} else {
		patchProduto.cest = Number(codCestNormalizado);
	}

	// 2. ICMS (Origem + CST/CSOSN + Matriz de Limpeza Seção 5.2)
	const cstIcmsSaidaDigitos = limparDigitos(
		obterCampoInsensivel(
			impEstaduais,
			"cstIcmsSaida",
			"cstIcms",
			"csosnSaida",
		) ?? obterCampoInsensivel(payloadBruto, "cstIcmsSaida"),
	);

	let origem = normalizarDigitoOrigem(
		obterCampoInsensivel(impEstaduais, "origem") ??
			obterCampoInsensivel(payloadBruto, "origem"),
	);
	let cst2: string | null = null;
	let csosn3: string | null = null;
	let cstIcmsCombinado: string | null = null;

	if (cstIcmsSaidaDigitos.length === 3) {
		origem = normalizarDigitoOrigem(cstIcmsSaidaDigitos[0]);
		cst2 = cstIcmsSaidaDigitos.slice(1);
		cstIcmsCombinado = `${origem}${cst2}`;
	} else if (cstIcmsSaidaDigitos.length === 4) {
		origem = normalizarDigitoOrigem(cstIcmsSaidaDigitos[0]);
		csosn3 = cstIcmsSaidaDigitos.slice(1);
		cstIcmsCombinado = `${origem}${csosn3}`;
	} else if (cstIcmsSaidaDigitos.length === 2) {
		cst2 = cstIcmsSaidaDigitos;
		cstIcmsCombinado = `${origem}${cst2}`;
	}

	patchProduto.origem = origem;

	const usaSimples = ehRegimeSimples(contexto);
	if (usaSimples) {
		if (csosn3) {
			patchProduto.situacaotributariasn = csosn3;
			patchProduto.tributacaosn = csosn3;
		} else if (cst2) {
			patchProduto.situacaotributaria = cst2;
		}
	} else if (cst2) {
		patchProduto.situacaotributaria = cst2;
	} else if (csosn3) {
		patchProduto.situacaotributariasn = csosn3;
		patchProduto.tributacaosn = csosn3;
	}

	const sufixoTributario = (csosn3 ?? cst2 ?? "").trim();

	const aliqIcmsInternaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "aliqIcmsInterna", "aliquotaIcmsInterna"),
	);
	const perAliqNfSaidaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perAliqNFSaida", "aliqIcmsNfSaida"),
	);
	const perAliqPdvSaidaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perAliqPDVSaida", "aliqIcmsPdvSaida"),
	);
	const perReducaoSaidaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perReducaoSaida", "reducaoBcSaida"),
	);
	const perFcpNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perFcp", "aliqFcp"),
	);
	const perMvaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perMva", "mva", "perMvaOriginal"),
	);

	// Regra de limpeza de Redução de Base de Cálculo:
	const deveLimparReducaoBc =
		CSTS_SEM_REDUCAO_BC.has(sufixoTributario) ||
		CSOSNS_SEM_REDUCAO_BC.has(sufixoTributario) ||
		perReducaoSaidaNum === null ||
		perReducaoSaidaNum <= 0;

	if (deveLimparReducaoBc) {
		patchProduto.percentualreducaoicms = null;
		patchProduto.aliquotareducaoicmsnfcesat = null;
	} else {
		patchProduto.percentualreducaoicms = formatarDecimalBanco(
			perReducaoSaidaNum,
			4,
		);
		patchProduto.aliquotareducaoicmsnfcesat = formatarDecimalBanco(
			perReducaoSaidaNum,
			2,
		);
	}

	// Regra de Alíquotas ICMS (Interna vs NF vs PDV):
	const ehSemDestaqueIcmsProprio =
		CSTS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoTributario) ||
		CSOSNS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoTributario);

	let aliquotaIcmsInternaSnapshot: string | null = null;
	let aliquotaIcmsNfSnapshot: string | null = null;
	let aliquotaIcmsPdvSnapshot: string | null = null;

	if (ehSemDestaqueIcmsProprio) {
		// Ex.: Leite CST 060 com aliqIcmsInterna "18.00", perAliqNFSaida "0.00", perAliqPDVSaida "0.00"
		const pdvEfetivo =
			perAliqPdvSaidaNum !== null && perAliqPdvSaidaNum > 0
				? perAliqPdvSaidaNum
				: 0;
		const nfEfetivo =
			perAliqNfSaidaNum !== null && perAliqNfSaidaNum > 0
				? perAliqNfSaidaNum
				: 0;

		patchProduto.icmssaida = formatarDecimalBanco(pdvEfetivo, 2);
		patchProduto.aliquotaicmsinterna =
			aliqIcmsInternaNum !== null
				? formatarDecimalBanco(aliqIcmsInternaNum, 2)
				: formatarDecimalBanco(0, 2);

		aliquotaIcmsInternaSnapshot = patchProduto.aliquotaicmsinterna ?? "0.00";
		aliquotaIcmsNfSnapshot = formatarDecimalBanco(nfEfetivo, 2);
		aliquotaIcmsPdvSnapshot = patchProduto.icmssaida ?? "0.00";
	} else {
		// Ex.: CST 00 / 20 -> usa perAliqNFSaida (> 0) ou aliqIcmsInterna para nota, e perAliqPDVSaida para PDV
		const nfEfetivo =
			perAliqNfSaidaNum !== null && perAliqNfSaidaNum > 0
				? perAliqNfSaidaNum
				: (aliqIcmsInternaNum ?? perAliqNfSaidaNum);
		const internaEfetiva = aliqIcmsInternaNum ?? nfEfetivo;
		const pdvEfetivo = perAliqPdvSaidaNum ?? nfEfetivo;

		patchProduto.aliquotaicmsinterna = formatarDecimalBanco(nfEfetivo, 2);
		patchProduto.icmssaida = formatarDecimalBanco(pdvEfetivo, 2);

		aliquotaIcmsInternaSnapshot = formatarDecimalBanco(internaEfetiva, 2);
		aliquotaIcmsNfSnapshot = formatarDecimalBanco(nfEfetivo, 2);
		aliquotaIcmsPdvSnapshot = formatarDecimalBanco(pdvEfetivo, 2);
	}

	// FCP
	patchProduto.aliquotafcpnf =
		perFcpNum !== null && perFcpNum > 0
			? formatarDecimalBanco(perFcpNum, 2)
			: null;

	// MVA e parâmetros estaduais complementares
	const possuiStNoCodigo = CODIGOS_COM_ST.has(sufixoTributario);
	if (perMvaNum === null || perMvaNum <= 0) {
		patchProduto.percentualmva = null;
	} else if (!possuiStNoCodigo && sufixoTributario !== "") {
		// Em CSTs sem ST (00, 20, 40, etc.), limpa MVA residual salvo se ST aplicável.
		patchProduto.percentualmva = null;
	} else {
		patchProduto.percentualmva = formatarDecimalBanco(perMvaNum, 2);
	}

	const perMvaInterestadualNum = obterNumeroApi(
		obterCampoInsensivel(
			impEstaduais,
			"perMvaInterestadual",
			"mvaInterestadual",
		),
	);
	if (perMvaInterestadualNum !== null) {
		patchProduto.percentualmvainterestadual =
			perMvaInterestadualNum > 0 && possuiStNoCodigo
				? formatarDecimalBanco(perMvaInterestadualNum, 4)
				: null;
	}

	const perReducaoEntradaNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "perReducaoEntrada"),
	);
	if (perReducaoEntradaNum !== null) {
		patchProduto.percentualreducaoentrada =
			perReducaoEntradaNum > 0
				? formatarDecimalBanco(perReducaoEntradaNum, 4)
				: null;
	}

	const perReducaoStSaidaNum = obterNumeroApi(
		obterCampoInsensivel(
			impEstaduais,
			"perReducaoStSaida",
			"perReducaoBCSTSaida",
		),
	);
	if (perReducaoStSaidaNum !== null) {
		patchProduto.percentualreducaostsaida =
			perReducaoStSaidaNum > 0 && possuiStNoCodigo
				? formatarDecimalBanco(perReducaoStSaidaNum, 4)
				: null;
	}

	const aliqFotNum = obterNumeroApi(
		obterCampoInsensivel(impEstaduais, "aliqFot", "perFot"),
	);
	if (aliqFotNum !== null) {
		patchProduto.aliquotafot =
			aliqFotNum > 0 ? formatarDecimalBanco(aliqFotNum, 4) : null;
	}

	const cestaBasicaBruto = obterCampoInsensivel(
		impEstaduais,
		"cestaBasica",
		"indCestaBasica",
	);
	if (cestaBasicaBruto !== undefined && cestaBasicaBruto !== null) {
		patchProduto.cestabasica =
			cestaBasicaBruto === true ||
			cestaBasicaBruto === 1 ||
			String(cestaBasicaBruto).trim().toUpperCase() === "S" ||
			String(cestaBasicaBruto).trim().toLowerCase() === "true" ||
			String(cestaBasicaBruto).trim() === "1";
	}

	// Desoneração e Código de Benefício Fiscal
	const motivoDesonTexto = obterTextoLimpo(
		obterCampoInsensivel(
			impEstaduais,
			"MotivoDesoneracao",
			"motivoDesoneracao",
		),
	);
	const motivoDesonInt =
		motivoDesonTexto && /^\d+$/.test(motivoDesonTexto)
			? Number.parseInt(motivoDesonTexto, 10)
			: 0;
	const motivoDesoneracaoNormalizado =
		Number.isInteger(motivoDesonInt) && motivoDesonInt > 0
			? motivoDesonInt
			: null;

	patchProduto.motivodesoneracaoicms = motivoDesoneracaoNormalizado;
	patchProduto.motivodesoneracaonf = motivoDesoneracaoNormalizado;

	const aliqDesoneradoNum = obterNumeroApi(
		obterCampoInsensivel(
			impEstaduais,
			"AliqIcmsDesonerado",
			"aliqIcmsDesonerado",
		),
	);
	patchProduto.aliquotaicmsdesonerado =
		motivoDesoneracaoNormalizado !== null &&
		aliqDesoneradoNum !== null &&
		aliqDesoneradoNum > 0
			? formatarDecimalBanco(aliqDesoneradoNum, 4)
			: null;

	const limparCodigoBeneficio = (bruto: unknown): string | null => {
		const texto = obterTextoLimpo(bruto);
		if (!texto) return null;
		if (
			texto === "0" ||
			texto.toUpperCase() === "NULL" ||
			texto.toUpperCase() === "N/A" ||
			texto.toUpperCase() === "SEM CBENEF"
		) {
			return null;
		}
		return texto.slice(0, 12);
	};

	const codBenefDesonerado = limparCodigoBeneficio(
		obterCampoInsensivel(
			impEstaduais,
			"CodBenefDesonerado",
			"codBenefDesonerado",
		),
	);
	const codBenefAjuste = limparCodigoBeneficio(
		obterCampoInsensivel(
			impEstaduais,
			"CodBenefAjusteIncentivoCST",
			"codBenefAjusteIncentivoCST",
			"codBenef",
		),
	);
	const codBeneficioEfetivo = codBenefDesonerado ?? codBenefAjuste ?? null;
	patchProduto.codigobeneficiofiscal = codBeneficioEfetivo;

	const codBenefEntrada = limparCodigoBeneficio(
		obterCampoInsensivel(impEstaduais, "CodBenefEntrada", "codBenefEntrada"),
	);
	if (codBenefEntrada !== null) {
		patchProduto.codigobeneficiofiscalentrada = codBenefEntrada;
	}

	// 3. PIS / COFINS
	const cstPisCofinsEntrada =
		normalizarCstPisCofins(
			(obterCampoInsensivel(impFederais, "cstPisCofinsEntrada") as
				| string
				| number
				| null
				| undefined) ?? null,
		) ?? null;
	const cstPisCofinsSaida =
		normalizarCstPisCofins(
			(obterCampoInsensivel(impFederais, "cstPisCofinsSaida") as
				| string
				| number
				| null
				| undefined) ?? null,
		) ?? null;

	if (cstPisCofinsEntrada) {
		patchProduto.cstpisentrada = cstPisCofinsEntrada;
		patchProduto.cstcofinsentrada = cstPisCofinsEntrada;
	}
	if (cstPisCofinsSaida) {
		patchProduto.cstpis = cstPisCofinsSaida;
		patchProduto.cstcofins = cstPisCofinsSaida;
	}

	const aliqPisInNum = obterNumeroApi(
		obterCampoInsensivel(
			impFederais,
			"al_pis_in",
			"aliqPisEntrada",
			"perPisEntrada",
		),
	);
	const aliqPisOutNum = obterNumeroApi(
		obterCampoInsensivel(
			impFederais,
			"al_pis_out",
			"aliqPisSaida",
			"perPisSaida",
		),
	);
	const aliqCofinsInNum = obterNumeroApi(
		obterCampoInsensivel(
			impFederais,
			"al_cofins_in",
			"aliqCofinsEntrada",
			"perCofinsEntrada",
		),
	);
	const aliqCofinsOutNum = obterNumeroApi(
		obterCampoInsensivel(
			impFederais,
			"al_cofins_out",
			"aliqCofinsSaida",
			"perCofinsSaida",
		),
	);

	const pisSaidaZeradoPorCst =
		cstPisCofinsSaida !== null &&
		["04", "05", "06", "07", "08", "09", "49"].includes(cstPisCofinsSaida);
	const pisEntradaZeradoPorCst =
		cstPisCofinsEntrada !== null &&
		[
			"70",
			"71",
			"72",
			"73",
			"74",
			"75",
			"98",
			"99",
		].includes(cstPisCofinsEntrada);

	if (aliqPisInNum !== null) {
		patchProduto.aliquotapisentrada = formatarDecimalBanco(aliqPisInNum, 2);
	} else if (pisEntradaZeradoPorCst) {
		patchProduto.aliquotapisentrada = "0.00";
	}

	if (aliqCofinsInNum !== null) {
		patchProduto.aliquotaconfinsentrada = formatarDecimalBanco(
			aliqCofinsInNum,
			2,
		);
	} else if (pisEntradaZeradoPorCst) {
		patchProduto.aliquotaconfinsentrada = "0.00";
	}

	if (aliqPisOutNum !== null) {
		patchProduto.aliquotapis = formatarDecimalBanco(aliqPisOutNum, 2);
	} else if (pisSaidaZeradoPorCst) {
		patchProduto.aliquotapis = "0.00";
	}

	if (aliqCofinsOutNum !== null) {
		patchProduto.aliquotacofins = formatarDecimalBanco(aliqCofinsOutNum, 2);
	} else if (pisSaidaZeradoPorCst) {
		patchProduto.aliquotacofins = "0.00";
	}

	const natReceitaBruta = obterTextoLimpo(
		obterCampoInsensivel(impFederais, "naturezaReceita", "natReceita"),
	);
	const cstPisTributadoNormal =
		cstPisCofinsSaida === "01" || cstPisCofinsSaida === "02";
	const natReceitaValida =
		!cstPisTributadoNormal &&
		natReceitaBruta &&
		natReceitaBruta !== "0" &&
		!/^0+$/.test(natReceitaBruta)
			? natReceitaBruta.slice(0, 10)
			: null;
	const limparNaturezaReceita = natReceitaValida === null;

	patchProduto.naturezareceitapiscofins = natReceitaValida;
	if (limparNaturezaReceita) {
		patchProduto.idreceitasemcontribuicao = null;
	}

	// 4. Bases Legais e CFOP sugerido
	const leiFederal = obterTextoLimpo(
		obterCampoInsensivel(
			impFederais,
			"leiFederal",
			"baseLegalFederal",
			"fundamentoLegal",
		) ?? obterCampoInsensivel(payloadBruto, "leiFederal"),
	);
	const leiEstadual = obterTextoLimpo(
		obterCampoInsensivel(
			impEstaduais,
			"leiEstadual",
			"baseLegalEstadual",
			"fundamentoLegal",
		) ?? obterCampoInsensivel(payloadBruto, "leiEstadual"),
	);
	patchProduto.ctributarialeifederal = leiFederal;
	patchProduto.ctributarialeiestadual = leiEstadual;

	const cfopSugeridoDigitos = limparDigitos(
		obterCampoInsensivel(
			impEstaduais,
			"al_cfop_out",
			"cfopSaida",
			"cfopSugerido",
		) ?? obterCampoInsensivel(impFederais, "al_cfop_out"),
	);
	const cfopSugerido =
		cfopSugeridoDigitos.length === 4 ? cfopSugeridoDigitos : null;

	// 5. IBS / CBS / IS (Reforma Tributária)
	const ibsUfObj = comoRegistro(
		obterCampoInsensivel(ibscbs, "IBSUF", "ibsUf", "gIBSUF"),
	);
	const ibsMunObj = comoRegistro(
		obterCampoInsensivel(ibscbs, "IBSMun", "ibsMun", "gIBSMun"),
	);
	const cbsObj = comoRegistro(
		obterCampoInsensivel(ibscbs, "CBS", "cbs", "gCBS"),
	);
	const isObj = comoRegistro(
		obterCampoInsensivel(ibscbs, "IS", "is", "gIS"),
	);

	const cstIbsCandidato = normalizarCodigoRtcCtributaria(
		obterCampoInsensivel(ibscbs, "CST", "cst"),
		3,
	);
	const classTribIbsCandidato = normalizarCodigoRtcCtributaria(
		obterCampoInsensivel(ibscbs, "cClassTrib", "classtributaria"),
		6,
	);

	// Mantém consistência do par CST + cClassTrib exigida por refinirCamposIbsCbsProduto
	const ibsCbsClassificado =
		cstIbsCandidato !== null && classTribIbsCandidato !== null;
	const ibsCbsCst = ibsCbsClassificado ? cstIbsCandidato : null;
	const ibsCbsClassTrib = ibsCbsClassificado ? classTribIbsCandidato : null;

	const pIbsUfNum = obterNumeroApi(
		obterCampoInsensivel(ibsUfObj, "pIBSUF") ??
			obterCampoInsensivel(ibscbs, "pIBSUF"),
	);
	const pRedIbsUfNum = obterNumeroApi(
		obterCampoInsensivel(ibsUfObj, "pRedAliq_IBSUF", "pRedAliq") ??
			obterCampoInsensivel(ibscbs, "pRedAliq_IBSUF"),
	);
	const pEfetIbsUfNum = obterNumeroApi(
		obterCampoInsensivel(ibsUfObj, "pAliqEfet_IBSUF", "pAliqEfet") ??
			obterCampoInsensivel(ibscbs, "pAliqEfet_IBSUF"),
	);

	const pIbsMunNum = obterNumeroApi(
		obterCampoInsensivel(ibsMunObj, "pIBSMun") ??
			obterCampoInsensivel(ibscbs, "pIBSMun"),
	);
	const pRedIbsMunNum = obterNumeroApi(
		obterCampoInsensivel(ibsMunObj, "pRedAliq_IBSMun", "pRedAliq") ??
			obterCampoInsensivel(ibscbs, "pRedAliq_IBSMun"),
	);
	const pEfetIbsMunNum = obterNumeroApi(
		obterCampoInsensivel(ibsMunObj, "pAliqEfet_IBSMun", "pAliqEfet") ??
			obterCampoInsensivel(ibscbs, "pAliqEfet_IBSMun"),
	);

	const pCbsNum = obterNumeroApi(
		obterCampoInsensivel(cbsObj, "pCBS") ??
			obterCampoInsensivel(ibscbs, "pCBS"),
	);
	const pRedCbsNum = obterNumeroApi(
		obterCampoInsensivel(cbsObj, "pRedAliq_CBS", "pRedAliq") ??
			obterCampoInsensivel(ibscbs, "pRedAliq_CBS"),
	);
	const pEfetCbsNum = obterNumeroApi(
		obterCampoInsensivel(cbsObj, "pAliqEfet_CBS", "pAliqEfet") ??
			obterCampoInsensivel(ibscbs, "pAliqEfet_CBS"),
	);

	patchProduto.cstibs = ibsCbsCst;
	patchProduto.classtributariaibs = ibsCbsClassTrib;

	if (ibsCbsClassificado) {
		patchProduto.aliquotaibsuf = formatarDecimalBanco(pIbsUfNum ?? 0, 4);
		patchProduto.percentualreducaoibsuf = formatarDecimalBanco(
			pRedIbsUfNum ?? 0,
			4,
		);
		patchProduto.aliquotaefetivaibsuf = formatarDecimalBanco(
			pEfetIbsUfNum ?? pIbsUfNum ?? 0,
			4,
		);

		patchProduto.aliquotaibsmun = formatarDecimalBanco(pIbsMunNum ?? 0, 4);
		patchProduto.percentualreducaoibsmun = formatarDecimalBanco(
			pRedIbsMunNum ?? 0,
			4,
		);
		patchProduto.aliquotaefetivaibsmun = formatarDecimalBanco(
			pEfetIbsMunNum ?? pIbsMunNum ?? 0,
			4,
		);

		patchProduto.percentualreducaocbs = formatarDecimalBanco(
			pRedCbsNum ?? 0,
			4,
		);
		patchProduto.aliquotaefetivacbs = formatarDecimalBanco(
			pEfetCbsNum ?? pCbsNum ?? 0,
			4,
		);

		const somaIbsEfetiva =
			(pEfetIbsUfNum ?? pIbsUfNum ?? 0) + (pEfetIbsMunNum ?? pIbsMunNum ?? 0);
		const cbsParaEmissao =
			pRedCbsNum && pRedCbsNum > 0 && pEfetCbsNum !== null
				? pEfetCbsNum
				: (pCbsNum ?? 0);

		patchProduto.aliquotaiibs = formatarDecimalBanco(somaIbsEfetiva, 4);
		patchProduto.aliquotacbs = formatarDecimalBanco(cbsParaEmissao, 4);
	} else {
		patchProduto.aliquotaibsuf = null;
		patchProduto.percentualreducaoibsuf = null;
		patchProduto.aliquotaefetivaibsuf = null;
		patchProduto.aliquotaibsmun = null;
		patchProduto.percentualreducaoibsmun = null;
		patchProduto.aliquotaefetivaibsmun = null;
		patchProduto.percentualreducaocbs = null;
		patchProduto.aliquotaefetivacbs = null;
		patchProduto.aliquotaiibs = null;
		patchProduto.aliquotacbs = null;
	}

	const isCstCandidato = normalizarCodigoRtcCtributaria(
		obterCampoInsensivel(isObj, "CSTIS", "CST") ??
			obterCampoInsensivel(ibscbs, "CSTIS"),
		3,
	);
	const isClassTribCandidato = normalizarCodigoRtcCtributaria(
		obterCampoInsensivel(isObj, "cClassTribIS", "cClassTrib") ??
			obterCampoInsensivel(ibscbs, "cClassTribIS"),
		6,
	);
	const pIsNum = obterNumeroApi(
		obterCampoInsensivel(isObj, "pIS") ?? obterCampoInsensivel(ibscbs, "pIS"),
	);
	const isClassificado =
		isCstCandidato !== null && isClassTribCandidato !== null;

	patchProduto.cstis = isClassificado ? isCstCandidato : null;
	patchProduto.classtributariais = isClassificado ? isClassTribCandidato : null;
	patchProduto.aliquotais = isClassificado
		? formatarDecimalBanco(pIsNum ?? 0, 4)
		: null;

	const snapshot: SnapshotTributarioProduto = {
		ncm: ncmNormalizado,
		cest: codCestNormalizado,
		origem,
		cstIcms: cstIcmsCombinado,
		aliquotaIcmsInterna: aliquotaIcmsInternaSnapshot,
		aliquotaIcmsNf: aliquotaIcmsNfSnapshot,
		aliquotaIcmsPdv: aliquotaIcmsPdvSnapshot,
		reducaoBcIcms: patchProduto.percentualreducaoicms ?? null,
		fcp: patchProduto.aliquotafcpnf ?? null,
		mva: patchProduto.percentualmva ?? null,
		motivoDesoneracao: motivoDesoneracaoNormalizado,
		codBeneficio: codBeneficioEfetivo,
		aliquotaIcmsDesonerado: patchProduto.aliquotaicmsdesonerado ?? null,
		cstPisCofinsEntrada: cstPisCofinsEntrada ?? null,
		aliquotaPisEntrada: patchProduto.aliquotapisentrada ?? null,
		aliquotaCofinsEntrada: patchProduto.aliquotaconfinsentrada ?? null,
		cstPisCofinsSaida: cstPisCofinsSaida ?? null,
		aliquotaPisSaida: patchProduto.aliquotapis ?? null,
		aliquotaCofinsSaida: patchProduto.aliquotacofins ?? null,
		naturezaReceita: natReceitaValida,
		ibsCbsCst,
		ibsCbsClassTrib,
		aliquotaIbsUf: patchProduto.aliquotaibsuf ?? null,
		reducaoIbsUf: patchProduto.percentualreducaoibsuf ?? null,
		aliquotaIbsMun: patchProduto.aliquotaibsmun ?? null,
		reducaoIbsMun: patchProduto.percentualreducaoibsmun ?? null,
		aliquotaCbs: ibsCbsClassificado
			? formatarDecimalBanco(pCbsNum ?? 0, 4)
			: null,
		reducaoCbs: patchProduto.percentualreducaocbs ?? null,
		isCst: patchProduto.cstis ?? null,
		isClassTrib: patchProduto.classtributariais ?? null,
		aliquotaIs: patchProduto.aliquotais ?? null,
		leiFederal,
		leiEstadual,
		cfopSugerido,
	};

	return {
		codProd,
		ean,
		descricaoApi,
		limparCest,
		codCestNormalizado,
		limparNaturezaReceita,
		naturezaReceitaNormalizada: natReceitaValida,
		patchProduto,
		snapshot,
		classificacaoMercadologica: extrairClassificacaoMercadologica(payloadBruto),
	};
}

// ============================================================================
// Snapshot Atual do Produto & Motor de Diff Tributário
// ============================================================================

export type CriarSnapshotProdutoOpcoes = ContextoFiscalEmpresaCtributaria & {
	codigoCestResolvido?: string | null | undefined;
	naturezaReceitaResolvida?: string | null | undefined;
	codigoNcmResolvido?: string | null | undefined;
	cfopSaidaAtual?: string | null | undefined;
};

export function criarSnapshotTributarioProduto(
	produto: Partial<Produto>,
	opcoes?: CriarSnapshotProdutoOpcoes,
): SnapshotTributarioProduto {
	const origem = normalizarDigitoOrigem(produto.origem);
	const temIcmsConfigurado = Boolean(
		limparDigitos(
			ehRegimeSimples(opcoes)
				? (produto.situacaotributariasn ?? produto.tributacaosn)
				: produto.situacaotributaria,
		),
	);
	const cstIcms = temIcmsConfigurado
		? montarCstIcmsSaidaCtributaria(produto, opcoes)
		: null;

	const sufixoIcms = cstIcms ? cstIcms.slice(1) : "";
	const semDestaqueIcms =
		CSTS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoIcms) ||
		CSOSNS_SEM_DESTAQUE_ICMS_PROPRIO.has(sufixoIcms);

	const ncmDigitos = limparDigitos(opcoes?.codigoNcmResolvido ?? produto.ncm);
	const ncm = ncmDigitos ? ncmDigitos.padStart(8, "0").slice(-8) : null;

	const cest =
		normalizarCodigoCest(opcoes?.codigoCestResolvido) ??
		normalizarCodigoCest(produto.cest) ??
		null;

	const aliqInternaNum = parseNumeroDecimal(produto.aliquotaicmsinterna);
	const icmsSaidaNum = parseNumeroDecimal(produto.icmssaida);

	const aliquotaIcmsInterna = formatarDecimalBanco(aliqInternaNum, 2);
	const aliquotaIcmsNf = semDestaqueIcms
		? "0.00"
		: formatarDecimalBanco(aliqInternaNum, 2);
	const aliquotaIcmsPdv = semDestaqueIcms
		? formatarDecimalBanco(icmsSaidaNum ?? 0, 2)
		: formatarDecimalBanco(icmsSaidaNum ?? aliqInternaNum, 2);

	const reducaoNum = parseNumeroDecimal(
		produto.percentualreducaoicms ?? produto.aliquotareducaoicmsnfcesat,
	);
	const reducaoBcIcms =
		reducaoNum !== null && reducaoNum > 0
			? formatarDecimalBanco(reducaoNum, 4)
			: null;

	const fcpNum = parseNumeroDecimal(produto.aliquotafcpnf);
	const mvaNum = parseNumeroDecimal(produto.percentualmva);
	const aliqDesonNum = parseNumeroDecimal(produto.aliquotaicmsdesonerado);

	const motivoBruto =
		produto.motivodesoneracaoicms ?? produto.motivodesoneracaonf ?? null;
	const motivoDesoneracao =
		motivoBruto !== null && Number(motivoBruto) > 0
			? Number(motivoBruto)
			: null;

	const codBeneficio = obterTextoLimpo(produto.codigobeneficiofiscal);

	const cstPisCofinsEntrada =
		normalizarCstPisCofins(
			produto.cstpisentrada ?? produto.cstcofinsentrada ?? null,
		) ?? null;
	const cstPisCofinsSaida =
		normalizarCstPisCofins(produto.cstpis ?? produto.cstcofins ?? null) ?? null;

	const natReceita = obterTextoLimpo(
		opcoes?.naturezaReceitaResolvida ?? produto.naturezareceitapiscofins,
	);

	const ibsCbsCst = normalizarCodigoRtcCtributaria(produto.cstibs, 3);
	const ibsCbsClassTrib = normalizarCodigoRtcCtributaria(
		produto.classtributariaibs,
		6,
	);

	const isCst = normalizarCodigoRtcCtributaria(produto.cstis, 3);
	const isClassTrib = normalizarCodigoRtcCtributaria(
		produto.classtributariais,
		6,
	);

	return {
		ncm,
		cest,
		origem,
		cstIcms,
		aliquotaIcmsInterna,
		aliquotaIcmsNf,
		aliquotaIcmsPdv,
		reducaoBcIcms,
		fcp: fcpNum !== null && fcpNum > 0 ? formatarDecimalBanco(fcpNum, 2) : null,
		mva: mvaNum !== null && mvaNum > 0 ? formatarDecimalBanco(mvaNum, 2) : null,
		motivoDesoneracao,
		codBeneficio,
		aliquotaIcmsDesonerado:
			aliqDesonNum !== null && aliqDesonNum > 0
				? formatarDecimalBanco(aliqDesonNum, 4)
				: null,
		cstPisCofinsEntrada,
		aliquotaPisEntrada: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotapisentrada),
			2,
		),
		aliquotaCofinsEntrada: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotaconfinsentrada),
			2,
		),
		cstPisCofinsSaida,
		aliquotaPisSaida: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotapis),
			2,
		),
		aliquotaCofinsSaida: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotacofins),
			2,
		),
		naturezaReceita: natReceita && natReceita !== "0" ? natReceita : null,
		ibsCbsCst,
		ibsCbsClassTrib,
		aliquotaIbsUf: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotaibsuf),
			4,
		),
		reducaoIbsUf: formatarDecimalBanco(
			parseNumeroDecimal(produto.percentualreducaoibsuf),
			4,
		),
		aliquotaIbsMun: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotaibsmun),
			4,
		),
		reducaoIbsMun: formatarDecimalBanco(
			parseNumeroDecimal(produto.percentualreducaoibsmun),
			4,
		),
		aliquotaCbs: formatarDecimalBanco(
			parseNumeroDecimal(produto.aliquotacbs),
			4,
		),
		reducaoCbs: formatarDecimalBanco(
			parseNumeroDecimal(produto.percentualreducaocbs),
			4,
		),
		isCst,
		isClassTrib,
		aliquotaIs: formatarDecimalBanco(parseNumeroDecimal(produto.aliquotais), 4),
		leiFederal: obterTextoLimpo(produto.ctributarialeifederal),
		leiEstadual: obterTextoLimpo(produto.ctributarialeiestadual),
		cfopSugerido: obterTextoLimpo(opcoes?.cfopSaidaAtual),
	};
}

type DefinicaoCampoDiff = {
	campo: keyof SnapshotTributarioProduto;
	rotulo: string;
	categoria: CategoriaCampoDivergenteCtributaria;
	tipoComparacao: "codigo" | "numero" | "inteiro";
};

const DEFINICOES_CAMPOS_DIFF: readonly DefinicaoCampoDiff[] = [
	{
		campo: "ncm",
		rotulo: "NCM",
		categoria: "CADASTRO",
		tipoComparacao: "codigo",
	},
	{
		campo: "cest",
		rotulo: "CEST",
		categoria: "CADASTRO",
		tipoComparacao: "codigo",
	},
	{
		campo: "origem",
		rotulo: "Origem da Mercadoria",
		categoria: "ICMS",
		tipoComparacao: "inteiro",
	},
	{
		campo: "cstIcms",
		rotulo: "CST/CSOSN ICMS Saída",
		categoria: "ICMS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaIcmsInterna",
		rotulo: "Alíquota ICMS Interna (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaIcmsNf",
		rotulo: "Alíquota ICMS NF-e (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaIcmsPdv",
		rotulo: "Alíquota ICMS PDV/NFC-e (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "reducaoBcIcms",
		rotulo: "Redução BC ICMS (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "fcp",
		rotulo: "Alíquota FCP (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "mva",
		rotulo: "MVA ST (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "motivoDesoneracao",
		rotulo: "Motivo de Desoneração ICMS",
		categoria: "ICMS",
		tipoComparacao: "inteiro",
	},
	{
		campo: "codBeneficio",
		rotulo: "Código de Benefício Fiscal",
		categoria: "ICMS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaIcmsDesonerado",
		rotulo: "Alíquota ICMS Desonerado (%)",
		categoria: "ICMS",
		tipoComparacao: "numero",
	},
	{
		campo: "cstPisCofinsEntrada",
		rotulo: "CST PIS/COFINS Entrada",
		categoria: "PIS_COFINS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaPisEntrada",
		rotulo: "Alíquota PIS Entrada (%)",
		categoria: "PIS_COFINS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaCofinsEntrada",
		rotulo: "Alíquota COFINS Entrada (%)",
		categoria: "PIS_COFINS",
		tipoComparacao: "numero",
	},
	{
		campo: "cstPisCofinsSaida",
		rotulo: "CST PIS/COFINS Saída",
		categoria: "PIS_COFINS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaPisSaida",
		rotulo: "Alíquota PIS Saída (%)",
		categoria: "PIS_COFINS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaCofinsSaida",
		rotulo: "Alíquota COFINS Saída (%)",
		categoria: "PIS_COFINS",
		tipoComparacao: "numero",
	},
	{
		campo: "naturezaReceita",
		rotulo: "Natureza da Receita PIS/COFINS",
		categoria: "PIS_COFINS",
		tipoComparacao: "codigo",
	},
	{
		campo: "ibsCbsCst",
		rotulo: "CST IBS/CBS",
		categoria: "IBS_CBS",
		tipoComparacao: "codigo",
	},
	{
		campo: "ibsCbsClassTrib",
		rotulo: "Classificação Tributária IBS/CBS",
		categoria: "IBS_CBS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaIbsUf",
		rotulo: "Alíquota IBS UF (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "reducaoIbsUf",
		rotulo: "Redução IBS UF (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaIbsMun",
		rotulo: "Alíquota IBS Município (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "reducaoIbsMun",
		rotulo: "Redução IBS Município (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "aliquotaCbs",
		rotulo: "Alíquota CBS (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "reducaoCbs",
		rotulo: "Redução CBS (%)",
		categoria: "IBS_CBS",
		tipoComparacao: "numero",
	},
	{
		campo: "isCst",
		rotulo: "CST Imposto Seletivo",
		categoria: "IS",
		tipoComparacao: "codigo",
	},
	{
		campo: "isClassTrib",
		rotulo: "Classificação Imposto Seletivo",
		categoria: "IS",
		tipoComparacao: "codigo",
	},
	{
		campo: "aliquotaIs",
		rotulo: "Alíquota Imposto Seletivo (%)",
		categoria: "IS",
		tipoComparacao: "numero",
	},
];

function valoresEquivalentesDiff(
	tipo: DefinicaoCampoDiff["tipoComparacao"],
	atual: string | number | null,
	novo: string | number | null,
): boolean {
	if (tipo === "numero") {
		const numAtual =
			atual === null || atual === "" ? 0 : (parseNumeroDecimal(atual) ?? 0);
		const numNovo =
			novo === null || novo === "" ? 0 : (parseNumeroDecimal(novo) ?? 0);
		return Math.abs(numAtual - numNovo) <= 0.00005;
	}

	if (tipo === "inteiro") {
		const intAtual =
			atual === null || atual === "" || Number(atual) === 0
				? null
				: Number(atual);
		const intNovo =
			novo === null || novo === "" || Number(novo) === 0 ? null : Number(novo);
		// Para `origem`, 0 é valor significativo (Nacional = 0) e nunca nulo.
		if (atual === 0 || novo === 0) {
			return Number(atual ?? 0) === Number(novo ?? 0);
		}
		return intAtual === intNovo;
	}

	const strAtual =
		atual === null || atual === undefined ? null : String(atual).trim() || null;
	const strNovo =
		novo === null || novo === undefined ? null : String(novo).trim() || null;
	return strAtual === strNovo;
}

export type ContextoProdutoDiffCtributaria = {
	idtaxauf?: string | null | undefined;
	cfopSaidaAtual?: string | null | undefined;
};

export function calcularDiffTributarioCtributaria(
	snapshotAtual: SnapshotTributarioProduto,
	dadosNormalizados:
		| ItemRetornoNormalizadoCtributaria
		| SnapshotTributarioProduto,
	contextoProduto?: ContextoProdutoDiffCtributaria,
): ResultadoDiffCtributaria {
	const snapshotNovo =
		"snapshot" in dadosNormalizados
			? dadosNormalizados.snapshot
			: dadosNormalizados;

	const camposDivergentes: CampoDivergenteCtributaria[] = [];

	for (const def of DEFINICOES_CAMPOS_DIFF) {
		const valorAtual = snapshotAtual[def.campo] ?? null;
		const valorNovo = snapshotNovo[def.campo] ?? null;

		if (
			!valoresEquivalentesDiff(def.tipoComparacao, valorAtual, valorNovo)
		) {
			camposDivergentes.push({
				campo: def.campo,
				rotulo: def.rotulo,
				categoria: def.categoria,
				valorAtual,
				valorNovo,
			});
		}
	}

	const alertas: AlertaRevisaoCtributaria[] = [];

	const sufixoAtual = snapshotAtual.cstIcms
		? snapshotAtual.cstIcms.slice(1)
		: "";
	const sufixoNovo = snapshotNovo.cstIcms ? snapshotNovo.cstIcms.slice(1) : "";
	const eraSt = CODIGOS_COM_ST.has(sufixoAtual);
	const seraSt = CODIGOS_COM_ST.has(sufixoNovo);
	const cfopSugerido = snapshotNovo.cfopSugerido;

	if (sufixoAtual && sufixoNovo && eraSt !== seraSt) {
		const sufixoSugestao = cfopSugerido
			? ` (CFOP sugerido pela CTributária: ${cfopSugerido})`
			: "";

		if (eraSt && !seraSt) {
			alertas.push({
				codigo: "REVISAR_CFOP_ST_PARA_TRIBUTADO",
				nivel: "atencao",
				mensagem: `Tributação ICMS alterada de Substituição Tributária (${snapshotAtual.cstIcms}) para regime sem ST (${snapshotNovo.cstIcms}). Revise o CFOP de saída/NFC-e (ex.: 5405 → 5102)${sufixoSugestao}.`,
			});
		} else {
			alertas.push({
				codigo: "REVISAR_CFOP_TRIBUTADO_PARA_ST",
				nivel: "atencao",
				mensagem: `Tributação ICMS alterada para Substituição Tributária (${snapshotAtual.cstIcms} → ${snapshotNovo.cstIcms}). Revise o CFOP de saída/NFC-e (ex.: 5102 → 5405)${sufixoSugestao}.`,
			});
		}
	} else if (
		cfopSugerido &&
		contextoProduto?.cfopSaidaAtual &&
		limparDigitos(contextoProduto.cfopSaidaAtual) !== cfopSugerido
	) {
		alertas.push({
			codigo: "CFOP_SUGERIDO_DIVERGENTE",
			nivel: "aviso",
			mensagem: `A CTributária sugere o CFOP de saída ${cfopSugerido}, diferente do CFOP atual (${contextoProduto.cfopSaidaAtual}).`,
		});
	}

	if (
		contextoProduto?.idtaxauf &&
		camposDivergentes.some((d) => d.categoria === "ICMS")
	) {
		alertas.push({
			codigo: "PRODUTO_COM_TAXA_UF",
			nivel: "aviso",
			mensagem:
				"O produto possui Tabela de Taxa UF vinculada (idtaxauf), que pode sobrescrever a alíquota interna na emissão de NF-e.",
		});
	}

	if (
		snapshotAtual.ncm &&
		snapshotNovo.ncm &&
		snapshotAtual.ncm !== snapshotNovo.ncm
	) {
		alertas.push({
			codigo: "ALTERACAO_NCM",
			nivel: "aviso",
			mensagem: `O NCM do produto será alterado de ${snapshotAtual.ncm} para ${snapshotNovo.ncm}.`,
		});
	}

	if (seraSt && !snapshotNovo.cest) {
		alertas.push({
			codigo: "ST_SEM_CEST",
			nivel: "atencao",
			mensagem:
				"A tributação retornada indica Substituição Tributária (ICMS-ST), mas não trouxe código CEST de 7 dígitos.",
		});
	}

	return {
		possuiDivergencia: camposDivergentes.length > 0,
		camposDivergentes,
		alertas,
	};
}
