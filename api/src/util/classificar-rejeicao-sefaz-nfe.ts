export type CategoriaRejeicaoSefaz =
	| "DUPLICIDADE"
	| "SCHEMA_XML"
	| "CADASTRO_DESTINATARIO"
	| "TRIBUTACAO_ITEM"
	| "TOTAIS_MATEMATICA"
	| "PAGAMENTO"
	| "TRANSPORTE"
	| "PRODUTO_CATALOGO"
	| "CERTIFICADO_AMBIENTE"
	| "OUTRA";

export type AcaoSugeridaRejeicaoSefaz =
	| "CONSULTAR_SITUACAO"
	| "CORRIGIR_CADASTRO_DESTINATARIO"
	| "CORRIGIR_TRIBUTACAO_ITEM"
	| "CORRIGIR_PRODUTO"
	| "RECALCULAR_TOTAIS"
	| "CORRIGIR_PAGAMENTO"
	| "CORRIGIR_TRANSPORTE"
	| "REVISAR_DADOS_EMISSAO";

export type DiagnosticoRejeicaoSefazNfe = {
	cStat: string;
	categoria: CategoriaRejeicaoSefaz;
	titulo: string;
	orientacao: string;
	campoAlvo?: string;
	itemIndex?: number;
	recuperavelAutomaticamente: boolean;
	acaoSugerida: AcaoSugeridaRejeicaoSefaz;
};

type RegraRejeicao = Omit<
	DiagnosticoRejeicaoSefazNfe,
	"cStat" | "itemIndex"
>;

