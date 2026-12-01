import { randomInt } from "node:crypto";
import { agoraBrasiliaIsoOffset } from "@/util/data-hora-brasilia.js";
import {
	type ChaveNfeDecodificada,
	calcularDigitoVerificadorChaveNfe,
	decodificarChaveNfe,
} from "@/util/decodificar-chave-nfe.js";

export type IdentidadeEmissaoNfe = {
	cNF: string;
	tpEmis: number;
	dhEmi: string;
	anoMes: string;
	chavePrevista: string;
};

export type ConciliacaoPersistidaNfe = {
	cNF?: string;
	tpEmis?: number;
	dhEmi?: string;
	chavePrevista?: string;
	recuperada?: boolean;
	tentativas?: number;
	chaveSefaz?: string;
	conflito?: Record<string, unknown>;
};

export type ClasseResultadoEmissaoNfe55 =
	| "autorizada"
	| "denegada"
	| "duplicidade"
	| "desconhecida"
	| "rejeitada";

const SEQUENCIAS_CNF_PROIBIDAS = new Set([
	"00000000",
	"01234567",
	"12345678",
	"23456789",
	"34567890",
	"98765432",
	"87654321",
	"76543210",
	"09876543",
]);

const CSTAT_ATUALIZA_DHEMI = new Set(["228", "703", "704"]);
const CSTAT_DUPLICIDADE = new Set(["204", "539"]);
const CSTAT_DENEGADA = new Set(["110", "205", "301", "302", "303"]);
const CSTAT_PROCESSANDO = new Set(["103", "104", "105", "108", "109"]);

function normalizarCStatCodigo(cStat?: string | number | null): string {
	const bruto = String(cStat ?? "").trim();
	if (!bruto) return "";
	const semZeros = bruto.replace(/^0+/, "");
	return semZeros || "0";
}

function codigoNumericoEhValidoParaGeracao(
	codigo: string,
	numeroNf?: number | string,
): boolean {
	if (!/^\d{8}$/.test(codigo)) return false;
	if (SEQUENCIAS_CNF_PROIBIDAS.has(codigo)) return false;
	if (/^(\d)\1{7}$/.test(codigo)) return false;
	if (numeroNf !== undefined && numeroNf !== null && String(numeroNf).trim() !== "") {
		const nnf8 = String(numeroNf).replace(/\D/g, "").padStart(8, "0").slice(-8);
		if (codigo === nnf8) return false;
	}
	return true;
}

export function gerarCodigoNumericoNfe(numeroNf?: number | string): string {
	let codigo = "";
	do {
		codigo = String(randomInt(1, 100_000_000)).padStart(8, "0");
	} while (!codigoNumericoEhValidoParaGeracao(codigo, numeroNf));
	return codigo;
}

export function anoMesChaveDeDhEmiNfe(dhEmi: string): string {
	const match = dhEmi.trim().match(/^(\d{4})-(\d{2})/);
	if (!match?.[1] || !match[2]) return "";
	return `${match[1].slice(2)}${match[2]}`;
}

export function montarChaveAcessoNfe(params: {
	cUF: number | string;
	anoMes: string;
	cnpj: string;
	modelo?: string;
	serie: number | string;
	numero: number | string;
	tpEmis?: number | string;
	cNF: string;
}): string | null {
	const cUF = String(params.cUF).replace(/\D/g, "").padStart(2, "0");
	const anoMes = params.anoMes.replace(/\D/g, "");
	const cnpj = params.cnpj.replace(/\D/g, "");
	const modelo = (params.modelo ?? "55").replace(/\D/g, "").padStart(2, "0");
	const serie = String(params.serie).replace(/\D/g, "").padStart(3, "0");
	const numero = String(params.numero).replace(/\D/g, "").padStart(9, "0");
	const tpEmis = String(params.tpEmis ?? 1).replace(/\D/g, "");
	const cNF = params.cNF.replace(/\D/g, "");

	if (
		cUF.length !== 2 ||
		anoMes.length !== 4 ||
		cnpj.length !== 14 ||
		modelo.length !== 2 ||
		serie.length !== 3 ||
		numero.length !== 9 ||
		tpEmis.length !== 1 ||
		cNF.length !== 8 ||
		cNF === "00000000"
	) {
		return null;
	}

	const corpo = `${cUF}${anoMes}${cnpj}${modelo}${serie}${numero}${tpEmis}${cNF}`;
	const dv = calcularDigitoVerificadorChaveNfe(corpo);
	return `${corpo}${dv}`;
}

export function cStatExigeAtualizacaoDhEmi(
	cStat?: string | number | null,
): boolean {
	return CSTAT_ATUALIZA_DHEMI.has(normalizarCStatCodigo(cStat));
}

