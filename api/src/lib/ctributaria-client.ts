import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import type {
	CtributariaAmbiente,
	CtributariaConfiguracao,
	CtributariaFormatoAuthHeader,
} from "@/model/ctributaria-model.js";
import {
	criptografarTexto,
	descriptografarTexto,
} from "@/util/criptografia-certificado.js";

export const URL_PADRAO_CTRIBUTARIA_HOMOLOGACAO =
	"https://cliente.consultatributaria.com.br/v2";
export const URL_PADRAO_CTRIBUTARIA_PRODUCAO =
	"https://cliente.consultatributaria.com.br/v1";
export const PREFIXO_PADRAO_CLASSIFICACAO_CTRIBUTARIA =
	"/integration/tributacao";

const PREFIXO_FALLBACK_CLASSIFICACAO_CTRIBUTARIA = "/integracao/tributacao";
const TIMEOUT_PADRAO_MS = 30_000;
const VALIDADE_TOKEN_PADRAO_MS = 24 * 60 * 60 * 1000; // 24h
const MARGEM_SEGURANCA_TOKEN_MS = 30 * 60 * 1000; // 30min (reuso efetivo por 23h30m)

type EntradaCacheTokenMemoria = {
	token: string;
	expiraEmMs: number;
};

const cacheTokenMemoria = new Map<string, EntradaCacheTokenMemoria>();

export type CodigoErroCtributaria =
	| "CONFIGURACAO"
	| "TIMEOUT"
	| "REDE"
	| "AUTENTICACAO"
	| "VALIDACAO"
	| "API_ERROR"
	| "FORMATO_RESPOSTA";

export class CtributariaApiError extends Error {
	readonly status: number;
	readonly codigo: CodigoErroCtributaria;
	readonly endpoint: string;
	readonly detalhes?: Record<string, unknown> | undefined;

	constructor(params: {
		mensagem: string;
		status: number;
		codigo: CodigoErroCtributaria;
		endpoint: string;
		detalhes?: Record<string, unknown> | undefined;
	}) {
		super(params.mensagem);
		this.name = "CtributariaApiError";
		this.status = params.status;
		this.codigo = params.codigo;
		this.endpoint = params.endpoint;
		this.detalhes = params.detalhes;
	}
}

export type CtributariaTokenCachePersistencia = {
	token?: string | null | undefined;
	tokenJwtCriptografado?: string | null | undefined;
	expiraEm?: string | Date | number | null | undefined;
};

export type CtributariaCredenciaisClient = {
	idempresa?: string | undefined;
	ambiente: CtributariaAmbiente;
	aud?: string | null | undefined;
	login: string;
	/** Senha em texto claro descriptografada (ou hash SHA1 hex se `secretJaEhSha1 = true`). */
	secret?: string | undefined;
	/** Alternativa: senha criptografada via `criptografia-certificado.ts`. */
	secretCriptografado?: string | undefined;
	/** Quando `true` e `secret` já for hex de 40 caracteres, não reaplica SHA1. Padrão: `false`. */
	secretJaEhSha1?: boolean | undefined;
	/** Chave opcional para assinatura HS256 do JWT de `/login`. */
	jwtSecret?: string | null | undefined;
	/** Alternativa: chave HS256 criptografada via `criptografia-certificado.ts`. */
	jwtSecretCriptografado?: string | null | undefined;
	formatoAuthHeader?: CtributariaFormatoAuthHeader | undefined;
	timeoutMs?: number | undefined;
	baseUrlOverride?: string | undefined;
	tokenPersistido?: CtributariaTokenCachePersistencia | undefined;
	obterTokenPersistido?:
		| (() => Promise<CtributariaTokenCachePersistencia | null | undefined>)
		| undefined;
	salvarTokenPersistido?:
		| ((dados: {
				token: string;
				tokenJwtCriptografado: string | null;
				expiraEm: string;
		  }) => Promise<void>)
		| undefined;
};

const envelopeGenericoSchema = z
	.object({
		error: z.union([z.boolean(), z.string()]).optional(),
		erro: z.union([z.boolean(), z.string()]).optional(),
		success: z.boolean().optional(),
		message: z.string().optional(),
		mensagem: z.string().optional(),
		msg: z.string().optional(),
	})
	.passthrough();

const loginRespostaSchema = z
	.object({
		token: z.string().optional(),
		Token: z.string().optional(),
		access_token: z.string().optional(),
		jwt: z.string().optional(),
		expires_in: z.union([z.number(), z.string()]).optional(),
		expiraEm: z.string().optional(),
		data: z
			.object({
				token: z.string().optional(),
				Token: z.string().optional(),
				access_token: z.string().optional(),
				jwt: z.string().optional(),
				expires_in: z.union([z.number(), z.string()]).optional(),
			})
			.passthrough()
			.optional(),
	})
	.passthrough();

const itemInvalidoSchema = z
	.object({
		codProd: z.union([z.string(), z.number()]).optional(),
		codprod: z.union([z.string(), z.number()]).optional(),
		codigo: z.union([z.string(), z.number()]).optional(),
		ean: z.union([z.string(), z.number()]).optional(),
		campo: z.string().optional(),
		erro: z.union([z.string(), z.array(z.string())]).optional(),
		erros: z.array(z.unknown()).optional(),
		motivo: z.string().optional(),
		message: z.string().optional(),
		mensagem: z.string().optional(),
	})
	.passthrough();