const CATALOGO_REJEICOES_SEFAZ: Record<string, RegraRejeicao> = {
	"204": {
		categoria: "DUPLICIDADE",
		titulo: "Duplicidade de NF-e",
		orientacao:
			"Esta numeração já foi autorizada na SEFAZ. Consulte a situação da nota para recuperar o protocolo e o XML autorizado.",
		campoAlvo: "ide.nNF",
		recuperavelAutomaticamente: true,
		acaoSugerida: "CONSULTAR_SITUACAO",
	},
	"539": {
		categoria: "DUPLICIDADE",
		titulo: "Duplicidade com diferença na chave de acesso",
		orientacao:
			"Já existe NF-e autorizada com este número/série e chave diferente. Consulte a situação ou avance a numeração da série.",
		campoAlvo: "ide.nNF",
		recuperavelAutomaticamente: true,
		acaoSugerida: "CONSULTAR_SITUACAO",
	},
	"225": {
		categoria: "SCHEMA_XML",
		titulo: "Falha no Schema XML",
		orientacao:
			"Um ou mais campos estão fora do formato exigido pelo XSD da SEFAZ. Revise os campos destacados.",
		campoAlvo: "xml",
		recuperavelAutomaticamente: false,
		acaoSugerida: "REVISAR_DADOS_EMISSAO",
	},
	"232": {
		categoria: "CADASTRO_DESTINATARIO",
		titulo: "IE do destinatário não informada",
		orientacao:
			"Informe a Inscrição Estadual do destinatário ou altere indIEDest para 9 (Não Contribuinte).",
		campoAlvo: "destinatario.ie",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_CADASTRO_DESTINATARIO",
	},
	"234": {
		categoria: "CADASTRO_DESTINATARIO",
		titulo: "IE do destinatário não vinculada ao CNPJ",
		orientacao:
			"Confira o CNPJ e a Inscrição Estadual do cliente na consulta cadastral SINTEGRA/CCC.",
		campoAlvo: "destinatario.ie",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_CADASTRO_DESTINATARIO",
	},
	"302": {
		categoria: "CADASTRO_DESTINATARIO",
		titulo: "Irregularidade fiscal do destinatário (Denegada)",
		orientacao:
			"A IE do destinatário está irregular na SEFAZ. Esta numeração fica denegada e não pode ser reutilizada.",
		campoAlvo: "destinatario.ie",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_CADASTRO_DESTINATARIO",
	},
	"508": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "CST incompatível em operação com Não Contribuinte",
		orientacao:
			"Ajuste o CST/CSOSN do item ou o indicador de IE do destinatário (indIEDest).",
		campoAlvo: "itens.cst",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"600": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "CSOSN incompatível com operação para Não Contribuinte",
		orientacao:
			"Para consumidor final não contribuinte no Simples Nacional, utilize CSOSN 102, 103, 300, 400 ou 500.",
		campoAlvo: "itens.csosn",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"725": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "CFOP inválido para NFC-e",
		orientacao:
			"Em NFC-e (modelo 65) utilize apenas CFOPs internos permitidos para varejo (ex.: 5102, 5405).",
		campoAlvo: "itens.cfop",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"694": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "Não informado o grupo de ICMS para a UF de destino (DIFAL)",
		orientacao:
			"Operação interestadual em Regime Normal para consumidor final não contribuinte exige o grupo DIFAL (ICMSUFDest).",
		campoAlvo: "itens.icmsUfDest",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"906": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "Não informados os campos de ICMS-ST retido anteriormente",
		orientacao:
			"Para CST 60 ou CSOSN 500, informe vBCSTRet/vICMSSTRet ou importe o XML de compra para preencher UltimaST.",
		campoAlvo: "itens.baseIcmsStRet",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"938": {
		categoria: "TRIBUTACAO_ITEM",
		titulo: "Não informada vBCSTRet, pST, vICMSSubstituto ou vICMSSTRet",
		orientacao:
			"Complete os dados de ST retido anteriormente no item (CST 60 / CSOSN 500) ou atualize o cadastro pela última compra.",
		campoAlvo: "itens.valorIcmsStRet",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRIBUTACAO_ITEM",
	},
	"868": {
		categoria: "TRANSPORTE",
		titulo: "Grupos Veículo Transporte e Reboque não devem ser informados",
		orientacao:
			"Remova placa e UF do veículo em operações interestaduais (idDest = 2).",
		campoAlvo: "transporte.veiculo",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_TRANSPORTE",
	},
	"778": {
		categoria: "PRODUTO_CATALOGO",
		titulo: "Informado NCM inexistente",
		orientacao:
			"Atualize o código NCM de 8 dígitos no cadastro do produto conforme tabela TIPI vigente.",
		campoAlvo: "itens.ncm",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PRODUTO",
	},
	"806": {
		categoria: "PRODUTO_CATALOGO",
		titulo: "Operação com ICMS-ST sem informação do CEST",
		orientacao:
			"Informe o código CEST de 7 dígitos no cadastro do produto para operações sujeitas à ST.",
		campoAlvo: "itens.cest",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PRODUTO",
	},
	"883": {
		categoria: "PRODUTO_CATALOGO",
		titulo: "GTIN (cEAN) sem informação ou inválido",
		orientacao:
			"Informe um código de barras GTIN válido (8, 12, 13 ou 14 dígitos) ou deixe vazio para enviar SEM GTIN.",
		campoAlvo: "itens.ean",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PRODUTO",
	},
	"528": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Valor do ICMS difere do produto BC e Alíquota",
		orientacao:
			"Recalcule a base de cálculo e o valor do ICMS do item indicado.",
		campoAlvo: "itens.valorIcms",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"531": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Total da BC ICMS difere do somatório dos itens",
		orientacao:
			"Recalcule os totais fiscais da nota para alinhar ICMSTot/vBC à soma dos itens.",
		campoAlvo: "totais.baseIcms",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"532": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Total do ICMS difere do somatório dos itens",
		orientacao:
			"Recalcule os totais fiscais da nota para alinhar ICMSTot/vICMS à soma dos itens.",
		campoAlvo: "totais.valorIcms",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"533": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Total da BC ICMS-ST difere do somatório dos itens",
		orientacao:
			"Verifique os itens com ST (CST 10/30/70/90 ou CSOSN 201/202/203) e recalcule os totais.",
		campoAlvo: "totais.baseIcmsSt",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"534": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Total do ICMS-ST difere do somatório dos itens",
		orientacao:
			"Verifique o valor de ICMS-ST dos itens e recalcule os totais da nota.",
		campoAlvo: "totais.valorIcmsSt",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"610": {
		categoria: "TOTAIS_MATEMATICA",
		titulo: "Total da NF difere do somatório dos valores que compõem o vNF",
		orientacao:
			"Recalcule vNF considerando vProd - vDesc + vST + vFCPST + vFrete + vSeg + vOutro + vIPI.",
		campoAlvo: "totais.totalNota",
		recuperavelAutomaticamente: false,
		acaoSugerida: "RECALCULAR_TOTAIS",
	},
	"865": {
		categoria: "PAGAMENTO",
		titulo: "Total dos pagamentos menor que o total da nota",
		orientacao:
			"Ajuste o valor das formas de pagamento (vPag) para cobrir o total da nota (incluindo ST, frete e IPI).",
		campoAlvo: "pagamento.formas",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PAGAMENTO",
	},
	"866": {
		categoria: "PAGAMENTO",
		titulo: "Ausência de troco quando pagamentos superam o total da nota",
		orientacao:
			"Informe o valor do troco (vTroco) ou ajuste os valores pagos.",
		campoAlvo: "pagamento.vTroco",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PAGAMENTO",
	},
	"869": {
		categoria: "PAGAMENTO",
		titulo: "Valor do troco incorreto",
		orientacao:
			"Ajuste vTroco para exatamente (soma dos pagamentos - total da nota).",
		campoAlvo: "pagamento.vTroco",
		recuperavelAutomaticamente: false,
		acaoSugerida: "CORRIGIR_PAGAMENTO",
	},
};

