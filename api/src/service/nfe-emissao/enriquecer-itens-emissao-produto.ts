import { buscarCestPorId } from "@/repositories/cest-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import {
	buscarTaxaUfPorId,
	type TaxaUf,
} from "@/repositories/taxauf-repositories.js";
import type { ItemPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import {
	aplicarTributacaoPadraoCfopNoItem,
	type CfopTributacaoPadrao,
	resolverCfopTributacaoPadraoItem,
	temReformaPadraoCfop,
} from "@/util/aplicar-tributacao-padrao-cfop-item.js";
import { calcularDifalItemEmissaoNfe } from "@/util/calcular-difal-item-emissao-nfe.js";
import { buscarClassificacaoIbsCbs } from "@/util/catalogo-ibs-cbs.js";
import { normalizarCodigoAnp } from "@/util/cfop-combustivel.js";
import {
	aplicarGRedIbsCbsNoPayload,
	montarIbsCbsItemPayload,
} from "@/util/ibs-cbs-emissao-nfe.js";
import {
	cstPisCofinsAusenteOuInvalido,
	normalizarCstPisCofins,
} from "@/util/montar-grupo-pis-cofins-item-nfe.js";
import { empresaUsaCsosn } from "@/util/normalizar-tributacao-item-emissao-nfe.js";
import { UFS_BRASIL } from "@/util/ufs-brasil.js";
import { normalizarCodigoCest } from "@/util/validar-cest-item-emissao-nfe.js";

export type ContextoEnriquecimentoProduto = {
	idempresa?: string | undefined;
	ufEmitente?: string | undefined;
	ufDestinatario?: string | undefined;
	idDest?: number | undefined;
	crt?: number | undefined;
	regimeTributario?: string | undefined;
	indFinal?: number | undefined;
	indIEDest?: number | undefined;
};

export type ItemEnriquecidoProduto = ItemPayloadNfe & {
	percentualReducaoBcIcms?: number;
	pRedBC?: number;
	percentualReducaoBc?: number;
	percentualDiferimento?: number;
	pDif?: number;
	frete?: number;
	vFrete?: number;
	seguro?: number;
	vSeg?: number;
	outrasDespesas?: number;
	vOutro?: number;
};

const UFS_VALIDAS = new Set<string>(UFS_BRASIL);

function round2(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function round4(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 10000) / 10000;
}

function normalizarUfBrasil(uf?: string | null): string | undefined {
	const texto = uf?.trim().toUpperCase();
	if (!texto || !UFS_VALIDAS.has(texto)) return undefined;
	return texto;
}

function normalizarCstIcms(cst?: string | null): string {
	const digitos = (cst ?? "").replace(/\D/g, "");
	if (!digitos) return "";
	if (digitos.length === 1) return digitos.padStart(2, "0");
	if (digitos.length === 3 && /^[0-8]/.test(digitos)) {
		return digitos.slice(-2);
	}
	return digitos;
}

function sanitizarGtin(valor?: string | number | null): string | undefined {
	if (valor == null) return undefined;
	const digitos = String(valor).replace(/\D/g, "").trim();
	return digitos || undefined;
}

function montarGtin(
	ean?: string | number | null,
	eanTributavel?: string | number | null,
): Pick<ItemPayloadNfe, "ean" | "eanTributavel"> {
	const eanLimpo = sanitizarGtin(ean);
	if (!eanLimpo) {
		return { ean: undefined, eanTributavel: undefined };
	}

	const eanTributavelLimpo = sanitizarGtin(eanTributavel) ?? eanLimpo;

	return {
		ean: eanLimpo,
		eanTributavel: eanTributavelLimpo,
	};
}

function aplicarGtinNoItem(
	item: ItemPayloadNfe,
	ean?: string | number | null,
	eanTributavel?: string | number | null,
): ItemPayloadNfe {
	const gtin = montarGtin(ean, eanTributavel);
	if (!gtin.ean) {
		return {
			...item,
			ean: undefined,
			eanTributavel: undefined,
		};
	}

	return {
		...item,
		...gtin,
	};
}

async function resolverCestProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): Promise<string | undefined> {
	if (produto.idcest) {
		const cest = await buscarCestPorId(produto.idcest);
		const codigo = normalizarCodigoCest(cest?.codigo);
		if (codigo) return codigo;
	}

	return normalizarCodigoCest(produto.cest);
}

