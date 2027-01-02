import { getConfig, setConfig } from "../db/database";
import { obterSessao } from "../db/repos";

export class ApiError extends Error {
	constructor(
		message: string,
		public status?: number,
		public code?: string,
	) {
		super(message);
		this.name = "ApiError";
	}
}

/** Formata issues do Zod vindos em `details` da API. */
function formatarDetalhesValidacao(json: unknown): string | null {
	if (!json || typeof json !== "object") return null;
	const details = (json as { details?: unknown }).details;
	if (!Array.isArray(details) || details.length === 0) return null;
	return details
		.map((item) => {
			if (!item || typeof item !== "object") return null;
			const issue = item as {
				path?: Array<string | number>;
				message?: string;
			};
			const path = Array.isArray(issue.path) ? issue.path.join(".") : "";
			const message = issue.message ?? "inválido";
			return path ? `${path}: ${message}` : message;
		})
		.filter((v): v is string => Boolean(v))
		.join("; ");
}

/** API PDV espera números monetários/qtd como string (igual ao POS Android). */
export function asApiDecimal(
	value: number | string | null | undefined,
): string {
	if (value === null || value === undefined) return "0";
	if (typeof value === "string") {
		const trimmed = value.trim().replace(",", ".");
		return trimmed.length ? trimmed : "0";
	}
	if (!Number.isFinite(value)) return "0";
	return String(value);
}

async function baseUrl(): Promise<string> {
	return (
		await getConfig("api_url", "https://apimaisgestao.compumais.com")
	).replace(/\/$/, "");
}

function mensagemErroApi(json: unknown, status: number): string {
	if (json && typeof json === "object") {
		const obj = json as Record<string, unknown>;
		const detailsMsg = formatarDetalhesValidacao(json);
		const candidatos = [obj.error, obj.message, obj.code]
			.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
			.map((v) => v.trim());
		if (candidatos.length) {
			const base = candidatos.join(" — ");
			return detailsMsg ? `${base} — ${detailsMsg}` : base;
		}
		if (typeof obj.raw === "string" && obj.raw.trim()) {
			const trecho = obj.raw.replace(/\s+/g, " ").trim().slice(0, 160);
			return `HTTP ${status} (resposta não-JSON): ${trecho}`;
		}
	}
	return `HTTP ${status}`;
}

export function isEmpresaAcessoNegado(err: unknown): boolean {
	if (!(err instanceof ApiError) || err.status !== 403) {
		return false;
	}
	return /EMPRESA_ACESSO_NEGADO|não pertence à empresa/i.test(err.message);
}

export function isNaoAutorizado(err: unknown): boolean {
	return err instanceof ApiError && err.status === 401;
}

/**
 * `/produtos/catalogo-pdv` colide com `GET /produtos/:id` quando a rota estática
 * ainda não existe na API: Fastify interpreta "catalogo-pdv" como params.id e
 * responde 400 FST_ERR_VALIDATION (uuid), em vez de 404.
 */
export function isCatalogoPdvIndisponivel(err: unknown): boolean {
	if (!(err instanceof ApiError)) return false;
	if (err.status === 404) return true;
	if (err.status !== 400) return false;
	const msg = err.message;
	return (
		/FST_ERR_VALIDATION/i.test(msg) &&
		/params\/id/i.test(msg) &&
		/uuid/i.test(msg)
	);
}

async function authHeadersForApi(): Promise<Record<string, string>> {
	const apiKey = (await getConfig("pdv_api_key", "")).trim();
	if (apiKey.startsWith("pdv_")) {
		let instanceId = (await getConfig("pdv_instance_id", "")).trim();
		if (!instanceId) {
			const { v4: uuidv4 } = await import("uuid");
			instanceId = uuidv4();
			await setConfig("pdv_instance_id", instanceId);
		}
		return {
			Authorization: `Bearer ${apiKey}`,
			"X-PDV-Instance-Id": instanceId,
		};
	}
	const token = (await obterSessao()).token;
	if (!token) {
		throw new ApiError("Sem token de sessão", 401);
	}
	return { Authorization: `Bearer ${token}` };
}

async function request<T>(
	path: string,
	options: {
		method?: string;
		body?: unknown;
		auth?: boolean;
		timeoutMs?: number;
		/** Token pontual. Não lê nem grava a sessão do caixa. */
		bearer?: string;
	} = {},
): Promise<T> {
	const { method = "GET", body, auth = true, timeoutMs = 20000 } = options;
	const headers: Record<string, string> = {
		Accept: "application/json",
	};
	if (body !== undefined) {
		headers["Content-Type"] = "application/json";
	}
	if (auth) {
		if (options.bearer) {
			headers.Authorization = `Bearer ${options.bearer}`;
		} else {
			Object.assign(headers, await authHeadersForApi());
			const sessao = await obterSessao();
			if (sessao.idempresa) {
				headers["x-empresa-id"] = sessao.idempresa;
			}
		}
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch(`${await baseUrl()}${path}`, {
			method,
			headers,
			body: body !== undefined ? JSON.stringify(body) : undefined,
			signal: controller.signal,
		});
		const text = await res.text();
		let json: unknown = null;
		if (text) {
			try {
				json = JSON.parse(text);
			} catch {
				json = { raw: text };
			}
		}
		if (!res.ok) {
			const code =
				json &&
				typeof json === "object" &&
				typeof (json as { code?: unknown }).code === "string"
					? (json as { code: string }).code
					: undefined;
			throw new ApiError(mensagemErroApi(json, res.status), res.status, code);
		}
		return json as T;
	} catch (err) {
		if (err instanceof ApiError) {
			throw err;
		}
		if (err instanceof Error && err.name === "AbortError") {
			throw new ApiError("Timeout na comunicação com a API", 408);
		}
		throw new ApiError(err instanceof Error ? err.message : "Falha de rede", 0);
	} finally {
		clearTimeout(timer);
	}
}

export async function pingApi(): Promise<boolean> {
	const url = `${await baseUrl()}/health`;
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5000);
		try {
			const res = await fetch(url, {
				signal: controller.signal,
				headers: { Accept: "application/json" },
			});
			if (!res.ok) return false;
			const ctype = res.headers.get("content-type") ?? "";
			if (!ctype.includes("application/json")) return false;
			const body = (await res.json()) as { service?: string; status?: string };
			return (
				body.service === "api-mais-gestao" ||
				body.status === "ok" ||
				body.status === "degraded"
			);
		} finally {
			clearTimeout(timer);
		}
	} catch {
		return false;
	}
}

