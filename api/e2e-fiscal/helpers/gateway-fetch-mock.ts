export type GatewayRecordedCall = {
	method: string;
	path: string;
	url: string;
	headers: Record<string, string>;
	body: unknown;
	rawBody: string | null;
	timestamp: number;
};

export type GatewayMockOutcome =
	| {
			type?: "json";
			status?: number;
			body: Record<string, unknown>;
	  }
	| {
			type: "networkError";
			message?: string;
	  }
	| {
			type: "timeout";
			message?: string;
	  };

export type GatewayRouteHandler =
	| GatewayMockOutcome
	| Record<string, unknown>
	| ((call: GatewayRecordedCall) => GatewayMockOutcome | Record<string, unknown> | Promise<GatewayMockOutcome | Record<string, unknown>>);

export type GatewayFetchMockController = {
	fetch: typeof globalThis.fetch;
	calls: GatewayRecordedCall[];
	getCallsFor: (pathPrefixOrExact: string) => GatewayRecordedCall[];
	lastPayload: <T = Record<string, unknown>>(pathPrefixOrExact?: string) => T | undefined;
	enqueue: (routeKey: string, handler: GatewayRouteHandler) => void;
	setRoute: (routeKey: string, handler: GatewayRouteHandler) => void;
	resetCalls: () => void;
};

function normalizarHeaders(headersInit: RequestInit["headers"]): Record<string, string> {
	const result: Record<string, string> = {};
	if (!headersInit) return result;
	if (headersInit instanceof Headers) {
		headersInit.forEach((value, key) => {
			result[key.toLowerCase()] = value;
		});
		return result;
	}
	if (Array.isArray(headersInit)) {
		for (const [key, value] of headersInit) {
			if (key) result[key.toLowerCase()] = String(value);
		}
		return result;
	}
	for (const [key, value] of Object.entries(headersInit)) {
		if (value !== undefined) {
			result[key.toLowerCase()] = String(value);
		}
	}
	return result;
}

function extrairChaveRota(method: string, pathname: string): string {
	return `${method.toUpperCase()} ${pathname}`;
}

function isMockOutcome(val: unknown): val is GatewayMockOutcome {
	if (!val || typeof val !== "object") return false;
	const rec = val as Record<string, unknown>;
	return (
		rec.type === "networkError" ||
		rec.type === "timeout" ||
		rec.type === "json" ||
		("body" in rec && typeof rec.body === "object")
	);
}

