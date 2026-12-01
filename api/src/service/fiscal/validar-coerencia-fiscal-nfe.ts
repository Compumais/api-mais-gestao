import type { ValidacaoFiscalItem } from "@/model/regra-fiscal-model.js";
import {
	cfopIndicaSt,
	normalizarCfop,
} from "@/service/fiscal/indicadores-st-nfe.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import {
	calcularIcmsStItemEmissao,
	itemExigeCalculoSt,
} from "@/util/calcular-icms-st-item-emissao-nfe.js";
import { empresaUsaCsosn } from "@/util/normalizar-tributacao-item-emissao-nfe.js";
import { itemEmissaoRequerCest } from "@/util/validar-cest-item-emissao-nfe.js";
import matrizCompatibilidade from "../../data/matriz-compatibilidade-fiscal.json" with {
	type: "json",
};

type SeveridadeMatriz = "INCONSISTENCIA" | "ATENCAO";
type RegraCampoMatriz = "positivo" | "definido" | "cest_7_digitos";

type CampoObrigatorioMatriz = {
	campo: string;
	aliases?: string[];
	regra: RegraCampoMatriz;
	severidade: SeveridadeMatriz;
	descricao: string;
};

type MatrizCompatibilidadeFiscal = {
	versao: number;
	cfopPrefixoPorIdDest: Record<string, string>;
	cfopsPermitidosNfce: string[];
	cstsPermitidosNaoContribuinte: string[];
	csosnsPermitidosNaoContribuinte: string[];
	camposObrigatoriosPorCst: Record<string, CampoObrigatorioMatriz[]>;
	camposObrigatoriosPorCsosn: Record<string, CampoObrigatorioMatriz[]>;
};

export type ItemCoerenciaFiscalNfe = ItemPayloadNfe & {
	pRedBC?: number;
	percentualReducaoBc?: number;
	percentualReducaoBcIcms?: number;
	pDif?: number;
	percentualDiferimento?: number;
	vBCSTRet?: number;
	baseIcmsStRet?: number;
	pST?: number;
	vICMSSubstituto?: number;
	vICMSSTRet?: number;
	valorIcmsStRet?: number;
	qBCMono?: number;
	quantidadeBcMono?: number;
	adRemICMS?: number;
	vICMSMono?: number;
	valorIcmsMono?: number;
	qBCMonoRet?: number;
	adRemICMSRet?: number;
	vICMSMonoRet?: number;
	qBCMonoReten?: number;
	adRemICMSReten?: number;
	vICMSMonoReten?: number;
	qBCMonoDif?: number;
	adRemICMSDif?: number;
	vICMSMonoDif?: number;
	valorIcmsMonoDif?: number;
	pICMS?: number;
	vBCST?: number;
	pICMSST?: number;
	vICMSST?: number;
};

const matriz = matrizCompatibilidade as MatrizCompatibilidadeFiscal;
const CFOPS_PERMITIDOS_NFCE = new Set(matriz.cfopsPermitidosNfce);
const CSTS_PERMITIDOS_NAO_CONTRIBUINTE = new Set(
	matriz.cstsPermitidosNaoContribuinte,
);
const CSOSNS_PERMITIDOS_NAO_CONTRIBUINTE = new Set(
	matriz.csosnsPermitidosNaoContribuinte,
);
const CSOSNS_VALIDOS = new Set([
	"101",
	"102",
	"103",
	"201",
	"202",
	"203",
	"300",
	"400",
	"500",
	"900",
]);
const CSTS_ICMS_VALIDOS = new Set([
	"00",
	"02",
	"10",
	"15",
	"20",
	"30",
	"40",
	"41",
	"50",
	"51",
	"53",
	"60",
	"61",
	"70",
	"90",
]);

function ncmValido(ncm?: string | null): boolean {
	return /^\d{8}$/.test(ncm?.replace(/\D/g, "") ?? "");
}

function normalizarCst(cstDigitos: string): string {
	if (!cstDigitos) return "";
	if (cstDigitos.length === 1) return cstDigitos.padStart(2, "0");
	if (cstDigitos.length === 3 && cstDigitos.startsWith("0")) {
		return cstDigitos.slice(-2);
	}
	return cstDigitos;
}