export async function apiBaseUrl(): Promise<string> {
	return baseUrl();
}

export async function baixarImagemProduto(
	referencia: string,
): Promise<{ conteudo: Buffer; tipo: string }> {
	if (!/^\/produtos\/[0-9a-f-]{36}\/imagem(?:\?|$)/i.test(referencia)) {
		throw new ApiError("Referência de imagem de produto inválida", 400);
	}
	const authHeaders = await authHeadersForApi();
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 30_000);
	try {
		const resposta = await fetch(`${await baseUrl()}${referencia}`, {
			headers: authHeaders,
			signal: controller.signal,
		});
		if (!resposta.ok) {
			throw new ApiError(
				`Falha ao baixar imagem: HTTP ${resposta.status}`,
				resposta.status,
			);
		}
		const tipo = resposta.headers.get("content-type")?.split(";")[0] ?? "";
		if (!["image/jpeg", "image/png", "image/webp"].includes(tipo)) {
			throw new ApiError("API retornou formato de imagem inválido", 415);
		}
		return {
			conteudo: Buffer.from(await resposta.arrayBuffer()),
			tipo,
		};
	} catch (erro) {
		if (erro instanceof ApiError) throw erro;
		throw new ApiError(
			erro instanceof Error ? erro.message : "Falha ao baixar imagem",
			0,
		);
	} finally {
		clearTimeout(timer);
	}
}

export async function baixarImagemGrupoGourmet(
	referencia: string,
): Promise<{ conteudo: Buffer; tipo: string }> {
	if (!/^\/grupos-gourmet\/[0-9a-f-]{36}\/imagem(?:\?|$)/i.test(referencia)) {
		throw new ApiError("Referência de imagem de grupo gourmet inválida", 400);
	}
	const authHeaders = await authHeadersForApi();
	const resposta = await fetch(`${await baseUrl()}${referencia}`, {
		headers: authHeaders,
	});
	if (!resposta.ok) {
		throw new ApiError(
			`Falha ao baixar imagem: HTTP ${resposta.status}`,
			resposta.status,
		);
	}
	const tipo = resposta.headers.get("content-type")?.split(";")[0] ?? "";
	if (!["image/jpeg", "image/png", "image/webp"].includes(tipo)) {
		throw new ApiError("API retornou formato de imagem inválido", 415);
	}
	return { conteudo: Buffer.from(await resposta.arrayBuffer()), tipo };
}

export async function loginEmail(email: string, password: string) {
	const data = await request<{
		token?: string;
		user?: { id?: string; name?: string; nome?: string; email?: string };
		session?: { token?: string };
	}>("/api/auth/sign-in/email", {
		method: "POST",
		body: { email, password },
		auth: false,
	});

	const token = data.token ?? data.session?.token;

	if (!token) {
		throw new ApiError("Sessão sem token. Verifique a API.");
	}

	return {
		token,
		userid: data.user?.id ?? null,
		username: data.user?.name ?? data.user?.nome ?? data.user?.email ?? email,
		email: data.user?.email ?? email,
	};
}

export async function autenticarDevicePdv(params?: {
	forcar?: boolean;
}): Promise<{
	idempresa: string;
	numeropdv: number;
	descricao: string | null;
	terminalId: string;
	instanceId: string;
}> {
	const apiKey = (await getConfig("pdv_api_key", "")).trim();
	if (!apiKey.startsWith("pdv_")) {
		throw new ApiError("Configure a API key do PDV nas configurações", 400);
	}
	let instanceId = (await getConfig("pdv_instance_id", "")).trim();
	if (!instanceId) {
		const { v4: uuidv4 } = await import("uuid");
		instanceId = uuidv4();
		await setConfig("pdv_instance_id", instanceId);
	}
	const data = await request<{
		idempresa: string;
		numeropdv: number;
		descricao: string | null;
		terminalId: string;
		instanceId: string;
	}>("/pdv/device/auth", {
		method: "POST",
		auth: false,
		body: {
			apiKey,
			instanceId,
			forcar: params?.forcar === true,
		},
	});
	await setConfig("numeropdv", String(data.numeropdv));
	return data;
}

export type CredencialPdvRemota = {
	id: string;
	email: string;
	nome: string;
	perfil: string[];
	ativo: boolean;
	passwordHash: string | null;
	atualizadoem?: string;
};

/** Usuários + hashes scrypt da empresa para login offline no PDV. */
export async function listarCredenciaisPdv(idempresa: string) {
	const data = await request<{
		data?: CredencialPdvRemota[];
		idempresa?: string;
	}>(`/usuarios/credenciais-pdv?idempresa=${encodeURIComponent(idempresa)}`);
	return data.data ?? [];
}

export async function obterPerfilUsuario(): Promise<{ perfil: unknown }> {
	const data = await request<{ perfil?: unknown }>("/api/auth/perfil");
	return { perfil: data.perfil ?? [] };
}

export async function obterMeuPlano(idempresa?: string | null): Promise<{
	modulos: unknown;
}> {
	const path = idempresa
		? `/planos/meu-plano?idempresa=${encodeURIComponent(idempresa)}`
		: "/planos/meu-plano";
	const data = await request<{ modulos?: unknown }>(path);
	return { modulos: data.modulos ?? [] };
}

export async function listarEmpresas(
	idusuario?: string | null,
	tokenAvulso?: string | null,
) {
	let path = "/empresas?page=1&limit=100";
	if (idusuario) {
		path += `&idusuario=${encodeURIComponent(idusuario)}`;
	}
	const data = await request<{
		data: Array<{
			id: string;
			nome?: string;
			razaosocial?: string;
			cnpj?: string;
		}>;
	}>(path, tokenAvulso ? { bearer: tokenAvulso } : {});
	return (data.data ?? []).map((e) => ({
		id: e.id,
		nome: e.nome ?? e.razaosocial ?? e.id,
		cnpj: e.cnpj ?? null,
	}));
}

export async function buscarEmpresa(idempresa: string) {
	return request<{
		id: string;
		nome?: string;
		razaosocial?: string;
		cnpj?: string;
		telefone?: string;
		endereco?: string;
		numero?: string;
		bairro?: string;
		uf?: string;
	}>(`/empresas/${idempresa}`);
}