const loteResumoSchema = z
	.object({
		lote: z.union([z.string(), z.number()]).optional(),
		numeroLote: z.union([z.string(), z.number()]).optional(),
		idLote: z.union([z.string(), z.number()]).optional(),
		tamanho: z.union([z.number(), z.string()]).optional(),
		tamanhoTotal: z.union([z.number(), z.string()]).optional(),
		totalItens: z.union([z.number(), z.string()]).optional(),
		posicao: z.union([z.number(), z.string()]).optional(),
	})
	.passthrough();

const itemGenericoPassthroughSchema = z.object({}).passthrough();

export type CtributariaItemInvalido = z.infer<typeof itemInvalidoSchema>;

export type CtributariaLoginResultado = {
	token: string;
	expiraEm: string;
	bruto: unknown;
};

export type CtributariaEnviarItensResultado = {
	ok: boolean;
	status: number;
	mensagem: string | null;
	lote: string | null;
	invalidos: CtributariaItemInvalido[];
	bruto: unknown;
};

export type CtributariaLoteDisponivelResumo = {
	lote: string;
	tamanhoTotal: number | null;
	posicao: number | null;
	metadados: Record<string, unknown>;
};

export type CtributariaConsultarLotesResultado = {
	disponivel: boolean;
	lotes: CtributariaLoteDisponivelResumo[];
	mensagem: string | null;
	bruto: unknown;
};

export type CtributariaBuscarSubloteResultado =
	| {
			status: "OK";
			disponivel: true;
			lote: string;
			posicao: number;
			tamanhoTotal: number;
			itens: Record<string, unknown>[];
			mensagem: string | null;
			bruto: unknown;
	  }
	| {
			status: "SEM_LOTE" | "LOTE_VAZIO";
			disponivel: false;
			lote: string | null;
			posicao: number | null;
			tamanhoTotal: 0;
			itens: [];
			mensagem: string | null;
			bruto: unknown;
	  };

export type CtributariaConfirmarLoteResultado = {
	confirmado: true;
	mensagem: string | null;
	bruto: unknown;
};

export type CtributariaConsultaUnitariaResultado = {
	encontrado: boolean;
	item: Record<string, unknown> | null;
	mensagem: string | null;
	bruto: unknown;
};

const PADRAO_JWT_TEXTO =
	/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;

const CHAVES_SENSIVEIS = new Set([
	"secret",
	"senha",
	"password",
	"token",
	"access_token",
	"jwt",
	"authorization",
	"jwtsecret",
	"secretcriptografado",
	"tokenjwtcriptografado",
]);

function removerAcentos(texto: string): string {
	return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function sanitizarTextoSensivel(
	texto: string,
	segredosConhecidos: readonly (string | null | undefined)[] = [],
): string {
	let resultado = texto.replace(PADRAO_JWT_TEXTO, "[JWT_REDACTED]");

	for (const segredo of segredosConhecidos) {
		const limpo = segredo?.trim();
		if (!limpo || limpo.length < 4) continue;
		resultado = resultado.split(limpo).join("[REDACTED]");
	}

	return resultado;
}

function sanitizarObjetoDetalhes(
	valor: unknown,
	segredosConhecidos: readonly (string | null | undefined)[] = [],
): Record<string, unknown> | undefined {
	if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
		return undefined;
	}

	const resultado: Record<string, unknown> = {};
	for (const [chave, item] of Object.entries(
		valor as Record<string, unknown>,
	)) {
		if (CHAVES_SENSIVEIS.has(chave.toLowerCase())) {
			resultado[chave] = "[REDACTED]";
			continue;
		}
		if (typeof item === "string") {
			resultado[chave] = sanitizarTextoSensivel(item, segredosConhecidos);
			continue;
		}
		resultado[chave] = item;
	}

	return resultado;
}

export function obterBaseUrlCtributaria(
	ambiente: CtributariaAmbiente,
	baseUrlOverride?: string | undefined,
): string {
	if (baseUrlOverride?.trim()) {
		return baseUrlOverride.trim().replace(/\/+$/, "");
	}

	const url =
		ambiente === "producao"
			? process.env.CTRIBUTARIA_PRODUCAO_URL?.trim() ||
				URL_PADRAO_CTRIBUTARIA_PRODUCAO
			: process.env.CTRIBUTARIA_HOMOLOGACAO_URL?.trim() ||
				URL_PADRAO_CTRIBUTARIA_HOMOLOGACAO;

	return url.replace(/\/+$/, "");
}

function obterPrefixoClassificacao(): {
	prefixo: string;
	usandoPadrao: boolean;
} {
	const envPrefixo = process.env.CTRIBUTARIA_CLASSIFICACAO_PREFIX?.trim();
	const bruto = envPrefixo || PREFIXO_PADRAO_CLASSIFICACAO_CTRIBUTARIA;
	const semBarraFinal = bruto.replace(/\/+$/, "");
	const prefixo = semBarraFinal.startsWith("/")
		? semBarraFinal
		: `/${semBarraFinal}`;

	return {
		prefixo,
		usandoPadrao: !envPrefixo,
	};
}

export function gerarSha1SenhaCtributaria(
	senha: string,
	secretJaEhSha1 = false,
): string {
	if (secretJaEhSha1 && /^[0-9a-fA-F]{40}$/.test(senha.trim())) {
		return senha.trim().toLowerCase();
	}
	return createHash("sha1").update(senha, "utf8").digest("hex").toLowerCase();
}

