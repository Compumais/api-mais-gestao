export type UrlsCalculadoraRtc = {
	regimeRegular: string;
	simplesNacional: string;
	danfse: string;
};

export type SaudeCalculadorasRtc = {
	regimeRegular: boolean;
	simplesNacional: boolean;
	danfse: boolean;
};

export type AtividadeSimplesRtc = {
	codigo: string;
	descricao: string;
	anexoSemFatorR?: string | null;
	anexoComFatorR?: string | null;
	sujeitaFatorR?: boolean;
	rotuloAnexo?: string | null;
};

export class ErroCalculadoraRtc extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ErroCalculadoraRtc";
	}
}

function urlSemBarra(valor: string | undefined, padrao: string): string {
	return (valor?.trim() || padrao).replace(/\/$/, "");
}

export function calculoRtcHabilitado(): boolean {
	const valor = (process.env.RTC_CALCULO_HABILITADO ?? "").trim().toLowerCase();
	return valor === "1" || valor === "true" || valor === "sim";
}

export function obterUrlsCalculadoraRtc(): UrlsCalculadoraRtc {
	return {
		regimeRegular: urlSemBarra(
			process.env.RTC_REGIME_REGULAR_URL,
			"http://127.0.0.1:8090",
		),
		simplesNacional: urlSemBarra(
			process.env.RTC_SIMPLES_NACIONAL_URL,
			"http://127.0.0.1:8092",
		),
		danfse: urlSemBarra(process.env.RTC_DANFSE_URL, "http://127.0.0.1:8093"),
	};
}

function mensagemConexao(nome: string, url: string, erro: unknown): string {
	const bruta =
		erro instanceof Error ? erro.message : "falha de rede";
	const texto = bruta.toLowerCase();
	if (
		texto.includes("fetch failed") ||
		texto.includes("econnrefused") ||
		texto.includes("enotfound") ||
		texto.includes("network")
	) {
		return `Não foi possível conectar à calculadora ${nome} em ${url}.`;
	}
	if (texto.includes("abort")) {
		return `Tempo esgotado ao aguardar a calculadora ${nome}.`;
	}
	return bruta;
}

async function fetchJson(
	url: string,
	init: RequestInit,
	nome: string,
): Promise<{ status: number; corpo: unknown }> {
	const resposta = await fetch(url, init).catch((erro: unknown) => {
		throw new ErroCalculadoraRtc(mensagemConexao(nome, url, erro));
	});
	const texto = await resposta.text();
	let corpo: unknown = null;
	if (texto.trim()) {
		try {
			corpo = JSON.parse(texto) as unknown;
		} catch {
			corpo = texto;
		}
	}
	return { status: resposta.status, corpo };
}

async function probe(url: string): Promise<boolean> {
	try {
		const resposta = await fetch(url, { method: "GET" });
		return resposta.ok;
	} catch {
		return false;
	}
}

export async function verificarSaudeCalculadorasRtc(): Promise<SaudeCalculadorasRtc> {
	const urls = obterUrlsCalculadoraRtc();
	const [regimeRegular, simplesNacional, danfse] = await Promise.all([
		probe(`${urls.regimeRegular}/api/swagger-ui.html`),
		probe(`${urls.simplesNacional}/api/versao`),
		probe(`${urls.danfse}/health/live`),
	]);
	return { regimeRegular, simplesNacional, danfse };
}

export async function postJsonCalculadora(
	base: string,
	caminho: string,
	corpo: unknown,
	nome: string,
): Promise<unknown> {
	const { status, corpo: resposta } = await fetchJson(
		`${base}${caminho}`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json", Accept: "application/json" },
			body: JSON.stringify(corpo),
		},
		nome,
	);
	if (status >= 400) {
		throw new ErroCalculadoraRtc(
			`Calculadora ${nome} respondeu HTTP ${status}: ${resumirCorpo(resposta)}`,
		);
	}
	return resposta;
}

export async function gerarDanfseRtc(
	xml: string,
	opcoes: { stc: 0 | 1 | 2; canhoto?: boolean },
): Promise<Buffer> {
	const urls = obterUrlsCalculadoraRtc();
	const params = new URLSearchParams({ stc: String(opcoes.stc) });
	if (opcoes.canhoto === false) {
		params.set("canhoto", "false");
	}
	const url = `${urls.danfse}/api/danfse?${params.toString()}`;
	let resposta: Response;
	try {
		resposta = await fetch(url, {
			method: "POST",
			headers: { "Content-Type": "application/xml", Accept: "application/pdf" },
			body: xml,
		});
	} catch (erro) {
		throw new ErroCalculadoraRtc(mensagemConexao("DANFSe", url, erro));
	}
	if (!resposta.ok) {
		const texto = await resposta.text();
		throw new ErroCalculadoraRtc(
			`Gerador DANFSe respondeu HTTP ${resposta.status}: ${texto.slice(0, 300)}`,
		);
	}
	return Buffer.from(await resposta.arrayBuffer());
}

export async function listarAtividadesSimplesRtc(
	data: string,
): Promise<AtividadeSimplesRtc[]> {
	const urls = obterUrlsCalculadoraRtc();
	const url = `${urls.simplesNacional}/api/calculadora/simples-nacional/atividades?data=${encodeURIComponent(data)}`;
	const { status, corpo } = await fetchJson(url, { method: "GET" }, "Simples Nacional");
	if (status >= 400 || !Array.isArray(corpo)) {
		throw new ErroCalculadoraRtc(
			`Calculadora Simples Nacional respondeu HTTP ${status} ao listar atividades.`,
		);
	}
	return corpo.flatMap((item) => {
		if (!item || typeof item !== "object") return [];
		const registro = item as Record<string, unknown>;
		const codigo = typeof registro.codigo === "string" ? registro.codigo : "";
		if (!codigo) return [];
		return [
			{
				codigo,
				descricao:
					typeof registro.descricao === "string" ? registro.descricao : codigo,
				anexoSemFatorR:
					typeof registro.anexoSemFatorR === "string"
						? registro.anexoSemFatorR
						: null,
				anexoComFatorR:
					typeof registro.anexoComFatorR === "string"
						? registro.anexoComFatorR
						: null,
				sujeitaFatorR: registro.sujeitaFatorR === true,
				rotuloAnexo:
					typeof registro.rotuloAnexo === "string" ? registro.rotuloAnexo : null,
			},
		];
	});
}

function resumirCorpo(corpo: unknown): string {
	if (typeof corpo === "string") return corpo.slice(0, 300);
	try {
		return JSON.stringify(corpo).slice(0, 300);
	} catch {
		return "resposta ilegível";
	}
}