function paraNumeroOpcional(
	valor?: string | number | null,
): number | undefined {
	if (valor == null || valor === "") {
		return undefined;
	}
	if (typeof valor === "number") {
		return Number.isFinite(valor) ? valor : undefined;
	}

	const texto = String(valor).trim();
	if (!texto) {
		return undefined;
	}

	const normalizado = texto.includes(",")
		? texto.replace(/\./g, "").replace(",", ".")
		: texto;
	const numero = Number(normalizado);
	return Number.isFinite(numero) ? numero : undefined;
}

function aplicarPisCofinsDoProduto(
	item: ItemPayloadNfe,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): ItemPayloadNfe {
	const resultado = { ...item };

	if (cstPisCofinsAusenteOuInvalido(resultado.cstPis)) {
		const cstProduto = normalizarCstPisCofins(produto.cstpis);
		if (cstProduto && !cstPisCofinsAusenteOuInvalido(cstProduto)) {
			resultado.cstPis = cstProduto;
		}
	}

	if (cstPisCofinsAusenteOuInvalido(resultado.cstCofins)) {
		const cstProduto = normalizarCstPisCofins(produto.cstcofins);
		if (cstProduto && !cstPisCofinsAusenteOuInvalido(cstProduto)) {
			resultado.cstCofins = cstProduto;
		}
	}

	if (resultado.aliquotaPis == null) {
		const aliquota = paraNumeroOpcional(produto.aliquotapis);
		if (aliquota != null) {
			resultado.aliquotaPis = aliquota;
		}
	}

	if (resultado.aliquotaCofins == null) {
		const aliquota = paraNumeroOpcional(produto.aliquotacofins);
		if (aliquota != null) {
			resultado.aliquotaCofins = aliquota;
		}
	}

	return resultado;
}

function aplicarAnpDoProduto(
	item: ItemPayloadNfe,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): ItemPayloadNfe {
	const codigoAnp = normalizarCodigoAnp(produto.codigoanp) ?? item.codigoAnp;
	const descricaoAnp = produto.descricaoanp?.trim() || item.descricaoAnp;
	const percentualProduto = paraNumeroOpcional(produto.percentualbiodiesel);
	const percentualBiodiesel = percentualProduto ?? item.percentualBiodiesel;

	return {
		...item,
		...(codigoAnp ? { codigoAnp } : {}),
		...(descricaoAnp ? { descricaoAnp } : {}),
		...(percentualBiodiesel != null ? { percentualBiodiesel } : {}),
	};
}

function codigoCsosnProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): string | undefined {
	for (const valor of [produto.situacaotributariasn, produto.tributacaosn]) {
		const codigo = String(valor ?? "").replace(/\D/g, "");
		if (
			codigo.length === 3 &&
			(codigo.startsWith("1") ||
				codigo.startsWith("2") ||
				codigo.startsWith("3") ||
				codigo.startsWith("4") ||
				codigo.startsWith("5") ||
				codigo.startsWith("9"))
		) {
			return codigo;
		}
	}
	return undefined;
}

async function resolverTaxaUfProduto(
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
	cachePorId: Map<string, Promise<TaxaUf | undefined>>,
): Promise<TaxaUf | undefined> {
	const idTaxa = produto.idtaxauf?.trim();
	if (!idTaxa) return undefined;

	let promessa = cachePorId.get(idTaxa);
	if (!promessa) {
		promessa = buscarTaxaUfPorId(idTaxa);
		cachePorId.set(idTaxa, promessa);
	}
	const taxa = await promessa;
	if (!taxa) return undefined;
	if ((taxa.inativo ?? 0) !== 0) return undefined;
	if (produto.idempresa && taxa.idempresa !== produto.idempresa) {
		return undefined;
	}
	return taxa;
}

