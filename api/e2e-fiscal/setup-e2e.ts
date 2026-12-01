import type {} from "@fastify/swagger";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, vi } from "vitest";
import { v4 as uuidv4 } from "uuid";
import {
	getActiveFiscalStore,
	resetActiveFiscalStore,
} from "./helpers/in-memory-fiscal-store.js";

// --- Safe non-production environment defaults ---
process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
	process.env.DATABASE_URL ||
	"postgresql://e2e_test:e2e_test@127.0.0.1:59999/e2e_unused";
process.env.DATABASE_DIRECT_URL = process.env.DATABASE_URL;
process.env.NFE_GATEWAY_URL = "http://127.0.0.1:18088";
process.env.NFE_GATEWAY_SECRET = "e2e-gateway-secret";
process.env.NFE_CERT_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.NFE_STORAGE_PATH = path.join(os.tmpdir(), "mais-gestao-e2e-xml");

const originalGlobalFetch = globalThis.fetch;

beforeEach(() => {
	resetActiveFiscalStore();
});

afterEach(() => {
	globalThis.fetch = originalGlobalFetch;
	resetActiveFiscalStore();
});

function limparDigitos(valor: string | number | null | undefined): string {
	return String(valor ?? "").replace(/\D/g, "");
}

// --- Auth & Plan Middlewares ---
vi.mock("@/controllers/middleware/verify-jwt.js", () => ({
	verifyJwt: vi.fn(async (request, reply) => {
		const unauth = request.headers["x-test-unauthenticated"];
		if (unauth === "1" || unauth === "true") {
			return reply.status(401).send({
				error: "Não autorizado",
				code: "UNAUTHORIZED",
			});
		}
		const store = getActiveFiscalStore();
		const userIdHeader = request.headers["x-test-user-id"];
		const userId =
			typeof userIdHeader === "string" && userIdHeader.trim()
				? userIdHeader.trim()
				: store.defaultUserId;
		request.user = {
			id: userId,
			name: "Usuário E2E",
			email: "e2e@maisgestao.local",
			roles: store.defaultRoles,
		};
	}),
}));

vi.mock("@/controllers/middleware/verify-plano.js", () => ({
	verifyPlano: vi.fn(async (request, reply) => {
		if (!request.user) {
			return reply.status(401).send({
				error: "Não autorizado",
				code: "UNAUTHORIZED",
			});
		}
	}),
	requireFeature: vi.fn((feature: string) => {
		return async (
			request: { user?: unknown; headers: Record<string, unknown> },
			reply: { status: (code: number) => { send: (body: unknown) => unknown } },
		) => {
			if (!request.user) {
				return reply.status(401).send({
					error: "Não autorizado",
					code: "UNAUTHORIZED",
				});
			}
			const denied = request.headers["x-test-deny-feature"];
			if (denied === feature || denied === "*") {
				return reply.status(403).send({
					error: "Funcionalidade não disponível no seu plano",
					code: "PLAN_FEATURE_REQUIRED",
					feature,
				});
			}
		};
	}),
	requireModulo: vi.fn((modulo: string) => {
		return async (
			request: { user?: unknown; headers: Record<string, unknown> },
			reply: { status: (code: number) => { send: (body: unknown) => unknown } },
		) => {
			if (!request.user) {
				return reply.status(401).send({
					error: "Não autorizado",
					code: "UNAUTHORIZED",
				});
			}
			const denied = request.headers["x-test-deny-modulo"];
			if (denied === modulo || denied === "*") {
				return reply.status(403).send({
					error: "Módulo não contratado",
					code: "MODULE_REQUIRED",
					modulo,
				});
			}
		};
	}),
}));

// --- Database Connection Double ---
vi.mock("@/repositories/connection.js", () => {
	const mockTx = {
		select: () => ({
			from: () => ({
				where: () => [],
			}),
		}),
		insert: () => ({
			values: () => ({
				returning: () => [],
				onConflictDoNothing: () => [],
			}),
		}),
		update: () => ({
			set: () => ({
				where: () => ({
					returning: () => [],
				}),
			}),
		}),
		delete: () => ({
			where: () => ({
				returning: () => [],
			}),
		}),
		execute: async (query: unknown) => {
			getActiveFiscalStore().sqlExecutions.push(String(query));
			return { rows: [] };
		},
	};
	const mockDb = {
		...mockTx,
		transaction: async <T>(cb: (tx: typeof mockTx) => Promise<T>): Promise<T> => {
			getActiveFiscalStore().transactionCalls += 1;
			return cb(mockTx);
		},
	};
	const mockDirectPool = {
		connect: async () => ({
			query: async () => ({ rows: [{ adquirido: true }] }),
			release: () => {},
		}),
		end: async () => {},
	};
	return {
		db: mockDb,
		pool: mockDirectPool,
		directPool: mockDirectPool,
		obterMetricasPool: () => ({
			pooled: { total: 0, idle: 0, waiting: 0 },
			direct: { total: 0, idle: 0, waiting: 0 },
		}),
		fecharConexoesBanco: async () => {},
	};
});

// --- Repository Doubles ---
vi.mock("@/repositories/nfe-serie-repositories.js", () => ({
	listarNfeSeriesPorEmpresa: async (
		idempresa: string,
		modelo?: string,
		ambiente?: number,
	) =>
		[...getActiveFiscalStore().nfeSeries.values()].filter(
			(s) =>
				s.idempresa === idempresa &&
				(!modelo || s.modelo === modelo) &&
				(ambiente == null || s.ambiente === ambiente),
		),
	buscarNfeSeriePorId: async (id: string) =>
		getActiveFiscalStore().nfeSeries.get(id),
	buscarNfeSeriePadrao: async (
		idempresa: string,
		modelo = "55",
		ambiente = 1,
	) =>
		[...getActiveFiscalStore().nfeSeries.values()].find(
			(s) =>
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				s.ambiente === ambiente &&
				s.padrao === true &&
				s.ativo === true,
		),
	criarNfeSerie: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().nfeSeries.set(id, reg);
		return reg;
	},
	criarNfeSeries: async (dados: Array<Record<string, unknown>>) =>
		dados.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			getActiveFiscalStore().nfeSeries.set(id, reg);
			return reg;
		}),
	atualizarNfeSerie: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.nfeSeries.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.nfeSeries.set(id, prox);
		return prox;
	},
	excluirNfeSerie: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.nfeSeries.get(id);
		store.nfeSeries.delete(id);
		return atual;
	},
	contarNfeSeriesPorEmpresaModelo: async (
		idempresa: string,
		modelo: string,
		ambiente?: number,
	) =>
		[...getActiveFiscalStore().nfeSeries.values()].filter(
			(s) =>
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				(ambiente == null || s.ambiente === ambiente),
		).length,
	desmarcarSeriesPadrao: async (
		idempresa: string,
		modelo: string,
		ambiente: number,
	) => {
		const store = getActiveFiscalStore();
		for (const [id, s] of store.nfeSeries.entries()) {
			if (
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				s.ambiente === ambiente
			) {
				store.nfeSeries.set(id, { ...s, padrao: false });
			}
		}
	},
	buscarNfeSeriePorNumeroSerie: async (
		idempresa: string,
		modelo: string,
		serie: string,
		ambiente: number,
	) =>
		[...getActiveFiscalStore().nfeSeries.values()].find(
			(s) =>
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				s.serie === serie &&
				s.ambiente === ambiente,
		),
	reservarProximoNumeroSerie: async (id: string) =>
		getActiveFiscalStore().reservarProximoNumeroSerie(id),
	avancarNumeroproximoSerieSeNecessario: async (
		idempresa: string,
		modelo: string,
		serie: string,
		numeroUsado: number,
		ambiente: number,
	) =>
		getActiveFiscalStore().avancarNumeroproximoSerieSeNecessario(
			idempresa,
			modelo,
			serie,
			numeroUsado,
			ambiente,
		),
	buscarNfeSerieDuplicada: async (
		idempresa: string,
		modelo: string,
		serie: string,
		ambiente: number,
		excluirId?: string,
	) =>
		[...getActiveFiscalStore().nfeSeries.values()].find(
			(s) =>
				s.idempresa === idempresa &&
				s.modelo === modelo &&
				s.serie === serie &&
				s.ambiente === ambiente &&
				(!excluirId || s.id !== excluirId),
		),
}));