export function gerarJwtLoginCtributaria(params: {
	aud: string;
	login: string;
	secretSha1: string;
	jwtSecret?: string | null | undefined;
}): string {
	const header = { alg: "HS256", typ: "JWT" };
	const payload = {
		aud: params.aud,
		login: params.login,
		Secret: params.secretSha1,
		tipo: "client",
		call: "auth",
		plataform: "API",
	};

	const chaveAssinatura =
		params.jwtSecret?.trim() ||
		process.env.CTRIBUTARIA_JWT_SECRET?.trim() ||
		params.aud;

	const headerB64 = Buffer.from(JSON.stringify(header), "utf8").toString(
		"base64url",
	);
	const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
		"base64url",
	);
	const assinatura = createHmac("sha256", chaveAssinatura)
		.update(`${headerB64}.${payloadB64}`)
		.digest("base64url");

	return `${headerB64}.${payloadB64}.${assinatura}`;
}

export function formatarHeaderAuthorizationCtributaria(
	token: string,
	formato: CtributariaFormatoAuthHeader = "raw",
): string {
	const limpo = token.trim();
	if (formato === "bearer") {
		return /^Bearer\s+/i.test(limpo) ? limpo : `Bearer ${limpo}`;
	}
	return limpo.replace(/^Bearer\s+/i, "");
}

function chaveCacheMemoria(credenciais: CtributariaCredenciaisClient): string {
	const escopoEmpresa = credenciais.idempresa?.trim() || "global";
	return `${escopoEmpresa}::${credenciais.ambiente}::${credenciais.login.trim().toLowerCase()}`;
}

export function limparCacheTokenCtributaria(idempresa?: string): void {
	if (!idempresa?.trim()) {
		cacheTokenMemoria.clear();
		return;
	}
	const prefixo = `${idempresa.trim()}::`;
	for (const chave of cacheTokenMemoria.keys()) {
		if (chave.startsWith(prefixo)) {
			cacheTokenMemoria.delete(chave);
		}
	}
}

export function criarCredenciaisCtributariaDeConfiguracao(
	config: CtributariaConfiguracao,
	callbacks?: {
		salvarTokenPersistido?: CtributariaCredenciaisClient["salvarTokenPersistido"];
		timeoutMs?: number | undefined;
	},
): CtributariaCredenciaisClient {
	return {
		idempresa: config.idempresa,
		ambiente:
			config.ambiente === "producao" ? "producao" : "homologacao",
		aud: config.aud,
		login: config.login,
		secretCriptografado: config.secretcriptografado,
		secretJaEhSha1: true,
		jwtSecretCriptografado: config.jwtsecretcriptografado,
		formatoAuthHeader:
			config.formatoauthheader === "bearer" ? "bearer" : "raw",
		timeoutMs: callbacks?.timeoutMs,
		tokenPersistido: {
			tokenJwtCriptografado: config.tokenjwtcriptografado,
			expiraEm: config.tokenexpiraem,
		},
		salvarTokenPersistido: callbacks?.salvarTokenPersistido,
	};
}

function resolverSegredoEmTextoClaro(
	credenciais: CtributariaCredenciaisClient,
): {
	aud: string;
	login: string;
	senhaTexto: string;
	sha1Hex: string;
	jwtSecret: string | null;
} {
	const aud =
		credenciais.aud?.trim() || process.env.CTRIBUTARIA_APP_AUD?.trim() || "";
	const login = credenciais.login?.trim() || "";

	if (!aud) {
		throw new CtributariaApiError({
			mensagem:
				"Identificador de aplicação (aud / CTRIBUTARIA_APP_AUD) não configurado para a CTributária",
			status: 400,
			codigo: "CONFIGURACAO",
			endpoint: "/login",
		});
	}

	if (!login) {
		throw new CtributariaApiError({
			mensagem: "Login do cliente CTributária não informado",
			status: 400,
			codigo: "CONFIGURACAO",
			endpoint: "/login",
		});
	}

	let senhaTexto = credenciais.secret ?? "";
	if (!senhaTexto && credenciais.secretCriptografado) {
		senhaTexto = descriptografarTexto(credenciais.secretCriptografado);
	}

	if (!senhaTexto) {
		throw new CtributariaApiError({
			mensagem: "Segredo (Secret) do cliente CTributária não configurado",
			status: 400,
			codigo: "CONFIGURACAO",
			endpoint: "/login",
		});
	}

	let jwtSecret = credenciais.jwtSecret?.trim() || null;
	if (!jwtSecret && credenciais.jwtSecretCriptografado) {
		jwtSecret =
			descriptografarTexto(credenciais.jwtSecretCriptografado).trim() || null;
	}

	const sha1Hex = gerarSha1SenhaCtributaria(
		senhaTexto,
		credenciais.secretJaEhSha1 === true,
	);

	return {
		aud,
		login,
		senhaTexto,
		sha1Hex,
		jwtSecret,
	};
}

function extrairTimestampExpiracao(
	expiraEm: string | Date | number | null | undefined,
): number | null {
	if (expiraEm == null) return null;
	if (typeof expiraEm === "number") {
		return Number.isFinite(expiraEm) ? expiraEm : null;
	}
	if (expiraEm instanceof Date) {
		const ms = expiraEm.getTime();
		return Number.isFinite(ms) ? ms : null;
	}
	const texto = expiraEm.trim();
	if (!texto) return null;
	const ms = Date.parse(texto);
	return Number.isFinite(ms) ? ms : null;
}

function tokenDentroDaJanelaSegura(expiraEmMs: number | null): boolean {
	if (expiraEmMs == null) return false;
	return expiraEmMs - MARGEM_SEGURANCA_TOKEN_MS > Date.now();
}

