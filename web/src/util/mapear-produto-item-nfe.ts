import type { ItemNfe } from "@/schemas/nfe-emissao.schema";
import { formatarCstProduto } from "@/util/cst-produto-util";
import { resolverValorUnitarioProdutoNatureza } from "@/util/resolver-valor-unitario-natureza";

export function empresaUsaCsosn(crt?: number | null): boolean {
	return crt === 1 || crt === 2 || crt === 4;
}

/** CSOSN oficiais: 101–103, 201–203, 300, 400, 500, 900. */
export function ehCsosn(codigo: string): boolean {
	return (
		codigo.length === 3 &&
		(codigo.startsWith("1") ||
			codigo.startsWith("2") ||
			codigo.startsWith("3") ||
			codigo.startsWith("4") ||
			codigo.startsWith("5") ||
			codigo.startsWith("9"))
	);
}

function mapearSituacaoTributaria(
	situacao: string | null | undefined,
	usaCsosn: boolean,
): Pick<ItemNfe, "cst" | "csosn"> {
	if (!situacao?.trim()) {
		return {};
	}

	const codigo = situacao.trim().replace(/\D/g, "");
	if (!codigo) return {};

	if (usaCsosn) {
		if (codigo.length === 3 && ehCsosn(codigo)) {
			return { csosn: codigo };
		}
		return {};
	}

	if (codigo.length === 3 && ehCsosn(codigo)) {
		return {};
	}

	const cst = formatarCstProduto(codigo, 2);
	return cst ? { cst } : {};
}

function resolverTributacaoIcms(
	produto: {
		situacaotributaria?: string | null;
		situacaotributariasn?: string | null;
		tributacaoespecial?: string | null;
		tributacaosn?: string | null;
	},
	usaCsosn: boolean,
): Pick<ItemNfe, "cst" | "csosn"> {
	const candidatos = usaCsosn
		? [
				produto.situacaotributariasn,
				produto.tributacaosn,
				produto.situacaotributaria,
				produto.tributacaoespecial,
			]
		: [
				produto.situacaotributaria,
				produto.tributacaoespecial,
				produto.situacaotributariasn,
				produto.tributacaosn,
			];

	for (const valor of candidatos) {
		const tributacao = mapearSituacaoTributaria(valor, usaCsosn);
		if (tributacao.cst || tributacao.csosn) {
			return tributacao;
		}
	}

	return {};
}

export function mapearTributacaoCfopParaItem(
	tributacao: {
		situacaotributaria?: string | null;
		situacaotributariasn?: string | null;
		tributacaoespecial?: string | null;
		tributacaosn?: string | null;
	},
	usaCsosn: boolean,
): Pick<ItemNfe, "cst" | "csosn"> {
	const candidatos = usaCsosn
		? [
				tributacao.situacaotributariasn,
				tributacao.tributacaosn,
				tributacao.situacaotributaria,
				tributacao.tributacaoespecial,
			]
		: [
				tributacao.situacaotributaria,
				tributacao.tributacaoespecial,
				tributacao.situacaotributariasn,
				tributacao.tributacaosn,
			];

	for (const valor of candidatos) {
		const resultado = mapearSituacaoTributaria(valor, usaCsosn);
		if (resultado.cst || resultado.csosn) {
			return resultado;
		}
	}

	return {};
}

export function normalizarTributacaoItemFormulario(
	item: ItemNfe,
	usaCsosn: boolean,
): Pick<ItemNfe, "cst" | "csosn"> {
	if (usaCsosn) {
		const csosn =
			item.csosn?.trim() ||
			(item.cst?.trim() && ehCsosn(item.cst.trim())
				? item.cst.trim()
				: undefined);
		return { csosn, cst: undefined };
	}

	const cst =
		item.cst?.trim() ||
		(item.csosn?.trim() && !ehCsosn(item.csosn.trim())
			? formatarCstProduto(item.csosn, 2)
			: undefined) ||
		"00";

	return { cst, csosn: undefined };
}

