import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyReply, FastifyRequest } from "fastify";
import Fastify from "fastify";
import { adminRotas } from "./controllers/http/admin/rotas.js";
import { ajudaRotas } from "./controllers/http/ajuda/rotas.js";
import { apropriacaoCentroCustoRotas } from "./controllers/http/apropriacao-centro-custo/rotas.js";
import { areasRotas } from "./controllers/http/area/rotas.js";
import { assinaturasRotas } from "./controllers/http/assinaturas/rotas.js";
import { atalhosPdvRotas } from "./controllers/http/atalho-pdv/rotas.js";
import { auditoriaRotas } from "./controllers/http/auditoria/rotas.js";
// import { authRotas } from "./controllers/http/auth/rotas.js";
import { obterPerfil } from "./controllers/http/auth/obter-perfil.js";
import { authenticationRoute } from "./controllers/http/authentication.js";
import { automacaoRotas } from "./controllers/http/automacao/rotas.js";
import { bancoImagemRotas } from "./controllers/http/banco-imagem/rotas.js";
import { bancosRotas } from "./controllers/http/bancos/rotas.js";
import { bandeirasCartaoRotas } from "./controllers/http/bandeira-cartao/rotas.js";
import { budgetsRotas } from "./controllers/http/budgets/rotas.js";
import { budgetsCentroCustoRotas } from "./controllers/http/budgets-centro-custo/rotas.js";
import { cardapioDeliveryRotas } from "./controllers/http/cardapio-delivery/rotas.js";
import { centrosCustoRotas } from "./controllers/http/centro-custo/rotas.js";
import { certificadoDigitalRotas } from "./controllers/http/certificado-digital/rotas.js";
import { cestsRotas } from "./controllers/http/cest/rotas.js";
import { cfopsRotas } from "./controllers/http/cfop/rotas.js";
import { cfopDeParaRotas } from "./controllers/http/cfop-depara/rotas.js";
import { cfopsPadraoRotas } from "./controllers/http/cfop-padrao/rotas.js";
import { codigosReduzidosContaContabilRotas } from "./controllers/http/codigo-reduzido-conta-contabil/rotas.js";
import { condicoesPagamentoRotas } from "./controllers/http/condicao-pagamento/rotas.js";
import { configFinanceiroEmpresaRotas } from "./controllers/http/config-financeiro-empresa/rotas.js";
import { configuracaoRotas } from "./controllers/http/configuracao/rotas.js";
import { configuracaoNotaEntradaRotas } from "./controllers/http/configuracao-nota-entrada/rotas.js";
import { configuracaoOrdemServicoRotas } from "./controllers/http/configuracao-ordem-servico/rotas.js";
import { configuracaoPdvRotas } from "./controllers/http/configuracao-pdv/rotas.js";
import { configuracaoPlataformaRotas } from "./controllers/http/configuracao-plataforma/rotas.js";
import { configuracaoUsuarioRotas } from "./controllers/http/configuracao-usuario/rotas.js";
import { contaContabilRotas } from "./controllers/http/conta-contabil/rotas.js";
import { contaCorrenteLancamentoRotas } from "./controllers/http/conta-corrente-lancamento/rotas.js";
import { contasMesaRotas } from "./controllers/http/conta-mesa/rotas.js";
import { contasMesaItemRotas } from "./controllers/http/conta-mesa-item/rotas.js";
import { contabilidadeRotas } from "./controllers/http/contabilidade/rotas.js";
import { contaCorrenteRotas } from "./controllers/http/contacorrente/rotas.js";
import { contratosRotas } from "./controllers/http/contrato/rotas.js";
import { contratoFaturamentoRotas } from "./controllers/http/contrato-faturamento/rotas.js";
import { cotacoesCompraRotas } from "./controllers/http/cotacoes-compra/rotas.js";
import { criterioRateioRotas } from "./controllers/http/criterio-rateio/rotas.js";
import { ctributariaRotas } from "./controllers/http/ctributaria/rotas.js";
import { custosProdutoRotas } from "./controllers/http/custo-produto/rotas.js";
import { dashboardRotas } from "./controllers/http/dashboard/rotas.js";
import { davsRotas } from "./controllers/http/dav/rotas.js";
import { departamentosRotas } from "./controllers/http/departamento/rotas.js";
import { dominioRotas } from "./controllers/http/dominio/rotas.js";
import { editorSqlRotas } from "./controllers/http/editor-sql/rotas.js";
import { efdRotas } from "./controllers/http/efd-icms/rotas.js";
import { emailRotas } from "./controllers/http/email/rotas.js";
import { empresaFiscalRotas } from "./controllers/http/empresa-fiscal/rotas.js";
import { empresasRotas } from "./controllers/http/empresas/rotas.js";
import { enquadramentosIpiRotas } from "./controllers/http/enquatramento-ipi/rotas.js";
import { entidadesContaContabilRotas } from "./controllers/http/entidade-conta-contabil/rotas.js";
import { entidadesRotas } from "./controllers/http/entidades/rotas.js";
import { equipamentosRotas } from "./controllers/http/equipamento/rotas.js";
import { estoqueRotas } from "./controllers/http/estoque/rotas.js";
import { fatoresConversaoRotas } from "./controllers/http/fator-conversao/rotas.js";
import { fechamentosCaixaRotas } from "./controllers/http/fechamento-caixa/rotas.js";
import { fichasProducaoRotas } from "./controllers/http/ficha-producao/rotas.js";
import { financeiroRotas } from "./controllers/http/financeiro/rotas.js";
import { financeiroLancamentoRotas } from "./controllers/http/financeirolancamento/rotas.js";
import { gruposContratoRotas } from "./controllers/http/grupo-contrato/rotas.js";
import { gruposGourmetRotas } from "./controllers/http/grupo-gourmet/rotas.js";
import { calculadoraRtcRotas } from "./controllers/http/calculadora-rtc/rotas.js";
import { healthRotas } from "./controllers/http/health/rotas.js";
import { hierarquiasRotas } from "./controllers/http/hierarquia/rotas.js";
import { iaRotas } from "./controllers/http/ia/rotas.js";
import { ibptRotas } from "./controllers/http/ibpt/rotas.js";
import { ibsCbsRotas } from "./controllers/http/ibscbs/rotas.js";
import { informativosRotas } from "./controllers/http/informativos/rotas.js";
import { integracoesContabilConfiguracaoRotas } from "./controllers/http/integracao-contabil-configuracao/rotas.js";
import { locacoesRotas } from "./controllers/http/locacao/rotas.js";
import { locaisEstoqueRotas } from "./controllers/http/local-estoque/rotas.js";
import { locaisRetiradaRotas } from "./controllers/http/local-retirada/rotas.js";
import { localidadesRotas } from "./controllers/http/localidade/rotas.js";
import { modeloImpressaoOsRotas } from "./controllers/http/modelo-impressao-os/rotas.js";
import { modeloImpressaoPedidoRotas } from "./controllers/http/modelo-impressao-pedido/rotas.js";
import { motivosRebaixaRotas } from "./controllers/http/motivo-rebaixa/rotas.js";
import { movimentosEstoqueRotas } from "./controllers/http/movimento-estoque/rotas.js";
import { nfceRotas } from "./controllers/http/nfce/rotas.js";
import { nfceConfiguracaoRotas } from "./controllers/http/nfce-configuracao/rotas.js";
import { nfeConfiguracaoRotas } from "./controllers/http/nfe-configuracao/rotas.js";
import { nfeEmissaoRotas } from "./controllers/http/nfe-emissao/rotas.js";
import { nfeInboundRotas } from "./controllers/http/nfe-inbound/rotas.js";
import { nfeSerieRotas } from "./controllers/http/nfe-serie/rotas.js";
import { nfseConfiguracaoRotas } from "./controllers/http/nfse-configuracao/rotas.js";
import { nfseEmissaoRotas } from "./controllers/http/nfse-emissao/rotas.js";
import { nfseSerieRotas } from "./controllers/http/nfse-serie/rotas.js";
import { notasFiscaisRotas } from "./controllers/http/nota-fiscal/rotas.js";
import { notificacoesRotas } from "./controllers/http/notificacoes/rotas.js";
import { objetosRotas } from "./controllers/http/objeto/rotas.js";
import { operacoesFiscaisRotas } from "./controllers/http/operacao-fiscal/rotas.js";
import { ordensServicoRotas } from "./controllers/http/ordem-servico/rotas.js";
import { parametrizacaoTributosRotas } from "./controllers/http/parametrizacao-tributos/rotas.js";
import { pdvUpdatesRotas } from "./controllers/http/pdv-updates/rotas.js";
import { pedidosCompraRotas } from "./controllers/http/pedidos-compra/rotas.js";
import { planoContasRotas } from "./controllers/http/plano-contas/rotas.js";
import { planosContasContaContabilRotas } from "./controllers/http/plano-contas-conta-contabil/rotas.js";
import { planosRotas } from "./controllers/http/planos/rotas.js";
import { producoesRotas } from "./controllers/http/producao/rotas.js";
import { produtosRotas } from "./controllers/http/produtos/rotas.js";
import { receitasSemContribuicaoRotas } from "./controllers/http/receita-sem-contribuicao/rotas.js";
import { regraFiscalRotas } from "./controllers/http/regra-fiscal/rotas.js";
import { relatoriosRotas } from "./controllers/http/relatorios/rotas.js";
import { remessaBancariaRotas } from "./controllers/http/remessa-bancaria/rotas.js";
import { retornoBancarioRotas } from "./controllers/http/retorno-bancario/rotas.js";
import { conciliacaoCieloRotas } from "./controllers/http/conciliacao-cielo/rotas.js";
import { saldosEstoqueRotas } from "./controllers/http/saldo-estoque/rotas.js";
import { servicosNfseRotas } from "./controllers/http/servicos-nfse/rotas.js";
import { sintegraRotas } from "./controllers/http/sintegra/rotas.js";
import { tarefasRotas } from "./controllers/http/tarefas/rotas.js";
import { taxaUfRotas } from "./controllers/http/taxauf/rotas.js";
import { terminalPdvRotas } from "./controllers/http/terminal-pdv/rotas.js";
import { tiposCobrancaRotas } from "./controllers/http/tipo-cobranca/rotas.js";
import { tiposContratoRotas } from "./controllers/http/tipo-contrato/rotas.js";
import { tiposDocumentoFinanceiroRotas } from "./controllers/http/tipo-documento-financeiro/rotas.js";
import { tiposOrdemServicoEventoRotas } from "./controllers/http/tipo-ordem-servico-evento/rotas.js";
import { tiposProblemaRotas } from "./controllers/http/tipo-problema/rotas.js";
import { unidadesMedidaRotas } from "./controllers/http/unidade-medida/rotas.js";
import { usuariosRotas } from "./controllers/http/usuarios/rotas.js";
import { vendasPdvGourmetRotas } from "./controllers/http/venda-pdv-gourmet/rotas.js";
import { vendasPdvItemRotas } from "./controllers/http/venda-pdv-item/rotas.js";
import { resolveEmpresaContext } from "./controllers/middleware/resolve-empresa-context.js";
import { verificarAcessoGarcom } from "./controllers/middleware/verificar-acesso-garcom.js";
import { verifyJwt } from "./controllers/middleware/verify-jwt.js";
import { resolverEmailLogin } from "./service/auth/resolver-email-login.js";
import { getApiBaseUrl } from "./util/base-url.js";
import { corsOptions } from "./util/cors-origins.js";
import { registrarAgendador } from "./worker/registrar-agendador.js";
import { pararAgendador } from "./worker/agendador.js";
import { fecharConexoesBanco } from "./repositories/connection.js";
import { registrarErroValidacaoFastify } from "./util/registrar-erro-validacao-fastify.js";