vi.mock("@/repositories/nota-fiscal-repositories.js", () => ({
	ORDENAR_NOTAS_FISCAIS_CAMPOS: [
		"numeronotafiscal",
		"numero",
		"serie",
		"razaosocial",
		"emissao",
		"entradasaida",
		"valortotalnota",
		"status",
		"chavenfe",
		"numeronfse",
		"tipoambientenfe",
		"datainclusao",
	] as const,
	ORDENAR_NFCE_CAMPOS: [
		"datahoraemissao",
		"datahoraautorizacao",
		"emissao",
		"numeronotafiscal",
		"idvenda",
		"valortotalnota",
		"status",
		"serie",
		"chavenfe",
	] as const,
	criarNotaFiscalComItens: async (notaFiscal: never, itens: never[]) =>
		getActiveFiscalStore().criarNotaFiscalComItens(notaFiscal, itens),
	registrarNotaFiscalContingenciaPdv: async (
		notaFiscal: Record<string, unknown>,
		idvenda: string | undefined,
		numeroUsado: number,
	) => {
		const store = getActiveFiscalStore();
		const { notaFiscal: criada } = store.criarNotaFiscalComItens(
			notaFiscal as never,
			[],
		);
		store.avancarNumeroproximoSerieSeNecessario(
			String(notaFiscal.idempresa),
			"65",
			String(notaFiscal.serie ?? "1"),
			numeroUsado,
			Number(notaFiscal.tipoambientenfe ?? 2),
		);
		if (idvenda) {
			const venda = store.vendasPdv.get(idvenda);
			if (venda && !venda.idnotafiscalnfce) {
				store.vendasPdv.set(idvenda, { ...venda, idnotafiscalnfce: criada.id });
			}
		}
		return criada;
	},
	buscarNotaFiscalPorId: async (id: string) =>
		getActiveFiscalStore().notasFiscais.get(id),
	buscarNotaFiscalNfcePorVendaPdv: async (
		idempresa: string,
		idvenda: string,
	) =>
		[...getActiveFiscalStore().notasFiscais.values()].find(
			(n) =>
				n.idempresa === idempresa &&
				n.modelo === "65" &&
				(n.dadosimportacao as Record<string, unknown> | null)?.idvenda ===
					idvenda,
		),
	listarItensPorNotaFiscal: async (idnotafiscal: string) =>
		getActiveFiscalStore().getNotaItens(idnotafiscal),
	listarNotasFiscaisPorNumeros: async (idempresa: string, numeros: string[]) =>
		[...getActiveFiscalStore().notasFiscais.values()].filter(
			(n) =>
				n.idempresa === idempresa &&
				n.numeronotafiscal != null &&
				numeros.includes(n.numeronotafiscal),
		),
	listarNotasFiscaisPorEmpresa: async (params: {
		idempresa: string;
		page?: number;
		limit?: number;
		status?: number;
		modelo?: string;
		rascunho?: boolean;
	}) => {
		let itens = [...getActiveFiscalStore().notasFiscais.values()].filter(
			(n) => n.idempresa === params.idempresa,
		);
		if (params.modelo) {
			itens = itens.filter((n) => n.modelo === params.modelo);
		}
		if (params.status !== undefined) {
			itens = itens.filter((n) => n.status === params.status);
		}
		if (params.rascunho === false) {
			itens = itens.filter((n) => n.status !== 99);
		}
		return {
			notasFiscais: itens,
			total: itens.length,
			page: params.page ?? 1,
			limit: params.limit ?? 20,
			totalPages: Math.max(1, Math.ceil(itens.length / (params.limit ?? 20))),
		};
	},
	listarNfcePorEmpresa: async (params: {
		idempresa: string;
		page?: number;
		limit?: number;
	}) => {
		const itens = [...getActiveFiscalStore().notasFiscais.values()].filter(
			(n) => n.idempresa === params.idempresa && n.modelo === "65",
		);
		return {
			notas: itens,
			total: itens.length,
			page: params.page ?? 1,
			limit: params.limit ?? 20,
			totalPages: 1,
		};
	},
	atualizarNotaFiscal: async (id: string, dados: Record<string, unknown>) =>
		getActiveFiscalStore().atualizarNotaFiscal(id, dados as never),
	substituirItensNotaFiscal: async (idnotafiscal: string, itens: never[]) =>
		getActiveFiscalStore().substituirItensNotaFiscal(idnotafiscal, itens),
	excluirNotaFiscal: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.notasFiscais.get(id);
		store.notasFiscais.delete(id);
		for (const [itemId, item] of store.notasFiscaisItens.entries()) {
			if (item.idnotafiscal === id) {
				store.notasFiscaisItens.delete(itemId);
			}
		}
		return atual;
	},
	buscarNotaFiscalRascunhoPorId: async (id: string, idempresa: string) => {
		const nota = getActiveFiscalStore().notasFiscais.get(id);
		if (!nota || nota.idempresa !== idempresa || nota.status !== 99) {
			return undefined;
		}
		return nota;
	},
	buscarNotaFiscalNfcePorSerieNumero: async (
		idempresa: string,
		serie: string | number,
		numero: string | number,
		tipoambientenfe?: number | null,
	) =>
		getActiveFiscalStore().buscarNotaFiscalNfcePorSerieNumero(
			idempresa,
			serie,
			numero,
			tipoambientenfe,
		),
	listarNfceAguardandoConciliacao: async (limite = 20) =>
		[...getActiveFiscalStore().notasFiscais.values()]
			.filter(
				(n) =>
					n.modelo === "65" &&
					((n.status != null && [91, 92, 93, 94].includes(n.status)) ||
						(n.status === 110 &&
							n.codigostatusprotocolonfe != null &&
							[204, 539].includes(n.codigostatusprotocolonfe))),
			)
			.slice(0, limite),
	buscarNotaFiscalPorChaveNfe: async (
		idempresa: string,
		chavenfe: string,
		excluirId?: string,
	) =>
		getActiveFiscalStore().buscarNotaFiscalPorChaveNfe(
			idempresa,
			chavenfe,
			excluirId,
		),
	buscarNotasFiscaisPorChavesNfe: async (
		idempresa: string,
		chaves: string[],
	) => {
		const mapa = new Map<string, { id: string; status: number }>();
		for (const ch of chaves) {
			const nota = getActiveFiscalStore().buscarNotaFiscalPorChaveNfe(
				idempresa,
				ch,
			);
			if (nota?.chavenfe && nota.status !== null) {
				mapa.set(nota.chavenfe, { id: nota.id, status: nota.status });
			}
		}
		return mapa;
	},
	buscarItemNotaFiscalPorId: async (id: string, idnotafiscal: string) => {
		const item = getActiveFiscalStore().notasFiscaisItens.get(id);
		return item && item.idnotafiscal === idnotafiscal ? item : undefined;
	},
	atualizarItemNotaFiscal: async (
		id: string,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.notasFiscaisItens.get(id);
		if (!atual) return undefined;
		const atualizado = { ...atual, ...dados } as typeof atual;
		store.notasFiscaisItens.set(id, atualizado);
		return atualizado;
	},
	finalizarRascunhoNotaFiscal: async (
		id: string,
		dadosNota: Record<string, unknown>,
		itens: Array<Record<string, unknown> & { id: string }>,
	) =>
		getActiveFiscalStore().finalizarRascunhoNotaFiscal(
			id,
			dadosNota as never,
			itens as never,
		),
	contarNotasFiscaisPorSerie: async (idserie: string) =>
		[...getActiveFiscalStore().notasFiscais.values()].filter(
			(n) => n.idserie === idserie,
		).length,
	buscarUltimoNumeroPorSeries: async (ids: string[]) => {
		const mapa = new Map<string, number>();
		for (const n of getActiveFiscalStore().notasFiscais.values()) {
			if (!n.idserie || !ids.includes(n.idserie)) continue;
			const num = Number(n.numeronotafiscal ?? 0);
			if (Number.isFinite(num)) {
				mapa.set(n.idserie, Math.max(mapa.get(n.idserie) ?? 0, num));
			}
		}
		return mapa;
	},
	listarNotasParaExportacaoXmlContabilidade: async () => [],
	listarNotasRelatorioFiscalCompras: async () => [],
	listarNotasRelatorioFiscalVendas: async () => [],
	listarNotasRelatorioFiscalContabilidade: async () => [],
	listarItensRelatorioFiscal: async () => [],
	contarNotasFiscaisPendentesCorrecao: async () => ({
		total: 0,
		nfce: 0,
		nfe: 0,
	}),
	contarNfcePendentesNoPeriodo: async () => 0,
}));

vi.mock("@/repositories/produtos-repositories.js", () => ({
	ORDENAR_PRODUTOS_CAMPOS: ["codigo", "nome", "descricao"] as const,
	criarProduto: async (dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		store.produtos.set(id, reg);
		return reg;
	},
	buscarProdutoPorId: async (id: string) =>
		getActiveFiscalStore().produtos.get(id),
	listarProdutosPorEmpresa: async () => ({
		produtos: [...getActiveFiscalStore().produtos.values()],
		total: getActiveFiscalStore().produtos.size,
	}),
	buscarProdutoPorCodigoOuEan: async (
		idempresa: string,
		codigo?: number,
		ean?: string,
	) =>
		[...getActiveFiscalStore().produtos.values()].find(
			(p) =>
				p.idempresa === idempresa &&
				((codigo != null && p.codigo === codigo) || (ean != null && p.ean === ean)),
		),
	buscarProdutoPorDescricao: async (idempresa: string, descricao: string) =>
		[...getActiveFiscalStore().produtos.values()].find(
			(p) =>
				p.idempresa === idempresa &&
				(p.descricao === descricao || p.nome === descricao),
		),
	buscarProdutosParaVinculoNf: async () => [],
	buscarProdutoPorNomeOuDescricao: async (idempresa: string, texto: string) =>
		[...getActiveFiscalStore().produtos.values()].find(
			(p) =>
				p.idempresa === idempresa &&
				(p.nome?.toLowerCase().includes(texto.toLowerCase()) ||
					p.descricao?.toLowerCase().includes(texto.toLowerCase())),
		),
	listarProdutosParaExportacaoMgv: async () => [],
	listarTodosProdutosParaExportacao: async () => [],
	contarVariacoesDoProduto: async () => 0,
	atualizarTributacaoVariacoes: async () => {},
	excluirProduto: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.produtos.get(id);
		store.produtos.delete(id);
		return atual;
	},
	atualizarProduto: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.produtos.get(id);
		if (!atual) return undefined;
		const atualizado = { ...atual, ...dados } as typeof atual;
		store.produtos.set(id, atualizado);
		return atualizado;
	},
	buscarProdutosPorIds: async (ids: string[]) => {
		const store = getActiveFiscalStore();
		return ids
			.map((id) => store.produtos.get(id))
			.filter((p): p is NonNullable<typeof p> => p !== undefined);
	},
	atualizarProdutosEmMassa: async () => {},
	listarIdentificadoresProdutos: async () => [],
	persistirImportacaoProdutos: async () => [],
	listarProdutosCatalogoPdv: async () => [],
}));