const UUID_REGEX =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function paraNumeroOpcional(valor: unknown): number | undefined {
	if (valor == null || valor === "") return undefined;
	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : undefined;
	}

	const texto = String(valor).trim();
	if (!texto) return undefined;

	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : undefined;
}

function round2(valor: number): number {
	return Math.round(valor * 100) / 100;
}

/** Desconto global da nota ao reabrir rascunho ou reemissão.
 * O snapshot guarda só o desconto do total. A coluna da nota soma esse valor com o desconto dos itens.
 */
export function descontoGlobalAoReabrirNota(
	descontoSalvo: number,
	descontoColuna: number,
	itens: Array<{ desconto?: number }>,
): number {
	if (descontoSalvo > 0.009) return round2(descontoSalvo);
	const descontoItens = itens.reduce(
		(acc, item) => acc + Math.max(0, Number(item.desconto) || 0),
		0,
	);
	const global = round2(Math.max(0, descontoColuna) - descontoItens);
	return global > 0.009 ? global : Math.max(0, descontoSalvo);
}

function codigoCstOpcional(
	valor: string | number | null | undefined,
	tamanho = 2,
): string | undefined {
	if (valor == null || valor === "") return undefined;
	return formatarCstProduto(valor, tamanho) || undefined;
}

function extrairTributacaoItemEmissaoSalva(dadosimportacao: unknown) {
	if (!dadosimportacao || typeof dadosimportacao !== "object") {
		return undefined;
	}

	const emissao = (dadosimportacao as { emissao?: Record<string, unknown> })
		.emissao;
	if (!emissao || typeof emissao !== "object") {
		return undefined;
	}

	return emissao;
}

export function codigoCfopPorId(
	idcfop: string | null | undefined,
	referencias: Array<{ id: string; codigo: string }>,
): string | undefined {
	if (!idcfop) return undefined;
	return referencias.find((cfop) => cfop.id === idcfop)?.codigo;
}

/**
 * Entre as fontes do formulário, fica a última lista preenchida.
 * A ordem dos argumentos vai da mais antiga para a que está na tela,
 * para uma edição ou exclusão não perder para um snapshot anterior
 * só porque ele tinha mais itens.
 */
export function escolherItensFormularioEmissao(
	...listas: Array<ItemNfe[] | null | undefined>
): ItemNfe[] {
	let escolhida: ItemNfe[] = [];
	for (const lista of listas) {
		if (!Array.isArray(lista) || lista.length === 0) continue;
		escolhida = lista;
	}
	return escolhida;
}

function itemEmissaoTemConteudo(item: unknown): boolean {
	if (!item || typeof item !== "object") return false;
	const linha = item as ItemNfe;
	return (
		String(linha.descricao ?? "").trim().length > 0 ||
		String(linha.codigoProduto ?? "").trim().length > 0 ||
		String(linha.idproduto ?? "").trim().length > 0
	);
}

/** Remove o id interno do useFieldArray antes de validar/enviar a NF-e. */
function semIdInternoCampo(item: ItemNfe): ItemNfe {
	if (!item || typeof item !== "object") return item;
	if (!("id" in item) && !("fieldId" in item)) return item;
	const registro = item as ItemNfe & { id?: string; fieldId?: string };
	const { id: _id, fieldId: _fieldId, ...resto } = registro;
	return resto;
}

/**
 * Fica a última lista que realmente tem produto.
 * Lista vazia, ou só com o id interno do campo, não apaga os itens da tela.
 */
export function itensVisiveisParaEmissao(
	...listas: Array<ItemNfe[] | null | undefined>
): ItemNfe[] {
	let escolhida: ItemNfe[] = [];
	for (const lista of listas) {
		if (!Array.isArray(lista) || lista.length === 0) continue;
		const normalizada = lista.map((item) => semIdInternoCampo(item));
		if (!normalizada.some(itemEmissaoTemConteudo)) continue;
		escolhida = normalizada;
	}
	return escolhida;
}