function normalizarCsosn(csosnDigitos: string): string {
	if (!csosnDigitos) return "";
	if (csosnDigitos.length === 4 && csosnDigitos.startsWith("0")) {
		return csosnDigitos.slice(1);
	}
	return csosnDigitos;
}

function lerNumeroCampoItem(
	item: ItemCoerenciaFiscalNfe,
	campo: string,
	aliases: string[] = [],
): number | undefined {
	const registro = item as Record<string, unknown>;
	for (const chave of [campo, ...aliases]) {
		const bruto = registro[chave];
		if (bruto == null || bruto === "") continue;
		const numero = typeof bruto === "number" ? bruto : Number(bruto);
		if (Number.isFinite(numero)) {
			return numero;
		}
	}
	return undefined;
}

function primeiroDigitoCfopEsperado(idDest: number): string {
	return matriz.cfopPrefixoPorIdDest[String(idDest)] ?? "5";
}

function cfopCompativelComIdDest(params: {
	cfop: string;
	idDest: number;
	permiteInterestadualMesmaUf?: boolean;
}): boolean {
	const digitoEsperado = primeiroDigitoCfopEsperado(params.idDest);
	if (params.cfop[0] === digitoEsperado) return true;

	// Natureza marcada: permite CFOP 6xxx com destinatário da mesma UF (idDest=1).
	if (
		params.idDest === 1 &&
		params.cfop[0] === "6" &&
		params.permiteInterestadualMesmaUf
	) {
		return true;
	}

	return false;
}