function defaultBodyForPath(pathname: string, body: unknown): GatewayMockOutcome {
	const payload = (body && typeof body === "object" ? body : {}) as Record<
		string,
		unknown
	>;
	const payloadNfe = (payload.payloadNfe ?? {}) as Record<string, unknown>;
	const ide = (payloadNfe.ide ?? {}) as Record<string, unknown>;
	const emit = (payloadNfe.emitente ?? {}) as Record<string, unknown>;
	const cnpj = String(emit.cnpj ?? "12345678000190").replace(/\D/g, "").padStart(14, "0").slice(0, 14);
	const serie = String(ide.serie ?? "1").padStart(3, "0").slice(0, 3);
	const nNf = String(ide.nNF ?? "1").padStart(9, "0").slice(0, 9);
	const chaveDefault = `352611${cnpj}55${serie}${nNf}1000000010`;
	const chaveFinal = String(payload.chaveNfe ?? chaveDefault).padEnd(44, "0").slice(0, 44);

	if (pathname === "/health") {
		return {
			status: 200,
			body: { sucesso: true, status: "ok" },
		};
	}

	if (pathname === "/nfe/emissao") {
		const xmlAutorizado = `<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${chaveFinal}" versao="4.00"><ide><cUF>35</cUF><nNF>${Number(ide.nNF ?? 1)}</nNF><serie>${Number(ide.serie ?? 1)}</serie></ide></infNFe></NFe><protNFe versao="4.00"><infProt><tpAmb>2</tpAmb><chNFe>${chaveFinal}</chNFe><dhRecbto>2026-11-26T10:00:00-03:00</dhRecbto><nProt>135260000000001</nProt><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe></nfeProc>`;
		return {
			status: 200,
			body: {
				sucesso: true,
				cStat: "100",
				cStatLote: "104",
				xMotivo: "Autorizado o uso da NF-e",
				chave: chaveFinal,
				protocolo: "135260000000001",
				xmlEnviado: `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe Id="NFe${chaveFinal}" versao="4.00"/></NFe>`,
				xmlAssinado: `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe Id="NFe${chaveFinal}" versao="4.00"/></NFe>`,
				xmlAutorizado,
				xmlRetorno: xmlAutorizado,
			},
		};
	}

	if (pathname === "/sefaz/consulta-chave") {
		return {
			status: 200,
			body: {
				sucesso: true,
				cStat: "100",
				xMotivo: "Autorizado o uso da NF-e",
				chNFe: chaveFinal,
				protNFe: {
					infProt: {
						chNFe: chaveFinal,
						nProt: "135260000000001",
						cStat: "100",
						xMotivo: "Autorizado o uso da NF-e",
					},
				},
				xml: `<retConsSitNFe versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo><chNFe>${chaveFinal}</chNFe><protNFe versao="4.00"><infProt><chNFe>${chaveFinal}</chNFe><nProt>135260000000001</nProt><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe></retConsSitNFe>`,
			},
		};
	}

	if (pathname === "/nfe/carta-correcao" || pathname === "/nfe/cce") {
		return {
			status: 200,
			body: {
				sucesso: true,
				cStat: "135",
				cStatLote: "128",
				xMotivo: "Evento registrado e vinculado a NF-e",
				protocolo: "135260000000110",
				dataHoraEvento: "2026-11-26T10:05:00-03:00",
				xmlEvento: "<evento versao=\"1.00\"/>",
				xmlProtocolado: "<procEventoNFe versao=\"1.00\"/>",
			},
		};
	}

	if (pathname === "/nfe/emissao/preview-danfe") {
		return {
			status: 200,
			body: {
				sucesso: true,
				pdfBase64: Buffer.from("%PDF-1.4\n%E2E-PREVIEW\n%%EOF").toString("base64"),
			},
		};
	}

	if (pathname === "/nfe/cancelar" || pathname === "/nfe/inutilizar") {
		return {
			status: 200,
			body: {
				sucesso: true,
				cStat: "135",
				cStatLote: "128",
				xMotivo: "Evento registrado e vinculado",
				protocolo: "135260000000101",
				xmlRetorno: "<retEnvEvento/>",
				xmlProtocolado: "<procEventoNFe/>",
			},
		};
	}

	return {
		status: 404,
		body: {
			sucesso: false,
			erro: `Rota não encontrada no gateway mock: ${pathname}`,
		},
	};
}

