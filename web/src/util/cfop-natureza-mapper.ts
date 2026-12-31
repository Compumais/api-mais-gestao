import type { TipoConsignacaoCfop } from "@/constants/cfop-natureza";
import { CAMPOS_EXTRAS_NATUREZA_CFOP } from "@/constants/cfop-natureza-campos";
import {
	type CodigoTipoProdutoSped,
	TIPOS_PRODUTO_SPED_MAP,
} from "@/constants/tipo-produto";
import type { CfopFormData } from "@/schemas/cfop.schema";
import {
	formatarCstProduto,
	tamanhoCstPadraoNatureza,
} from "@/util/cst-produto-util";

export type CfopApiRegistro = {
	id?: string;
	idempresa?: string;
	codigo?: string | null;
	descricao?: string | null;
	tipoproduto?: string | null;
	inativa?: number | null;
	consideravenda?: number | null;
	considerarservico?: number | null;
	digitarimpostositemnotasaida?: number | null;
	calcularimpostoaproximado?: number | null;
	possuiincentivosfiscais?: number | null;
	consideracustomedio?: number | null;
	informartotaismanualmente?: number | null;
	permitenotasemvalor?: number | null;
	consumidorfinal?: number | null;
	permitirbaixarlotevencido?: number | null;
	naobaixarestoque?: number | null;
	digitartotalitemmanualmente?: number | null;
	considerainscricaoestadualsub?: number | null;
	exigirdocumentoreferenciado?: number | null;
	registrarproducaovenda?: number | null;
	considerarproduto?: number | null;
	naoconsiderapiscofinsproduto?: number | null;
	utilizartodasoperacoes?: number | null;
	interestadualdestmesmauf?: number | null;
	naoconsiderarvlnotafiscalitem?: string | null;
	consignacao?: number | null;
	consignacaoentrada?: number | null;
	presencaconsumidor?: number | null;
	finalidadeemissaonfe?: number | null;
	tipovalorpreco?: number | null;
	integracao?: number | null;
	idplanocontas?: string | null;
	idtipodocumentofinanceiro?: string | null;
	idnaturezaoperacaoinversa?: string | null;
	idnaturezanaocontribuinte?: string | null;
	idnaturezadevolucao?: string | null;
	[campo: string]: string | number | null | undefined;
};

function flagParaBoolean(valor: number | string | null | undefined): boolean {
	return valor === 1 || valor === "1";
}

function booleanParaFlag(valor: boolean): 0 | 1 {
	return valor ? 1 : 0;
}

export function serializarNaoConsiderarValorItem(marcado: boolean): "0" | "1" {
	return marcado ? "1" : "0";
}

export function parseNaoConsiderarValorItem(
	valor: string | null | undefined,
): boolean {
	return valor === "1";
}

export function resolverTipoConsignacao(params: {
	consignacao?: number | null;
	consignacaoentrada?: number | null;
}): TipoConsignacaoCfop {
	if (params.consignacaoentrada === 1) return "entrada";
	if (params.consignacao === 1) return "saida";
	return "nenhuma";
}

function asLiteralOrNull<T extends number>(
	valor: number | string | null | undefined,
	permitidos: readonly T[],
): T | null {
	if (valor == null || valor === "") return null;
	const numero = typeof valor === "number" ? valor : Number(valor);
	if (!Number.isInteger(numero)) return null;
	return (permitidos as readonly number[]).includes(numero)
		? (numero as T)
		: null;
}

function normalizarTipoProdutoCfop(
	valor: string | null | undefined,
): CodigoTipoProdutoSped | null {
	const codigo = valor?.trim();
	if (!codigo) return null;
	return codigo in TIPOS_PRODUTO_SPED_MAP
		? (codigo as CodigoTipoProdutoSped)
		: null;
}

export function mapearTipoConsignacaoParaCampos(tipo: TipoConsignacaoCfop): {
	consignacao: 0 | 1;
	consignacaoentrada: 0 | 1;
} {
	if (tipo === "entrada") {
		return { consignacao: 0, consignacaoentrada: 1 };
	}
	if (tipo === "saida") {
		return { consignacao: 1, consignacaoentrada: 0 };
	}
	return { consignacao: 0, consignacaoentrada: 0 };
}