export function mapearItemNotaReemissaoParaForm(
	item: Record<string, unknown>,
	usaCsosn: boolean,
	referenciasCfop: Array<{ id: string; codigo: string }> = [],
): ItemNfe {
	const quantidadeBruta = Number(item.quantidade ?? 1);
	const valorBruto = Number(item.precounitario ?? 0);
	const idprodutoRaw = item.idproduto ? String(item.idproduto) : undefined;
	const ncmDigitos = String(item.ncm ?? "").replace(/\D/g, "");
	const tributacaoSalva = extrairTributacaoItemEmissaoSalva(
		item.dadosimportacao,
	);
	const tributacaoImportacao = (
		item.dadosimportacao as { tributacao?: Record<string, unknown> } | null
	)?.tributacao;
	const cfopTexto = String(item.cfop ?? "")
		.replace(/\D/g, "")
		.slice(0, 4);
	const cfop =
		cfopTexto.length >= 4
			? cfopTexto
			: (codigoCfopPorId(
					typeof item.idcfop === "string" ? item.idcfop : undefined,
					referenciasCfop,
				) ?? "");
	const situacaoTributaria =
		String(item.situacaotributaria ?? "").trim() ||
		String(item.situacaotributariasn ?? "").trim() ||
		undefined;
	const cestDigitos = [
		tributacaoSalva?.cest,
		item.cest,
		tributacaoImportacao?.cest,
	]
		.map((valor) => String(valor ?? "").replace(/\D/g, ""))
		.find((digitos) => digitos.length === 7);

	return prepararItemEmissaoFormulario(
		{
			idproduto:
				idprodutoRaw && UUID_REGEX.test(idprodutoRaw)
					? idprodutoRaw
					: undefined,
			descricao: String(item.descricao ?? "").trim(),
			ncm: (ncmDigitos || "00000000").padStart(8, "0").slice(0, 8),
			cfop,
			unidade: String(item.unidade ?? "UN").trim() || "UN",
			quantidade:
				Number.isFinite(quantidadeBruta) && quantidadeBruta > 0
					? quantidadeBruta
					: 1,
			valorUnitario:
				Number.isFinite(valorBruto) && valorBruto > 0 ? valorBruto : 0.01,
			desconto: paraNumeroOpcional(item.desconto),
			cst: situacaoTributaria,
			cest: cestDigitos,
			orig: Number(item.origem ?? 0) || 0,
			cstPis: item.cstpis ? String(item.cstpis).trim() : undefined,
			cstCofins: item.cstcofins ? String(item.cstcofins).trim() : undefined,
			aliquotaPis: paraNumeroOpcional(item.aliquotapis),
			aliquotaCofins: paraNumeroOpcional(item.aliquotacofins),
			baseIcms:
				paraNumeroOpcional(item.baseicms) ??
				paraNumeroOpcional(tributacaoImportacao?.baseicms),
			aliquotaIcms:
				paraNumeroOpcional(item.percentualicms) ??
				paraNumeroOpcional(tributacaoImportacao?.percentualicms),
			valorIcms:
				paraNumeroOpcional(item.icms) ??
				paraNumeroOpcional(tributacaoImportacao?.icms),
			valorIpi:
				paraNumeroOpcional(item.ipi) ??
				paraNumeroOpcional(tributacaoSalva?.valorIpi) ??
				paraNumeroOpcional(tributacaoImportacao?.ipi),
			valorIpiDevol:
				paraNumeroOpcional(tributacaoSalva?.valorIpiDevol) ??
				paraNumeroOpcional(tributacaoImportacao?.ipi),
			baseIcmsSt:
				paraNumeroOpcional(tributacaoSalva?.baseIcmsSt) ??
				paraNumeroOpcional(tributacaoImportacao?.baseicmsst),
			valorIcmsSt:
				paraNumeroOpcional(tributacaoSalva?.valorIcmsSt) ??
				paraNumeroOpcional(tributacaoImportacao?.icmsst),
			percentualMvaSt: paraNumeroOpcional(tributacaoSalva?.percentualMvaSt),
			aliquotaIcmsSt: paraNumeroOpcional(tributacaoSalva?.aliquotaIcmsSt),
			aliquotaFcpSt: paraNumeroOpcional(tributacaoSalva?.aliquotaFcpSt),
			valorFcpSt:
				paraNumeroOpcional(tributacaoSalva?.valorFcpSt) ??
				paraNumeroOpcional(tributacaoImportacao?.fcpst),
			valorFcpStRet: paraNumeroOpcional(tributacaoSalva?.valorFcpStRet),
			valorIcmsDesonerado: paraNumeroOpcional(
				tributacaoSalva?.valorIcmsDesonerado,
			),
			valorIcmsMonoRet: paraNumeroOpcional(tributacaoSalva?.valorIcmsMonoRet),
			valorIcmsMonoReten: paraNumeroOpcional(
				tributacaoSalva?.valorIcmsMonoReten,
			),
		},
		usaCsosn,
	);
}