function resolverTributacaoTaxaUf(
	taxa: TaxaUf,
	contexto?: ContextoEnriquecimentoProduto,
): {
	ehInterestadual: boolean;
	ufAlvo: string | undefined;
	aliquotaUf: number | undefined;
	percentualBaseBc: number | undefined;
	percentualDiferimento: number | undefined;
} {
	const ufEmitente = normalizarUfBrasil(contexto?.ufEmitente);
	const ufDestinatario = normalizarUfBrasil(contexto?.ufDestinatario);
	const ehInterestadual =
		contexto?.idDest === 2 ||
		(contexto?.idDest == null &&
			Boolean(ufEmitente && ufDestinatario && ufEmitente !== ufDestinatario));

	const ufDestinatarioInformada = Boolean(contexto?.ufDestinatario?.trim());
	const ufAlvo =
		contexto?.idDest === 3
			? undefined
			: contexto?.idDest === 2
				? ufDestinatario
				: contexto?.idDest === 1
					? (ufEmitente ?? ufDestinatario)
					: ufDestinatarioInformada && !ufDestinatario
						? undefined
						: (ufDestinatario ?? ufEmitente);

	const campoUf = ufAlvo
		? (`uf_${ufAlvo.toLowerCase()}` as keyof TaxaUf)
		: null;
	const aliquotaUf = campoUf
		? paraNumeroOpcional(taxa[campoUf] as string | number | null | undefined)
		: undefined;
	const percentualBaseBc = ehInterestadual
		? (paraNumeroOpcional(taxa.baseicmsfe) ?? paraNumeroOpcional(taxa.baseicms))
		: paraNumeroOpcional(taxa.baseicms);
	const percentualDiferimento = paraNumeroOpcional(taxa.pordif);

	return {
		ehInterestadual,
		ufAlvo,
		aliquotaUf,
		percentualBaseBc,
		percentualDiferimento,
	};
}

function itemEhSimplesNacional(
	item: ItemEnriquecidoProduto,
	contexto?: ContextoEnriquecimentoProduto,
): boolean {
	if (contexto?.regimeTributario === "SN" || empresaUsaCsosn(contexto?.crt)) {
		return true;
	}
	if (contexto?.regimeTributario === "NORMAL" || contexto?.crt === 3) {
		return false;
	}
	return Boolean(item.csosn?.trim()) && !item.cst?.trim();
}

