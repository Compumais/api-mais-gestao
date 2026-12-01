import type {
	NivelConfiancaFiscal,
	RelatorioAuditoriaFiscal,
	ValidacaoFiscalItem,
} from "@/model/regra-fiscal-model.js";
import { classificacaoFinalFiscal } from "@/service/fiscal/classificar-inconsistencia-fiscal.js";
import { classificarOperacaoFiscal } from "@/service/fiscal/classificar-operacao-fiscal.js";
import { cfopIndicaSt } from "@/service/fiscal/indicadores-st-nfe.js";
import {
	type RegraFiscalResolvida,
	resolverRegrasFiscais,
} from "@/service/fiscal/resolver-regras-fiscais.js";
import {
	type ItemCoerenciaFiscalNfe,
	validarCoerenciaFiscalNfe,
} from "@/service/fiscal/validar-coerencia-fiscal-nfe.js";
import { validarTotaisNfe } from "@/service/fiscal/validar-totais-nfe.js";
import { ehRetiradaPresencialSemFrete } from "@/util/resolver-ide-emissao-nfe.js";

export type AvaliarEmissaoFiscalParams = {
	operacaoId: string;
	dataOperacao: string;
	crt: number;
	modelo?: "55" | "65";
	ufEmitente?: string | null;
	ufDestinatario?: string | null;
	/** UF de entrega explícita (feira/endereço informado). */
	ufLocalEntrega?: string | null;
	idDest?: number | null;
	/** Presença do comprador (indPres). Presencial no estabelecimento = 1. */
	indPres?: number | null;
	/** 9 = sem ocorrência de transporte. */
	modFrete?: number | null;
	finNFe?: number | null;
	consumidorFinal?: boolean;
	contribuinteIcms?: boolean;
	indIEDest?: number | null;
	itens: ItemCoerenciaFiscalNfe[];
	/** Códigos CFOP (só dígitos) com interestadualdestmesmauf=1 */
	cfopsInterestadualMesmaUf?: ReadonlySet<string>;
	totais?: {
		frete?: number;
		seguro?: number;
		desconto?: number;
		outrasDespesas?: number;
	};
	totaisInformados?: {
		vProd?: number;
		vNF?: number;
		vDesc?: number;
		vFrete?: number;
		vSeg?: number;
		vOutro?: number;
	};
	regras: RegraFiscalResolvida[];
};

function nivelDeFlag(
	exige: boolean,
	confirmada: boolean,
): NivelConfiancaFiscal | "NAO_APLICAVEL" {
	if (!exige) return "NAO_APLICAVEL";
	return confirmada ? "CONFIRMADA" : "INDETERMINADA";
}

