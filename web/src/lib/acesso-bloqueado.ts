export const ROTA_ACESSO_BLOQUEADO = "/acesso-bloqueado";

const CODIGOS_ACESSO_BLOQUEADO = new Set(["USER_INACTIVE", "OWNER_INACTIVE"]);

type ErroApi = {
	status?: unknown;
	code?: unknown;
};

export function obterCodigoAcessoBloqueado(error: unknown): string | null {
	if (!error || typeof error !== "object") return null;
	const { status, code } = error as ErroApi;
	if (status !== 403 || typeof code !== "string") return null;
	return CODIGOS_ACESSO_BLOQUEADO.has(code) ? code : null;
}

export function isErroAcessoBloqueado(error: unknown): boolean {
	return obterCodigoAcessoBloqueado(error) !== null;
}