function aplicarIcmsETaxaUfDoProduto(
	item: ItemEnriquecidoProduto,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
	taxaUf: TaxaUf | undefined,
	contexto?: ContextoEnriquecimentoProduto,
): ItemEnriquecidoProduto {
	const resultado: ItemEnriquecidoProduto = { ...item };
	const csosnItem = resultado.csosn?.replace(/\D/g, "") ?? "";

	// Preenche CSOSN do cadastro quando o item não tem; não apaga CST.
	// Em CRT 3 (lucro real/presumido) o normalizar descarta CSOSN e mantém CST —
	// zerar CST aqui fazia o gateway cair em CST 00 genérico ou perder isenção/ST.
	if (!csosnItem) {
		const csosnProduto = codigoCsosnProduto(produto);
		if (csosnProduto) {
			resultado.csosn = csosnProduto;
		}
	}

	if (resultado.percentualMvaSt == null) {
		const mva = paraNumeroOpcional(produto.percentualmva);
		if (mva != null) {
			resultado.percentualMvaSt = mva;
		}
	}

	if (resultado.aliquotaIcmsSt == null) {
		const aliquota = paraNumeroOpcional(produto.ultimaaliquotaicmsst);
		if (aliquota != null) {
			resultado.aliquotaIcmsSt = aliquota;
		}
	}

	if (resultado.aliquotaFcpSt == null) {
		const aliquota = paraNumeroOpcional(produto.ultimaaliquotafcpst);
		if (aliquota != null) {
			resultado.aliquotaFcpSt = aliquota;
		}
	}

	if (resultado.aliquotaFcp == null) {
		const fcpProprio = paraNumeroOpcional(produto.aliquotafcpnf);
		if (fcpProprio != null && fcpProprio > 0) {
			resultado.aliquotaFcp = fcpProprio;
		}
	}

	if (resultado.motDesICMS == null && produto.motivodesoneracaoicms != null) {
		resultado.motDesICMS = produto.motivodesoneracaoicms;
	}

	const cBenefProduto = produto.codigobeneficiofiscal?.trim();
	if (cBenefProduto) {
		if (!resultado.codigoBeneficioFiscal) {
			resultado.codigoBeneficioFiscal = cBenefProduto;
		}
		if (!resultado.cBenef) {
			resultado.cBenef = cBenefProduto;
		}
	}

	const taxaResolvida = taxaUf
		? resolverTributacaoTaxaUf(taxaUf, contexto)
		: undefined;
	const ehOperacaoInterna =
		contexto?.idDest === 1 || !taxaResolvida?.ehInterestadual;
	const priorizarCtributariaInterna =
		produto.origemtributacao === "CTRIBUTARIA" && ehOperacaoInterna;
	const aliquotaInterna = paraNumeroOpcional(produto.aliquotaicmsinterna);
	const aliquotaResolvida = priorizarCtributariaInterna
		? (aliquotaInterna ?? taxaResolvida?.aliquotaUf)
		: (taxaResolvida?.aliquotaUf ?? aliquotaInterna);

	if (aliquotaResolvida != null) {
		if (resultado.aliquotaIcmsProprioSt == null) {
			resultado.aliquotaIcmsProprioSt = aliquotaResolvida;
		}
		if (resultado.aliquotaIcms == null) {
			resultado.aliquotaIcms = aliquotaResolvida;
		}
	}

	const ehSimples = itemEhSimplesNacional(resultado, contexto);
	const cstNormalizado = normalizarCstIcms(resultado.cst);
	const cstSemBase = [
		"02",
		"15",
		"30",
		"40",
		"41",
		"50",
		"53",
		"60",
		"61",
	].includes(cstNormalizado);

	if (
		!ehSimples &&
		!cstSemBase &&
		resultado.baseIcms == null &&
		resultado.valorIcms == null
	) {
		const bruto = round2(
			Math.max(0, resultado.quantidade) * Math.max(0, resultado.valorUnitario),
		);
		const descontoItem = Math.min(
			bruto,
			round2(Math.max(0, resultado.desconto ?? 0)),
		);
		const freteItem = round2(
			Math.max(0, resultado.frete ?? resultado.vFrete ?? 0),
		);
		const seguroItem = round2(
			Math.max(0, resultado.seguro ?? resultado.vSeg ?? 0),
		);
		const outrasItem = round2(
			Math.max(0, resultado.outrasDespesas ?? resultado.vOutro ?? 0),
		);
		const liquidoItem = round2(
			Math.max(0, bruto - descontoItem + freteItem + seguroItem + outrasItem),
		);
		const reducaoExplicita =
			resultado.pRedBC ??
			resultado.percentualReducaoBc ??
			resultado.percentualReducaoBcIcms;

		const reducaoProduto = paraNumeroOpcional(produto.percentualreducaoicms);

		if (reducaoExplicita != null) {
			if (reducaoExplicita > 0 && reducaoExplicita < 100) {
				const reducaoNormalizada = round4(reducaoExplicita);
				if (resultado.percentualReducaoBcIcms == null) {
					resultado.percentualReducaoBcIcms = reducaoNormalizada;
				}
				if (resultado.pRedBC == null) {
					resultado.pRedBC = reducaoNormalizada;
				}
				resultado.baseIcms = round2(
					liquidoItem * ((100 - reducaoExplicita) / 100),
				);
			}
		} else if (
			priorizarCtributariaInterna &&
			reducaoProduto != null &&
			reducaoProduto > 0 &&
			reducaoProduto < 100
		) {
			const reducaoCalculada = round4(reducaoProduto);
			resultado.percentualReducaoBcIcms = reducaoCalculada;
			if (resultado.pRedBC == null) {
				resultado.pRedBC = reducaoCalculada;
			}
			resultado.baseIcms = round2(liquidoItem * ((100 - reducaoProduto) / 100));
		} else if (taxaResolvida?.percentualBaseBc != null) {
			if (
				taxaResolvida.percentualBaseBc > 0 &&
				taxaResolvida.percentualBaseBc < 100
			) {
				const reducaoCalculada = round4(100 - taxaResolvida.percentualBaseBc);
				resultado.percentualReducaoBcIcms = reducaoCalculada;
				if (resultado.pRedBC == null) {
					resultado.pRedBC = reducaoCalculada;
				}
				resultado.baseIcms = round2(
					liquidoItem * (taxaResolvida.percentualBaseBc / 100),
				);
			}
		} else if (
			reducaoProduto != null &&
			reducaoProduto > 0 &&
			reducaoProduto < 100
		) {
			const reducaoCalculada = round4(reducaoProduto);
			resultado.percentualReducaoBcIcms = reducaoCalculada;
			if (resultado.pRedBC == null) {
				resultado.pRedBC = reducaoCalculada;
			}
			resultado.baseIcms = round2(liquidoItem * ((100 - reducaoProduto) / 100));
		}
	}

	const diferimentoExplicito =
		resultado.percentualDiferimento ?? resultado.pDif;
	if (
		!ehSimples &&
		diferimentoExplicito == null &&
		taxaResolvida?.percentualDiferimento != null &&
		taxaResolvida.percentualDiferimento > 0 &&
		taxaResolvida.percentualDiferimento <= 100
	) {
		resultado.percentualDiferimento = taxaResolvida.percentualDiferimento;
	}

	return resultado;
}