function resolverTokenDePersistencia(
	persistido: CtributariaTokenCachePersistencia | null | undefined,
): EntradaCacheTokenMemoria | null {
	if (!persistido) return null;

	const expiraEmMs = extrairTimestampExpiracao(persistido.expiraEm);
	if (!tokenDentroDaJanelaSegura(expiraEmMs) || expiraEmMs == null) {
		return null;
	}

	let token = persistido.token?.trim() || "";
	if (!token && persistido.tokenJwtCriptografado) {
		try {
			token = descriptografarTexto(persistido.tokenJwtCriptografado).trim();
		} catch {
			return null;
		}
	}

	if (!token) return null;
	return { token, expiraEmMs };
}

function tentarCriptografarTokenParaPersistencia(token: string): string | null {
	if (!process.env.NFE_CERT_ENCRYPTION_KEY) {
		return null;
	}
	try {
		return criptografarTexto(token);
	} catch {
		return null;
	}
}

async function lerCorpoResposta(resposta: Response): Promise<unknown> {
	const texto = await resposta.text();
	const limpo = texto.trim();
	if (!limpo) return null;

	try {
		return JSON.parse(limpo) as unknown;
	} catch {
		return limpo;
	}
}

function extrairMensagemApi(
	payload: unknown,
	fallback: string,
	segredosConhecidos: readonly (string | null | undefined)[] = [],
): string {
	if (typeof payload === "string" && payload.trim()) {
		return sanitizarTextoSensivel(payload.trim(), segredosConhecidos);
	}

	const parsed = envelopeGenericoSchema.safeParse(payload);
	if (parsed.success) {
		const candidata =
			parsed.data.message?.trim() ||
			parsed.data.mensagem?.trim() ||
			parsed.data.msg?.trim() ||
			(typeof parsed.data.error === "string" ? parsed.data.error.trim() : "") ||
			(typeof parsed.data.erro === "string" ? parsed.data.erro.trim() : "");

		if (candidata) {
			return sanitizarTextoSensivel(candidata, segredosConhecidos);
		}
	}

	return sanitizarTextoSensivel(fallback, segredosConhecidos);
}

function respostaIndicaErroLogico(payload: unknown): boolean {
	const parsed = envelopeGenericoSchema.safeParse(payload);
	if (!parsed.success) return false;

	return (
		parsed.data.error === true ||
		parsed.data.erro === true ||
		parsed.data.success === false
	);
}

function classificarMensagemSemLote(
	mensagemOuPayload: unknown,
): "SEM_LOTE" | "LOTE_VAZIO" | null {
	const textoBruto =
		typeof mensagemOuPayload === "string"
			? mensagemOuPayload
			: extrairMensagemApi(mensagemOuPayload, "");
	if (!textoBruto) return null;

	const normalizado = removerAcentos(textoBruto).toLowerCase();
	if (/lote\s+vazio/.test(normalizado)) {
		return "LOTE_VAZIO";
	}
	if (
		/nao\s+ha\s+lote\s+disponivel/.test(normalizado) ||
		/nenhum\s+lote\s+disponivel/.test(normalizado) ||
		/sem\s+lote\s+disponivel/.test(normalizado)
	) {
		return "SEM_LOTE";
	}

	return null;
}

function mensagemIndicaNaoEncontrado(
	status: number,
	payload: unknown,
): boolean {
	if (status === 404) return true;
	const msg = removerAcentos(extrairMensagemApi(payload, "")).toLowerCase();
	return (
		/nao\s+encontrad/.test(msg) ||
		/not\s+found/.test(msg) ||
		/nenhum\s+registro/.test(msg) ||
		/produto\s+inexistente/.test(msg)
	);
}

async function executarFetchComTimeout(params: {
	url: string;
	endpoint: string;
	method: "GET" | "POST" | "PUT";
	headers: Record<string, string>;
	body?: string | undefined;
	timeoutMs?: number | undefined;
	segredosConhecidos?: readonly (string | null | undefined)[];
}): Promise<{ resposta: Response; payload: unknown }> {
	const timeoutMs = params.timeoutMs ?? TIMEOUT_PADRAO_MS;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);

	try {
		const resposta = await fetch(params.url, {
			method: params.method,
			headers: params.headers,
			...(params.body !== undefined ? { body: params.body } : {}),
			signal: controller.signal,
		});

		const payload = await lerCorpoResposta(resposta);
		return { resposta, payload };
	} catch (erro) {
		if (
			erro instanceof Error &&
			(erro.name === "AbortError" || controller.signal.aborted)
		) {
			throw new CtributariaApiError({
				mensagem: `Tempo limite excedido (${timeoutMs}ms) ao comunicar com a API CTributária em ${params.endpoint}`,
				status: 408,
				codigo: "TIMEOUT",
				endpoint: params.endpoint,
			});
		}

		const mensagemSegura = sanitizarTextoSensivel(
			erro instanceof Error ? erro.message : "Falha de comunicação HTTP",
			params.segredosConhecidos,
		);

		throw new CtributariaApiError({
			mensagem: `Falha de rede ao comunicar com a API CTributária (${params.endpoint}): ${mensagemSegura}`,
			status: 503,
			codigo: "REDE",
			endpoint: params.endpoint,
		});
	} finally {
		clearTimeout(timer);
	}
}