export function valoresIniciaisNaturezaForm(
	registro?: CfopApiRegistro | null,
): CfopFormData {
	return {
		codigo: registro?.codigo ?? "",
		descricao: registro?.descricao ?? "",
		tipoproduto: normalizarTipoProdutoCfop(registro?.tipoproduto),
		ativo: registro?.inativa !== 1,
		consideravenda: flagParaBoolean(registro?.consideravenda),
		considerarservico: flagParaBoolean(registro?.considerarservico),
		digitarimpostositemnotasaida: flagParaBoolean(
			registro?.digitarimpostositemnotasaida,
		),
		calcularimpostoaproximado: flagParaBoolean(
			registro?.calcularimpostoaproximado,
		),
		possuiincentivosfiscais: flagParaBoolean(registro?.possuiincentivosfiscais),
		consideracustomedio: flagParaBoolean(registro?.consideracustomedio),
		informartotaismanualmente: flagParaBoolean(
			registro?.informartotaismanualmente,
		),
		permitenotasemvalor: flagParaBoolean(registro?.permitenotasemvalor),
		consumidorfinal: flagParaBoolean(registro?.consumidorfinal),
		permitirbaixarlotevencido: flagParaBoolean(
			registro?.permitirbaixarlotevencido,
		),
		naobaixarestoque: flagParaBoolean(registro?.naobaixarestoque),
		digitartotalitemmanualmente: flagParaBoolean(
			registro?.digitartotalitemmanualmente,
		),
		considerainscricaoestadualsub: flagParaBoolean(
			registro?.considerainscricaoestadualsub,
		),
		exigirdocumentoreferenciado: flagParaBoolean(
			registro?.exigirdocumentoreferenciado,
		),
		registrarproducaovenda: flagParaBoolean(registro?.registrarproducaovenda),
		considerarproduto: flagParaBoolean(registro?.considerarproduto),
		naoconsiderapiscofinsproduto: flagParaBoolean(
			registro?.naoconsiderapiscofinsproduto,
		),
		naoconsiderarvlnotafiscalitem: parseNaoConsiderarValorItem(
			registro?.naoconsiderarvlnotafiscalitem,
		),
		utilizartodasoperacoes: flagParaBoolean(registro?.utilizartodasoperacoes),
		interestadualdestmesmauf: flagParaBoolean(
			registro?.interestadualdestmesmauf,
		),
		tipoConsignacao: resolverTipoConsignacao({
			consignacao: registro?.consignacao,
			consignacaoentrada: registro?.consignacaoentrada,
		}),
		presencaconsumidor: asLiteralOrNull(registro?.presencaconsumidor, [
			0, 1, 2, 3, 5, 9,
		] as const),
		finalidadeemissaonfe: asLiteralOrNull(registro?.finalidadeemissaonfe, [
			1, 2, 3, 4, 5, 6, 7, 8, 9,
		] as const),
		tipovalorpreco: asLiteralOrNull(registro?.tipovalorpreco, [
			0, 1, 2, 3,
		] as const),
		integracao: asLiteralOrNull(registro?.integracao, [0, 1, 2] as const),
		idplanocontas: registro?.idplanocontas ?? null,
		idtipodocumentofinanceiro: registro?.idtipodocumentofinanceiro ?? null,
		idnaturezaoperacaoinversa: registro?.idnaturezaoperacaoinversa ?? null,
		idnaturezanaocontribuinte: registro?.idnaturezanaocontribuinte ?? null,
		idnaturezadevolucao: registro?.idnaturezadevolucao ?? null,
		...valoresExtrasNaturezaForm(registro),
	} as CfopFormData;
}

function valoresExtrasNaturezaForm(
	registro?: CfopApiRegistro | null,
): Record<string, boolean | string> {
	const extras: Record<string, boolean | string> = {};
	for (const campo of CAMPOS_EXTRAS_NATUREZA_CFOP) {
		const valor = registro?.[campo.name];
		if (campo.kind === "flag") {
			extras[campo.name] = flagParaBoolean(
				typeof valor === "number" || typeof valor === "string" ? valor : null,
			);
			continue;
		}
		if (campo.kind === "cst") {
			extras[campo.name] = formatarCstProduto(
				typeof valor === "number" || typeof valor === "string" ? valor : null,
				tamanhoCstPadraoNatureza(campo.name),
			);
			continue;
		}
		extras[campo.name] = valor == null || valor === "" ? "" : String(valor);
	}
	return extras;
}