/**
 * Auto-preenche vBCSTRet / vICMSSTRet / pST / vICMSSubstituto / FCP-ST Retido
 * a partir do histórico da última compra do produto (equivalente ao `UltimaST` do Clipp)
 * quando o item usa CST 60 ou CSOSN 500 e não trouxe valores explícitos.
 */
function aplicarUltimaStDoProduto(
	item: ItemEnriquecidoProduto,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): ItemEnriquecidoProduto {
	const cstNormalizado = normalizarCstIcms(item.cst);
	const csosnNormalizado = (item.csosn ?? "").replace(/\D/g, "");
	if (cstNormalizado !== "60" && csosnNormalizado !== "500") {
		return item;
	}

	const qtd = Math.max(0, item.quantidade);
	if (qtd <= 0) {
		return item;
	}

	const resultado: ItemEnriquecidoProduto = { ...item };

	const pStProd = paraNumeroOpcional(produto.ultimaaliquotaicmsst);
	const vStUnit = paraNumeroOpcional(produto.ultimovaloricmsst);
	const vSubstUnit = paraNumeroOpcional(produto.ultimovaloricmssubstituto);
	const bcFcpUnit = paraNumeroOpcional(produto.ultimabasefcpst);
	const pFcpProd = paraNumeroOpcional(produto.ultimaaliquotafcpst);
	const vFcpUnit = paraNumeroOpcional(produto.ultimovalorfcpst);

	if (
		resultado.percentualSt == null &&
		resultado.pST == null &&
		pStProd != null &&
		pStProd > 0
	) {
		resultado.percentualSt = round4(pStProd);
	}

	if (
		resultado.valorIcmsStRet == null &&
		resultado.vICMSSTRet == null &&
		vStUnit != null &&
		vStUnit > 0
	) {
		resultado.valorIcmsStRet = round2(vStUnit * qtd);
	}

	if (
		resultado.valorIcmsSubstituto == null &&
		resultado.vICMSSubstituto == null &&
		vSubstUnit != null &&
		vSubstUnit > 0
	) {
		resultado.valorIcmsSubstituto = round2(vSubstUnit * qtd);
	}

	if (resultado.baseIcmsStRet == null && resultado.vBCSTRet == null) {
		if (bcFcpUnit != null && bcFcpUnit > 0) {
			resultado.baseIcmsStRet = round2(bcFcpUnit * qtd);
		} else if (
			resultado.valorIcmsStRet != null &&
			resultado.valorIcmsStRet > 0 &&
			pStProd != null &&
			pStProd > 0
		) {
			resultado.baseIcmsStRet = round2(
				(resultado.valorIcmsStRet * 100) / pStProd,
			);
		}
	}

	if (
		resultado.baseFcpStRet == null &&
		bcFcpUnit != null &&
		bcFcpUnit > 0 &&
		((pFcpProd != null && pFcpProd > 0) || (vFcpUnit != null && vFcpUnit > 0))
	) {
		resultado.baseFcpStRet = round2(bcFcpUnit * qtd);
	}

	if (resultado.aliquotaFcpStRet == null && pFcpProd != null && pFcpProd > 0) {
		resultado.aliquotaFcpStRet = round4(pFcpProd);
	}

	if (resultado.valorFcpStRet == null && vFcpUnit != null && vFcpUnit > 0) {
		resultado.valorFcpStRet = round2(vFcpUnit * qtd);
	}

	return resultado;
}