vi.mock("@/repositories/taxauf-repositories.js", () => ({
	buscarTaxaUfPorId: async (id: string) =>
		getActiveFiscalStore().taxasUf.get(id),
	buscarTaxaUfPorCodigo: async (idempresa: string, codigo: string) =>
		[...getActiveFiscalStore().taxasUf.values()].find(
			(t) => t.idempresa === idempresa && t.codigo === codigo,
		),
	verificarEmpresaPossuiTaxas: async (idempresa: string) =>
		[...getActiveFiscalStore().taxasUf.values()].some(
			(t) => t.idempresa === idempresa,
		),
	criarTaxaUf: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().taxasUf.set(id, reg);
		return reg;
	},
	criarTaxasUfEmLote: async (dados: Array<Record<string, unknown>>) =>
		dados.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			getActiveFiscalStore().taxasUf.set(id, reg);
			return reg;
		}),
	atualizarTaxaUf: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.taxasUf.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.taxasUf.set(id, prox);
		return prox;
	},
	excluirTaxaUf: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.taxasUf.get(id);
		store.taxasUf.delete(id);
		return atual;
	},
	listarTaxaUf: async (params: { idempresa: string }) => {
		const registros = [...getActiveFiscalStore().taxasUf.values()].filter(
			(t) => t.idempresa === params.idempresa,
		);
		return { registros, total: registros.length };
	},
	buscarTaxaUfDuplicada: async () => undefined,
}));

vi.mock("@/repositories/cfop-repositories.js", () => ({
	buscarCfopPorId: async (id: string) => getActiveFiscalStore().cfops.get(id),
	buscarCfopPorCodigo: async (idempresa: string, codigo: string) =>
		[...getActiveFiscalStore().cfops.values()].find(
			(c) => c.idempresa === idempresa && c.codigo === codigo,
		),
	verificarEmpresaPossuiCfops: async (idempresa: string) =>
		[...getActiveFiscalStore().cfops.values()].some(
			(c) => c.idempresa === idempresa,
		),
	criarCfop: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().cfops.set(id, reg);
		return reg;
	},
	criarCfopsEmLote: async (dados: Array<Record<string, unknown>>) =>
		dados.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			getActiveFiscalStore().cfops.set(id, reg);
			return reg;
		}),
	atualizarCfop: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.cfops.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.cfops.set(id, prox);
		return prox;
	},
	excluirCfop: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.cfops.get(id);
		store.cfops.delete(id);
		return atual;
	},
	listarCfops: async (params: { idempresa: string }) => {
		const cfops = [...getActiveFiscalStore().cfops.values()].filter(
			(c) => c.idempresa === params.idempresa,
		);
		return { cfops, total: cfops.length };
	},
}));

vi.mock("@/repositories/entidade-repositories.js", () => ({
	PDV_DEVICE_USER_PREFIX: "pdv-device:",
	ORDENAR_ENTIDADES_CAMPOS: [
		"nome",
		"razaosocial",
		"cnpjcpf",
		"endereco",
		"tipopessoa",
		"indiedest",
		"inscricaoestadual",
		"fornecedor",
		"cliente",
		"criadoem",
		"atualizadoem",
	] as const,
	criarEntidade: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().entidades.set(id, reg);
		return reg;
	},
	buscarEntidadePorId: async (id: string) =>
		getActiveFiscalStore().entidades.get(id),
	buscarEntidadePorCnpj: async (idempresa: string, cnpj: string) => {
		const alvo = limparDigitos(cnpj);
		return [...getActiveFiscalStore().entidades.values()].find(
			(e) => e.idempresa === idempresa && limparDigitos(e.cnpjcpf) === alvo,
		);
	},
	atualizarEntidade: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.entidades.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.entidades.set(id, prox);
		return prox;
	},
	listarDocumentosEntidadesEmpresa: async () => [],
	persistirImportacaoEntidades: async () => [],
	excluirEntidade: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.entidades.get(id);
		store.entidades.delete(id);
		return atual;
	},
	verificarEmailTelefoneDuplicado: async () => null,
	verificarUsuarioPertenceEmpresa: async (
		idusuario: string,
		idempresa: string,
	) => getActiveFiscalStore().verificarUsuarioPertenceEmpresa(idusuario, idempresa),
	buscarEmpresasDoUsuario: async (idusuario: string) => {
		const empresas: string[] = [];
		for (const key of getActiveFiscalStore().usuarioEmpresa) {
			const [uid, eid] = key.split(":");
			if (uid === idusuario && eid) empresas.push(eid);
		}
		return empresas;
	},
	listarEntidades: async (params: { idempresa: string }) => {
		const entidades = [...getActiveFiscalStore().entidades.values()].filter(
			(e) => e.idempresa === params.idempresa,
		);
		return { entidades, total: entidades.length };
	},
	listarTodasEntidadesParaExportacao: async () => [],
}));

vi.mock("@/repositories/empresa-repositories.js", () => ({
	criarEmpresa: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().empresas.set(id, reg);
		return reg;
	},
	buscarEmpresaPorId: async (id: string) =>
		getActiveFiscalStore().empresas.get(id),
	buscarEmpresaPorCnpj: async (cnpj: string) => {
		const alvo = limparDigitos(cnpj);
		return [...getActiveFiscalStore().empresas.values()].find(
			(e) => limparDigitos(e.cnpj) === alvo,
		);
	},
	verificarUsuarioEhProprietario: async () => true,
	buscarEmpresaCobrancaDoProprietario: async () => undefined,
	atualizarEmpresa: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.empresas.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.empresas.set(id, prox);
		return prox;
	},
	atualizarStatusEmpresa: async (id: string, ativo: boolean) => {
		const store = getActiveFiscalStore();
		const atual = store.empresas.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ativo };
		store.empresas.set(id, prox);
		return prox;
	},
	registrarUltimoAcessoEmpresa: (idempresa: string) => {
		const store = getActiveFiscalStore();
		const atual = store.empresas.get(idempresa);
		if (atual) {
			store.empresas.set(idempresa, {
				...atual,
				ultimoacesso: new Date().toISOString(),
			});
		}
	},
	excluirEmpresa: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.empresas.get(id);
		store.empresas.delete(id);
		return atual;
	},
	verificarDadosAssociados: async () => false,
	listarEmpresas: async () => ({
		empresas: [...getActiveFiscalStore().empresas.values()],
		total: getActiveFiscalStore().empresas.size,
	}),
}));

vi.mock("@/repositories/empresa-fiscal-repositories.js", () => ({
	buscarEmpresaFiscalPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().empresasFiscais.values()].find(
			(ef) => ef.idempresa === idempresa,
		),
	criarEmpresaFiscal: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().empresasFiscais.set(id, reg);
		return reg;
	},
	atualizarEmpresaFiscal: async (
		id: string,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.empresasFiscais.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.empresasFiscais.set(id, prox);
		return prox;
	},
}));

vi.mock("@/repositories/certificado-digital-repositories.js", () => ({
	listarCertificadosDigitaisPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().certificadosDigitais.values()].filter(
			(c) => c.idempresa === idempresa,
		),
	buscarCertificadoDigitalPorId: async (id: string) =>
		getActiveFiscalStore().certificadosDigitais.get(id),
	buscarCertificadoDigitalResumoPorId: async (id: string) =>
		getActiveFiscalStore().certificadosDigitais.get(id),
	buscarCertificadoAtivoPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().certificadosDigitais.values()].find(
			(c) => c.idempresa === idempresa && c.ativo === true,
		),
	criarCertificadoDigital: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().certificadosDigitais.set(id, reg);
		return reg;
	},
	excluirCertificadoDigital: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.certificadosDigitais.get(id);
		store.certificadosDigitais.delete(id);
		return atual;
	},
	desativarCertificadosDaEmpresa: async () => {},
	ativarCertificadoDigital: async () => undefined,
}));

vi.mock("@/repositories/nfe-configuracao-repositories.js", () => ({
	buscarNfeConfiguracaoPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().nfeConfiguracoes.values()].find(
			(c) => c.idempresa === idempresa,
		),
	criarNfeConfiguracao: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().nfeConfiguracoes.set(id, reg);
		return reg;
	},
	atualizarNfeConfiguracao: async (
		id: string,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.nfeConfiguracoes.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.nfeConfiguracoes.set(id, prox);
		return prox;
	},
}));