export function prepararItemEmissaoFormulario(
	item: ItemNfe,
	usaCsosn: boolean,
): ItemNfe {
	const tributacao = normalizarTributacaoItemFormulario(item, usaCsosn);

	return {
		...item,
		...tributacao,
		descricao: String(item.descricao ?? ""),
		ncm: String(item.ncm ?? ""),
		cest: (() => {
			const digitos = item.cest?.replace(/\D/g, "").slice(0, 7) ?? "";
			if (!digitos || /^0+$/.test(digitos)) return undefined;
			return digitos;
		})(),
		cfop: String(item.cfop ?? ""),
		unidade: String(item.unidade ?? "UN"),
		quantidade: Number(item.quantidade) || 0,
		valorUnitario: Number(item.valorUnitario) || 0,
		desconto:
			item.desconto != null && Number(item.desconto) > 0
				? Number(item.desconto)
				: undefined,
		aliquotaPis:
			item.aliquotaPis != null ? Number(item.aliquotaPis) : undefined,
		aliquotaCofins:
			item.aliquotaCofins != null ? Number(item.aliquotaCofins) : undefined,
		baseIcms: item.baseIcms != null ? Number(item.baseIcms) : undefined,
		aliquotaIcms:
			item.aliquotaIcms != null ? Number(item.aliquotaIcms) : undefined,
		aliquotaIcmsProprioSt:
			item.aliquotaIcmsProprioSt != null
				? Number(item.aliquotaIcmsProprioSt)
				: undefined,
		valorIcms: item.valorIcms != null ? Number(item.valorIcms) : undefined,
		valorIpi: item.valorIpi != null ? Number(item.valorIpi) : undefined,
		valorIpiDevol:
			item.valorIpiDevol != null ? Number(item.valorIpiDevol) : undefined,
		baseIcmsSt: item.baseIcmsSt != null ? Number(item.baseIcmsSt) : undefined,
		valorIcmsSt:
			item.valorIcmsSt != null ? Number(item.valorIcmsSt) : undefined,
		percentualMvaSt:
			item.percentualMvaSt != null ? Number(item.percentualMvaSt) : undefined,
		aliquotaIcmsSt:
			item.aliquotaIcmsSt != null ? Number(item.aliquotaIcmsSt) : undefined,
		aliquotaFcpSt:
			item.aliquotaFcpSt != null ? Number(item.aliquotaFcpSt) : undefined,
		valorFcpSt: item.valorFcpSt != null ? Number(item.valorFcpSt) : undefined,
		valorFcpStRet:
			item.valorFcpStRet != null ? Number(item.valorFcpStRet) : undefined,
		valorIcmsDesonerado:
			item.valorIcmsDesonerado != null
				? Number(item.valorIcmsDesonerado)
				: undefined,
		valorIcmsMonoRet:
			item.valorIcmsMonoRet != null ? Number(item.valorIcmsMonoRet) : undefined,
		valorIcmsMonoReten:
			item.valorIcmsMonoReten != null
				? Number(item.valorIcmsMonoReten)
				: undefined,
	};
}

const CST_COM_ST = new Set(["10", "30", "60", "70"]);
const CSOSN_COM_ST = new Set(["201", "202", "203", "500"]);
const CSOSN_ST_COM_MVA = new Set(["201", "202", "203"]);