/**
 * Calcula `<ICMSUFDest>` (DIFAL) automaticamente quando a operação é interestadual
 * em CRT 3 para consumidor final não contribuinte e o item ainda não trouxe `icmsUfDest`.
 */
function aplicarDifalNoItem(
	item: ItemEnriquecidoProduto,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
	contexto?: ContextoEnriquecimentoProduto,
): ItemEnriquecidoProduto {
	if (item.icmsUfDest != null || !contexto) {
		return item;
	}

	const crt = contexto.crt ?? (itemEhSimplesNacional(item, contexto) ? 1 : 3);
	const bruto = round2(
		Math.max(0, item.quantidade) * Math.max(0, item.valorUnitario),
	);
	const desconto = Math.min(bruto, round2(Math.max(0, item.desconto ?? 0)));
	const frete = round2(Math.max(0, item.frete ?? item.vFrete ?? 0));
	const seguro = round2(Math.max(0, item.seguro ?? item.vSeg ?? 0));
	const outras = round2(Math.max(0, item.outrasDespesas ?? item.vOutro ?? 0));
	const baseLiquida = round2(
		Math.max(0, bruto - desconto + frete + seguro + outras),
	);

	const icmsUfDest = calcularDifalItemEmissaoNfe({
		crt,
		ufEmitente: contexto.ufEmitente,
		ufDestinatario: contexto.ufDestinatario,
		idDest: contexto.idDest,
		indFinal: contexto.indFinal,
		indIEDest: contexto.indIEDest,
		cst: item.cst,
		orig: item.orig,
		baseCalculo: item.baseIcms ?? baseLiquida,
		aliquotaInterestadual: item.aliquotaIcms,
		aliquotaFcpUfDest: paraNumeroOpcional(produto.aliquotafcpnf),
	});

	if (!icmsUfDest) {
		return item;
	}

	return {
		...item,
		icmsUfDest,
	};
}

function completarGRedIbsCbsDoItem(
	item: ItemEnriquecidoProduto,
	produto?: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): ItemEnriquecidoProduto {
	if (!item.ibsCbs?.cst || !item.ibsCbs?.cClassTrib) {
		return item;
	}

	return {
		...item,
		ibsCbs: aplicarGRedIbsCbsNoPayload(item.ibsCbs, produto),
	};
}

function aplicarIbsCbsDoProduto(
	item: ItemEnriquecidoProduto,
	produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>,
): ItemEnriquecidoProduto {
	if (item.ibsCbs?.cst && item.ibsCbs?.cClassTrib) {
		return completarGRedIbsCbsDoItem(item, produto);
	}

	const classificacao = produto.classtributariaibs
		? buscarClassificacaoIbsCbs(produto.classtributariaibs)
		: null;

	const aliquotaIbsInformada = paraNumeroOpcional(produto.aliquotaiibs);
	const aliquotaCbsInformada = paraNumeroOpcional(produto.aliquotacbs);
	const aliquotaIbs =
		aliquotaIbsInformada ??
		(classificacao
			? paraNumeroOpcional(classificacao.aliquotaiibs)
			: undefined);
	const aliquotaCbs =
		aliquotaCbsInformada ??
		(classificacao ? paraNumeroOpcional(classificacao.aliquotacbs) : undefined);

	const ibsCbs = montarIbsCbsItemPayload({
		cst: produto.cstibs,
		cClassTrib: produto.classtributariaibs,
		aliquotaIbs,
		aliquotaCbs,
	});

	if (!ibsCbs) {
		return item;
	}

	const aliquotaIbsUf =
		paraNumeroOpcional(produto.aliquotibsuf) ??
		paraNumeroOpcional(produto.aliquotaibsuf);
	const aliquotaIbsMun =
		paraNumeroOpcional(produto.aliquotibsmun) ??
		paraNumeroOpcional(produto.aliquotaibsmun);

	return completarGRedIbsCbsDoItem(
		{
			...item,
			ibsCbs: {
				...ibsCbs,
				...(item.ibsCbs?.aliquotaIbs != null
					? { aliquotaIbs: item.ibsCbs.aliquotaIbs }
					: {}),
				...(item.ibsCbs?.aliquotaCbs != null
					? { aliquotaCbs: item.ibsCbs.aliquotaCbs }
					: {}),
				...(aliquotaIbsUf != null ? { aliquotaIbsUf } : {}),
				...(aliquotaIbsMun != null ? { aliquotaIbsMun } : {}),
			},
		},
		produto,
	);
}

