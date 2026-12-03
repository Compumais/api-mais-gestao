import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { AUTH_SESSION_COOKIE } from "@/lib/auth-session-cookie";

const PUBLIC_ROUTES = new Set([
	"/",
	"/entrar",
	"/registrar",
	"/acesso-bloqueado",
	"/termos-de-servico",
	"/politica-de-privacidade",
	"/~offline",
]);
const AUTH_ROUTES = new Set(["/entrar", "/registrar"]);

function hasSessionCookie(request: NextRequest) {
	if (request.cookies.get(AUTH_SESSION_COOKIE)?.value === "1") {
		return true;
	}

	return request.cookies.getAll().some((cookie) => {
		const normalizedName = cookie.name.toLowerCase();
		return (
			normalizedName.includes("mais-gestao") ||
			normalizedName.includes("session_token") ||
			normalizedName.includes("better-auth.session_token")
		);
	});
}

function isPublicPath(pathname: string) {
	if (PUBLIC_ROUTES.has(pathname)) return true;
	if (pathname.startsWith("/cotacao-compra/")) return true;
	if (pathname.startsWith("/cardapio/")) return true;
	if (pathname.startsWith("/brand/")) return true;
	return false;
}

function semCache(resposta: NextResponse) {
	resposta.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
	return resposta;
}

export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const isPublicRoute = isPublicPath(pathname);
	const isAuthRoute = AUTH_ROUTES.has(pathname);
	const isAuthenticated = hasSessionCookie(request);

	if (pathname === "/versao") {
		return semCache(NextResponse.next());
	}

	if (!isAuthenticated && !isPublicRoute) {
		const loginUrl = new URL("/entrar", request.url);
		loginUrl.searchParams.set("redirect", pathname);
		return semCache(NextResponse.redirect(loginUrl));
	}

	if (isAuthenticated && isAuthRoute) {
		return semCache(NextResponse.redirect(new URL("/dashboard", request.url)));
	}

	return semCache(NextResponse.next());
}

export const config = {
	matcher: [
		"/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|serwist|icons|brand|apple-touch-icon|sw.js).*)",
	],
};