export async function autenticarCtributaria(
	credenciais: CtributariaCredenciaisClient,
): Promise<CtributariaLoginResultado> {
	const baseUrl = obterBaseUrlCtributaria(
		credenciais.ambiente,
		credenciais.baseUrlOverride,
	);
	const endpoint = "/login";
	const { aud, login, senhaTexto, sha1Hex, jwtSecret } =
		resolverSegredoEmTextoClaro(credenciais);

	const jwtLogin = gerarJwtLoginCtributaria({
		aud,
		login,
		secretSha1: sha1Hex,
		jwtSecret,
	});

	const segredosProibidos = [senhaTexto, sha1Hex, jwtSecret, jwtLogin];
	const authHeader = formatarHeaderAuthorizationCtributaria(
		jwtLogin,
		credenciais.formatoAuthHeader ?? "raw",
	);

	const { resposta, payload } = await executarFetchComTimeout({
		url: `${baseUrl}${endpoint}`,
		endpoint,
		method: "POST",
		headers: {
			Accept: "application/json",
			Authorization: authHeader,
		},
		timeoutMs: credenciais.timeoutMs,
		segredosConhecidos: segredosProibidos,
	});

	if (!resposta.ok || respostaIndicaErroLogico(payload)) {
		throw new CtributariaApiError({
			mensagem: extrairMensagemApi(
				payload,
				`Falha na autenticação CTributária (HTTP ${resposta.status})`,
				segredosProibidos,
			),
			status: resposta.ok ? 401 : resposta.status,
			codigo: "AUTENTICACAO",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload, segredosProibidos),
		});
	}

	let tokenExtraido = "";
	let validadeMs = VALIDADE_TOKEN_PADRAO_MS;

	if (typeof payload === "string" && payload.trim().startsWith("eyJ")) {
		tokenExtraido = payload.trim();
	} else {
		const parsed = loginRespostaSchema.safeParse(payload);
		if (parsed.success) {
			tokenExtraido = (
				parsed.data.token ||
				parsed.data.Token ||
				parsed.data.access_token ||
				parsed.data.jwt ||
				parsed.data.data?.token ||
				parsed.data.data?.Token ||
				parsed.data.data?.access_token ||
				parsed.data.data?.jwt ||
				""
			).trim();

			const expiresInBruto =
				parsed.data.expires_in ?? parsed.data.data?.expires_in;
			const expiresInSegundos = Number(expiresInBruto);
			if (Number.isFinite(expiresInSegundos) && expiresInSegundos > 0) {
				validadeMs = expiresInSegundos * 1000;
			}
		}
	}

	if (!tokenExtraido) {
		throw new CtributariaApiError({
			mensagem: "Resposta de /login da CTributária não retornou um token JWT",
			status: 502,
			codigo: "FORMATO_RESPOSTA",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload, segredosProibidos),
		});
	}

	const expiraEmMs = Date.now() + validadeMs;
	const expiraEm = new Date(expiraEmMs).toISOString();

	cacheTokenMemoria.set(chaveCacheMemoria(credenciais), {
		token: tokenExtraido,
		expiraEmMs,
	});

	if (credenciais.salvarTokenPersistido) {
		await credenciais.salvarTokenPersistido({
			token: tokenExtraido,
			tokenJwtCriptografado:
				tentarCriptografarTokenParaPersistencia(tokenExtraido),
			expiraEm,
		});
	}

	return {
		token: tokenExtraido,
		expiraEm,
		bruto: sanitizarObjetoDetalhes(payload, [
			...segredosProibidos,
			tokenExtraido,
		]) ?? { autenticado: true },
	};
}

export async function obterTokenAutenticadoCtributaria(
	credenciais: CtributariaCredenciaisClient,
	forcarRenovacao = false,
): Promise<string> {
	const chave = chaveCacheMemoria(credenciais);

	if (!forcarRenovacao) {
		const emMemoria = cacheTokenMemoria.get(chave);
		if (emMemoria && tokenDentroDaJanelaSegura(emMemoria.expiraEmMs)) {
			return emMemoria.token;
		}

		const persistidoDireto = resolverTokenDePersistencia(
			credenciais.tokenPersistido,
		);
		if (persistidoDireto) {
			cacheTokenMemoria.set(chave, persistidoDireto);
			return persistidoDireto.token;
		}

		if (credenciais.obterTokenPersistido) {
			const persistidoCallback = resolverTokenDePersistencia(
				await credenciais.obterTokenPersistido(),
			);
			if (persistidoCallback) {
				cacheTokenMemoria.set(chave, persistidoCallback);
				return persistidoCallback.token;
			}
		}
	}

	const loginResultado = await autenticarCtributaria(credenciais);
	return loginResultado.token;
}

async function requisicaoAutenticadaCtributaria(params: {
	credenciais: CtributariaCredenciaisClient;
	endpoint: string;
	method: "GET" | "POST" | "PUT";
	body?: unknown;
}): Promise<{ resposta: Response; payload: unknown }> {
	const baseUrl = obterBaseUrlCtributaria(
		params.credenciais.ambiente,
		params.credenciais.baseUrlOverride,
	);
	const chaveCache = chaveCacheMemoria(params.credenciais);
	const formatoHeader = params.credenciais.formatoAuthHeader ?? "raw";
	const bodySerializado =
		params.body !== undefined ? JSON.stringify(params.body) : undefined;

	let token = await obterTokenAutenticadoCtributaria(params.credenciais, false);

	const disparar = async (jwtAtual: string) => {
		const headers: Record<string, string> = {
			Accept: "application/json",
			Authorization: formatarHeaderAuthorizationCtributaria(
				jwtAtual,
				formatoHeader,
			),
		};
		if (bodySerializado !== undefined) {
			headers["Content-Type"] = "application/json";
		}

		return executarFetchComTimeout({
			url: `${baseUrl}${params.endpoint}`,
			endpoint: params.endpoint,
			method: params.method,
			headers,
			body: bodySerializado,
			timeoutMs: params.credenciais.timeoutMs,
			segredosConhecidos: [
				jwtAtual,
				params.credenciais.secret,
				params.credenciais.jwtSecret,
			],
		});
	};

	let resultado = await disparar(token);

	if (resultado.resposta.status === 401) {
		cacheTokenMemoria.delete(chaveCache);
		token = await obterTokenAutenticadoCtributaria(params.credenciais, true);
		resultado = await disparar(token);
	}

	if (resultado.resposta.status === 401) {
		throw new CtributariaApiError({
			mensagem: extrairMensagemApi(
				resultado.payload,
				"Não autorizado na API CTributária mesmo após renovação do token (HTTP 401)",
				[token, params.credenciais.secret, params.credenciais.jwtSecret],
			),
			status: 401,
			codigo: "AUTENTICACAO",
			endpoint: params.endpoint,
			detalhes: sanitizarObjetoDetalhes(resultado.payload, [token]),
		});
	}

	return resultado;
}