function idOuNull(valor: string | null | undefined): string | null {
	if (!valor) return null;
	return valor;
}

export function mapearNaturezaFormParaApi(data: CfopFormData) {
	const consignacao = mapearTipoConsignacaoParaCampos(data.tipoConsignacao);

	return {
		codigo: data.codigo,
		descricao: data.descricao,
		tipoproduto: data.tipoproduto ?? null,
		inativa: booleanParaFlag(!data.ativo),
		consideravenda: booleanParaFlag(data.consideravenda),
		considerarservico: booleanParaFlag(data.considerarservico),
		digitarimpostositemnotasaida: booleanParaFlag(
			data.digitarimpostositemnotasaida,
		),
		calcularimpostoaproximado: booleanParaFlag(data.calcularimpostoaproximado),
		possuiincentivosfiscais: booleanParaFlag(data.possuiincentivosfiscais),
		consideracustomedio: booleanParaFlag(data.consideracustomedio),
		informartotaismanualmente: booleanParaFlag(data.informartotaismanualmente),
		permitenotasemvalor: booleanParaFlag(data.permitenotasemvalor),
		consumidorfinal: booleanParaFlag(data.consumidorfinal),
		permitirbaixarlotevencido: booleanParaFlag(data.permitirbaixarlotevencido),
		naobaixarestoque: booleanParaFlag(data.naobaixarestoque),
		digitartotalitemmanualmente: booleanParaFlag(
			data.digitartotalitemmanualmente,
		),
		considerainscricaoestadualsub: booleanParaFlag(
			data.considerainscricaoestadualsub,
		),
		exigirdocumentoreferenciado: booleanParaFlag(
			data.exigirdocumentoreferenciado,
		),
		registrarproducaovenda: booleanParaFlag(data.registrarproducaovenda),
		considerarproduto: booleanParaFlag(data.considerarproduto),
		naoconsiderapiscofinsproduto: booleanParaFlag(
			data.naoconsiderapiscofinsproduto,
		),
		naoconsiderarvlnotafiscalitem: serializarNaoConsiderarValorItem(
			data.naoconsiderarvlnotafiscalitem,
		),
		utilizartodasoperacoes: booleanParaFlag(data.utilizartodasoperacoes),
		interestadualdestmesmauf: booleanParaFlag(data.interestadualdestmesmauf),
		consignacao: consignacao.consignacao,
		consignacaoentrada: consignacao.consignacaoentrada,
		presencaconsumidor: data.presencaconsumidor ?? null,
		finalidadeemissaonfe: data.finalidadeemissaonfe ?? null,
		tipovalorpreco: data.tipovalorpreco ?? null,
		integracao: data.integracao ?? null,
		idplanocontas: idOuNull(data.idplanocontas),
		idtipodocumentofinanceiro: idOuNull(data.idtipodocumentofinanceiro),
		idnaturezaoperacaoinversa: idOuNull(data.idnaturezaoperacaoinversa),
		idnaturezanaocontribuinte: idOuNull(data.idnaturezanaocontribuinte),
		idnaturezadevolucao: idOuNull(data.idnaturezadevolucao),
		...mapearExtrasNaturezaFormParaApi(data),
	};
}

function mapearExtrasNaturezaFormParaApi(
	data: CfopFormData,
): Record<string, string | number | null> {
	const extras: Record<string, string | number | null> = {};
	for (const campo of CAMPOS_EXTRAS_NATUREZA_CFOP) {
		const valor = data[campo.name as keyof CfopFormData];
		if (campo.kind === "flag") {
			extras[campo.name] = valor === true ? 1 : 0;
			continue;
		}
		if (campo.kind === "integer") {
			if (valor == null || valor === "") {
				extras[campo.name] = null;
				continue;
			}
			const numero = Number(valor);
			extras[campo.name] = Number.isInteger(numero) ? numero : null;
			continue;
		}
		if (typeof valor === "string") {
			const texto = valor.trim();
			extras[campo.name] = texto ? texto : null;
			continue;
		}
		extras[campo.name] = valor == null ? null : String(valor);
	}
	return extras;
}