function extrairNumeroItemMotivo(xMotivo?: string | null): number | undefined {
	if (!xMotivo) return undefined;
	const match = xMotivo.match(/\[nItem\s*:\s*(\d+)\]/i);
	if (!match?.[1]) return undefined;
	const numero = Number(match[1]);
	return Number.isInteger(numero) && numero > 0 ? numero : undefined;
}

/**
 * Camada 3 (pós-transmissão): classifica a rejeição SEFAZ por `cStat` e `xMotivo`,
 * extraindo item/campo-alvo e indicando se há recuperação automática (ex.: 204/539).
 */
export function classificarRejeicaoSefazNfe(
	cStat?: string | number | null,
	xMotivo?: string | null,
): DiagnosticoRejeicaoSefazNfe {
	const codigo = String(cStat ?? "")
		.replace(/\D/g, "")
		.trim();
	const itemIndex = extrairNumeroItemMotivo(xMotivo);
	const regra = CATALOGO_REJEICOES_SEFAZ[codigo];

	if (regra) {
		return {
			cStat: codigo,
			...regra,
			...(itemIndex != null ? { itemIndex } : {}),
		};
	}

	// Erro traduzido pelo ValidarXmlXsdNfe.php antes da transmissão
	if (xMotivo && /Validação XSD local falhou/i.test(xMotivo)) {
		const matchCampo = xMotivo.match(/\[([^\]]+)\]/);
		return {
			cStat: codigo || "225",
			categoria: "SCHEMA_XML",
			titulo: "Falha na validação XSD local",
			orientacao: xMotivo,
			...(matchCampo?.[1] ? { campoAlvo: matchCampo[1] } : {}),
			...(itemIndex != null ? { itemIndex } : {}),
			recuperavelAutomaticamente: false,
			acaoSugerida: "REVISAR_DADOS_EMISSAO",
		};
	}

	return {
		cStat: codigo || "0",
		categoria: "OUTRA",
		titulo: codigo ? `Rejeição SEFAZ ${codigo}` : "Rejeição na transmissão",
		orientacao:
			xMotivo?.trim() ||
			"Verifique os dados fiscais da nota e tente retransmitir.",
		...(itemIndex != null ? { itemIndex } : {}),
		recuperavelAutomaticamente: false,
		acaoSugerida: "REVISAR_DADOS_EMISSAO",
	};
}