vi.mock("@/repositories/nfce-configuracao-repositories.js", () => ({
	buscarNfceConfiguracaoPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().nfceConfiguracoes.values()].find(
			(c) => c.idempresa === idempresa,
		),
	criarNfceConfiguracao: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().nfceConfiguracoes.set(id, reg);
		return reg;
	},
	atualizarNfceConfiguracao: async (
		id: string,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.nfceConfiguracoes.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.nfceConfiguracoes.set(id, prox);
		return prox;
	},
}));

vi.mock("@/repositories/dav-repositories.js", () => ({
	buscarDavPorId: async (id: string) => getActiveFiscalStore().davs.get(id),
	criarDav: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().davs.set(id, reg);
		return reg;
	},
	atualizarDav: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.davs.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.davs.set(id, prox);
		return prox;
	},
	excluirDav: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.davs.get(id);
		store.davs.delete(id);
		return atual;
	},
	listarDavs: async (params: { idempresa: string }) => {
		const davs = [...getActiveFiscalStore().davs.values()].filter(
			(d) => d.idempresa === params.idempresa,
		);
		return { davs, total: davs.length };
	},
	buscarDavPorNotaFiscal: async (idnotafiscal: string) =>
		[...getActiveFiscalStore().davs.values()].find(
			(d) => d.idnotafiscal === idnotafiscal,
		),
	listarDavsPorNotaFiscal: async (idnotafiscal: string) =>
		[...getActiveFiscalStore().davs.values()].filter(
			(d) => d.idnotafiscal === idnotafiscal,
		),
	buscarDavsPorIds: async (ids: string[]) => {
		const store = getActiveFiscalStore();
		return ids
			.map((id) => store.davs.get(id))
			.filter((d): d is NonNullable<typeof d> => d !== undefined);
	},
}));

vi.mock("@/repositories/dav-item-repositories.js", () => ({
	buscarDavItemPorId: async (id: string) =>
		getActiveFiscalStore().davsItens.get(id),
	listarItensPorDav: async (iddav: string) =>
		[...getActiveFiscalStore().davsItens.values()].filter(
			(i) => i.iddav === iddav,
		),
	criarDavItem: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().davsItens.set(id, reg);
		return reg;
	},
	atualizarDavItem: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.davsItens.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.davsItens.set(id, prox);
		return prox;
	},
	excluirDavItem: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.davsItens.get(id);
		store.davsItens.delete(id);
		return atual;
	},
	somarQuantidadesProvisionadasPorProdutos: async () => new Map<string, number>(),
	somarQuantidadeProvisionadaPorProduto: async () => 0,
}));

vi.mock("@/repositories/dav-item-lote-repositories.js", () => ({
	listarLotesPorDavItem: async (iddavitem: string) =>
		[...getActiveFiscalStore().davsItensLotes.values()].filter(
			(l) => l.iddavitem === iddavitem,
		),
	listarLotesPorDavItens: async (iddavitens: string[]) =>
		[...getActiveFiscalStore().davsItensLotes.values()].filter((l) =>
			iddavitens.includes(l.iddavitem),
		),
	criarDavItemLote: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().davsItensLotes.set(id, reg);
		return reg;
	},
	excluirLotesPorDavItem: async (iddavitem: string) => {
		const store = getActiveFiscalStore();
		for (const [id, l] of store.davsItensLotes.entries()) {
			if (l.iddavitem === iddavitem) store.davsItensLotes.delete(id);
		}
	},
}));

vi.mock("@/repositories/regra-fiscal-repositories.js", () => ({
	listarRegrasFiscais: async () => {
		const registros = [...getActiveFiscalStore().regrasFiscais.values()];
		return { registros, total: registros.length };
	},
	listarRegrasFiscaisValidas: async () =>
		[...getActiveFiscalStore().regrasFiscais.values()].filter(
			(r) => r.status === "validado",
		),
	buscarRegraFiscalPorId: async (id: string) =>
		getActiveFiscalStore().regrasFiscais.get(id),
	buscarRegraFiscalPorRuleId: async (ruleId: string) =>
		[...getActiveFiscalStore().regrasFiscais.values()].find(
			(r) => r.ruleid === ruleId,
		),
	criarRegraFiscal: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().regrasFiscais.set(id, reg);
		return reg;
	},
	atualizarRegraFiscal: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.regrasFiscais.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.regrasFiscais.set(id, prox);
		return prox;
	},
	criarHistoricoRegraFiscal: async (dados: Record<string, unknown>) => dados,
	buscarHistoricoRegraFiscal: async () => undefined,
	listarHistoricoRegraFiscal: async () => [],
	criarAuditoriaFiscalNfe: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().auditoriasFiscais.set(id, reg);
		return reg;
	},
	vincularAuditoriaFiscalNfeNota: async (
		idAuditoria: string,
		idnotafiscal: string,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.auditoriasFiscais.get(idAuditoria);
		if (!atual) return undefined;
		const prox = { ...atual, idnotafiscal };
		store.auditoriasFiscais.set(idAuditoria, prox);
		return prox;
	},
	condicoesRegraFiscal: (valor: unknown) =>
		!valor || typeof valor !== "object" ? {} : valor,
	resultadoRegraFiscal: (valor: unknown) =>
		!valor || typeof valor !== "object" ? {} : valor,
	fontesRegraFiscal: (valor: unknown) => (Array.isArray(valor) ? valor : []),
	statusRegraFiscal: (valor: string) => valor,
}));

vi.mock("@/repositories/cest-repositories.js", () => ({
	buscarCestPorId: async (id: string) => getActiveFiscalStore().cests.get(id),
	buscarCestPorCodigo: async (idempresa: string, codigo: string) =>
		[...getActiveFiscalStore().cests.values()].find(
			(c) => (c.idempresa === idempresa || !c.idempresa) && c.codigo === codigo,
		),
	criarCest: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().cests.set(id, reg);
		return reg;
	},
	criarCestsEmLote: async () => [],
	contarCestsGlobais: async () => getActiveFiscalStore().cests.size,
	atualizarCest: async () => undefined,
	excluirCest: async () => undefined,
	listarCests: async () => ({
		cests: [...getActiveFiscalStore().cests.values()],
		total: getActiveFiscalStore().cests.size,
	}),
}));

vi.mock("@/repositories/ncm-repositories.js", () => ({
	buscarNcmPorId: async (id: string) => getActiveFiscalStore().ncms.get(id),
	buscarNcmPorCodigo: async (idempresa: string, codigo: string) =>
		[...getActiveFiscalStore().ncms.values()].find(
			(n) => (n.idempresa === idempresa || !n.idempresa) && n.codigo === codigo,
		),
	criarNcm: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().ncms.set(id, reg);
		return reg;
	},
	atualizarNcm: async () => undefined,
	excluirNcm: async () => undefined,
	listarNcms: async () => ({
		ncms: [...getActiveFiscalStore().ncms.values()],
		total: getActiveFiscalStore().ncms.size,
	}),
}));

vi.mock("@/repositories/unidade-medida-repositories.js", () => ({
	ORDENAR_UNIDADE_MEDIDA_CAMPOS: [
		"codigo",
		"nome",
		"origem",
		"casasdecimais",
		"tipovalor",
	] as const,
	buscarUnidadeMedidaPorId: async (id: string) =>
		getActiveFiscalStore().unidadesMedida.get(id),
	buscarUnidadeMedidaPorSigla: async (idempresa: string, sigla: string) =>
		[...getActiveFiscalStore().unidadesMedida.values()].find(
			(u) =>
				(u.idempresa === idempresa || !u.idempresa) &&
				u.codigo?.toUpperCase() === sigla.toUpperCase(),
		),
	criarUnidadeMedida: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().unidadesMedida.set(id, reg);
		return reg;
	},
	atualizarUnidadeMedida: async () => undefined,
	excluirUnidadeMedida: async () => undefined,
	listarUnidadesMedida: async () => ({
		unidadesMedida: [...getActiveFiscalStore().unidadesMedida.values()],
		total: getActiveFiscalStore().unidadesMedida.size,
	}),
	listarUnidadesMedidaPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().unidadesMedida.values()].filter(
			(u) => u.idempresa === idempresa,
		),
}));

vi.mock("@/repositories/tipo-documento-financeiro-repositories.js", () => ({
	ORDENAR_TIPOS_DOCUMENTO_FINANCEIRO_CAMPOS: [
		"descricao",
		"formapagamentonfe",
		"prazodias",
		"aprazo",
		"integracaixabanco",
	] as const,
	buscarTipoDocumentoFinanceiroPorId: async (id: string) =>
		getActiveFiscalStore().tiposDocumentoFinanceiro.get(id),
	criarTipoDocumentoFinanceiro: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().tiposDocumentoFinanceiro.set(id, reg);
		return reg;
	},
	atualizarTipoDocumentoFinanceiro: async () => undefined,
	excluirTipoDocumentoFinanceiro: async () => undefined,
	listarTiposDocumentoFinanceiro: async () => ({
		tiposDocumentoFinanceiro: [
			...getActiveFiscalStore().tiposDocumentoFinanceiro.values(),
		],
		total: getActiveFiscalStore().tiposDocumentoFinanceiro.size,
	}),
	listarTiposDocumentoFinanceiroAtivos: async (idempresa: string) =>
		[...getActiveFiscalStore().tiposDocumentoFinanceiro.values()].filter(
			(t) => t.idempresa === idempresa,
		),
	verificarEmpresaPossuiTiposDocumentoFinanceiro: async () => true,
	criarTiposDocumentoFinanceiroEmLote: async () => [],
}));

