import axios from "axios";
import {
	EMPRESA_SELECIONADA_KEY,
	HEADER_EMPRESA_ID,
} from "@/constants/empresa-constants";
import {
	isErroAcessoBloqueado,
	ROTA_ACESSO_BLOQUEADO,
} from "@/lib/acesso-bloqueado";
import { authClient } from "@/lib/auth-client";
import { limparSessaoFrontend } from "@/lib/auth-session-cookie";
import { getSessionToken, setSessionToken } from "@/lib/auth-token";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
let redirecionandoAcessoBloqueado = false;

function obterEmpresaSelecionadaId(): string | null {
	if (typeof window === "undefined") return null;
	try {
		const stored = localStorage.getItem(EMPRESA_SELECIONADA_KEY);
		if (!stored) return null;
		const parsed = JSON.parse(stored) as { id?: string };
		return typeof parsed?.id === "string" ? parsed.id : null;
	} catch {
		return null;
	}
}

export const api = axios.create({
	baseURL: apiUrl || undefined,
	headers: {
		"Content-Type": "application/json",
	},
	withCredentials: true, // Necessário para enviar cookies do Better Auth
});

api.interceptors.request.use((config) => {
	const token = getSessionToken();
	if (token) {
		config.headers.Authorization = `Bearer ${token}`;
	}

	const idempresa = obterEmpresaSelecionadaId();
	if (idempresa) {
		config.headers[HEADER_EMPRESA_ID] = idempresa;
	}

	return config;
});

// Interceptor para tratar erros de autenticação
api.interceptors.response.use(
	(response) => response,
	async (error) => {
		let data = error.response?.data;
		if (typeof Blob !== "undefined" && data instanceof Blob) {
			try {
				data = JSON.parse(await data.text());
			} catch {
				data = undefined;
			}
		}

		const message =
			(typeof data?.message === "string" && data.message) ||
			(Array.isArray(data?.details) &&
				data.details
					.map((item: { message?: string; path?: string[] }) =>
						item.path?.length
							? `${item.path.join(".")}: ${item.message ?? "inválido"}`
							: item.message,
					)
					.filter(Boolean)
					.join("; ")) ||
			data?.error ||
			error.message ||
			"Erro ao realizar a requisição";

		const erro = new Error(message) as Error & {
			code?: string;
			status?: number;
			relatorioFiscal?: unknown;
			notaExistente?: { id: string; status: number | null; url: string };
		};
		if (typeof error.response?.status === "number") {
			erro.status = error.response.status;
		}
		if (typeof data?.code === "string") {
			erro.code = data.code;
		}
		if (data?.relatorioFiscal) {
			erro.relatorioFiscal = data.relatorioFiscal;
		}
		if (data?.notaExistente) {
			erro.notaExistente = data.notaExistente;
		}

		if (
			typeof window !== "undefined" &&
			isErroAcessoBloqueado(erro) &&
			!redirecionandoAcessoBloqueado
		) {
			const pathname = window.location.pathname;
			const urlRequisicao = String(error.config?.url ?? "");
			const ehPerfil = urlRequisicao.includes("/api/auth/perfil");
			if (
				!ehPerfil &&
				pathname !== "/entrar" &&
				pathname !== ROTA_ACESSO_BLOQUEADO
			) {
				redirecionandoAcessoBloqueado = true;
				void authClient
					.signOut()
					.catch(() => {})
					.finally(() => {
						setSessionToken(null);
						limparSessaoFrontend();
						try {
							localStorage.removeItem(EMPRESA_SELECIONADA_KEY);
						} catch {
							// ignora falha de storage
						}
						window.location.replace(ROTA_ACESSO_BLOQUEADO);
					});
			}
		}

		return Promise.reject(erro);
	},
);