function lerObjetoSeguro(valor: unknown): Record<string, unknown> {
	if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
		return {};
	}
	return { ...(valor as Record<string, unknown>) };
}

export function lerConciliacaoNfePersistida(
	dadosimportacao: unknown,
): ConciliacaoPersistidaNfe {
	const registro = lerObjetoSeguro(dadosimportacao);
	const conciliacao = registro.conciliacao;
	if (
		!conciliacao ||
		typeof conciliacao !== "object" ||
		Array.isArray(conciliacao)
	) {
		return {};
	}
	return conciliacao as ConciliacaoPersistidaNfe;
}

export function mesclarConciliacaoNfe(
	dadosimportacao: unknown,
	conciliacao: ConciliacaoPersistidaNfe,
): Record<string, unknown> {
	const registro = lerObjetoSeguro(dadosimportacao);
	const atual = lerConciliacaoNfePersistida(dadosimportacao);
	return {
		...registro,
		conciliacao: {
			...atual,
			...conciliacao,
		},
	};
}

function normalizarDhEmiBrasilia(valor?: string | null): string | null {
	const bruto = valor?.trim();
	if (!bruto) return null;
	if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(bruto)) {
		return bruto;
	}
	const semMs = bruto.replace(/\.\d+/, "");
	const matchNaive = semMs.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})$/);
	if (matchNaive?.[1] && matchNaive[2]) {
		return `${matchNaive[1]}T${matchNaive[2]}-03:00`;
	}
	const ms = Date.parse(bruto);
	if (!Number.isFinite(ms)) return null;
	return agoraBrasiliaIsoOffset(new Date(ms));
}

function extrairCnfValido(valor?: string | null): string | null {
	const digitos = valor?.replace(/\D/g, "") ?? "";
	if (digitos.length !== 8 || digitos === "00000000") return null;
	return digitos;
}

export function resolverIdentidadeEmissaoNfe(params: {
	dhEmiAgora?: string;
	dhEmiFallback?: string | null;
	cUF: number | string;
	cnpj: string;
	serie: number | string;
	numero: number | string;
	chaveAtual?: string | null;
	conciliacao?: ConciliacaoPersistidaNfe | null;
	cStatAnterior?: string | number | null;
	tpEmisPadrao?: number;
	forcarAtualizarDhEmi?: boolean;
}): IdentidadeEmissaoNfe {
	const chave = params.chaveAtual?.replace(/\D/g, "") ?? "";
	const daChave = chave.length === 44;

	const cNF =
		(daChave ? extrairCnfValido(chave.slice(35, 43)) : null) ??
		extrairCnfValido(params.conciliacao?.cNF) ??
		gerarCodigoNumericoNfe(params.numero);

	const tpEmisBruto = daChave
		? Number(chave.slice(34, 35))
		: (params.conciliacao?.tpEmis ?? params.tpEmisPadrao ?? 1);
	const tpEmis =
		Number.isFinite(tpEmisBruto) && tpEmisBruto >= 1 && tpEmisBruto <= 9
			? tpEmisBruto
			: 1;

	const atualizarDhEmi = Boolean(
		params.forcarAtualizarDhEmi ||
			cStatExigeAtualizacaoDhEmi(params.cStatAnterior),
	);

	const dhEmiConciliacao = params.conciliacao?.dhEmi?.trim() || null;
	const dhEmiFallbackNormalizado =
		!dhEmiConciliacao && daChave
			? normalizarDhEmiBrasilia(params.dhEmiFallback)
			: null;
	const anoMesChave = daChave ? chave.slice(2, 6) : "";
	const fallbackCompativelComChave =
		dhEmiFallbackNormalizado &&
		(!anoMesChave ||
			anoMesChaveDeDhEmiNfe(dhEmiFallbackNormalizado) === anoMesChave)
			? dhEmiFallbackNormalizado
			: null;

	const dhEmi =
		(!atualizarDhEmi
			? (dhEmiConciliacao ?? fallbackCompativelComChave)
			: null) ??
		(params.dhEmiAgora?.trim() || agoraBrasiliaIsoOffset());

	const anoMes = anoMesChaveDeDhEmiNfe(dhEmi);
	const chavePrevista = montarChaveAcessoNfe({
		cUF: params.cUF,
		anoMes,
		cnpj: params.cnpj,
		modelo: "55",
		serie: params.serie,
		numero: params.numero,
		tpEmis,
		cNF,
	});

	if (!chavePrevista) {
		throw new Error(
			"Não foi possível montar a chave prevista da NF-e 55 com os parâmetros informados.",
		);
	}

	return {
		cNF,
		tpEmis,
		dhEmi,
		anoMes,
		chavePrevista,
	};
}