export function avaliarEmissaoFiscal(
	params: AvaliarEmissaoFiscalParams,
): RelatorioAuditoriaFiscal {
	const operacao = classificarOperacaoFiscal({
		ufEmitente: params.ufEmitente,
		ufDestinatario: params.ufDestinatario,
		idDest: params.idDest,
		finNFe: params.finNFe,
		consumidorFinal: params.consumidorFinal,
		contribuinteIcms: params.contribuinteIcms,
		indIEDest: params.indIEDest,
		itens: params.itens,
	});

	const validacoes: ValidacaoFiscalItem[] = [
		...validarTotaisNfe({
			crt: params.crt,
			itens: params.itens,
			totais: params.totais,
			totaisInformados: params.totaisInformados,
		}),
		...validarCoerenciaFiscalNfe({
			crt: params.crt,
			idDest: operacao.idDest,
			itens: params.itens,
			cfopsInterestadualMesmaUf: params.cfopsInterestadualMesmaUf,
			modelo: params.modelo,
			indIEDest: params.indIEDest ?? undefined,
		}),
	];

	const ufEmitente = params.ufEmitente?.trim().toUpperCase() ?? "";
	const ufDestinatario = params.ufDestinatario?.trim().toUpperCase() ?? "";
	const valorFrete = params.totais?.frete ?? params.totaisInformados?.vFrete ?? 0;
	const retiradaPresencialSemFrete = ehRetiradaPresencialSemFrete({
		indPres: params.indPres,
		modFrete: params.modFrete,
		valorFrete,
		ufEmitente: params.ufEmitente,
		ufLocalEntrega: params.ufLocalEntrega,
	});
	// idDest=1 com contribuinte de outra UF só é aceito na retirada presencial
	// sem frete (indPres=1 e modFrete=9). Com frete, a SEFAZ rejeita 521.
	if (
		operacao.idDest === 1 &&
		operacao.contribuinteIcms &&
		!retiradaPresencialSemFrete &&
		ufEmitente.length === 2 &&
		ufDestinatario.length === 2 &&
		ufEmitente !== ufDestinatario
	) {
		validacoes.push({
			status: "INCONSISTENCIA",
			code: "IDDEST_521",
			field: "idDest",
			expected: "2",
			actual: "1",
			message:
				"Operação interna (idDest=1) inválida com destinatário contribuinte do ICMS de outra UF (rejeição SEFAZ 521). A exceção só vale com indPres=1 e modFrete=9 (sem frete, retirada no local) e CFOP 5xxx. Com frete ou venda não presencial, use idDest=2 e CFOP 6xxx (ex.: 6102).",
			tipoInconsistencia: "ERRO_DE_PARAMETRIZACAO_FISCAL",
		});
	}

	const regrasEstruturais = resolverRegrasFiscais({
		regras: params.regras,
		contexto: {
			dataOperacao: params.dataOperacao,
			ufEmitente: params.ufEmitente ?? undefined,
			ufDestinatario: params.ufDestinatario ?? undefined,
			crt: params.crt,
			idDest: operacao.idDest,
			consumidorFinal: operacao.consumidorFinal,
			contribuinteIcms: operacao.contribuinteIcms,
		},
	}).filter((regra) => regra.condicoes.escopo === "estrutural");

	const regrasPorItem = params.itens.map((item) =>
		resolverRegrasFiscais({
			regras: params.regras,
			contexto: {
				dataOperacao: params.dataOperacao,
				ufEmitente: params.ufEmitente ?? undefined,
				ufDestinatario: params.ufDestinatario ?? undefined,
				ncm: item.ncm,
				cest: item.cest,
				crt: params.crt,
				idDest: operacao.idDest,
				cfop: item.cfop,
				csosn: item.csosn,
				cst: item.cst,
				consumidorFinal: operacao.consumidorFinal,
				contribuinteIcms: operacao.contribuinteIcms,
			},
		}),
	);

	const exigeSt = params.itens.some((item) => cfopIndicaSt(item.cfop));
	const exigeDifal = operacao.possibilidadeDifal;

	let stConfirmada = !exigeSt;
	let difalConfirmado = !exigeDifal;
	let fcpConfirmado = !(exigeSt || exigeDifal);

	if (exigeSt) {
		stConfirmada = params.itens.every((item, indice) => {
			if (!cfopIndicaSt(item.cfop)) return true;
			return regrasPorItem[indice]?.some(
				(regra) => regra.resultado.st_aplicavel != null,
			);
		});
		if (!stConfirmada) {
			validacoes.push({
				status: "REGRA_NAO_CONFIRMADA",
				code: "ST_NAO_CONFIRMADA",
				message:
					"CFOP indica substituição tributária e não há regra validada vigente com fonte oficial para ST nesta operação.",
				tipoInconsistencia: "REGRA_FISCAL_INDETERMINADA",
			});
		}
	}

	if (exigeDifal) {
		difalConfirmado =
			regrasPorItem.some((regras) =>
				regras.some((regra) => regra.resultado.difal_aplicavel != null),
			) ||
			regrasEstruturais.some(
				(regra) => regra.resultado.difal_aplicavel != null,
			);
		if (!difalConfirmado) {
			validacoes.push({
				status: "REGRA_NAO_CONFIRMADA",
				code: "DIFAL_NAO_CONFIRMADO",
				message:
					"Operação interestadual a consumidor final não contribuinte: DIFAL não confirmado por regra validada vigente.",
				tipoInconsistencia: "REGRA_FISCAL_INDETERMINADA",
			});
		}
	}

	if (exigeSt || exigeDifal) {
		fcpConfirmado =
			regrasPorItem.some((regras) =>
				regras.some((regra) => regra.resultado.fcp_aplicavel != null),
			) ||
			regrasEstruturais.some((regra) => regra.resultado.fcp_aplicavel != null);
		if (!fcpConfirmado) {
			validacoes.push({
				status: "REGRA_NAO_CONFIRMADA",
				code: "FCP_NAO_CONFIRMADO",
				message:
					"FCP não confirmado por regra validada vigente para a UF da operação.",
				tipoInconsistencia: "REGRA_FISCAL_INDETERMINADA",
			});
		}
	}

	const classificacao = classificacaoFinalFiscal({
		validacoes,
		stConfirmada,
		difalConfirmado,
		exigeSt,
		exigeDifal,
	});

	const permitir =
		classificacao === "VALIDADO" || classificacao === "VALIDADO_COM_ALERTAS";

	const regrasUnicas = new Map<string, RegraFiscalResolvida>();
	for (const regra of [...regrasEstruturais, ...regrasPorItem.flat()]) {
		if (!regrasUnicas.has(regra.ruleId)) {
			regrasUnicas.set(regra.ruleId, regra);
		}
	}

	const regrasAplicadas = [...regrasUnicas.keys()];

	const fontes = [...regrasUnicas.values()].flatMap((regra) =>
		(regra.fontes ?? []).map((fonte) => ({
			orgao: fonte.orgao,
			documento: [fonte.tipo, fonte.numero].filter(Boolean).join(" "),
			url: fonte.url,
			vigencia: fonte.vigencia_inicio,
		})),
	);

	const item0 = params.itens[0];
	const nivelSt = nivelDeFlag(exigeSt, stConfirmada);
	const nivelDifal = nivelDeFlag(exigeDifal, difalConfirmado);
	const nivelFcp = nivelDeFlag(exigeSt || exigeDifal, fcpConfirmado);

	const niveis = [nivelSt, nivelDifal, nivelFcp].filter(
		(nivel) => nivel !== "NAO_APLICAVEL",
	) as NivelConfiancaFiscal[];
	const nivelConfianca: NivelConfiancaFiscal = niveis.includes("INDETERMINADA")
		? "INDETERMINADA"
		: niveis.includes("CONFLITANTE")
			? "CONFLITANTE"
			: niveis.includes("PROVAVEL")
				? "PROVAVEL"
				: validacoes.some((item) => item.status === "INCONSISTENCIA")
					? "INDETERMINADA"
					: "CONFIRMADA";

	return {
		operacao_id: params.operacaoId,
		classificacao_final: classificacao,
		permitir_transmissao: permitir,
		operacao: {
			interna_interestadual: operacao.internaInterestadual,
			tipo: operacao.tipo,
			consumidor_final: operacao.consumidorFinal,
			contribuinte_icms: operacao.contribuinteIcms,
			possibilidade_st: operacao.possibilidadeSt,
			possibilidade_difal: operacao.possibilidadeDifal,
			possibilidade_fcp: operacao.possibilidadeFcp,
		},
		decisao: {
			cfop: item0?.cfop ?? null,
			csosn: item0?.csosn ?? null,
			cst: item0?.cst ?? null,
			st: nivelSt,
			difal: nivelDifal,
			fcp: nivelFcp,
		},
		nivel_confianca: nivelConfianca,
		fontes,
		regras_aplicadas: [...new Set(regrasAplicadas)],
		validacoes,
		inconsistencias: validacoes
			.filter((item) => item.tipoInconsistencia)
			.map((item) => ({
				tipo: item.tipoInconsistencia!,
				code: item.code,
			})),
	};
}

export function mensagemBloqueioFiscal(
	relatorio: RelatorioAuditoriaFiscal,
): string {
	const atencoes = relatorio.validacoes
		.filter((item) => item.status !== "VALIDO")
		.map((item) => item.message);
	const cabeca =
		relatorio.classificacao_final === "REGRA_FISCAL_NAO_CONFIRMADA"
			? "Regra fiscal não confirmada"
			: relatorio.classificacao_final.replaceAll("_", " ");
	return [cabeca, ...atencoes].filter(Boolean).join(". ");
}