export async function createApiApp() {
	const app = Fastify({ logger: true, trustProxy: true });

registrarErroValidacaoFastify(app);

app.register(cors, corsOptions);

await app.register(swagger, {
	openapi: {
		info: {
			title: "API Mais Gestão",
			description: "API de controle financeiro empresarial",
			version: "1.0.0",
		},
		servers: [
			{
				url: "http://localhost:3333",
				description: "Servidor de desenvolvimento",
			},
			{
				url: getApiBaseUrl(),
				description: "Servidor de desenvolvimento",
			},
		],
		components: {
			securitySchemes: {
				bearerAuth: {
					type: "http",
					scheme: "bearer",
					bearerFormat: "JWT",
				},
			},
		},
		tags: [
			{ name: "auth", description: "Operações de autenticação" },
			{ name: "entidades", description: "Operações com entidades" },
			{
				name: "contas-correntes",
				description: "Operações com contas correntes",
			},
			{ name: "empresas", description: "Operações com empresas" },
			{ name: "plano-contas", description: "Operações com plano de contas" },
			{
				name: "financeiro",
				description: "Operações com registros financeiros",
			},
			{
				name: "contratos",
				description: "Gestão de contratos e faturamento em lote",
			},
			{
				name: "remessas-bancarias",
				description: "Remessas CNAB de cobrança",
			},
			{
				name: "financeiro-lancamentos",
				description: "Operações com lançamentos financeiros",
			},
			{
				name: "conta-corrente-lancamentos",
				description: "Operações com lançamentos de contas correntes",
			},
			{ name: "bancos", description: "Operações com bancos" },
			{
				name: "configuracoes",
				description: "Operações com configurações da empresa",
			},
			{
				name: "configuracoes-usuario",
				description: "Operações com configurações globais do usuário",
			},
			{
				name: "ia",
				description: "Operações com IA (Atena)",
			},
			{ name: "auditoria", description: "Operações com logs de auditoria" },
			{ name: "dashboard", description: "Operações com dashboard" },
			{ name: "editor-sql", description: "Editor SQL seguro e BI personalizado" },
			{
				name: "conta-contabil",
				description: "Operações com contas contábeis",
			},
			{
				name: "contabilidade",
				description: "Operações de contabilidade e exportação fiscal",
			},
			{
				name: "efd",
				description: "EFD ICMS/IPI e EFD-Contribuições",
			},
			{
				name: "dominio",
				description: "Integração API Domínio / Onvio por empresa",
			},
			{
				name: "CTributária",
				description: "Integração CTributária V5 (saneamento tributário)",
			},
			{
				name: "relatorios",
				description: "Operações com relatórios",
			},
			{
				name: "notificacoes",
				description: "Operações com notificações do usuário",
			},
			{ name: "produtos", description: "Operações com produtos" },
			{
				name: "custo-produto",
				description: "Operações com custos de produtos",
			},
			{
				name: "nota-fiscal",
				description: "Operações com notas fiscais de compra",
			},
			{
				name: "fechamentos-caixa",
				description: "Operações com fechamentos de caixa de PDV",
			},
			{
				name: "ordens-servico",
				description:
					"Ordens de serviço, itens, eventos, financeiro e NF-e rascunho",
			},
			{
				name: "configuracao-ordem-servico",
				description: "Configuração de campos extras e CFOPs da OS por empresa",
			},
			{
				name: "tipos-ordem-servico-evento",
				description: "Catálogo personalizável de status/eventos da OS",
			},
		],
	},
});

await app.register(swaggerUi, {
	routePrefix: "/docs",
	uiConfig: {
		docExpansion: "list",
		deepLinking: false,
	},
	staticCSP: true,
	transformStaticCSP: (header) => header,
});

// Rotas específicas do Better Auth documentadas no Swagger
// Devem ser definidas após o registro do Swagger para aparecerem na documentação
app.route({
	method: "POST",
	url: "/api/auth/sign-in/email",
	schema: {
		tags: ["auth"],
		summary: "Fazer login com e-mail (ou nome) e senha",
		description:
			"Autentica um usuário usando e-mail ou nome de usuário e senha",
		body: {
			type: "object",
			required: ["password"],
			properties: {
				email: {
					type: "string",
					description: "E-mail ou nome do usuário",
				},
				login: {
					type: "string",
					description: "Alias de e-mail/nome (opcional)",
				},
				password: {
					type: "string",
					minLength: 8,
					description: "Senha do usuário (mínimo 8 caracteres)",
				},
				rememberMe: {
					type: "boolean",
					description: "Manter sessão após fechar o navegador (padrão: true)",
					default: true,
				},
				callbackURL: {
					type: "string",
					description: "URL para redirecionar após login (opcional)",
				},
			},
		},
		response: {
			200: {
				type: "object",
				description: "Login realizado com sucesso",
				properties: {
					user: {
						type: "object",
						properties: {
							id: { type: "string" },
							name: { type: "string" },
							email: { type: "string" },
							emailVerified: { type: "boolean" },
							image: { type: "string", nullable: true },
							createdAt: { type: "string" },
							updatedAt: { type: "string" },
						},
					},
					session: {
						type: "object",
						properties: {
							id: { type: "string" },
							expiresAt: { type: "string" },
							token: { type: "string" },
							ipAddress: { type: "string", nullable: true },
							userAgent: { type: "string", nullable: true },
						},
					},
				},
			},
			400: {
				type: "object",
				properties: {
					error: { type: "string" },
					message: { type: "string" },
				},
			},
			401: {
				type: "object",
				properties: {
					error: { type: "string" },
					message: { type: "string" },
				},
			},
			403: {
				type: "object",
				properties: {
					error: { type: "string" },
					message: { type: "string" },
				},
			},
		},
	},
	handler: async (request: FastifyRequest, reply: FastifyReply) => {
		const body = (request.body ?? {}) as {
			email?: string;
			login?: string;
			password?: string;
			rememberMe?: boolean;
			callbackURL?: string;
		};
		const identificador = String(body.email ?? body.login ?? "").trim();
		if (!identificador || !body.password) {
			return reply.status(400).send({
				error: "BAD_REQUEST",
				message: "Informe usuário/e-mail e senha.",
			});
		}
		const emailResolvido = await resolverEmailLogin(identificador);
		if (!emailResolvido) {
			return reply.status(401).send({
				error: "UNAUTHORIZED",
				message: "Credenciais inválidas",
			});
		}
		request.body = {
			...body,
			email: emailResolvido,
		};
		await authenticationRoute(request, reply);
	},
});

app.route({
	method: "POST",
	url: "/api/auth/sign-up/email",
	schema: {
		tags: ["auth"],
		summary: "Criar conta com email e senha",
		description: "Registra um novo usuário usando email e senha",
		body: {
			type: "object",
			required: ["email", "password", "name"],
			properties: {
				email: {
					type: "string",
					format: "email",
					description: "Email do usuário",
				},
				password: {
					type: "string",
					minLength: 8,
					description: "Senha do usuário (mínimo 8 caracteres)",
				},
				name: {
					type: "string",
					description: "Nome do usuário",
				},
				image: {
					type: "string",
					description: "URL da imagem de perfil (opcional)",
					nullable: true,
				},
				callbackURL: {
					type: "string",
					description: "URL para redirecionar após cadastro (opcional)",
				},
			},
		},
		response: {
			200: {
				type: "object",
				description: "Conta criada com sucesso",
				properties: {
					user: {
						type: "object",
						properties: {
							id: { type: "string" },
							name: { type: "string" },
							email: { type: "string" },
							emailVerified: { type: "boolean" },
							image: { type: "string", nullable: true },
							createdAt: { type: "string" },
							updatedAt: { type: "string" },
						},
					},
					session: {
						type: "object",
						properties: {
							id: { type: "string" },
							expiresAt: { type: "string" },
							token: { type: "string" },
							ipAddress: { type: "string", nullable: true },
							userAgent: { type: "string", nullable: true },
						},
					},
				},
			},
			400: {
				type: "object",
				properties: {
					error: { type: "string" },
					message: { type: "string" },
				},
			},
			409: {
				type: "object",
				properties: {
					error: { type: "string" },
					message: { type: "string" },
				},
			},
		},
	},
	handler: async (request: FastifyRequest, reply: FastifyReply) => {
		await authenticationRoute(request, reply);
	},
});

// Rota catch-all para outras rotas do Better Auth
// Deve ser definida por último para não interceptar as rotas específicas acima
app.route({
	method: ["GET", "POST", "PUT", "DELETE"],
	url: "/api/auth/*",
	async handler(request: FastifyRequest, reply: FastifyReply) {
		await authenticationRoute(request, reply);
	},
});

app.route({
	method: "GET",
	url: "/api/auth/perfil",
	schema: {
		tags: ["auth"],
		summary: "Obter perfil do usuário autenticado",
		description:
			"Retorna dados do usuário com perfil completo. Aceita cookie de sessão ou Bearer token.",
		security: [{ bearerAuth: [] }],
		response: {
			200: {
				type: "object",
				properties: {
					id: { type: "string" },
					nome: { type: "string" },
					email: { type: "string" },
					perfil: {
						type: "array",
						items: { type: "string" },
					},
					plano: { type: "string", nullable: true },
				},
			},
			403: {
				type: "object",
				properties: {
					error: { type: "string" },
					code: { type: "string" },
				},
			},
		},
	},
	preHandler: verifyJwt,
	handler: obterPerfil,
});

app.route({
	method: "GET",
	url: "/api/auth/get-session",
	schema: {
		tags: ["auth"],
		summary: "Obter sessão atual",
		description:
			"Retorna os dados da sessão e do usuário autenticado. Substitui o antigo endpoint /auth/perfil.",
		security: [{ bearerAuth: [] }],
		response: {
			200: {
				type: "object",
				description: "Sessão válida",
				properties: {
					session: {
						type: "object",
						properties: {
							id: { type: "string" },
							userId: { type: "string" },
							expiresAt: { type: "string" },
							token: { type: "string" },
							ipAddress: { type: "string", nullable: true },
							userAgent: { type: "string", nullable: true },
						},
					},
					user: {
						type: "object",
						properties: {
							id: { type: "string" },
							name: { type: "string" },
							email: { type: "string" },
							emailVerified: { type: "boolean" },
							image: { type: "string", nullable: true },
							createdAt: { type: "string" },
							updatedAt: { type: "string" },
							perfil: {
								type: "string",
								description: "Perfil do usuário (adicionado via customSession)",
							},
						},
					},
				},
			},
		},
	},
	async handler(request: FastifyRequest, reply: FastifyReply) {
		await authenticationRoute(request, reply);
	},
});

app.register(healthRotas);
app.register(calculadoraRtcRotas);
app.register(pdvUpdatesRotas);
app.register(adminRotas);
app.register(informativosRotas);
app.register(ajudaRotas);

app.register(planoContasRotas);
app.register(empresasRotas);
app.register(entidadesRotas);
// app.register(authRotas); // Removido pois usamos rotas nativas do Better Auth
app.register(contaCorrenteRotas);
app.register(contaCorrenteLancamentoRotas);
app.register(financeiroRotas);
app.register(financeiroLancamentoRotas);
app.register(contratosRotas);
app.register(equipamentosRotas);
app.register(locacoesRotas);
app.register(contratoFaturamentoRotas);
app.register(remessaBancariaRotas);
app.register(retornoBancarioRotas);
app.register(conciliacaoCieloRotas);
app.register(bancosRotas);
app.register(budgetsRotas);
app.register(budgetsCentroCustoRotas);
app.register(apropriacaoCentroCustoRotas);
app.register(criterioRateioRotas);
app.register(configFinanceiroEmpresaRotas);
app.register(cotacoesCompraRotas);
app.register(pedidosCompraRotas);
app.register(localidadesRotas);
app.register(configuracaoRotas);
app.register(configuracaoPlataformaRotas);
app.register(configuracaoUsuarioRotas);
app.register(auditoriaRotas);
app.register(dashboardRotas);
app.register(editorSqlRotas);
app.register(usuariosRotas);
app.register(assinaturasRotas);
app.register(planosRotas);
app.register(contaContabilRotas);
app.register(iaRotas);
app.register(notificacoesRotas);
app.register(tarefasRotas);
app.register(relatoriosRotas);
app.register(areasRotas);
app.register(centrosCustoRotas);
app.register(cestsRotas);
app.register(cfopsRotas);
app.register(cfopDeParaRotas);
app.register(empresaFiscalRotas);
app.register(certificadoDigitalRotas);
app.register(nfeConfiguracaoRotas);
app.register(nfceConfiguracaoRotas);
app.register(nfceRotas);
app.register(estoqueRotas);
app.register(nfeSerieRotas);
app.register(terminalPdvRotas);
app.register(nfeEmissaoRotas);
app.register(nfseConfiguracaoRotas);
app.register(nfseSerieRotas);
app.register(nfseEmissaoRotas);
app.register(servicosNfseRotas);
app.register(nfeInboundRotas);
app.register(parametrizacaoTributosRotas);
app.register(regraFiscalRotas);
app.register(taxaUfRotas);
app.register(cfopsPadraoRotas);
app.register(condicoesPagamentoRotas);
app.register(departamentosRotas);
app.register(enquadramentosIpiRotas);
app.register(hierarquiasRotas);
app.register(ibptRotas);
app.register(ibsCbsRotas);
app.register(gruposGourmetRotas);
app.register(cardapioDeliveryRotas);
app.register(locaisRetiradaRotas);
app.register(locaisEstoqueRotas);
app.register(saldosEstoqueRotas);
app.register(movimentosEstoqueRotas);
app.register(motivosRebaixaRotas);
app.register(receitasSemContribuicaoRotas);
app.register(tiposCobrancaRotas);
app.register(tiposContratoRotas);
app.register(gruposContratoRotas);
app.register(tiposDocumentoFinanceiroRotas);
app.register(bandeirasCartaoRotas);
app.register(fatoresConversaoRotas);
app.register(fichasProducaoRotas);
app.register(producoesRotas);
app.register(unidadesMedidaRotas);
app.register(objetosRotas);
app.register(tiposProblemaRotas);
app.register(ordensServicoRotas);
app.register(configuracaoOrdemServicoRotas);
app.register(modeloImpressaoOsRotas);
app.register(modeloImpressaoPedidoRotas);
app.register(tiposOrdemServicoEventoRotas);
app.register(operacoesFiscaisRotas);
app.register(davsRotas);
app.register(emailRotas);
app.register(codigosReduzidosContaContabilRotas);
app.register(contabilidadeRotas);
app.register(dominioRotas);
app.register(ctributariaRotas);
app.register(automacaoRotas);
app.register(sintegraRotas);
app.register(efdRotas);
app.register(entidadesContaContabilRotas);
app.register(integracoesContabilConfiguracaoRotas);
app.register(planosContasContaContabilRotas);
app.register(produtosRotas);
app.register(bancoImagemRotas);
app.register(custosProdutoRotas);
app.register(notasFiscaisRotas);
app.register(contasMesaRotas);
app.register(contasMesaItemRotas);
app.register(vendasPdvGourmetRotas);
app.register(vendasPdvItemRotas);
app.register(fechamentosCaixaRotas);
app.register(atalhosPdvRotas);
app.register(configuracaoPdvRotas);
app.register(configuracaoNotaEntradaRotas);

app.addHook("preHandler", verificarAcessoGarcom);
app.addHook("preHandler", resolveEmpresaContext);

	return app;
}

export const app = await createApiApp();

if (process.env.NODE_ENV !== "test" && process.env.API_DISABLE_LISTEN !== "true") {
	await app.listen({ port: 3333 });
	console.log("HTTP server running on port 3333");
	console.log(`Swagger documentation available at ${getApiBaseUrl()}/docs`);
	registrarAgendador();
}

let encerrandoServidor = false;

async function gracefulShutdown(sinal: string) {
	if (encerrandoServidor) return;
	encerrandoServidor = true;
	console.log(`[servidor] Recebido sinal ${sinal}. Encerrando graciosamente...`);
	try {
		pararAgendador();
		await app.close();
		await fecharConexoesBanco();
		console.log("[servidor] Recursos encerrados com sucesso.");
		process.exit(0);
	} catch (erro) {
		console.error("[servidor] Erro ao encerrar recursos:", erro);
		process.exit(1);
	}
}

process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