vi.mock("@/repositories/condicao-pagamento-repositories.js", () => ({
	ORDENAR_CONDICOES_PAGAMENTO_CAMPOS: [
		"codigo",
		"descricao",
		"parcelas",
		"prazos",
		"escopo",
		"inativo",
	] as const,
	buscarCondicaoPagamentoPorId: async (id: string) =>
		getActiveFiscalStore().condicoesPagamento.get(id),
	criarCondicaoPagamento: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().condicoesPagamento.set(id, reg);
		return reg;
	},
	atualizarCondicaoPagamento: async () => undefined,
	excluirCondicaoPagamento: async () => undefined,
	listarCondicoesPagamento: async () => ({
		condicoesPagamento: [
			...getActiveFiscalStore().condicoesPagamento.values(),
		],
		total: getActiveFiscalStore().condicoesPagamento.size,
	}),
}));

vi.mock("@/repositories/ibpt-repositories.js", () => ({
	buscarIbptAliquotaPorNcm: async (uf: string, ncm: string) =>
		[...getActiveFiscalStore().ibptAliquotas.values()].find(
			(a) => a.uf === uf && a.ncm === ncm,
		),
	buscarIbptAliquotasPorNcms: async (uf: string, ncms: string[]) => {
		const mapa = new Map<string, unknown>();
		for (const a of getActiveFiscalStore().ibptAliquotas.values()) {
			if (a.uf === uf && ncms.includes(a.ncm)) {
				mapa.set(a.ncm, a);
			}
		}
		return mapa;
	},
	buscarUltimaImportacaoIbptPorUf: async (uf: string) =>
		[...getActiveFiscalStore().ibptImportacoes.values()].find(
			(i) => i.uf === uf,
		),
	registrarImportacaoIbpt: async (dados: Record<string, unknown>) => {
		const id = uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().ibptImportacoes.set(id, reg);
		return reg;
	},
	substituirAliquotasIbptPorUf: async () => {},
	contarAliquotasIbptPorUf: async () => 0,
}));

vi.mock("@/repositories/local-estoque-repositories.js", () => ({
	desmarcarPadraoLocalEstoqueEmpresa: async () => {},
	criarLocalEstoque: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().locaisEstoque.set(id, reg);
		return reg;
	},
	buscarLocalEstoquePorId: async (id: string) =>
		getActiveFiscalStore().locaisEstoque.get(id),
	buscarPrimeiroLocalEstoqueEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().locaisEstoque.values()].find(
			(l) => l.idempresa === idempresa,
		),
	garantirLocalEstoqueEmpresa: async (idempresa: string) => {
		const store = getActiveFiscalStore();
		const existente = [...store.locaisEstoque.values()].find(
			(l) => l.idempresa === idempresa,
		);
		if (existente) return { local: existente, criado: false };
		const id = uuidv4();
		const novo = {
			id,
			idempresa,
			nome: "Estoque Padrão",
			padrao: true,
			ativo: true,
			criadoem: new Date().toISOString(),
			atualizadoem: new Date().toISOString(),
		} as never;
		store.locaisEstoque.set(id, novo);
		return { local: novo, criado: true };
	},
	atualizarLocalEstoque: async () => undefined,
	excluirLocalEstoque: async () => undefined,
	listarLocaisEstoque: async () => ({
		locaisEstoque: [...getActiveFiscalStore().locaisEstoque.values()],
		total: getActiveFiscalStore().locaisEstoque.size,
	}),
}));

vi.mock("@/repositories/nota-fiscal-item-lote-repositories.js", () => ({
	criarNotaFiscalItemLotes: async (registros: Array<Record<string, unknown>>) => {
		const store = getActiveFiscalStore();
		return registros.map((r) => {
			const id = (r.id as string) || uuidv4();
			const reg = { ...r, id } as never;
			store.notasFiscaisItensLotes.set(id, reg);
			return reg;
		});
	},
	listarLotesPorItemNota: async (idnotafiscalitem: string) =>
		[...getActiveFiscalStore().notasFiscaisItensLotes.values()].filter(
			(l) => l.idnotafiscalitem === idnotafiscalitem,
		),
	listarLotesPorItensNota: async (idsItens: string[]) =>
		[...getActiveFiscalStore().notasFiscaisItensLotes.values()].filter((l) =>
			idsItens.includes(l.idnotafiscalitem),
		),
	excluirLotesPorItensNota: async () => {},
	substituirLotesItemNota: async (
		idnotafiscalitem: string,
		_idempresa: string,
		registros: Array<Record<string, unknown>>,
	) => {
		const store = getActiveFiscalStore();
		for (const [id, l] of store.notasFiscaisItensLotes.entries()) {
			if (l.idnotafiscalitem === idnotafiscalitem) {
				store.notasFiscaisItensLotes.delete(id);
			}
		}
		return registros.map((r) => {
			const id = (r.id as string) || uuidv4();
			const reg = { ...r, id, idnotafiscalitem } as never;
			store.notasFiscaisItensLotes.set(id, reg);
			return reg;
		});
	},
}));

vi.mock("@/repositories/lote-repositories.js", () => ({
	buscarLotePorId: async (id: string) => getActiveFiscalStore().lotes.get(id),
	buscarLotePorNumero: async (
		idempresa: string,
		idproduto: string,
		numero: string,
	) =>
		[...getActiveFiscalStore().lotes.values()].find(
			(l) =>
				l.idempresa === idempresa &&
				l.idproduto === idproduto &&
				l.numero === numero,
		),
	criarLote: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().lotes.set(id, reg);
		return reg;
	},
	atualizarLote: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.lotes.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.lotes.set(id, prox);
		return prox;
	},
	listarLotesPorProduto: async (idempresa: string, idproduto: string) =>
		[...getActiveFiscalStore().lotes.values()].filter(
			(l) => l.idempresa === idempresa && l.idproduto === idproduto,
		),
	somarSaldoLotesProduto: async () => 0,
	aplicarDeltaSaldoLote: async (
		id: string,
		deltaOp: number,
		deltaFiscal: number,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.lotes.get(id);
		if (!atual) return { ok: false, motivo: "Lote não encontrado" };
		const prox = {
			...atual,
			quantidade: String(Number(atual.quantidade ?? 0) + deltaOp),
			quantidadefiscal: String(Number(atual.quantidadefiscal ?? 0) + deltaFiscal),
		};
		store.lotes.set(id, prox);
		return { ok: true, lote: prox };
	},
}));

vi.mock("@/repositories/nota-fiscal-xml-repositories.js", () => ({
	buscarNotaFiscalXmlPorNota: async (idnotafiscal: string) =>
		[...getActiveFiscalStore().notasFiscaisXmls.values()].find(
			(x) => x.idnotafiscal === idnotafiscal,
		),
	criarNotaFiscalXml: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().notasFiscaisXmls.set(id, reg);
		return reg;
	},
	atualizarNotaFiscalXml: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.notasFiscaisXmls.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.notasFiscaisXmls.set(id, prox);
		return prox;
	},
	arquivarNotaFiscalXmlSeNaoExistir: async (dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const existente = [...store.notasFiscaisXmls.values()].find(
			(x) => x.idnotafiscal === dados.idnotafiscal && x.tipoxml === dados.tipoxml,
		);
		if (existente) return existente;
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		store.notasFiscaisXmls.set(id, reg);
		return reg;
	},
	listarXmlsPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().notasFiscaisXmls.values()].filter(
			(x) => x.idempresa === idempresa,
		),
}));

vi.mock("@/repositories/auditoria-repositories.js", () => ({
	ORDENAR_AUDITORIA_CAMPOS: [
		"acao",
		"recurso",
		"nomeusuario",
		"criadoem",
		"idrecurso",
		"nomeempresa",
	] as const,
	criarAuditoria: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().auditorias.set(id, reg);
		return reg;
	},
	buscarAuditoriaPorRecurso: async () => [],
	excluirAuditoria: async () => undefined,
	listarAuditorias: async () => ({ auditorias: [], total: 0 }),
}));

vi.mock("@/repositories/dominio-envio-repositories.js", () => ({
	buscarDominioEnvioPorId: async (id: string) =>
		getActiveFiscalStore().dominioEnvios.get(id),
	buscarDominioEnvioPorNotaETipo: async (
		idnotafiscal: string,
		tipo: string,
	) =>
		[...getActiveFiscalStore().dominioEnvios.values()].find(
			(d) => d.idnotafiscal === idnotafiscal && d.tipo === tipo,
		),
	criarDominioEnvio: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().dominioEnvios.set(id, reg);
		return reg;
	},
	atualizarDominioEnvio: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.dominioEnvios.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.dominioEnvios.set(id, prox);
		return prox;
	},
	reivindicarDominioEnvio: async () => undefined,
	listarDominioEnviosPorEmpresa: async () => ({ envios: [], total: 0 }),
	listarDominioEnviosPendentes: async () => [],
	listarDominioEnviosAguardandoProcessamento: async () => [],
}));