/**
 * Itens com ST por MVA precisam da alíquota interna (ICMS próprio) para a
 * dedução no cálculo de vICMSST — inclusive no Simples Nacional.
 */
export function itemPrecisaAliquotaIcmsParaSt(
	item: Pick<ItemNfe, "cst" | "csosn" | "percentualMvaSt" | "aliquotaIcmsSt">,
): boolean {
	const cst = item.cst?.replace(/\D/g, "") ?? "";
	const csosn = item.csosn?.replace(/\D/g, "") ?? "";
	if (CSOSN_ST_COM_MVA.has(csosn) || CST_COM_ST.has(cst)) {
		return true;
	}
	return (
		item.percentualMvaSt != null &&
		item.percentualMvaSt > 0 &&
		item.aliquotaIcmsSt != null &&
		item.aliquotaIcmsSt > 0
	);
}

export function itemEmissaoRequerCest(item: ItemNfe): boolean {
	const cst = item.cst?.replace(/\D/g, "") ?? "";
	const csosn = item.csosn?.replace(/\D/g, "") ?? "";
	if (CST_COM_ST.has(cst) || CSOSN_COM_ST.has(csosn)) {
		return true;
	}
	return (item.baseIcmsSt ?? 0) > 0 || (item.valorIcmsSt ?? 0) > 0;
}

export function itemEmissaoPodeSerConfirmado(
	item: ItemNfe,
	usaCsosn: boolean,
): boolean {
	const preparado = prepararItemEmissaoFormulario(item, usaCsosn);
	const tributacao = normalizarTributacaoItemFormulario(preparado, usaCsosn);
	const cestDigitos = preparado.cest?.replace(/\D/g, "") ?? "";
	const cestOk =
		!itemEmissaoRequerCest({ ...preparado, ...tributacao }) ||
		(cestDigitos.length === 7 && !/^0+$/.test(cestDigitos));

	const lotesOk = !preparado.controlaLote || somaRastrosFecha(preparado);

	return (
		preparado.descricao.trim() !== "" &&
		preparado.ncm.trim() !== "" &&
		preparado.cfop.trim().length >= 4 &&
		preparado.quantidade > 0 &&
		preparado.valorUnitario > 0 &&
		(usaCsosn
			? Boolean(tributacao.csosn?.trim())
			: Boolean(tributacao.cst?.trim())) &&
		cestOk &&
		lotesOk
	);
}

function somaRastrosFecha(item: ItemNfe): boolean {
	const rastros = item.rastros ?? [];
	if (rastros.length === 0) return false;
	if (rastros.some((rastro) => !rastro.nLote?.trim() || !(rastro.qLote > 0))) {
		return false;
	}
	const soma = rastros.reduce(
		(total, rastro) => total + (rastro.qLote || 0),
		0,
	);
	return Math.abs(soma - item.quantidade) <= 0.000001;
}

export function normalizarGtinItemFormulario(
	item: ItemNfe,
): Pick<ItemNfe, "ean" | "eanTributavel"> {
	const eanRaw = item.ean?.trim();
	if (!eanRaw || eanRaw.toUpperCase() === "SEM GTIN") {
		return { ean: undefined, eanTributavel: undefined };
	}

	const eanTributavelRaw = item.eanTributavel?.trim();
	const eanTributavel =
		eanTributavelRaw && eanTributavelRaw.toUpperCase() !== "SEM GTIN"
			? eanTributavelRaw
			: eanRaw;

	return { ean: eanRaw, eanTributavel };
}