export function extrairChaveDuplicidadeNfe(
	texto?: string | null,
): string | null {
	if (!texto) return null;
	const rotulada = texto.match(/chNFe[:\s]*(\d{44})/i);
	if (rotulada?.[1]) return rotulada[1];
	const colchetes = texto.match(/\[(\d{44})\]/);
	if (colchetes?.[1]) return colchetes[1];
	const solta = texto.match(/(?<!\d)(\d{44})(?!\d)/);
	return solta?.[1] ?? null;
}

export function validarEstruturaChaveDuplicidadeNfe(params: {
	chave: string;
	cUfEsperado: number | string;
	cnpjEmitenteEsperado: string;
	serieEsperada: number | string;
	numeroEsperado: number | string;
	modeloEsperado?: string;
}):
	| { ok: true; decodificada: ChaveNfeDecodificada }
	| { ok: false; motivo: string } {
	const chave = params.chave.replace(/\D/g, "");
	const decodificada = decodificarChaveNfe(chave);

	if (!decodificada) {
		return {
			ok: false,
			motivo: "Chave de acesso deve conter 44 dígitos numéricos.",
		};
	}

	if (!decodificada.digitoVerificadorValido) {
		return {
			ok: false,
			motivo:
				"Dígito verificador da chave informada na duplicidade é inválido.",
		};
	}

	const modeloEsperado = (params.modeloEsperado ?? "55")
		.replace(/\D/g, "")
		.padStart(2, "0");
	if (decodificada.modelo !== modeloEsperado) {
		return {
			ok: false,
			motivo: `Modelo da chave (${decodificada.modelo}) diverge do esperado (${modeloEsperado}).`,
		};
	}

	const cUfEsperado = String(params.cUfEsperado)
		.replace(/\D/g, "")
		.padStart(2, "0");
	if (decodificada.codigoUf !== cUfEsperado) {
		return {
			ok: false,
			motivo: `UF da chave (${decodificada.codigoUf}) diverge da UF do emitente (${cUfEsperado}).`,
		};
	}

	const cnpjEsperado = params.cnpjEmitenteEsperado.replace(/\D/g, "");
	if (decodificada.cnpjEmitente !== cnpjEsperado) {
		return {
			ok: false,
			motivo: "CNPJ da chave informada diverge do CNPJ da empresa emitente.",
		};
	}

	const serieEsperadaNum = Number(String(params.serieEsperada).replace(/\D/g, ""));
	if (Number(decodificada.serie) !== serieEsperadaNum) {
		return {
			ok: false,
			motivo: `Série da chave (${Number(decodificada.serie)}) diverge da nota (${serieEsperadaNum}).`,
		};
	}

	const numeroEsperadoNum = Number(
		String(params.numeroEsperado).replace(/\D/g, ""),
	);
	if (Number(decodificada.numero) !== numeroEsperadoNum) {
		return {
			ok: false,
			motivo: `Número da chave (${Number(decodificada.numero)}) diverge da nota (${numeroEsperadoNum}).`,
		};
	}

	return { ok: true, decodificada };
}

function textoIndicaFalhaComunicacao(texto: string): boolean {
	return /tempo esgotado|timeout|abort|econnreset|econnrefused|enotfound|fetch failed|network|socket hang up|resposta vazia|resposta inválida|eai_again|não foi possível conectar/i.test(
		texto,
	);
}

export function classificarResultadoEmissaoNfe55(entrada: {
	cStat?: string | number | null;
	protocolo?: string | null;
	erro?: string | null;
	xMotivo?: string | null;
	sucesso?: boolean;
}): ClasseResultadoEmissaoNfe55 {
	const cStat = normalizarCStatCodigo(entrada.cStat);

	if (
		cStat === "100" ||
		cStat === "150" ||
		(Boolean(entrada.protocolo?.trim()) && cStat === "")
	) {
		return "autorizada";
	}

	if (CSTAT_DENEGADA.has(cStat)) {
		return "denegada";
	}

	if (CSTAT_DUPLICIDADE.has(cStat)) {
		return "duplicidade";
	}

	if (cStat && CSTAT_PROCESSANDO.has(cStat)) {
		return "desconhecida";
	}

	if (!cStat) {
		const texto = `${entrada.erro ?? ""} ${entrada.xMotivo ?? ""}`.trim();
		if (texto === "" || textoIndicaFalhaComunicacao(texto)) {
			return "desconhecida";
		}
		return "rejeitada";
	}

	return "rejeitada";
}
