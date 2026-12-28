import type { AcessoNavegacao } from "./acesso-navegacao";
import {
	type ContextoAcesso,
	podeAcessarPorPolitica,
} from "./acesso-navegacao";

/**
 * Regras de rota por prefixo. Ordem: mais específico primeiro.
 * Usado por ProtectedRoute e busca global.
 */
export const REGRAS_ACESSO_ROTAS: Array<{
	prefixo: string;
	acesso: AcessoNavegacao;
}> = [
	{
		prefixo: "/empresas/nova",
		acesso: {
			perfis: ["proprietario", "admin", "financeiro", "usuario"],
		},
	},
	{
		prefixo: "/produtos/relatorios",
		acesso: {
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/ordens-servico",
		acesso: {
			feature: "ordem_servico",
			perfis: [
				"proprietario",
				"admin",
				"financeiro",
				"contabilidade",
				"usuario",
			],
		},
	},
	{
		prefixo: "/tipos-problema",
		acesso: {
			feature: "ordem_servico",
			perfis: [
				"proprietario",
				"admin",
				"financeiro",
				"contabilidade",
				"usuario",
			],
		},
	},
	{
		prefixo: "/nota-fiscal-servico",
		acesso: {
			modulo: "nfse",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/nota-fiscal-venda",
		acesso: {
			feature: "notas_fiscais",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/nfce",
		acesso: {
			feature: "notas_fiscais",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/pedidos",
		acesso: {
			feature: "notas_fiscais",
			perfis: [
				"proprietario",
				"admin",
				"financeiro",
				"contabilidade",
				"usuario",
			],
		},
	},
	{
		prefixo: "/grupos-gourmet",
		acesso: {
			modulo: "gourmet",
		},
	},
	{
		prefixo: "/cardapio-delivery",
		acesso: {
			modulo: "gourmet",
		},
	},
	{
		prefixo: "/gourmet",
		acesso: {
			modulo: "gourmet",
			perfis: ["proprietario", "admin", "garcom"],
		},
	},
	{
		prefixo: "/garcom",
		acesso: {
			modulo: "gourmet",
			perfis: ["proprietario", "admin", "garcom"],
		},
	},
	{
		prefixo: "/usuarios",
		acesso: {
			perfis: ["proprietario", "admin"],
		},
	},
	{
		prefixo: "/editor-sql",
		acesso: {
			perfis: ["proprietario", "admin"],
		},
	},
	{
		prefixo: "/scripts-manutencao",
		acesso: {
			perfis: ["proprietario", "admin"],
		},
	},
	{
		prefixo: "/meus-planos",
		acesso: {
			perfis: ["proprietario"],
		},
	},
	{
		prefixo: "/checkout",
		acesso: {
			perfis: ["proprietario"],
		},
	},
	{
		prefixo: "/assinatura",
		acesso: {
			perfis: ["proprietario"],
		},
	},
	{
		prefixo: "/plano-contas",
		acesso: {
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/codigo-reduzidos",
		acesso: {
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/tipos-cobranca",
		acesso: {
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/grupos-contrato",
		acesso: {
			modulo: "contratos",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/tipos-contrato",
		acesso: {
			modulo: "contratos",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/contratos",
		acesso: {
			modulo: "contratos",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/tributos/ctributaria",
		acesso: {
			feature: "api_integracoes",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/contabilidade/efd-contribuicoes",
		acesso: {
			feature: "sped_efd",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/contabilidade/efd",
		acesso: {
			feature: "sped_efd",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
	{
		prefixo: "/contabilidade/apuracao-efd",
		acesso: {
			feature: "sped_efd",
			perfis: ["proprietario", "admin", "financeiro", "contabilidade"],
		},
	},
];

export function obterRegraAcessoRota(
	pathname: string,
): AcessoNavegacao | undefined {
	const path = pathname.split("?")[0] ?? pathname;
	const regra = REGRAS_ACESSO_ROTAS.find(
		(r) => path === r.prefixo || path.startsWith(`${r.prefixo}/`),
	);
	return regra?.acesso;
}

export function podeAcessarRota(
	pathname: string,
	ctx: ContextoAcesso,
): boolean {
	const acesso = obterRegraAcessoRota(pathname);
	return podeAcessarPorPolitica(acesso, ctx);
}