export function mapearProdutoParaItemNfe(
	produto: {
		id: string;
		codigo?: number | null;
		ean?: number | string | null;
		eantributavel?: string | null;
		nome: string;
		ncm?: string | null;
		cestCodigo?: string | null;
		cest?: string | number | null;
		unidademedida?: string | null;
		preco?: string | null;
		custoaquisicao?: string | number | null;
		customedioinicial?: string | number | null;
		precoultimacompra?: string | number | null;
		origem?: number | null;
		situacaotributaria?: string | null;
		situacaotributariasn?: string | null;
		tributacaoespecial?: string | null;
		tributacaosn?: string | null;
		cstpis?: string | number | null;
		cstcofins?: string | number | null;
		aliquotapis?: string | number | null;
		aliquotacofins?: string | number | null;
		aliquotaicmsinterna?: string | number | null;
		percentualmva?: string | number | null;
		ultimaaliquotaicmsst?: string | number | null;
		ultimaaliquotafcpst?: string | number | null;
		controlalote?: number | boolean | null;
		idcfopsaida?: string | null;
	},
	cfop?: string,
	usaCsosn = false,
	tipovalorpreco?: number | null,
): ItemNfe {
	const tributacao = resolverTributacaoIcms(produto, usaCsosn);

	const eanDigitos =
		produto.ean != null && String(produto.ean).trim() !== ""
			? String(produto.ean).replace(/\D/g, "")
			: "";
	const ean = eanDigitos.length >= 8 ? eanDigitos : undefined;
	const eanTributavelDigitos = produto.eantributavel?.replace(/\D/g, "") ?? "";
	const eanTributavel =
		eanTributavelDigitos.length >= 8 ? eanTributavelDigitos : ean;

	const cest =
		normalizarCodigoCestFront(produto.cestCodigo) ??
		normalizarCodigoCestFront(produto.cest);

	return {
		idproduto: produto.id,
		codigoProduto: produto.codigo != null ? String(produto.codigo) : undefined,
		ean,
		eanTributavel,
		descricao: produto.nome,
		ncm: produto.ncm ?? "",
		...(cest ? { cest } : {}),
		cfop: cfop ?? "",
		unidade: (produto.unidademedida?.trim() || "UN").slice(0, 6),
		quantidade: 1,
		valorUnitario: resolverValorUnitarioProdutoNatureza(
			produto,
			tipovalorpreco,
		),
		orig: produto.origem ?? 0,
		...tributacao,
		cstPis: codigoCstOpcional(produto.cstpis),
		cstCofins: codigoCstOpcional(produto.cstcofins),
		aliquotaPis: paraNumeroOpcional(produto.aliquotapis),
		aliquotaCofins: paraNumeroOpcional(produto.aliquotacofins),
		aliquotaIcms: paraNumeroOpcional(produto.aliquotaicmsinterna),
		aliquotaIcmsProprioSt: paraNumeroOpcional(produto.aliquotaicmsinterna),
		...mapearDadosStProduto(produto),
		controlaLote: produto.controlalote === 1 || produto.controlalote === true,
		rastros: undefined,
	};
}

function normalizarCodigoCestFront(
	valor?: string | number | null,
): string | undefined {
	if (valor == null) return undefined;
	const digitos = String(valor).replace(/\D/g, "");
	if (!digitos || /^0+$/.test(digitos)) return undefined;
	if (digitos.length === 7) return digitos;
	if (
		typeof valor === "number" &&
		valor > 0 &&
		digitos.length > 0 &&
		digitos.length < 7
	) {
		const padded = digitos.padStart(7, "0");
		return /^0+$/.test(padded) ? undefined : padded;
	}
	return undefined;
}

function mapearDadosStProduto(produto: {
	percentualmva?: string | number | null;
	ultimaaliquotaicmsst?: string | number | null;
	ultimaaliquotafcpst?: string | number | null;
}): Pick<ItemNfe, "percentualMvaSt" | "aliquotaIcmsSt" | "aliquotaFcpSt"> {
	const percentualMvaSt = paraNumeroOpcional(produto.percentualmva);
	const aliquotaIcmsSt = paraNumeroOpcional(produto.ultimaaliquotaicmsst);
	const aliquotaFcpSt = paraNumeroOpcional(produto.ultimaaliquotafcpst);

	return {
		...(percentualMvaSt != null ? { percentualMvaSt } : {}),
		...(aliquotaIcmsSt != null ? { aliquotaIcmsSt } : {}),
		...(aliquotaFcpSt != null ? { aliquotaFcpSt } : {}),
	};
}