export async function buscarEmpresaFiscal(idempresa: string) {
	return request<{
		razaosocial?: string | null;
		nomefantasia?: string | null;
		inscricaoestadual?: string | null;
		logradouro?: string | null;
		numero?: string | null;
		complemento?: string | null;
		bairro?: string | null;
		municipio?: string | null;
		codigomunicipio?: string | number | null;
		cep?: string | null;
		uf?: string | null;
		telefone?: string | null;
		crt?: number | null;
		timezone?: string | null;
	}>(`/empresas/${idempresa}/fiscal`);
}

export async function listarProdutos(params: {
	idempresa: string;
	q?: string;
	page?: number;
	limit?: number;
}): Promise<{
	produtos: Array<{
		id: string;
		descricao: string;
		preco: number;
		unidademedida: string | null;
		idunidademedida: string | null;
		pesavel: number;
		ean: string | null;
		codigo: number | null;
		idgrupo: string | null;
		idgrupogourmet: string | null;
		espizza: number;
		imagem: string | null;
		caminhoimagem: string | null;
		imagemurl: string | null;
		ncm: string | null;
		cest: string | null;
		cfop: string | null;
		cst: string | null;
		csosn: string | null;
		origem: number | null;
		aliquotaicms: string | null;
		pis_cst: string | null;
		aliquotapis: string | null;
		cofins_cst: string | null;
		aliquotacofins: string | null;
	}>;
	paginacao: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}> {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;

	try {
		const path = `/produtos/catalogo-pdv?idempresa=${encodeURIComponent(params.idempresa)}&page=${page}&limit=${limit}`;
		const data = await request<{
			data: Array<{
				id: string;
				descricao?: string;
				nome?: string;
				preco?: number | string | null;
				unidademedida?: string | null;
				idunidademedida?: string | null;
				pesavel?: number | null;
				ean?: string | null;
				codigo?: number | string | null;
				idgrupo?: string | null;
				idgrupogourmet?: string | null;
				espizza?: number | null;
				imagem?: string | null;
				caminhoimagem?: string | null;
				imagemurl?: string | null;
				ncm?: string | null;
				cest?: string | null;
				cfop?: string | null;
				cst?: string | null;
				csosn?: string | null;
				origem?: number | null;
				aliquotaicms?: string | number | null;
				pis_cst?: string | null;
				aliquotapis?: string | number | null;
				cofins_cst?: string | null;
				aliquotacofins?: string | number | null;
			}>;
			paginacao?: {
				page?: number;
				limit?: number;
				total?: number;
				totalPages?: number;
			};
		}>(path, { timeoutMs: 60000 });

		const produtos = (data.data ?? []).map((p) => ({
			id: p.id,
			descricao: p.descricao ?? p.nome ?? "",
			preco: Number(p.preco ?? 0),
			unidademedida: p.unidademedida ?? null,
			idunidademedida: p.idunidademedida ?? null,
			pesavel: Number(p.pesavel) === 1 ? 1 : 0,
			ean: p.ean ?? null,
			codigo: Number(p.codigo) > 0 ? Number(p.codigo) : null,
			idgrupo: p.idgrupo ?? null,
			idgrupogourmet: p.idgrupogourmet ?? null,
			espizza: Number(p.espizza ?? 0) === 1 ? 1 : 0,
			imagem: p.imagem ?? null,
			caminhoimagem: p.caminhoimagem ?? null,
			imagemurl: p.imagemurl ?? null,
			ncm: p.ncm?.replace(/\D/g, "") || null,
			cest: p.cest?.replace(/\D/g, "") || null,
			cfop: p.cfop?.replace(/\D/g, "") || null,
			cst: p.cst?.replace(/\D/g, "") || null,
			csosn: p.csosn?.replace(/\D/g, "") || null,
			origem: p.origem == null ? null : Number(p.origem),
			aliquotaicms:
				p.aliquotaicms == null || p.aliquotaicms === ""
					? null
					: String(p.aliquotaicms),
			pis_cst: p.pis_cst?.replace(/\D/g, "") || null,
			aliquotapis:
				p.aliquotapis == null || p.aliquotapis === ""
					? null
					: String(p.aliquotapis),
			cofins_cst: p.cofins_cst?.replace(/\D/g, "") || null,
			aliquotacofins:
				p.aliquotacofins == null || p.aliquotacofins === ""
					? null
					: String(p.aliquotacofins),
		}));

		const total = Number(data.paginacao?.total ?? produtos.length);
		const totalPages = Number(
			data.paginacao?.totalPages ?? (total > 0 ? Math.ceil(total / limit) : 0),
		);

		return {
			produtos,
			paginacao: {
				page: Number(data.paginacao?.page ?? page),
				limit: Number(data.paginacao?.limit ?? limit),
				total,
				totalPages,
			},
		};
	} catch (err) {
		if (!isCatalogoPdvIndisponivel(err)) {
			throw err;
		}
	}

	// Fallback para APIs sem /produtos/catalogo-pdv (404 ou colisão com :id)
	let path = `/produtos?idempresa=${encodeURIComponent(params.idempresa)}&inativo=0&tipo=P&page=${page}&limit=${limit}`;
	if (params.q?.trim()) {
		path += `&q=${encodeURIComponent(params.q.trim())}`;
	}
	const data = await request<{
		data: Array<{
			id: string;
			descricao?: string;
			nome?: string;
			preco?: number | string;
			unidademedida?: string;
			idunidademedida?: string;
			pesavel?: number | null;
			ean?: string;
			codigoean?: string;
			codigo?: number | string | null;
			idgrupo?: string;
			idgrupogourmet?: string | null;
			espizza?: number | null;
			imagem?: string | null;
			caminhoimagem?: string | null;
			ncm?: string | null;
			cest?: string | number | null;
			situacaotributaria?: string | null;
			tributacaosn?: string | null;
			situacaotributariasn?: string | null;
			origem?: number | null;
			icmssaida?: string | number | null;
			piscst?: string | null;
			pisaliquota?: string | number | null;
			cofinscst?: string | null;
			cofinsaliquota?: string | number | null;
		}>;
		paginacao?: {
			page?: number;
			limit?: number;
			total?: number;
			totalPages?: number;
		};
	}>(path, { timeoutMs: 60000 });

	const produtos = (data.data ?? []).map((p) => ({
		id: p.id,
		descricao: p.descricao ?? p.nome ?? "",
		preco: Number(p.preco ?? 0),
		unidademedida: p.unidademedida ?? null,
		idunidademedida: p.idunidademedida ?? null,
		pesavel: Number(p.pesavel) === 1 ? 1 : 0,
		ean: p.ean ?? p.codigoean ?? null,
		codigo: Number(p.codigo) > 0 ? Number(p.codigo) : null,
		idgrupo: p.idgrupo ?? null,
		idgrupogourmet: p.idgrupogourmet ?? null,
		espizza: Number(p.espizza ?? 0) === 1 ? 1 : 0,
		imagem: p.imagem ?? null,
		caminhoimagem: p.caminhoimagem ?? null,
		imagemurl: p.caminhoimagem?.startsWith("/produtos/")
			? p.caminhoimagem
			: null,
		ncm: p.ncm?.replace(/\D/g, "") || null,
		cest: p.cest == null ? null : String(p.cest).replace(/\D/g, "") || null,
		cfop: null,
		cst: p.situacaotributaria?.replace(/\D/g, "") || null,
		csosn:
			p.tributacaosn?.replace(/\D/g, "") ||
			p.situacaotributariasn?.replace(/\D/g, "") ||
			null,
		origem: p.origem == null ? null : Number(p.origem),
		aliquotaicms:
			p.icmssaida == null || p.icmssaida === "" ? null : String(p.icmssaida),
		pis_cst: p.piscst?.replace(/\D/g, "") || null,
		aliquotapis:
			p.pisaliquota == null || p.pisaliquota === ""
				? null
				: String(p.pisaliquota),
		cofins_cst: p.cofinscst?.replace(/\D/g, "") || null,
		aliquotacofins:
			p.cofinsaliquota == null || p.cofinsaliquota === ""
				? null
				: String(p.cofinsaliquota),
	}));

	const total = Number(data.paginacao?.total ?? produtos.length);
	const totalPages = Number(
		data.paginacao?.totalPages ?? (total > 0 ? Math.ceil(total / limit) : 0),
	);

	return {
		produtos,
		paginacao: {
			page: Number(data.paginacao?.page ?? page),
			limit: Number(data.paginacao?.limit ?? limit),
			total,
			totalPages,
		},
	};
}

