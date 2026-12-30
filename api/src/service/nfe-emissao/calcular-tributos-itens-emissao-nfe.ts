import type { HttpResponse } from "@/model/http-model.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { aplicarCreditoIcmsSnItensEmissao } from "@/service/nfe-emissao/aplicar-credito-icms-sn-itens.js";
import type { TotaisPayloadNfe } from "@/service/nfe-emissao/contexto-emissao-nfe.js";
import {
	type ContextoEnriquecimentoProduto,
	enriquecerItensEmissaoComProduto,
	type ItemEnriquecidoProduto,
} from "@/service/nfe-emissao/enriquecer-itens-emissao-produto.js";
import {
	distribuirValoresComerciaisEmissaoNfe,
	recalcularIcmsStItensEmissao,
} from "@/util/calcular-icms-st-item-emissao-nfe.js";
import {
	calcularTotaisFiscaisEmissaoNfe,
	type TotaisFiscaisEmissaoNfe,
} from "@/util/calcular-totais-fiscais-emissao-nfe.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import { validarIbsCbsItensEmissao } from "@/util/ibs-cbs-emissao-nfe.js";
import { normalizarGtinItensEmissao } from "@/util/normalizar-gtin-item-emissao-nfe.js";
import {
	empresaUsaCsosn,
	normalizarItensEmissaoNfe,
} from "@/util/normalizar-tributacao-item-emissao-nfe.js";

export type ResultadoTributacaoItensEmissao = {
	crt: number;
	itens: ItemEnriquecidoProduto[];
	totaisFiscais: TotaisFiscaisEmissaoNfe;
};

function round2(valor: number): number {
	return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function cstSemIcmsProprio(cst?: string): boolean {
	const digitos = (cst ?? "").replace(/\D/g, "");
	if (!digitos) return false;
	return ["02", "15", "30", "40", "41", "50", "53", "60", "61"].includes(
		digitos.slice(-2),
	);
}

/**
 * Pipeline canônico de tributação (mesma ordem da emissão/preview):
 * enrich produto → ajuste BC reduzida p/ desconto global → CST/CSOSN + PIS → GTIN → ICMS ST/FCP ST → crédito SN → totais.
 */
export async function aplicarTributacaoItensEmissaoNfe(params: {
	crt: number;
	itens: ItemEnriquecidoProduto[];
	totais?: TotaisPayloadNfe;
	contexto?: ContextoEnriquecimentoProduto;
	idempresa?: string;
}): Promise<{
	itens: ItemEnriquecidoProduto[];
	totaisFiscais: TotaisFiscaisEmissaoNfe;
	pendencias: string[];
}> {
	const contextoEnriquecimento: ContextoEnriquecimentoProduto = {
		...(params.contexto ?? {}),
		crt: params.contexto?.crt ?? params.crt,
		idempresa: params.contexto?.idempresa ?? params.idempresa,
	};

	let itensEnriquecidos = await enriquecerItensEmissaoComProduto(
		params.itens,
		contextoEnriquecimento,
	);

	if (!empresaUsaCsosn(params.crt)) {
		const distribuicao = distribuirValoresComerciaisEmissaoNfe(
			itensEnriquecidos,
			params.totais,
		);
		itensEnriquecidos = itensEnriquecidos.map((item, indice) => {
			const itemOriginal = params.itens[indice];
			if (
				itemOriginal?.baseIcms != null ||
				itemOriginal?.valorIcms != null ||
				cstSemIcmsProprio(item.cst)
			) {
				return item;
			}
			const reducao =
				item.pRedBC ?? item.percentualReducaoBc ?? item.percentualReducaoBcIcms;
			if (reducao == null || reducao <= 0 || reducao >= 100) {
				return item;
			}
			const baseComercialLiquida =
				distribuicao.linhas[indice]?.baseLiquida ?? 0;
			return {
				...item,
				baseIcms: round2((baseComercialLiquida * (100 - reducao)) / 100),
			};
		});
	}

	const itensTributacao = recalcularIcmsStItensEmissao(
		normalizarGtinItensEmissao(
			normalizarItensEmissaoNfe(params.crt, itensEnriquecidos),
		),
		params.totais,
	);
	const { itens, pendencias } =
		await aplicarCreditoIcmsSnItensEmissao(itensTributacao);
	const pendenciasIbsCbs = validarIbsCbsItensEmissao(itens, "nfe", params.crt);
	const totaisFiscais = calcularTotaisFiscaisEmissaoNfe(
		params.crt,
		itens,
		params.totais ?? {},
	);

	return {
		itens,
		totaisFiscais,
		pendencias: [...pendencias, ...pendenciasIbsCbs],
	};
}

export async function calcularTributosItensEmissaoNfeService(params: {
	idusuario: string;
	idempresa: string;
	itens: ItemEnriquecidoProduto[];
	totais?: TotaisPayloadNfe;
	contexto?: ContextoEnriquecimentoProduto;
}): Promise<HttpResponse<ResultadoTributacaoItensEmissao>> {
	const pertence = await verificarUsuarioPertenceEmpresa(
		params.idusuario,
		params.idempresa,
	);
	if (!pertence) return httpProibido();

	if (!params.itens?.length) {
		return httpBadRequest("Informe ao menos um item para calcular os tributos");
	}

	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(params.idempresa);
	if (!empresaFiscal) {
		return httpNaoEncontrado("Cadastro fiscal da empresa não encontrado");
	}

	const crt = empresaFiscal.crt ?? 3;
	const contextoService: ContextoEnriquecimentoProduto = {
		idempresa: params.idempresa,
		ufEmitente: params.contexto?.ufEmitente ?? empresaFiscal.uf ?? undefined,
		ufDestinatario: params.contexto?.ufDestinatario,
		idDest: params.contexto?.idDest,
		crt: params.contexto?.crt ?? crt,
		regimeTributario: params.contexto?.regimeTributario,
	};
	const { itens, totaisFiscais, pendencias } =
		await aplicarTributacaoItensEmissaoNfe({
			crt,
			itens: params.itens,
			totais: params.totais,
			contexto: contextoService,
			idempresa: params.idempresa,
		});

	if (pendencias.length > 0) {
		return httpBadRequest(pendencias.join("; "));
	}

	return httpOk({
		crt,
		itens,
		totaisFiscais,
	});
}