export function validarCoerenciaFiscalNfe(params: {
	crt: number;
	idDest: number;
	itens: ItemCoerenciaFiscalNfe[];
	/** Códigos CFOP (só dígitos) com interestadualdestmesmauf=1 */
	cfopsInterestadualMesmaUf?: ReadonlySet<string>;
	modelo?: "55" | "65";
	indIEDest?: number;
}): ValidacaoFiscalItem[] {
	const validacoes: ValidacaoFiscalItem[] = [];
	const usaCsosn = empresaUsaCsosn(params.crt);
	const digitoEsperado = primeiroDigitoCfopEsperado(params.idDest);
	const modelo = params.modelo ?? "55";

	for (const [indice, item] of params.itens.entries()) {
		const posicao = indice + 1;
		const cfop = normalizarCfop(item.cfop);
		const ncm = item.ncm?.replace(/\D/g, "") ?? "";
		const cst = item.cst?.replace(/\D/g, "") ?? "";
		const cstNormalizado = normalizarCst(cst);
		const csosnBruto = item.csosn?.replace(/\D/g, "") ?? "";
		const csosn = normalizarCsosn(csosnBruto);
		const itemNormalizado: ItemCoerenciaFiscalNfe = {
			...item,
			...(cstNormalizado ? { cst: cstNormalizado } : {}),
			...(csosn ? { csosn } : {}),
		};

		if (!cfop || cfop.length < 4) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "CFOP_AUSENTE",
				field: `itens[${indice}].cfop`,
				message: `Item ${posicao}: informe o CFOP`,
				tipoInconsistencia: "ERRO_DE_CADASTRO",
			});
		} else {
			if (
				!cfopCompativelComIdDest({
					cfop,
					idDest: params.idDest,
					permiteInterestadualMesmaUf:
						params.cfopsInterestadualMesmaUf?.has(cfop) === true,
				})
			) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CFOP_IDDEST",
					field: `itens[${indice}].cfop`,
					expected: `${digitoEsperado}xxx`,
					actual: cfop,
					message:
						params.idDest === 2
							? `Item ${posicao}: CFOP ${cfop} incompatível com operação interestadual. Use CFOP 6xxx (ex.: 6102). Retirada no local só com indPres=1, modFrete=9 (sem frete) e CFOP 5xxx (ex.: 5102).`
							: params.idDest === 3
								? `Item ${posicao}: CFOP ${cfop} incompatível com operação exterior`
								: `Item ${posicao}: CFOP ${cfop} incompatível com operação interna. Use CFOP 5xxx (ex.: 5102) ou, se for remessa interestadual com destino especial (ex.: 6914), confira a natureza.`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			}

			if (modelo === "65" && !CFOPS_PERMITIDOS_NFCE.has(cfop)) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CFOP_NFCE_INVALIDO",
					field: `itens[${indice}].cfop`,
					expected: matriz.cfopsPermitidosNfce.join(", "),
					actual: cfop,
					message: `Item ${posicao}: CFOP ${cfop} não é permitido para NFC-e (modelo 65 — Rej. 725). Utilize um CFOP permitido (ex.: 5102 ou 5405).`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			}
		}

		if (!ncmValido(ncm)) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "NCM_FORMATO",
				field: `itens[${indice}].ncm`,
				actual: item.ncm,
				message: `Item ${posicao}: NCM deve ter 8 dígitos`,
				tipoInconsistencia: "ERRO_DE_CADASTRO",
			});
		}

		if (usaCsosn) {
			if (!csosn) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CSOSN_AUSENTE",
					field: `itens[${indice}].csosn`,
					message: `Item ${posicao}: CRT ${params.crt} exige CSOSN`,
					tipoInconsistencia: "ERRO_DE_CADASTRO",
				});
			} else {
				if (!CSOSNS_VALIDOS.has(csosn)) {
					validacoes.push({
						status: "INCONSISTENCIA",
						code: "CRT_CST_CSOSN",
						field: `itens[${indice}].csosn`,
						actual: csosn,
						message: `Item ${posicao}: CRT ${params.crt} deve usar CSOSN válido de 3 dígitos (recebido ${csosn})`,
						tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
					});
				}
				if (cstNormalizado && cstNormalizado.length <= 2) {
					validacoes.push({
						status: "INCONSISTENCIA",
						code: "CRT_CST_CSOSN",
						field: `itens[${indice}].cst`,
						message: `Item ${posicao}: CRT do Simples não deve usar CST ${cst}`,
						tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
					});
				}
			}
		} else if (!cst) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "CST_AUSENTE",
				field: `itens[${indice}].cst`,
				message: `Item ${posicao}: regime normal exige CST`,
				tipoInconsistencia: "ERRO_DE_CADASTRO",
			});
		} else {
			if (
				(cst.length === 3 && !cst.startsWith("0")) ||
				!CSTS_ICMS_VALIDOS.has(cstNormalizado)
			) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CRT_CST_CSOSN",
					field: `itens[${indice}].cst`,
					actual: cstNormalizado,
					message: `Item ${posicao}: CRT ${params.crt} deve usar CST válido de 2 dígitos (recebido ${cstNormalizado})`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			}
			if (csosn) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CRT_CST_CSOSN",
					field: `itens[${indice}].csosn`,
					message: `Item ${posicao}: CRT 3 não deve usar CSOSN ${csosn}`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			}
		}

		if (params.indIEDest === 9) {
			if (
				usaCsosn &&
				csosn &&
				CSOSNS_VALIDOS.has(csosn) &&
				!CSOSNS_PERMITIDOS_NAO_CONTRIBUINTE.has(csosn)
			) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CSOSN_NAO_CONTRIBUINTE",
					field: `itens[${indice}].csosn`,
					expected: matriz.csosnsPermitidosNaoContribuinte.join(", "),
					actual: csosn,
					message: `Item ${posicao}: CSOSN ${csosn} não permitido para destinatário não contribuinte (indIEDest=9 — Rej. 600). Permitidos: ${matriz.csosnsPermitidosNaoContribuinte.join(", ")}.`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			} else if (
				!usaCsosn &&
				cstNormalizado &&
				CSTS_ICMS_VALIDOS.has(cstNormalizado) &&
				!CSTS_PERMITIDOS_NAO_CONTRIBUINTE.has(cstNormalizado)
			) {
				validacoes.push({
					status: "INCONSISTENCIA",
					code: "CST_NAO_CONTRIBUINTE",
					field: `itens[${indice}].cst`,
					expected: matriz.cstsPermitidosNaoContribuinte.join(", "),
					actual: cstNormalizado,
					message: `Item ${posicao}: CST ${cstNormalizado} não permitido para destinatário não contribuinte (indIEDest=9 — Rej. 508). Permitidos: ${matriz.cstsPermitidosNaoContribuinte.join(", ")}.`,
					tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
				});
			}
		}

		const cestObrigatorioJaEmitido =
			itemEmissaoRequerCest(itemNormalizado) && !/^\d{7}$/.test(item.cest ?? "");
		if (cestObrigatorioJaEmitido) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "CEST_OBRIGATORIO",
				field: `itens[${indice}].cest`,
				message: `Item ${posicao}: operação com ST exige CEST de 7 dígitos`,
				tipoInconsistencia: "ERRO_DE_CADASTRO",
			});
		}

		const regrasObrigatorias = usaCsosn
			? csosn && CSOSNS_VALIDOS.has(csosn)
				? (matriz.camposObrigatoriosPorCsosn[csosn] ?? [])
				: []
			: cstNormalizado && CSTS_ICMS_VALIDOS.has(cstNormalizado)
				? (matriz.camposObrigatoriosPorCst[cstNormalizado] ?? [])
				: [];

		for (const regraCampo of regrasObrigatorias) {
			if (regraCampo.campo === "cest" && cestObrigatorioJaEmitido) {
				continue;
			}

			let atendida = false;
			if (regraCampo.regra === "cest_7_digitos") {
				atendida = /^\d{7}$/.test(item.cest ?? "");
			} else {
				const valorCampo = lerNumeroCampoItem(
					item,
					regraCampo.campo,
					regraCampo.aliases,
				);
				atendida =
					regraCampo.regra === "positivo"
						? valorCampo != null && valorCampo > 0
						: valorCampo != null;
			}

			if (!atendida) {
				const codigoSituacao = usaCsosn
					? `CSOSN ${csosn}`
					: `CST ${cstNormalizado}`;
				validacoes.push({
					status: regraCampo.severidade,
					code: `${usaCsosn ? "CSOSN" : "CST"}_CAMPO_OBRIGATORIO`,
					field: `itens[${indice}].${regraCampo.campo}`,
					message: `Item ${posicao}: ${codigoSituacao} exige ${regraCampo.descricao}`,
					...(regraCampo.severidade === "INCONSISTENCIA"
						? { tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL" as const }
						: {}),
				});
			}
		}

		const valorSt = item.valorIcmsSt ?? 0;
		const baseSt = item.baseIcmsSt ?? 0;
		const stCobradoAnteriormente =
			cfop === "5405" ||
			cfop === "6404" ||
			csosn === "500" ||
			cstNormalizado === "60";
		if (
			cfopIndicaSt(cfop) &&
			!stCobradoAnteriormente &&
			valorSt === 0 &&
			baseSt === 0
		) {
			validacoes.push({
				status: "ATENCAO",
				code: "CFOP_ST_SEM_VALOR",
				field: `itens[${indice}].valorIcmsSt`,
				message: `Item ${posicao}: CFOP ${cfop} indica ST, porém vBCST=0 e vST=0. Verificar CFOP, ST anterior, regime especial, isenção ou regra incompleta.`,
			});
		}

		if (csosn === "102" && (valorSt > 0 || baseSt > 0)) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "ICMSSN102_COM_ST",
				field: `itens[${indice}].csosn`,
				message: `Item ${posicao}: CSOSN 102 não comporta vST no grupo ICMSSN102`,
				tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
			});
		}

		if (
			itemExigeCalculoSt(itemNormalizado) &&
			item.percentualMvaSt != null &&
			item.aliquotaIcmsSt != null &&
			(item.aliquotaIcmsProprioSt == null || item.aliquotaIcmsProprioSt <= 0) &&
			(item.aliquotaIcms == null || item.aliquotaIcms <= 0)
		) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "ST_SEM_ALIQUOTA_INTERNA",
				field: `itens[${indice}].aliquotaIcmsProprioSt`,
				message: `Item ${posicao}: operação com ST sem alíquota interna (ICMS próprio). Informe a alíquota de dedução ST no item ou no cadastro do produto.`,
				tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
			});
		}

		const icmsStEsperado = calcularIcmsStItemEmissao(itemNormalizado);
		if (
			icmsStEsperado.valorIcmsSt != null &&
			valorSt > 0 &&
			Math.abs(valorSt - icmsStEsperado.valorIcmsSt) > 0.01
		) {
			validacoes.push({
				status: "INCONSISTENCIA",
				code: "ST_VALOR_DIVERGENTE",
				field: `itens[${indice}].valorIcmsSt`,
				expected: String(icmsStEsperado.valorIcmsSt),
				actual: String(valorSt),
				message: `Item ${posicao}: valor ICMS ST (${valorSt.toFixed(2)}) diverge do esperado (${icmsStEsperado.valorIcmsSt.toFixed(2)}) com dedução do ICMS próprio.`,
				tipoInconsistencia: "BUG_DE_SISTEMA",
			});
		}
	}

	return validacoes;
}