vi.mock("@/repositories/dominio-integracao-repositories.js", () => ({
	buscarDominioIntegracaoPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().dominioIntegracoes.values()].find(
			(d) => d.idempresa === idempresa,
		),
	criarDominioIntegracao: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().dominioIntegracoes.set(id, reg);
		return reg;
	},
	atualizarDominioIntegracao: async () => undefined,
}));

vi.mock("@/repositories/movimento-estoque-repositories.js", () => ({
	criarMovimentoEstoque: async (dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const id = (dados.id as number) || store.nextMovimentoId++;
		const reg = { ...dados, id } as never;
		store.movimentosEstoque.set(id, reg);
		return reg;
	},
	buscarMovimentoEstoquePorId: async (id: number) =>
		getActiveFiscalStore().movimentosEstoque.get(id),
	listarMovimentosEstoquePorDocumento: async (idnotafiscal: string) =>
		[...getActiveFiscalStore().movimentosEstoque.values()].filter(
			(m) => m.idoriginal === idnotafiscal,
		),
	listarMovimentosEstoquePorIdOriginal: async (idoriginal: string) =>
		[...getActiveFiscalStore().movimentosEstoque.values()].filter(
			(m) => m.idoriginal === idoriginal,
		),
	excluirMovimentosEstoquePorIdOriginal: async (idoriginal: string) => {
		const store = getActiveFiscalStore();
		for (const [id, m] of store.movimentosEstoque.entries()) {
			if (m.idoriginal === idoriginal) store.movimentosEstoque.delete(id);
		}
	},
	atualizarMovimentoEstoque: async () => undefined,
	excluirMovimentoEstoque: async () => undefined,
	listarMovimentosEstoque: async () => ({ movimentos: [], total: 0 }),
	listarHistoricoMovimentosProduto: async () => [],
}));

vi.mock("@/repositories/custo-produto-repositories.js", () => ({
	garantirColunasCustoProduto: async () => {},
	criarCustoProduto: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().custosProdutos.set(id, reg);
		return reg;
	},
	criarCustosProdutoEmLote: async (dados: Array<Record<string, unknown>>) =>
		dados.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			getActiveFiscalStore().custosProdutos.set(id, reg);
			return reg;
		}),
	buscarCustoProdutoPorId: async (id: string) =>
		getActiveFiscalStore().custosProdutos.get(id),
	listarCustosPorProduto: async () => ({ custos: [], total: 0 }),
	listarHistoricoComposicaoPorProduto: async () => ({ custos: [], total: 0 }),
	buscarUltimoCustoProduto: async (idproduto: string) =>
		[...getActiveFiscalStore().custosProdutos.values()].find(
			(c) => c.idproduto === idproduto,
		),
	excluirCustoProduto: async () => undefined,
	excluirCustosProdutoPorNotaFiscal: async (idnotafiscal: string) => {
		const store = getActiveFiscalStore();
		for (const [id, c] of store.custosProdutos.entries()) {
			if (c.idnotafiscal === idnotafiscal) store.custosProdutos.delete(id);
		}
	},
	registrarCustosNfEmTransacao: async (
		custos: Array<Record<string, unknown>>,
		atualizacoesProdutos: Array<{ idproduto: string } & Record<string, unknown>>,
	) => {
		const store = getActiveFiscalStore();
		const criados = custos.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			store.custosProdutos.set(id, reg);
			return reg;
		});
		for (const patch of atualizacoesProdutos) {
			const prod = store.produtos.get(patch.idproduto);
			if (prod) {
				store.produtos.set(patch.idproduto, { ...prod, ...patch } as typeof prod);
			}
		}
		return criados;
	},
}));

vi.mock("@/repositories/financeiro-repositories.js", () => ({
	ORDENAR_FINANCEIROS_CAMPOS: [
		"documento",
		"tipodocumentodescricao",
		"emitente",
		"nomecliente",
		"historico",
		"parcela",
		"status",
		"emissao",
		"vencimento",
		"valor",
		"saldo",
	] as const,
	criarFinanceiro: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().financeiros.set(id, reg);
		return reg;
	},
	criarFinanceiros: async (dados: Array<Record<string, unknown>>) =>
		dados.map((d) => {
			const id = (d.id as string) || uuidv4();
			const reg = { ...d, id } as never;
			getActiveFiscalStore().financeiros.set(id, reg);
			return reg;
		}),
	buscarFinanceiroPorId: async (id: string) =>
		getActiveFiscalStore().financeiros.get(id),
	buscarFinanceiroPorNossoNumero: async () => undefined,
	deletarFinanceiro: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.financeiros.get(id);
		store.financeiros.delete(id);
		return atual;
	},
	atualizarFinanceiro: async (id: string, dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const atual = store.financeiros.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.financeiros.set(id, prox);
		return prox;
	},
	buscarFinanceirosPorOrigem: async (
		idempresa: string,
		tipoorigem: number,
		idorigem: string,
	) =>
		[...getActiveFiscalStore().financeiros.values()].filter(
			(f) =>
				f.idempresa === idempresa &&
				f.tipoorigem === tipoorigem &&
				f.idorigem === idorigem,
		),
	excluirFinanceirosPorOrigem: async (
		idempresa: string,
		tipoorigem: number,
		idorigem: string,
	) => {
		const store = getActiveFiscalStore();
		for (const [id, f] of store.financeiros.entries()) {
			if (
				f.idempresa === idempresa &&
				f.tipoorigem === tipoorigem &&
				f.idorigem === idorigem
			) {
				store.financeiros.delete(id);
			}
		}
	},
	listarFinanceiro: async () => ({ financeiros: [], total: 0 }),
}));

vi.mock("@/repositories/conta-corrente-repositories.js", () => ({
	criarContaCorrente: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().contasCorrentes.set(id, reg);
		return reg;
	},
	excluirContaCorrente: async () => undefined,
	buscarContaCorrentePorId: async ({ id }: { id: string }) =>
		getActiveFiscalStore().contasCorrentes.get(id),
	listarContaCorrentePorEmpresa: async (params: { idempresa: string }) => {
		const contas = [...getActiveFiscalStore().contasCorrentes.values()].filter(
			(c) => c.idempresa === params.idempresa,
		);
		return { contas, total: contas.length };
	},
	atualizaContaCorrente: async () => undefined,
	verificarContaCorrentePertenceEmpresa: async () => true,
	buscarContaCorrenteCaixaPadrao: async (idempresa: string) =>
		[...getActiveFiscalStore().contasCorrentes.values()].find(
			(c) => c.idempresa === idempresa,
		),
	criarContaCorrenteCaixaPadrao: async (idempresa: string) => {
		const id = uuidv4();
		const reg = {
			id,
			idempresa,
			nome: "Caixa Geral",
			saldoinicial: "0.00",
			ativo: true,
			criadoem: new Date().toISOString(),
			atualizadoem: new Date().toISOString(),
		} as never;
		getActiveFiscalStore().contasCorrentes.set(id, reg);
		return reg;
	},
}));

vi.mock("@/repositories/configuracao-pdv-repositories.js", () => ({
	buscarConfiguracaoPdvPorEmpresa: async (idempresa: string) =>
		getActiveFiscalStore().configuracoesPdv.get(idempresa),
	salvarConfiguracaoPdv: async (dados: { idempresa: string }) => {
		getActiveFiscalStore().configuracoesPdv.set(dados.idempresa, dados as never);
		return dados;
	},
}));

vi.mock("@/repositories/produto-fornecedor-repositories.js", () => ({
	buscarProdutoFornecedorPorCodigo: async (
		idempresa: string,
		identidade: string | undefined,
		codigofornecedor: string,
	) =>
		[...getActiveFiscalStore().produtosFornecedores.values()].find(
			(pf) =>
				pf.idempresa === idempresa &&
				(!identidade || pf.identidade === identidade) &&
				pf.codigofornecedor === codigofornecedor,
		),
	criarProdutoFornecedor: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().produtosFornecedores.set(id, reg);
		return reg;
	},
	vincularProdutoFornecedorSeNaoExistir: async (
		dados: Record<string, unknown>,
	) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().produtosFornecedores.set(id, reg);
		return reg;
	},
}));

vi.mock("@/repositories/proximo-codigo-repositories.js", () => ({
	buscarProximoCodigoProduto: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`produto:${idempresa}`),
	buscarProximoCodigoContaCorrente: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`cc:${idempresa}`),
	buscarProximoCodigoDav: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`dav:${idempresa}`),
	buscarProximoCodigoOrdemServico: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`os:${idempresa}`),
	buscarProximoCodigoHierarquia: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`hierarquia:${idempresa}`)),
	buscarProximoCodigoBanco: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`banco:${idempresa}`)),
	buscarProximoCodigoUnidadeMedida: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`un:${idempresa}`)),
	buscarProximoCodigoCondicaoPagamento: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`cond:${idempresa}`)),
	buscarProximoCodigoTipoContrato: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`tc:${idempresa}`),
	buscarProximoCodigoGrupoContrato: async (idempresa: string) =>
		getActiveFiscalStore().proximoCodigo(`gc:${idempresa}`),
	buscarProximoCodigoEquipamento: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`eq:${idempresa}`)),
	buscarProximoCodigoLocacao: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`loc:${idempresa}`)),
	buscarProximoCodigoContrato: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`ctr:${idempresa}`)),
	buscarProximoCodigoDocumentoFinanceiro: async (idempresa: string) =>
		String(getActiveFiscalStore().proximoCodigo(`doc:${idempresa}`)),
}));