export function createGatewayFetchMock(
	initialRoutes: Record<string, GatewayRouteHandler> = {},
): GatewayFetchMockController {
	const routes = new Map<string, GatewayRouteHandler>();
	const queues = new Map<string, GatewayRouteHandler[]>();
	const calls: GatewayRecordedCall[] = [];

	for (const [k, v] of Object.entries(initialRoutes)) {
		routes.set(k, v);
	}

	function resolverHandler(method: string, pathname: string): GatewayRouteHandler | undefined {
		const exactKey = extrairChaveRota(method, pathname);
		const queuedExact = queues.get(exactKey);
		if (queuedExact && queuedExact.length > 0) {
			return queuedExact.shift();
		}
		const queuedPath = queues.get(pathname);
		if (queuedPath && queuedPath.length > 0) {
			return queuedPath.shift();
		}
		return routes.get(exactKey) ?? routes.get(pathname);
	}

	const fetchMock: typeof globalThis.fetch = async (input, init) => {
		const urlString =
			typeof input === "string"
				? input
				: input instanceof URL
					? input.toString()
					: input.url;
		const parsedUrl = new URL(urlString, "http://127.0.0.1:18088");

		// Offline stub for IBGE / BrasilAPI locality lookups (never recorded as gateway calls)
		if (
			parsedUrl.hostname === "servicodados.ibge.gov.br" ||
			parsedUrl.hostname === "brasilapi.com.br"
		) {
			if (parsedUrl.pathname.includes("municipios")) {
				const isIbge = parsedUrl.hostname === "servicodados.ibge.gov.br";
				const municipios = isIbge
					? [
							{ id: 3550308, nome: "São Paulo" },
							{ id: 3106200, nome: "Belo Horizonte" },
						]
					: [
							{ codigo_ibge: "3550308", nome: "São Paulo" },
							{ codigo_ibge: "3106200", nome: "Belo Horizonte" },
						];
				return new Response(JSON.stringify(municipios), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				});
			}
			return new Response(JSON.stringify({}), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			});
		}

		const method = (
			init?.method ??
			(input instanceof Request ? input.method : "GET")
		).toUpperCase();
		const headers = normalizarHeaders(
			init?.headers ?? (input instanceof Request ? input.headers : undefined),
		);

		let rawBody: string | null = null;
		let body: unknown = undefined;
		if (typeof init?.body === "string") {
			rawBody = init.body;
			try {
				body = JSON.parse(init.body);
			} catch {
				body = init.body;
			}
		} else if (init?.body != null) {
			rawBody = String(init.body);
			body = init.body;
		}

		const recorded: GatewayRecordedCall = {
			method,
			path: parsedUrl.pathname,
			url: parsedUrl.toString(),
			headers,
			body,
			rawBody,
			timestamp: Date.now(),
		};
		calls.push(recorded);

		const handler = resolverHandler(method, parsedUrl.pathname);
		const resolved =
			typeof handler === "function"
				? await handler(recorded)
				: handler ?? defaultBodyForPath(parsedUrl.pathname, body);

		const outcome: GatewayMockOutcome = isMockOutcome(resolved)
			? resolved
			: { status: 200, body: resolved };

		if (outcome.type === "networkError") {
			throw new TypeError(outcome.message ?? "fetch failed");
		}

		if (outcome.type === "timeout") {
			const err = new Error(outcome.message ?? "The operation was aborted");
			err.name = "AbortError";
			throw err;
		}

		const status = outcome.status ?? 200;
		return new Response(JSON.stringify(outcome.body), {
			status,
			headers: { "Content-Type": "application/json" },
		});
	};

	return {
		fetch: fetchMock,
		calls,
		getCallsFor(pathPrefixOrExact: string) {
			return calls.filter(
				(c) =>
					c.path === pathPrefixOrExact ||
					`${c.method} ${c.path}` === pathPrefixOrExact ||
					c.path.startsWith(pathPrefixOrExact),
			);
		},
		lastPayload<T = Record<string, unknown>>(pathPrefixOrExact?: string) {
			const list = pathPrefixOrExact
				? calls.filter(
						(c) =>
							c.path === pathPrefixOrExact ||
							`${c.method} ${c.path}` === pathPrefixOrExact ||
							c.path.startsWith(pathPrefixOrExact),
					)
				: calls;
			const last = list.at(-1);
			return last?.body as T | undefined;
		},
		enqueue(routeKey: string, handler: GatewayRouteHandler) {
			const list = queues.get(routeKey) ?? [];
			list.push(handler);
			queues.set(routeKey, list);
		},
		setRoute(routeKey: string, handler: GatewayRouteHandler) {
			routes.set(routeKey, handler);
		},
		resetCalls() {
			calls.length = 0;
		},
	};
}

let previousFetch: typeof globalThis.fetch | null = null;

export function installGatewayFetchMock(
	fetchMockOrController: typeof globalThis.fetch | GatewayFetchMockController,
): () => void {
	const original = globalThis.fetch;
	previousFetch = original;
	const fn =
		typeof fetchMockOrController === "function"
			? fetchMockOrController
			: fetchMockOrController.fetch;
	globalThis.fetch = fn;

	return () => {
		if (previousFetch) {
			globalThis.fetch = previousFetch;
			previousFetch = null;
		} else {
			globalThis.fetch = original;
		}
	};
}