function textoPreenchido(valor?: string | null): string | undefined {
	const texto = valor?.trim();
	return texto ? texto : undefined;
}

export function itemEmissaoSemTributacaoCompleta(
	item: ItemNfe,
	usaCsosn: boolean,
): boolean {
	const faltaIcms = usaCsosn
		? !textoPreenchido(item.csosn)
		: !textoPreenchido(item.cst);
	return (
		faltaIcms ||
		!textoPreenchido(item.cstPis) ||
		!textoPreenchido(item.cstCofins) ||
		item.percentualMvaSt == null
	);
}

export function preencherItemComCadastro(
	item: ItemNfe,
	cadastro: ItemNfe,
): ItemNfe {
	const cestItem = item.cest?.replace(/\D/g, "") ?? "";
	const cestInvalido = !cestItem || /^0+$/.test(cestItem);

	return {
		...item,
		ean: item.ean || cadastro.ean,
		eanTributavel: item.eanTributavel || cadastro.eanTributavel,
		ncm: item.ncm || cadastro.ncm,
		cest: cestInvalido ? cadastro.cest : item.cest,
		cfop: item.cfop || cadastro.cfop,
		unidade:
			item.unidade && item.unidade !== "UN"
				? item.unidade
				: cadastro.unidade || item.unidade,
		orig: item.orig ?? cadastro.orig,
		cst: textoPreenchido(item.cst) ?? cadastro.cst,
		csosn: textoPreenchido(item.csosn) ?? cadastro.csosn,
		cstPis: textoPreenchido(item.cstPis) ?? cadastro.cstPis,
		cstCofins: textoPreenchido(item.cstCofins) ?? cadastro.cstCofins,
		aliquotaPis: item.aliquotaPis ?? cadastro.aliquotaPis,
		aliquotaCofins: item.aliquotaCofins ?? cadastro.aliquotaCofins,
		aliquotaIcms: item.aliquotaIcms ?? cadastro.aliquotaIcms,
		aliquotaIcmsProprioSt:
			item.aliquotaIcmsProprioSt ?? cadastro.aliquotaIcmsProprioSt,
		percentualMvaSt: item.percentualMvaSt ?? cadastro.percentualMvaSt,
		aliquotaIcmsSt: item.aliquotaIcmsSt ?? cadastro.aliquotaIcmsSt,
		aliquotaFcpSt: item.aliquotaFcpSt ?? cadastro.aliquotaFcpSt,
		controlaLote: item.controlaLote ?? cadastro.controlaLote,
		rastros: item.rastros ?? cadastro.rastros,
	};
}

export function sugerirIcmsStPeloMva(
	item: ItemNfe,
): Pick<ItemNfe, "baseIcmsSt" | "valorIcmsSt"> {
	const mva = item.percentualMvaSt;
	if (mva == null || mva <= 0) return {};

	const vProd = round2(
		(Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0),
	);
	if (vProd <= 0) return {};

	const base =
		item.baseIcmsSt != null ? item.baseIcmsSt : round2(vProd * (1 + mva / 100));
	const stBruto =
		item.aliquotaIcmsSt != null
			? round2((base * item.aliquotaIcmsSt) / 100)
			: undefined;
	const icmsProprioAliquota =
		item.aliquotaIcmsProprioSt != null && item.aliquotaIcmsProprioSt > 0
			? item.aliquotaIcmsProprioSt
			: item.aliquotaIcms != null && item.aliquotaIcms > 0
				? item.aliquotaIcms
				: null;
	const icmsProprio =
		icmsProprioAliquota != null
			? round2((vProd * icmsProprioAliquota) / 100)
			: 0;
	const valor =
		item.valorIcmsSt != null
			? item.valorIcmsSt
			: stBruto != null
				? round2(Math.max(0, stBruto - icmsProprio))
				: undefined;

	return {
		...(item.baseIcmsSt == null ? { baseIcmsSt: base } : {}),
		...(item.valorIcmsSt == null && valor != null
			? { valorIcmsSt: valor }
			: {}),
	};
}