export async function listarUnidadesMedida(idempresa: string) {
	const unidades: Array<{
		id: string;
		codigo: string | null;
		nome: string | null;
	}> = [];
	let page = 1;
	for (;;) {
		const path = `/unidades-medida?idempresa=${encodeURIComponent(idempresa)}&page=${page}&limit=100`;
		const data = await request<{
			data: Array<{
				id: string;
				codigo?: string | null;
				nome?: string | null;
			}>;
		}>(path);
		const lote = data.data ?? [];
		for (const u of lote) {
			unidades.push({
				id: u.id,
				codigo: u.codigo ?? null,
				nome: u.nome ?? null,
			});
		}
		if (lote.length < 100 || page > 20) break;
		page += 1;
	}
	return unidades;
}

export async function listarGrupos(params: {
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;
	const path = `/hierarquias?idempresa=${encodeURIComponent(params.idempresa)}&page=${page}&limit=${limit}`;
	const data = await request<{
		data: Array<{ id: string; nome?: string | null }>;
	}>(path);

	return (data.data ?? [])
		.filter((g) => g.nome)
		.map((g) => ({ id: g.id, nome: String(g.nome) }));
}

export async function listarGruposGourmet(params: {
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;
	const path = `/grupos-gourmet?idempresa=${encodeURIComponent(params.idempresa)}&page=${page}&limit=${limit}`;
	const data = await request<{
		data: Array<{
			id: string;
			nome?: string | null;
			inativo?: number | null;
			caminhoimagem?: string | null;
		}>;
	}>(path);

	return (data.data ?? [])
		.filter((g) => g.nome && g.inativo !== 1)
		.map((g) => ({
			id: g.id,
			nome: String(g.nome),
			imagemremota: g.caminhoimagem ?? null,
		}));
}

export async function listarClientes(params: {
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;
	const path = `/entidades?idempresa=${encodeURIComponent(params.idempresa)}&cliente=1&page=${page}&limit=${limit}`;
	const data = await request<{
		data: Array<{
			id: string;
			nome?: string | null;
			razaosocial?: string | null;
			cnpjcpf?: string | null;
			telefone?: string | null;
			email?: string | null;
		}>;
	}>(path);

	return (data.data ?? []).map((c) => ({
		id: c.id,
		nome: (c.nome ?? c.razaosocial ?? "").trim() || c.id,
		razaosocial: c.razaosocial ?? null,
		cnpjcpf: c.cnpjcpf ?? null,
		telefone: c.telefone ?? null,
		email: c.email ?? null,
	}));
}

export async function listarBandeirasCartao(params: {
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;
	const path = `/bandeiras-cartao?idempresa=${encodeURIComponent(params.idempresa)}&inativo=0&page=${page}&limit=${limit}`;
	const data = await request<{
		data: Array<{
			id: string;
			codigo?: string | null;
			descricao?: string | null;
		}>;
	}>(path);

	return (data.data ?? [])
		.filter((b) => b.descricao?.trim())
		.map((b) => ({
			id: b.id,
			codigo: b.codigo ?? null,
			descricao: String(b.descricao).trim(),
		}));
}

export async function listarTiposDocumentoFinanceiro(params: {
	idempresa: string;
	page?: number;
	limit?: number;
}) {
	const page = params.page ?? 1;
	const limit = params.limit ?? 100;
	const path = `/tipos-documento-financeiro?idempresa=${encodeURIComponent(params.idempresa)}&inativo=0&page=${page}&limit=${limit}`;
	const data = await request<{
		data: Array<{
			id: string;
			descricao?: string | null;
			formapagamentonfe?: string | null;
			aprazo?: number | null;
		}>;
	}>(path);

	return (data.data ?? [])
		.filter((m) => m.descricao?.trim())
		.map((m) => ({
			id: m.id,
			descricao: String(m.descricao).trim(),
			formapagamentonfe: m.formapagamentonfe ?? null,
			aprazo: Number(m.aprazo ?? 0) === 1 ? 1 : 0,
		}));
}

export type PedidoCardapioPendentePdv = {
	id: string;
	protocolo: string;
	modalidade: "delivery" | "retirada";
	nomecliente: string;
	telefone: string;
	documento: string | null;
	endereco: string | null;
	bairro: string | null;
	complemento: string | null;
	referencia: string | null;
	valorentrega: number;
	obs: string | null;
	itens: Array<{
		idproduto: string;
		quantidade: number;
		observacao: string | null;
		idprodutomeio: string | null;
		nomeproduto: string | null;
		precounitario: number | null;
	}>;
};

export async function listarPedidosCardapioPendentes(idempresa: string) {
	const data = await request<{ data: PedidoCardapioPendentePdv[] }>(
		`/cardapio-delivery/pedidos-pendentes?idempresa=${encodeURIComponent(idempresa)}`,
	);
	return data.data ?? [];
}

export async function ackPedidoCardapioDelivery(params: {
	id: string;
	idempresa: string;
	sucesso: boolean;
	idcontamensalocal?: string | null;
	mensagemerro?: string | null;
}) {
	return request<{ id: string; status: string }>(
		`/cardapio-delivery/pedidos/${params.id}/ack?idempresa=${encodeURIComponent(params.idempresa)}`,
		{
			method: "POST",
			body: {
				sucesso: params.sucesso,
				idcontamensalocal: params.idcontamensalocal ?? null,
				mensagemerro: params.mensagemerro ?? null,
			},
		},
	);
}

export async function listarAtalhosRemotos(idempresa: string) {
	const data = await request<{
		data?: Array<{ idproduto: string }>;
		idsProdutos?: string[];
	}>(`/atalhos-pdv?idempresa=${encodeURIComponent(idempresa)}`);

	if (Array.isArray(data.idsProdutos)) {
		return data.idsProdutos;
	}
	return (data.data ?? []).map((a) => a.idproduto);
}

export async function substituirAtalhosRemotos(
	idempresa: string,
	idsProdutos: string[],
) {
	const data = await request<{
		data?: Array<{ idproduto: string }>;
	}>("/atalhos-pdv", {
		method: "PUT",
		body: { idempresa, idsProdutos },
	});
	return (data.data ?? []).map((a) => a.idproduto);
}

export type LancamentoPagamentoApi = {
	meio: "DINHEIRO" | "PIX" | "CARTAO";
	valor: number | string;
	nsu?: string | null;
	autorizacao?: string | null;
	bandeira?: string | null;
	status?: "ok" | "pendente" | "cancelado";
};

export type PagamentoErpVendaPdvApi = {
	idtipodocumentofinanceiro: string;
	valor: number | string;
};

/** Origem na retaguarda: 0 legado, 1 balcão web, 2 POS Android, 3 PDV híbrido. */
export const VENDA_LOCAL_PDV_HIBRIDO = 3;

export async function criarVendaPdv(
	body: Record<string, unknown> & {
		pagamentos?: LancamentoPagamentoApi[];
		pagamentosErp?: PagamentoErpVendaPdvApi[];
	},
) {
	const { pagamentos, pagamentosErp, ...resto } = body;
	const nativos = (pagamentos ?? []).filter(
		(item) =>
			item.meio === "DINHEIRO" || item.meio === "PIX" || item.meio === "CARTAO",
	);
	return request<{
		id?: string;
		idremoto?: string;
		idvendalocal?: string;
		criada?: boolean;
		recuperada?: boolean;
	}>("/vendas-pdv-gourmet", {
		method: "POST",
		body: {
			...resto,
			...(nativos.length
				? {
						pagamentos: nativos.map((item) => ({
							meio: item.meio,
							valor: asApiDecimal(item.valor),
							...(item.nsu ? { nsu: item.nsu } : {}),
							...(item.autorizacao ? { autorizacao: item.autorizacao } : {}),
							...(item.bandeira ? { bandeira: item.bandeira } : {}),
							status: item.status ?? "ok",
						})),
					}
				: {}),
			...(pagamentosErp?.length
				? {
						pagamentosErp: pagamentosErp.map((forma) => ({
							idtipodocumentofinanceiro: forma.idtipodocumentofinanceiro,
							valor: asApiDecimal(forma.valor),
						})),
					}
				: {}),
		},
	});
}

/**
 * Reconcilia um POST de venda cujo resultado foi ambíguo (timeout/queda).
 * A retaguarda deve localizar pela chave idempotente empresa + PDV + venda local.
 */
export async function buscarVendaPdvPorIdLocal(params: {
	idempresa: string;
	numeropdv: number;
	idvendalocal: string;
}) {
	const query = new URLSearchParams({
		idempresa: params.idempresa,
		numeropdv: String(params.numeropdv),
		idvendalocal: params.idvendalocal,
	});
	return request<{
		id?: string;
		idremoto?: string;
		idvendalocal?: string;
		encontrada?: boolean;
	}>(`/vendas-pdv-gourmet/por-id-local?${query.toString()}`, {
		timeoutMs: 20_000,
	});
}

export async function buscarVendaPdvGourmet(id: string) {
	return request<{
		id: string;
		idnotafiscalnfce?: string | null;
		nfce?: {
			idnotafiscal: string;
			status: number | null;
			chave: string | null;
			serie: string | null;
			numero: string | null;
			protocolo: string | null;
		} | null;
	}>(`/vendas-pdv-gourmet/${id}`);
}

export type ManifestoNfcePdv = {
	idvendalocal: string;
	idvendaremoto?: string;
	idnotafiscal?: string;
	statusLocal: string;
	chave?: string;
	serie?: number;
	numero?: number;
	protocolo?: string;
	xml?: string;
	motivoContingencia?: string;
	dataContingencia?: string;
};

export type ItemReconciliacaoNfcePdv = {
	idvendalocal: string;
	idvendaremoto?: string;
	existeRetaguarda: boolean;
	idnotafiscal?: string;
	status?: number | string;
	chave?: string;
	serie?: string | number;
	numero?: string | number;
	protocolo?: string;
	atualizadoEm?: string;
	acao: string;
	mensagem?: string;
};

export type RespostaReconciliacaoNfcePdv = {
	cicloId: string;
	servidorEm: string;
	proximoCursor?: string | null;
	itens: ItemReconciliacaoNfcePdv[];
	resumo: {
		total: number;
		atualizadas?: number;
		registradas: number;
		conflitos: number;
		falhas?: number;
		sincronizadas?: number;
		reconciliadas?: number;
		erros?: number;
	};
};

export async function reconciliarNfcePdv(body: {
	idempresa: string;
	numeropdv: number;
	cicloId: string;
	cursor?: string;
	limite?: number;
	notas: ManifestoNfcePdv[];
}): Promise<RespostaReconciliacaoNfcePdv> {
	return request<RespostaReconciliacaoNfcePdv>("/nfce/pdv/reconciliar", {
		method: "POST",
		body,
		timeoutMs: 60_000,
	});
}

export async function criarItemVendaPdv(body: {
	idempresa: string;
	idvenda: string;
	iditemlocal?: string;
	idproduto: string;
	quantidade: number | string;
	precounitario: number | string;
	precototal: number | string;
	precopromocao?: number | string;
	precoalterado?: number | string;
	taxaservico?: number;
	descricao?: string | null;
}) {
	return request("/vendas-pdv-item", {
		method: "POST",
		body: {
			idempresa: body.idempresa,
			idvenda: body.idvenda,
			...(body.iditemlocal ? { iditemlocal: body.iditemlocal } : {}),
			idproduto: body.idproduto,
			quantidade: asApiDecimal(body.quantidade),
			precounitario: asApiDecimal(body.precounitario),
			precototal: asApiDecimal(body.precototal),
			precopromocao: asApiDecimal(body.precopromocao ?? 0),
			precoalterado: asApiDecimal(body.precoalterado ?? 0),
			...(body.taxaservico !== undefined
				? { taxaservico: body.taxaservico }
				: {}),
			...(body.descricao ? { descricao: body.descricao.slice(0, 120) } : {}),
		},
	});
}

export async function baixaEstoqueVenda(body: {
	idempresa: string;
	idvenda: string;
	itens: Array<{
		idproduto: string;
		quantidade: number | string;
		precounitario: number | string;
		nomeproduto?: string;
	}>;
	pagamentos: {
		valortotal: number | string;
		valortroco?: number | string;
		valordinheiro?: number | string;
		valorpix?: number | string;
		valorcartaocredito?: number | string;
		valorcartaodebito?: number | string;
		valorcartao?: number | string;
		valorprepago?: number | string;
		desconto?: number | string;
		valoracrescimo?: number | string;
		valortaxaservico?: number | string;
		valorcouverartistico?: number | string;
		valorentrega?: number | string;
	};
	emitirNfce?: boolean;
}) {
	return request<{
		idnotafiscal?: string;
		deveEmitirNfce?: boolean;
		avisos?: string[];
		modelo?: "55" | "65";
		chave?: string;
		erro?: string;
		pendencias?: Array<{ codigo?: string; mensagem: string }>;
		emissaoNfe?: {
			emitida?: boolean;
			modelo?: "55";
			chave?: string;
			protocolo?: string;
			idnotafiscal?: string;
			cStat?: string;
			xMotivo?: string;
			erro?: string;
			pendencias?: Array<{ codigo?: string; mensagem: string }>;
		};
		emissaoNfce?: {
			emitida?: boolean;
			chave?: string;
			qrCode?: string;
			protocolo?: string;
			idnotafiscal?: string;
			cStat?: string;
			xMotivo?: string;
			erro?: string;
			xml?: string;
			serie?: string;
			numero?: number;
			pendencias?: Array<{ codigo?: string; mensagem: string }>;
		};
		nfce?: {
			emitida?: boolean;
			chave?: string;
			qrCode?: string;
			protocolo?: string;
			erro?: string;
		};
	}>("/estoque/baixa-venda", {
		method: "POST",
		body: {
			idempresa: body.idempresa,
			idvenda: body.idvenda,
			itens: body.itens.map((i) => ({
				idproduto: i.idproduto,
				quantidade: asApiDecimal(i.quantidade),
				precounitario: asApiDecimal(i.precounitario),
				...(i.nomeproduto ? { nomeproduto: i.nomeproduto } : {}),
			})),
			pagamentos: {
				valortotal: asApiDecimal(body.pagamentos.valortotal),
				valortroco: asApiDecimal(body.pagamentos.valortroco ?? 0),
				valordinheiro: asApiDecimal(body.pagamentos.valordinheiro ?? 0),
				valorpix: asApiDecimal(body.pagamentos.valorpix ?? 0),
				valorcartaocredito: asApiDecimal(
					body.pagamentos.valorcartaocredito ?? 0,
				),
				valorcartaodebito: asApiDecimal(body.pagamentos.valorcartaodebito ?? 0),
				valorcartao: asApiDecimal(body.pagamentos.valorcartao ?? 0),
				valorprepago: asApiDecimal(body.pagamentos.valorprepago ?? 0),
				desconto: asApiDecimal(body.pagamentos.desconto ?? 0),
				valoracrescimo: asApiDecimal(body.pagamentos.valoracrescimo ?? 0),
				valortaxaservico: asApiDecimal(body.pagamentos.valortaxaservico ?? 0),
				valorcouverartistico: asApiDecimal(
					body.pagamentos.valorcouverartistico ?? 0,
				),
				valorentrega: asApiDecimal(body.pagamentos.valorentrega ?? 0),
			},
			...(body.emitirNfce === false ? { emitirNfce: false } : {}),
		},
		timeoutMs: 60000,
	});
}

/** Extrai resultado fiscal da baixa de estoque (API atual + legado). */
export function extrairNfceDaBaixa(
	baixa: Awaited<ReturnType<typeof baixaEstoqueVenda>>,
): {
	emitida: boolean;
	deveEmitirNfce: boolean;
	chave?: string;
	qrCode?: string;
	protocolo?: string;
	idnotafiscal?: string;
	cStat?: string;
	erro?: string;
	situacao?: string;
	xml?: string;
	serie?: string;
	numero?: number;
	modelo?: "55" | "65";
} {
	if (baixa.modelo === "55" || baixa.emissaoNfe) {
		const nfe = baixa.emissaoNfe;
		const pendencias = (nfe?.pendencias ?? baixa.pendencias)
			?.map((p) => p.mensagem)
			.filter(Boolean)
			.join("; ");
		const emitida = Boolean(nfe?.emitida);
		const erro = emitida
			? undefined
			: (nfe?.erro ??
				nfe?.xMotivo ??
				pendencias ??
				baixa.erro ??
				baixa.avisos?.[0] ??
				"Falha na emissão da NF-e 55");
		return {
			emitida,
			deveEmitirNfce: baixa.deveEmitirNfce !== false,
			chave: nfe?.chave ?? baixa.chave,
			protocolo: nfe?.protocolo,
			idnotafiscal: nfe?.idnotafiscal ?? baixa.idnotafiscal,
			cStat: nfe?.cStat,
			erro,
			modelo: "55",
		};
	}

	if (baixa.erro && !baixa.emissaoNfce && !baixa.nfce) {
		return {
			emitida: false,
			deveEmitirNfce: baixa.deveEmitirNfce !== false,
			erro: baixa.erro,
			modelo: baixa.modelo,
		};
	}

	const nfce = baixa.emissaoNfce ?? baixa.nfce;
	const pendencias = baixa.emissaoNfce?.pendencias
		?.map((p) => p.mensagem)
		.filter(Boolean)
		.join("; ");
	const motivo =
		nfce && "xMotivo" in nfce
			? ((nfce as { xMotivo?: string }).xMotivo ?? undefined)
			: undefined;
	const erroBase =
		nfce?.erro ??
		motivo ??
		pendencias ??
		baixa.avisos?.find((a) =>
			/nfc|sefaz|cfop|duplicidade|emissão|rejeic/i.test(a),
		) ??
		baixa.avisos?.[0];

	const cStat =
		nfce && "cStat" in nfce
			? ((nfce as { cStat?: string }).cStat ?? undefined)
			: undefined;

	const situacao =
		nfce && "situacao" in nfce
			? ((nfce as { situacao?: string }).situacao ?? undefined)
			: undefined;
	const mensagemOperacional =
		nfce && "mensagemOperacional" in nfce
			? ((nfce as { mensagemOperacional?: string }).mensagemOperacional ??
				undefined)
			: undefined;

	const emitida = Boolean(nfce?.emitida);

	let erro: string | undefined;
	if (!emitida) {
		if (mensagemOperacional) {
			erro = mensagemOperacional;
		} else if (situacao === "pendente_consulta" || situacao === "conflito") {
			erro =
				erroBase ??
				"A situação fiscal desta NFC-e está sendo confirmada com a SEFAZ. Não realize uma nova emissão enquanto a conciliação estiver pendente.";
		} else if (cStat && erroBase) {
			erro = `Rejeição ${cStat}: ${erroBase}`;
		} else if (erroBase) {
			erro = erroBase;
		} else if (baixa.deveEmitirNfce !== false) {
			erro = "Falha na emissão da NFC-e (sem detalhe retornado pela API)";
		}
	}

	const xml =
		nfce && "xml" in nfce
			? ((nfce as { xml?: string }).xml ?? undefined)
			: undefined;
	const serie =
		nfce && "serie" in nfce
			? ((nfce as { serie?: string }).serie ?? undefined)
			: undefined;
	const numero =
		nfce && "numero" in nfce
			? ((nfce as { numero?: number }).numero ?? undefined)
			: undefined;

	return {
		emitida,
		deveEmitirNfce: baixa.deveEmitirNfce !== false,
		chave: nfce?.chave,
		qrCode: nfce?.qrCode,
		protocolo: nfce?.protocolo,
		idnotafiscal:
			baixa.emissaoNfce?.idnotafiscal ?? baixa.idnotafiscal ?? undefined,
		cStat,
		erro,
		situacao,
		xml,
		serie,
		numero,
		modelo: "65",
	};
}

export async function buscarCupomNfce(idnotafiscal: string) {
	const data = await request<{
		chave?: string;
		qrCode?: string;
		xml?: string;
		protocolo?: string;
		nfce?: {
			chave?: string;
			qrCode?: string;
			xml?: string;
			protocolo?: string;
			serie?: string;
			numero?: number;
		};
	}>(`/nfce/${idnotafiscal}/cupom`);
	return {
		chave: data.nfce?.chave ?? data.chave,
		qrCode: data.nfce?.qrCode ?? data.qrCode,
		xml: data.nfce?.xml ?? data.xml,
		protocolo: data.nfce?.protocolo ?? data.protocolo,
		serie: data.nfce?.serie,
		numero: data.nfce?.numero,
	};
}

export async function buscarPdvFiscal(idempresa: string, numeropdv: number) {
	return request<{
		numeropdv: number;
		descricao: string | null;
		ativo: boolean;
		ambiente: number;
		csc_id: string | null;
		csc_token: string | null;
		cnpj: string | null;
		uf: string | null;
		serie: string;
		numeroproximo: number;
		certificado: {
			apelido: string;
			cnpjcertificado: string;
			validadeinicio: string | null;
			validadefim: string | null;
			pfxBase64: string;
			senha: string;
		} | null;
	}>(`/empresas/${idempresa}/pdv-fiscal?numeropdv=${numeropdv}`);
}

export type TerminalPdvRemoto = {
	id: string;
	numeropdv: number;
	descricao: string | null;
	ativo: boolean;
	serie: string;
	numeroproximo: number;
};

export async function listarTerminaisPdv(idempresa: string) {
	const data = await request<{ data: TerminalPdvRemoto[] }>(
		`/terminais-pdv?idempresa=${encodeURIComponent(idempresa)}`,
	);
	return data.data ?? [];
}

export async function buscarNfceConfig(idempresa: string) {
	return request<{
		ambiente?: number;
		idcsc_homologacao?: string | null;
		csctoken_homologacao?: string | null;
		idcsc_producao?: string | null;
		csctoken_producao?: string | null;
		ultimaidserie?: string | null;
		contingenciaativa?: boolean;
		cnpj?: string | null;
		meiospagamentonfce?: {
			dinheiro?: boolean;
			cartao?: boolean;
			pix?: boolean;
			prepago?: boolean;
		};
	}>(`/empresas/${idempresa}/nfce-configuracao`);
}

export async function transmitirNfceContingencia(body: {
	idempresa: string;
	idvenda?: string;
	xml: string;
	chave?: string;
	serie: number;
	numero: number;
	motivo: string;
	datacontingencia: string;
}) {
	return request<{
		idnotafiscal?: string;
		status?: string;
		protocolo?: string;
		transmitida?: boolean;
		erro?: string;
	}>("/nfce/contingencia/transmitir", {
		method: "POST",
		body,
		timeoutMs: 60000,
	});
}

export type ResultadoEmissaoNfceApi = {
	emitida: boolean;
	idnotafiscal?: string;
	chave?: string;
	qrCode?: string;
	protocolo?: string;
	cStat?: string;
	xMotivo?: string;
	erro?: string;
	xml?: string;
	serie?: string | number;
	numero?: number;
	pendencias?: Array<{ codigo?: string; mensagem: string }>;
};

export async function retransmitirNfceVendaPdv(body: {
	idempresa: string;
	idvenda: string;
}) {
	return request<ResultadoEmissaoNfceApi>(
		`/nfce/venda/${body.idvenda}/retransmitir`,
		{
			method: "POST",
			body: { idempresa: body.idempresa },
			timeoutMs: 60000,
		},
	);
}

export type ResultadoInutilizacaoNfceApi = {
	idnotafiscal: string;
	status: number;
	cStat?: string;
	xMotivo?: string;
	protocolo?: string;
};

export async function inutilizarNfceVendaPdv(body: {
	idempresa: string;
	idvenda: string;
	justificativa: string;
}) {
	return request<ResultadoInutilizacaoNfceApi>(
		`/nfce/venda/${body.idvenda}/inutilizar`,
		{
			method: "POST",
			body: {
				idempresa: body.idempresa,
				justificativa: body.justificativa,
			},
			timeoutMs: 60000,
		},
	);
}

export async function registrarInutilizacaoNumeracaoNfce(body: {
	idempresa: string;
	serie: number;
	numero: number;
	justificativa: string;
	idvenda?: string;
}) {
	return request<ResultadoInutilizacaoNfceApi>("/nfce/numeracao/inutilizar", {
		method: "POST",
		body: {
			idempresa: body.idempresa,
			serie: body.serie,
			numero: body.numero,
			justificativa: body.justificativa,
			...(body.idvenda ? { idvenda: body.idvenda } : {}),
		},
		timeoutMs: 60000,
	});
}

export type ResultadoCancelamentoNfceApi = {
	idnotafiscal: string;
	status: number;
	cStat?: string;
	xMotivo?: string;
	protocolo?: string;
};

export async function cancelarNfceVendaPdv(body: {
	idempresa: string;
	idvenda: string;
	justificativa: string;
}) {
	return request<ResultadoCancelamentoNfceApi>(
		`/nfce/venda/${body.idvenda}/cancelar`,
		{
			method: "POST",
			body: {
				idempresa: body.idempresa,
				justificativa: body.justificativa,
			},
			timeoutMs: 60000,
		},
	);
}

export async function cancelarVendaNaoFiscalPdv(body: {
	idempresa: string;
	idvenda: string;
	motivo?: string | null;
}) {
	return request<{
		idvenda: string;
		titulosCancelados: number;
		movimentosEstornados: number;
		avisos: string[];
	}>(`/vendas-pdv-gourmet/${body.idvenda}/cancelar`, {
		method: "POST",
		body: {
			idempresa: body.idempresa,
			...(body.motivo != null && body.motivo !== ""
				? { motivo: body.motivo }
				: {}),
		},
		timeoutMs: 60000,
	});
}

export const STATUS_CAIXA_ABERTO = 0;
export const STATUS_CAIXA_FECHADO = 1;

export function extrairIdFechamentoCaixa(json: unknown): string | null {
	if (!json || typeof json !== "object") return null;
	const obj = json as Record<string, unknown>;
	const aninhado =
		obj.body && typeof obj.body === "object"
			? (obj.body as Record<string, unknown>)
			: null;
	const id = aninhado?.id ?? obj.id;
	if (id == null || id === "") return null;
	return String(id);
}

export async function criarFechamentoCaixaRemoto(
	body: Record<string, unknown>,
): Promise<string> {
	const json = await request<unknown>("/fechamentos-caixa", {
		method: "POST",
		body,
	});
	const id = extrairIdFechamentoCaixa(json);
	if (!id) {
		throw new ApiError("Retaguarda não devolveu o ID do fechamento de caixa");
	}
	return id;
}

/** @deprecated use criarFechamentoCaixaRemoto */
export async function abrirCaixaRemoto(body: Record<string, unknown>) {
	const id = await criarFechamentoCaixaRemoto(body);
	return { id };
}

export async function buscarConfiguracaoPdvRemota(idempresa: string) {
	return request<{
		venda_sem_estoque?: "0" | "1";
		emitir_nfe55_cnpj?: "0" | "1";
		destacar_ibs_cbs_danfce?: "0" | "1";
	}>(`/configuracao-pdv?idempresa=${encodeURIComponent(idempresa)}`);
}

export async function salvarDestacarIbsCbsDanfceRemota(
	idempresa: string,
	habilitada: boolean,
) {
	return request<{ destacar_ibs_cbs_danfce?: "0" | "1" }>("/configuracao-pdv", {
		method: "PUT",
		body: {
			idempresa,
			destacar_ibs_cbs_danfce: habilitada ? "1" : "0",
		},
	});
}

export async function salvarEmitirNfe55CnpjRemota(
	idempresa: string,
	habilitada: boolean,
) {
	return request<{ emitir_nfe55_cnpj?: "0" | "1" }>("/configuracao-pdv", {
		method: "PUT",
		body: {
			idempresa,
			emitir_nfe55_cnpj: habilitada ? "1" : "0",
		},
	});
}

export async function abrirDanfeNfeRemoto(idnotafiscal: string): Promise<void> {
	const { writeFile } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	const { shell } = await import("electron");
	const authHeaders = await authHeadersForApi();
	const sessao = await obterSessao();
	const headers: Record<string, string> = { ...authHeaders };
	if (sessao.idempresa) {
		headers["x-empresa-id"] = sessao.idempresa;
	}
	const resposta = await fetch(
		`${await baseUrl()}/notas-fiscais/${encodeURIComponent(idnotafiscal)}/danfe`,
		{ headers },
	);
	if (!resposta.ok) {
		throw new ApiError(
			`Falha ao baixar DANFE: HTTP ${resposta.status}`,
			resposta.status,
		);
	}
	const arquivo = join(tmpdir(), `danfe-${idnotafiscal}.pdf`);
	await writeFile(arquivo, Buffer.from(await resposta.arrayBuffer()));
	const erroAbertura = await shell.openPath(arquivo);
	if (erroAbertura) {
		throw new ApiError(erroAbertura, 500);
	}
}

export async function salvarVendaSemEstoqueRemota(
	idempresa: string,
	habilitada: boolean,
) {
	return request<{ venda_sem_estoque?: "0" | "1" }>("/configuracao-pdv", {
		method: "PUT",
		body: {
			idempresa,
			venda_sem_estoque: habilitada ? "1" : "0",
		},
	});
}

export async function atualizarFechamentoCaixaRemoto(
	id: string | number,
	body: Record<string, unknown>,
): Promise<void> {
	await request(`/fechamentos-caixa/${id}`, {
		method: "PUT",
		body,
	});
}