export async function enriquecerItensEmissaoComProduto(
	itens: ItemEnriquecidoProduto[],
	contexto?: ContextoEnriquecimentoProduto,
): Promise<ItemEnriquecidoProduto[]> {
	const cacheTaxaUfPorId = new Map<string, Promise<TaxaUf | undefined>>();
	const cacheCfopPorId = new Map<
		string,
		Promise<CfopTributacaoPadrao | undefined>
	>();
	const cacheCfopPorCodigo = new Map<
		string,
		Promise<CfopTributacaoPadrao | undefined>
	>();

	return Promise.all(
		itens.map(async (item) => {
			let resultado: ItemEnriquecidoProduto = {
				...item,
				cest: normalizarCodigoCest(item.cest),
			};

			const cfopNatureza = await resolverCfopTributacaoPadraoItem(
				resultado,
				contexto,
				cacheCfopPorId,
				cacheCfopPorCodigo,
			);

			if (resultado.ean) {
				resultado = aplicarGtinNoItem(
					resultado,
					resultado.ean,
					resultado.eanTributavel ?? resultado.ean,
				);
			}

			if (!item.idproduto) {
				resultado = aplicarTributacaoPadraoCfopNoItem(
					resultado,
					cfopNatureza,
					contexto,
				);
				return completarGRedIbsCbsDoItem(resultado);
			}

			const produto = await buscarProdutoPorId(item.idproduto);
			if (!produto) {
				resultado = aplicarTributacaoPadraoCfopNoItem(
					resultado,
					cfopNatureza,
					contexto,
				);
				return completarGRedIbsCbsDoItem(resultado);
			}

			const taxaUf = await resolverTaxaUfProduto(produto, cacheTaxaUfPorId);

			resultado = aplicarAnpDoProduto(resultado, produto);

			if (produto.codigo != null && !resultado.codigoProduto) {
				resultado.codigoProduto = String(produto.codigo);
			}

			resultado = aplicarPisCofinsDoProduto(resultado, produto);
			resultado = aplicarIcmsETaxaUfDoProduto(
				resultado,
				produto,
				taxaUf,
				contexto,
			);
			// Natureza com CST padrão prevalece sobre o produto; campo vazio mantém o produto.
			resultado = aplicarTributacaoPadraoCfopNoItem(
				resultado,
				cfopNatureza,
				contexto,
			);
			resultado = aplicarUltimaStDoProduto(resultado, produto);
			resultado = aplicarDifalNoItem(resultado, produto, contexto);
			if (!temReformaPadraoCfop(cfopNatureza)) {
				resultado = aplicarIbsCbsDoProduto(resultado, produto);
			}

			if (!normalizarCodigoCest(resultado.cest)) {
				const cestProduto = await resolverCestProduto(produto);
				if (cestProduto) {
					resultado = { ...resultado, cest: cestProduto };
				}
			}

			const eanProduto = sanitizarGtin(produto.ean);
			const eanTributavelProduto =
				sanitizarGtin(produto.eantributavel) ?? eanProduto;

			if (!eanProduto && !resultado.ean) {
				return {
					...resultado,
					ean: undefined,
					eanTributavel: undefined,
				};
			}

			if (!eanProduto) {
				return aplicarGtinNoItem(
					resultado,
					resultado.ean,
					resultado.eanTributavel ?? resultado.ean,
				);
			}

			return aplicarGtinNoItem(
				resultado,
				resultado.ean ?? eanProduto,
				resultado.eanTributavel ?? eanTributavelProduto,
			);
		}),
	);
}