function extrairListaInvalidos(payload: unknown): CtributariaItemInvalido[] {
	if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
		return [];
	}

	const obj = payload as Record<string, unknown>;
	const candidatos = [
		obj.invalidos,
		obj.Invalidos,
		obj.itensInvalidos,
		obj.errosItens,
		(obj.data as Record<string, unknown> | undefined)?.invalidos,
	];

	for (const candidato of candidatos) {
		if (!Array.isArray(candidato)) continue;
		const validados: CtributariaItemInvalido[] = [];
		for (const item of candidato) {
			const parsed = itemInvalidoSchema.safeParse(item);
			if (parsed.success) {
				validados.push(parsed.data);
			} else if (typeof item === "string") {
				validados.push({ mensagem: item });
			}
		}
		return validados;
	}

	return [];
}

export async function enviarItensCtributaria(
	credenciais: CtributariaCredenciaisClient,
	itens: readonly Record<string, unknown>[],
): Promise<CtributariaEnviarItensResultado> {
	const endpoint = "/integracao/tributacao/enviaritens";
	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "POST",
		body: itens,
	});

	const invalidos = extrairListaInvalidos(payload);
	const mensagem =
		extrairMensagemApi(payload, "", [
			credenciais.secret,
			credenciais.jwtSecret,
		]) || null;

	const obj =
		payload && typeof payload === "object" && !Array.isArray(payload)
			? (payload as Record<string, unknown>)
			: null;
	const loteBruto =
		obj?.lote ??
		obj?.numeroLote ??
		obj?.nroRecibo ??
		obj?.protocolo ??
		(obj?.data as Record<string, unknown> | undefined)?.lote;
	const lote =
		loteBruto !== undefined && loteBruto !== null && String(loteBruto).trim()
			? String(loteBruto).trim()
			: null;

	if (resposta.status === 400 || (invalidos.length > 0 && !resposta.ok)) {
		return {
			ok: false,
			status: resposta.status,
			mensagem:
				mensagem ?? "A CTributária rejeitou um ou mais itens enviados (HTTP 400)",
			lote,
			invalidos,
			bruto: payload,
		};
	}

	if (!resposta.ok) {
		throw new CtributariaApiError({
			mensagem:
				mensagem ??
				`Erro ao enviar itens para a CTributária (HTTP ${resposta.status})`,
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	if (respostaIndicaErroLogico(payload)) {
		if (invalidos.length > 0) {
			return {
				ok: false,
				status: 400,
				mensagem: mensagem ?? "Itens inválidos reportados pela CTributária",
				lote,
				invalidos,
				bruto: payload,
			};
		}

		throw new CtributariaApiError({
			mensagem:
				mensagem ?? "A API CTributária retornou erro ao processar o envio",
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	return {
		ok: true,
		status: resposta.status,
		mensagem,
		lote,
		invalidos,
		bruto: payload,
	};
}

function normalizarInteiroOpcional(valor: unknown): number | null {
	if (valor === null || valor === undefined || valor === "") return null;
	const numero = Number(valor);
	return Number.isFinite(numero) ? Math.trunc(numero) : null;
}

export async function consultarLotesDisponiveisCtributaria(
	credenciais: CtributariaCredenciaisClient,
): Promise<CtributariaConsultarLotesResultado> {
	const endpoint = "/integracao/tributacao/consultalote";
	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "GET",
	});

	const mensagem = extrairMensagemApi(payload, "") || null;
	const semLote = classificarMensagemSemLote(payload);

	if (semLote || resposta.status === 204) {
		return {
			disponivel: false,
			lotes: [],
			mensagem,
			bruto: payload,
		};
	}

	if (!resposta.ok || respostaIndicaErroLogico(payload)) {
		throw new CtributariaApiError({
			mensagem:
				mensagem ??
				`Falha ao consultar lotes na CTributária (HTTP ${resposta.status})`,
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	let listaBruta: unknown[] = [];
	if (Array.isArray(payload)) {
		listaBruta = payload;
	} else if (payload && typeof payload === "object") {
		const obj = payload as Record<string, unknown>;
		if (Array.isArray(obj.lotes)) {
			listaBruta = obj.lotes;
		} else if (Array.isArray(obj.data)) {
			listaBruta = obj.data;
		} else if (
			obj.lote !== undefined ||
			obj.numeroLote !== undefined ||
			obj.idLote !== undefined
		) {
			listaBruta = [obj];
		}
	}

	const lotes: CtributariaLoteDisponivelResumo[] = [];
	for (const entrada of listaBruta) {
		if (typeof entrada === "string" || typeof entrada === "number") {
			const texto = String(entrada).trim();
			if (texto) {
				lotes.push({
					lote: texto,
					tamanhoTotal: null,
					posicao: null,
					metadados: { lote: entrada },
				});
			}
			continue;
		}

		const parsed = loteResumoSchema.safeParse(entrada);
		if (!parsed.success) continue;
		const idLote =
			parsed.data.lote ?? parsed.data.numeroLote ?? parsed.data.idLote;
		if (idLote === undefined || idLote === null || !String(idLote).trim()) {
			continue;
		}

		lotes.push({
			lote: String(idLote).trim(),
			tamanhoTotal: normalizarInteiroOpcional(
				parsed.data.tamanhoTotal ??
					parsed.data.tamanho ??
					parsed.data.totalItens,
			),
			posicao: normalizarInteiroOpcional(parsed.data.posicao),
			metadados: parsed.data,
		});
	}

	return {
		disponivel: lotes.length > 0,
		lotes,
		mensagem,
		bruto: payload,
	};
}

export async function buscarSubloteDisponivelCtributaria(
	credenciais: CtributariaCredenciaisClient,
): Promise<CtributariaBuscarSubloteResultado> {
	const endpoint = "/integracao/tributacao/buscalote";
	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "GET",
	});

	const mensagem = extrairMensagemApi(payload, "") || null;
	const classificacaoSemLote = classificarMensagemSemLote(payload);

	if (classificacaoSemLote || resposta.status === 204) {
		return {
			status: classificacaoSemLote ?? "SEM_LOTE",
			disponivel: false,
			lote: null,
			posicao: null,
			tamanhoTotal: 0,
			itens: [],
			mensagem,
			bruto: payload,
		};
	}

	if (!resposta.ok || respostaIndicaErroLogico(payload)) {
		throw new CtributariaApiError({
			mensagem:
				mensagem ??
				`Falha ao buscar sublote na CTributária (HTTP ${resposta.status})`,
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	if (!payload || typeof payload !== "object") {
		return {
			status: "LOTE_VAZIO",
			disponivel: false,
			lote: null,
			posicao: null,
			tamanhoTotal: 0,
			itens: [],
			mensagem,
			bruto: payload,
		};
	}

	if (Array.isArray(payload)) {
		if (payload.length === 0) {
			return {
				status: "LOTE_VAZIO",
				disponivel: false,
				lote: null,
				posicao: null,
				tamanhoTotal: 0,
				itens: [],
				mensagem,
				bruto: payload,
			};
		}

		const itensValidados = payload
			.map((item) => itemGenericoPassthroughSchema.safeParse(item))
			.filter((res) => res.success)
			.map((res) => res.data);

		return {
			status: "OK",
			disponivel: true,
			lote: "AVULSO",
			posicao: itensValidados.length,
			tamanhoTotal: itensValidados.length,
			itens: itensValidados,
			mensagem,
			bruto: payload,
		};
	}

	const envelope = itemGenericoPassthroughSchema.parse(payload);
	const loteBruto =
		envelope.lote ?? envelope.numeroLote ?? envelope.idLote ?? null;
	const lote =
		loteBruto !== null && String(loteBruto).trim()
			? String(loteBruto).trim()
			: null;

	const candidatosLista = [
		envelope.itens,
		envelope.produtos,
		envelope.items,
		envelope.data,
	];
	let arrayBruto: unknown[] = [];
	for (const candidato of candidatosLista) {
		if (Array.isArray(candidato)) {
			arrayBruto = candidato;
			break;
		}
	}

	const itens = arrayBruto
		.map((item) => itemGenericoPassthroughSchema.safeParse(item))
		.filter((res) => res.success)
		.map((res) => res.data);

	if (itens.length === 0) {
		return {
			status: "LOTE_VAZIO",
			disponivel: false,
			lote,
			posicao: normalizarInteiroOpcional(
				envelope.posicao ?? envelope.ultimaPosicao ?? envelope.pos,
			),
			tamanhoTotal: 0,
			itens: [],
			mensagem,
			bruto: payload,
		};
	}

	const posicaoExtraida =
		normalizarInteiroOpcional(
			envelope.posicao ?? envelope.ultimaPosicao ?? envelope.pos,
		) ?? itens.length;
	const tamanhoTotalExtraido =
		normalizarInteiroOpcional(
			envelope.tamanhoTotal ??
				envelope.tamanho ??
				envelope.totalItens ??
				envelope.qtdItens,
		) ?? Math.max(posicaoExtraida, itens.length);

	return {
		status: "OK",
		disponivel: true,
		lote: lote ?? "SEM_NUMERO",
		posicao: posicaoExtraida,
		tamanhoTotal: tamanhoTotalExtraido,
		itens,
		mensagem,
		bruto: payload,
	};
}

export async function confirmarRecebimentoLoteCtributaria(
	credenciais: CtributariaCredenciaisClient,
	params: { lote: string | number; posicao: number },
): Promise<CtributariaConfirmarLoteResultado> {
	const endpoint = "/integracao/tributacao/confirmalote";
	const loteValor =
		typeof params.lote === "string" && /^\d+$/.test(params.lote.trim())
			? Number(params.lote.trim())
			: params.lote;

	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "PUT",
		body: {
			lote: loteValor,
			posicao: params.posicao,
		},
	});

	const mensagem = extrairMensagemApi(payload, "") || null;

	if (!resposta.ok || respostaIndicaErroLogico(payload)) {
		throw new CtributariaApiError({
			mensagem:
				mensagem ??
				`Falha ao confirmar recebimento do lote ${String(params.lote)} na posição ${params.posicao} (HTTP ${resposta.status})`,
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	return {
		confirmado: true,
		mensagem,
		bruto: payload,
	};
}

function extrairItemUnitarioResposta(
	payload: unknown,
): Record<string, unknown> | null {
	if (!payload) return null;

	if (Array.isArray(payload)) {
		const primeiro = payload[0];
		const parsed = itemGenericoPassthroughSchema.safeParse(primeiro);
		return parsed.success ? parsed.data : null;
	}

	const parsed = itemGenericoPassthroughSchema.safeParse(payload);
	if (!parsed.success) return null;

	const obj = parsed.data;
	for (const subchave of ["produto", "product", "item", "classificacao", "data"]) {
		const aninhado = obj[subchave];
		if (Array.isArray(aninhado) && aninhado.length > 0) {
			const primeiro = itemGenericoPassthroughSchema.safeParse(aninhado[0]);
			if (primeiro.success) return primeiro.data;
		}
		if (aninhado && typeof aninhado === "object" && !Array.isArray(aninhado)) {
			return itemGenericoPassthroughSchema.parse(aninhado);
		}
	}

	if (Object.keys(obj).length === 0) return null;
	return obj;
}

function interpretarConsultaUnitaria(
	endpoint: string,
	resposta: Response,
	payload: unknown,
): CtributariaConsultaUnitariaResultado {
	const mensagem = extrairMensagemApi(payload, "") || null;

	if (mensagemIndicaNaoEncontrado(resposta.status, payload)) {
		return {
			encontrado: false,
			item: null,
			mensagem,
			bruto: payload,
		};
	}

	if (!resposta.ok || respostaIndicaErroLogico(payload)) {
		throw new CtributariaApiError({
			mensagem:
				mensagem ??
				`Falha na consulta unitária CTributária em ${endpoint} (HTTP ${resposta.status})`,
			status: resposta.status,
			codigo: "API_ERROR",
			endpoint,
			detalhes: sanitizarObjetoDetalhes(payload),
		});
	}

	const item = extrairItemUnitarioResposta(payload);
	return {
		encontrado: item !== null,
		item,
		mensagem,
		bruto: payload,
	};
}

export async function buscarProdutoPorCodigoCtributaria(
	credenciais: CtributariaCredenciaisClient,
	code: string | number,
): Promise<CtributariaConsultaUnitariaResultado> {
	const endpoint = "/integracao/tributacao/getProductByCode";
	const codeValor =
		typeof code === "string" && /^\d+$/.test(code.trim())
			? Number(code.trim())
			: code;

	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "POST",
		body: { code: codeValor },
	});

	return interpretarConsultaUnitaria(endpoint, resposta, payload);
}

export async function buscarProdutoPorEanCtributaria(
	credenciais: CtributariaCredenciaisClient,
	ean: string,
): Promise<CtributariaConsultaUnitariaResultado> {
	const endpoint = "/integracao/tributacao/getProductByEan";
	const { resposta, payload } = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint,
		method: "POST",
		body: { ean: ean.trim() },
	});

	return interpretarConsultaUnitaria(endpoint, resposta, payload);
}

async function consultarClassificacaoComFallback(
	credenciais: CtributariaCredenciaisClient,
	sufixoRota: "getMarketingClassificationByCode" | "getMarketingClassificationByEan",
	body: Record<string, unknown>,
): Promise<CtributariaConsultaUnitariaResultado> {
	const { prefixo, usandoPadrao } = obterPrefixoClassificacao();
	const endpointPrincipal = `${prefixo}/${sufixoRota}`;

	const primeiraTentativa = await requisicaoAutenticadaCtributaria({
		credenciais,
		endpoint: endpointPrincipal,
		method: "POST",
		body,
	});

	if (
		primeiraTentativa.resposta.status === 404 &&
		usandoPadrao &&
		prefixo !== PREFIXO_FALLBACK_CLASSIFICACAO_CTRIBUTARIA
	) {
		const textoMensagem = removerAcentos(
			extrairMensagemApi(primeiraTentativa.payload, ""),
		).toLowerCase();
		const pareceRotaInexistente =
			!textoMensagem ||
			/cannot\s+post|route|not\s+found|404|endpoint/.test(textoMensagem);

		if (pareceRotaInexistente) {
			const endpointFallback = `${PREFIXO_FALLBACK_CLASSIFICACAO_CTRIBUTARIA}/${sufixoRota}`;
			const segundaTentativa = await requisicaoAutenticadaCtributaria({
				credenciais,
				endpoint: endpointFallback,
				method: "POST",
				body,
			});

			if (segundaTentativa.resposta.status !== 404) {
				return interpretarConsultaUnitaria(
					endpointFallback,
					segundaTentativa.resposta,
					segundaTentativa.payload,
				);
			}
		}
	}

	return interpretarConsultaUnitaria(
		endpointPrincipal,
		primeiraTentativa.resposta,
		primeiraTentativa.payload,
	);
}

export async function buscarClassificacaoPorCodigoCtributaria(
	credenciais: CtributariaCredenciaisClient,
	code: string | number,
): Promise<CtributariaConsultaUnitariaResultado> {
	const codeValor =
		typeof code === "string" && /^\d+$/.test(code.trim())
			? Number(code.trim())
			: code;

	return consultarClassificacaoComFallback(
		credenciais,
		"getMarketingClassificationByCode",
		{ code: codeValor },
	);
}

export async function buscarClassificacaoPorEanCtributaria(
	credenciais: CtributariaCredenciaisClient,
	ean: string,
): Promise<CtributariaConsultaUnitariaResultado> {
	return consultarClassificacaoComFallback(
		credenciais,
		"getMarketingClassificationByEan",
		{ ean: ean.trim() },
	);
}