vi.mock("@/repositories/cfop-depara-repositories.js", () => ({
	buscarCfopSaidaPorEntrada: async (
		idempresa: string,
		idcfopentrada: string,
		uf?: string,
	) =>
		[...getActiveFiscalStore().cfopsDepara.values()].find(
			(d) =>
				d.idempresa === idempresa &&
				d.idcfopentrada === idcfopentrada &&
				(!uf || !d.uf || d.uf === uf),
		),
	buscarCfopEntradaPorCodigoSaida: async (
		idempresa: string,
		codigoSaida: string,
		uf?: string,
	) =>
		[...getActiveFiscalStore().cfopsDepara.values()].find(
			(d) =>
				d.idempresa === idempresa &&
				d.codigosaida === codigoSaida &&
				(!uf || !d.uf || d.uf === uf),
		),
	listarCfopDePara: async () => ({
		registros: [...getActiveFiscalStore().cfopsDepara.values()],
		total: getActiveFiscalStore().cfopsDepara.size,
	}),
	buscarCfopDeParaPorId: async (id: string) =>
		getActiveFiscalStore().cfopsDepara.get(id),
	buscarCfopDeParaDuplicado: async () => undefined,
	criarCfopDePara: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().cfopsDepara.set(id, reg);
		return reg;
	},
	atualizarCfopDePara: async () => undefined,
	excluirCfopDePara: async () => undefined,
}));

vi.mock("@/repositories/parametrizacao-tributos-repositories.js", () => ({
	buscarParametrizacaoTributosImportacao: async (params: {
		idempresa: string;
		codigocfopentrada: string;
	}) =>
		[...getActiveFiscalStore().parametrizacoesTributos.values()].find(
			(p) =>
				p.idempresa === params.idempresa &&
				p.codigocfopentrada === params.codigocfopentrada,
		),
	listarParametrizacaoTributos: async () => ({
		registros: [...getActiveFiscalStore().parametrizacoesTributos.values()],
		total: getActiveFiscalStore().parametrizacoesTributos.size,
	}),
	buscarParametrizacaoTributosPorId: async (id: string) =>
		getActiveFiscalStore().parametrizacoesTributos.get(id),
	verificarEmpresaPossuiParametrizacaoTributos: async () => false,
	criarParametrizacaoTributos: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().parametrizacoesTributos.set(id, reg);
		return reg;
	},
	criarParametrizacaoTributosEmLote: async () => [],
	atualizarParametrizacaoTributos: async () => undefined,
	excluirParametrizacaoTributos: async () => undefined,
	buscarParametrizacaoTributosDuplicada: async () => undefined,
}));

vi.mock("@/repositories/venda-pdv-gourmet-repositories.js", () => ({
	buscarVendaPdvGourmetPorId: async (id: string) =>
		getActiveFiscalStore().vendasPdv.get(id),
	buscarVendaPdvGourmetPorNotaFiscalNfce: async (idnotafiscal: string) =>
		[...getActiveFiscalStore().vendasPdv.values()].find(
			(v) => v.idnotafiscalnfce === idnotafiscal,
		),
	buscarVendaPdvGourmetPorIdentidadeLocal: async (
		idempresa: string,
		numeropdv: number,
		idvendalocal: string,
	) =>
		[...getActiveFiscalStore().vendasPdv.values()].find(
			(v) =>
				v.idempresa === idempresa &&
				v.numeropdv === numeropdv &&
				v.idvendalocal === idvendalocal,
		),
	executarComLockVendaPdvLocal: async <T>(
		_idempresa: string,
		_numeropdv: number,
		_idvendalocal: string,
		executar: () => Promise<T>,
	) => executar(),
	criarVendaPdvGourmet: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().vendasPdv.set(id, reg);
		return reg;
	},
	criarOuBuscarVendaPdvGourmet: async (dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		store.vendasPdv.set(id, reg);
		return { registro: reg, criada: true };
	},
	criarVendaPdvGourmetComItens: async (
		dados: Record<string, unknown>,
		itens: Array<Record<string, unknown>>,
	) => {
		const store = getActiveFiscalStore();
		const id = (dados.id as string) || uuidv4();
		const venda = { ...dados, id } as never;
		store.vendasPdv.set(id, venda);
		const itensCriados = itens.map((item) => {
			const itemId = (item.id as string) || uuidv4();
			const reg = { ...item, id: itemId, idvenda: id } as never;
			store.vendasPdvItens.set(itemId, reg);
			return reg;
		});
		return { venda, itens: itensCriados };
	},
	atualizarVendaPdvGourmet: async (
		id: string,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.vendasPdv.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.vendasPdv.set(id, prox);
		return prox;
	},
	excluirVendaPdvGourmet: async (id: string) => {
		const store = getActiveFiscalStore();
		const atual = store.vendasPdv.get(id);
		store.vendasPdv.delete(id);
		return atual;
	},
	listarVendasPdvGourmet: async () => ({
		vendas: [...getActiveFiscalStore().vendasPdv.values()],
		total: getActiveFiscalStore().vendasPdv.size,
	}),
	listarTodasVendasPdvGourmetTurno: async () => [],
}));

vi.mock("@/repositories/venda-pdv-item-repositories.js", () => ({
	buscarVendaPdvItemPorId: async (id: string) =>
		getActiveFiscalStore().vendasPdvItens.get(id),
	criarVendaPdvItem: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().vendasPdvItens.set(id, reg);
		return reg;
	},
	criarOuBuscarVendaPdvItem: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().vendasPdvItens.set(id, reg);
		return reg;
	},
	atualizarVendaPdvItem: async () => undefined,
	excluirVendaPdvItem: async () => undefined,
	listarItensPorVendaPdv: async (idvenda: string) =>
		[...getActiveFiscalStore().vendasPdvItens.values()].filter(
			(i) => i.idvenda === idvenda,
		),
	substituirItensVendaPdv: async (
		idvenda: string,
		itens: Array<Record<string, unknown>>,
	) => {
		const store = getActiveFiscalStore();
		for (const [id, i] of store.vendasPdvItens.entries()) {
			if (i.idvenda === idvenda) store.vendasPdvItens.delete(id);
		}
		return itens.map((item) => {
			const id = (item.id as string) || uuidv4();
			const reg = { ...item, id, idvenda } as never;
			store.vendasPdvItens.set(id, reg);
			return reg;
		});
	},
	listarVendasPdvItem: async () => ({ itens: [], total: 0 }),
}));

vi.mock("@/repositories/terminal-pdv-repositories.js", () => ({
	listarTerminaisPdvPorEmpresa: async (idempresa: string) =>
		[...getActiveFiscalStore().terminaisPdv.values()].filter(
			(t) => t.idempresa === idempresa,
		),
	buscarTerminalPdvPorId: async (id: string) =>
		getActiveFiscalStore().terminaisPdv.get(id),
	buscarTerminalPdvPorNumero: async (idempresa: string, numeropdv: number) =>
		[...getActiveFiscalStore().terminaisPdv.values()].find(
			(t) => t.idempresa === idempresa && t.numeropdv === numeropdv,
		),
	buscarTerminalPdvAtivoPorNumero: async (
		idempresa: string,
		numeropdv: number,
	) =>
		[...getActiveFiscalStore().terminaisPdv.values()].find(
			(t) =>
				t.idempresa === idempresa &&
				t.numeropdv === numeropdv &&
				t.ativo === true,
		),
	buscarTerminalPdvPorSerie: async (idnfeserie: string) =>
		[...getActiveFiscalStore().terminaisPdv.values()].find(
			(t) => t.idnfeserie === idnfeserie,
		),
	criarTerminalPdv: async (dados: Record<string, unknown>) => {
		const id = (dados.id as string) || uuidv4();
		const reg = { ...dados, id } as never;
		getActiveFiscalStore().terminaisPdv.set(id, reg);
		return reg;
	},
	atualizarTerminalPdv: async () => undefined,
	excluirTerminalPdv: async () => undefined,
}));

vi.mock("@/repositories/reconciliacao-nfce-pdv-repositories.js", () => ({
	executarComLockEmissaoNfce: async <T>(
		idempresa: string,
		idvenda: string,
		executar: () => Promise<T>,
	) => {
		const store = getActiveFiscalStore();
		const chave = `nfce-emissao:${idempresa}:${idvenda}`;
		store.lockCalls.push({ tipo: "nfce-emissao", chave });
		if (store.denyLockKeys.has(chave)) {
			return { adquirido: false as const };
		}
		return { adquirido: true as const, resultado: await executar() };
	},
	executarComLockReconciliacaoNfce: async <T>(
		idempresa: string,
		numeropdv: number,
		executar: () => Promise<T>,
	) => {
		const store = getActiveFiscalStore();
		const chave = `nfce-pdv:${idempresa}:${numeropdv}`;
		store.lockCalls.push({ tipo: "nfce-pdv", chave });
		if (store.denyLockKeys.has(chave)) {
			return { adquirido: false as const };
		}
		return { adquirido: true as const, resultado: await executar() };
	},
	buscarVendaParaReconciliacaoNfce: async () => undefined,
	listarDeltaNfcePdv: async () => [],
}));

// --- Remaining transitive repositories ---
vi.mock("@/repositories/apropriacao-centro-custo-repositories.js", () => ({
	listarApropriacoesPorOrigem: async () => [],
	excluirApropriacoesPorOrigem: async () => {},
	inserirApropriacoes: async (linhas: unknown[]) => linhas,
	somarRealizadoPorCentroCusto: async () => 0,
	listarFinanceirosSemApropriacao: async () => [],
	contarOrigensComApropriacao: async () => 0,
}));

vi.mock("@/repositories/auditoria-entrada-nf-repositories.js", () => ({
	buscarNotaCompraConfirmada: async () => undefined,
	listarItensCompraConfirmadaAuditoria: async () => [],
	listarMovimentosPorNotas: async () => [],
}));

vi.mock("@/repositories/budget-centro-custo-repositories.js", () => ({
	criarBudgetCentroCusto: async (dados: Record<string, unknown>) => dados,
	buscarBudgetCentroCustoPorId: async () => undefined,
	listarBudgetsCentroCustoPorAno: async () => [],
	buscarBudgetCentroCustoDuplicado: async () => undefined,
	atualizarBudgetCentroCusto: async () => undefined,
	excluirBudgetCentroCusto: async () => undefined,
	somarLimiteOrcamentoCentroNoPeriodo: async () => 0,
	obterRealizadoCentroCustoPeriodo: async () => 0,
}));

vi.mock("@/repositories/centro-custo-repositories.js", () => ({
	buscarCentroCustoPorId: async (id: string) =>
		getActiveFiscalStore().centrosCusto.get(id),
	criarCentroCusto: async (dados: Record<string, unknown>) => dados,
	atualizarCentroCusto: async () => undefined,
	excluirCentroCusto: async () => undefined,
	listarCentrosCusto: async () => ({ centrosCusto: [], total: 0 }),
	listarTodosCentrosCusto: async () => [],
}));

vi.mock("@/repositories/config-financeiro-empresa-repositories.js", () => ({
	buscarConfigFinanceiroEmpresa: async (idempresa: string) =>
		getActiveFiscalStore().configFinanceirosEmpresa.get(idempresa),
	upsertConfigFinanceiroEmpresa: async (dados: { idempresa: string }) => {
		getActiveFiscalStore().configFinanceirosEmpresa.set(
			dados.idempresa,
			dados as never,
		);
		return dados;
	},
}));

vi.mock("@/repositories/configuracao-email-smtp-repositories.js", () => ({
	buscarConfiguracaoEmailSmtpPorEmpresa: async (idempresa: string) =>
		getActiveFiscalStore().configuracoesEmailSmtp.get(idempresa),
	criarConfiguracaoEmailSmtp: async (dados: Record<string, unknown>) => dados,
	atualizarConfiguracaoEmailSmtp: async () => undefined,
}));

vi.mock("@/repositories/configuracao-usuario-repositories.js", () => ({
	buscarConfiguracaoUsuario: async (idusuario: string) =>
		getActiveFiscalStore().configuracoesUsuario.get(idusuario),
	criarOuAtualizarConfiguracaoUsuario: async (
		idusuario: string,
		dados: Record<string, unknown>,
	) => {
		getActiveFiscalStore().configuracoesUsuario.set(idusuario, dados);
		return dados;
	},
	criarOuAtualizarPreferenciasUiUsuario: async () => ({}),
}));

vi.mock("@/repositories/ficha-producao-repositories.js", () => ({
	ORDENAR_FICHAS_PRODUCAO_CAMPOS: [
		"codigo",
		"nome",
		"ativo",
		"permiteproducaomassa",
		"producaonavenda",
		"atualizadoem",
	] as const,
	criarFichaProducao: async (dados: Record<string, unknown>) => dados,
	criarFichaProducaoItens: async (itens: unknown[]) => itens,
	criarFichaProducaoComItens: async (
		dados: Record<string, unknown>,
		itens: unknown[],
	) => ({ ficha: dados, itens }),
	buscarFichaProducaoPorId: async (id: string) =>
		getActiveFiscalStore().fichasProducao.get(id),
	buscarFichaProducaoAtivaPorProduto: async (
		idempresa: string,
		idprodutoacabado: string,
	) =>
		[...getActiveFiscalStore().fichasProducao.values()].find(
			(f) =>
				f.idempresa === idempresa &&
				f.idprodutoacabado === idprodutoacabado &&
				Number(f.ativo) === 1,
		),
	listarItensFichaProducao: async (idfichaproducao: string) =>
		[...getActiveFiscalStore().fichasProducaoItens.values()].filter(
			(i) => i.idfichaproducao === idfichaproducao,
		),
	listarItensFichaProducaoEnriquecidos: async () => [],
	atualizarFichaProducao: async () => undefined,
	substituirItensFichaProducao: async () => [],
	excluirFichaProducao: async () => undefined,
	listarFichasProducao: async () => ({ fichas: [], total: 0 }),
}));

vi.mock("@/repositories/hierarquia-repositories.js", () => ({
	ORDENAR_HIERARQUIAS_CAMPOS: [
		"codigo",
		"nome",
		"ncm",
		"classe",
		"origem",
		"comissao",
		"enviamobile",
		"codigoparent",
	] as const,
	buscarHierarquiaPorId: async (id: string) =>
		getActiveFiscalStore().hierarquias.get(id),
	criarHierarquia: async (dados: Record<string, unknown>) => dados,
	atualizarHierarquia: async () => undefined,
	excluirHierarquia: async () => undefined,
	listarHierarquias: async () => ({ hierarquias: [], total: 0 }),
	listarHierarquiasPorEmpresa: async () => [],
}));

vi.mock("@/repositories/nfe-inbound-repositories.js", () => ({
	buscarEmpresaNfeSync: async () => undefined,
	obterOuCriarEmpresaNfeSync: async (idempresa: string) => ({
		id: uuidv4(),
		idempresa,
	}),
	atualizarEmpresaNfeSync: async () => undefined,
	tentarMarcarSincronizando: async () => true,
	liberarSincronizando: async () => {},
	upsertNfeInboundDocumento: async (dados: Record<string, unknown>) => dados,
	atualizarStatusManifestacaoPorChave: async () => undefined,
	buscarNfeInboundDocumentoPorId: async () => undefined,
	buscarNfeInboundDocumentoPorChave: async () => undefined,
	listarNfeInboundDocumentos: async () => ({ documentos: [], total: 0 }),
	atualizarNfeInboundDocumento: async () => undefined,
	liberarNfeInboundDocumentoParaReimportacao: async () => undefined,
	listarEmpresasComSyncInboundHabilitado: async () => [],
	tentarAdquirirLockEmpresa: async () => true,
	liberarLockEmpresa: async () => {},
}));

vi.mock("@/repositories/registro-producao-repositories.js", () => ({
	ORDENAR_PRODUCOES_CAMPOS: [
		"datahora",
		"nome",
		"codigo",
		"quantidadeproduzida",
		"origem",
		"custounitario",
		"custototal",
	] as const,
	criarRegistroProducaoComItens: async (
		dados: Record<string, unknown>,
		itens: unknown[],
	) => ({ registro: dados, itens }),
	buscarRegistroProducaoPorId: async (id: string) =>
		getActiveFiscalStore().registrosProducao.get(id),
	buscarRegistroProducaoVendaAtivo: async () => undefined,
	listarItensRegistroProducao: async () => [],
	listarRegistrosProducao: async () => ({ registros: [], total: 0 }),
}));

vi.mock("@/repositories/saldo-estoque-repositories.js", () => ({
	criarSaldoEstoque: async (dados: Record<string, unknown>) => {
		const store = getActiveFiscalStore();
		const id = (dados.id as number) || store.nextSaldoId++;
		const reg = { ...dados, id } as never;
		store.saldosEstoque.set(id, reg);
		return reg;
	},
	buscarSaldoEstoquePorId: async (id: number) =>
		getActiveFiscalStore().saldosEstoque.get(id),
	atualizarSaldoEstoque: async (
		id: number,
		dados: Record<string, unknown>,
	) => {
		const store = getActiveFiscalStore();
		const atual = store.saldosEstoque.get(id);
		if (!atual) return undefined;
		const prox = { ...atual, ...dados } as typeof atual;
		store.saldosEstoque.set(id, prox);
		return prox;
	},
	excluirSaldoEstoque: async () => undefined,
	listarSaldosEstoque: async () => ({ saldos: [], total: 0 }),
	buscarSaldoEstoquePorCodigoProduto: async (
		idempresa: string,
		codigoproduto: string,
	) =>
		[...getActiveFiscalStore().saldosEstoque.values()].find(
			(s) => s.idempresa === idempresa && s.codigoproduto === codigoproduto,
		),
}));
