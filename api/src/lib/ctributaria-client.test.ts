import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	autenticarCtributaria,
	buscarClassificacaoPorCodigoCtributaria,
	buscarClassificacaoPorEanCtributaria,
	buscarProdutoPorCodigoCtributaria,
	buscarProdutoPorEanCtributaria,
	buscarSubloteDisponivelCtributaria,
	CtributariaApiError,
	confirmarRecebimentoLoteCtributaria,
	consultarLotesDisponiveisCtributaria,
	type CtributariaCredenciaisClient,
	enviarItensCtributaria,
	limparCacheTokenCtributaria,
	obterBaseUrlCtributaria,
} from "./ctributaria-client.js";

function criarRespostaJson(body: unknown, status = 200): Response {
	return new Response(
		typeof body === "string" ? body : JSON.stringify(body),
		{
			status,
			headers: { "Content-Type": "application/json" },
		},
	);
}

function credenciaisBase(
	parcial: Partial<CtributariaCredenciaisClient> = {},
): CtributariaCredenciaisClient {
	return {
		idempresa: "emp-teste-1",
		ambiente: "homologacao",
		aud: "aud-parceiro-mais-gestao",
		login: "cliente.supermercado",
		secret: "SenhaSuperSecreta@2026",
		jwtSecret: "ChaveAssinaturaJwt123",
		formatoAuthHeader: "raw",
		...parcial,
	};
}

describe("ctributaria-client", () => {
	const fetchMock = vi.fn<typeof fetch>();

	beforeEach(() => {
		limparCacheTokenCtributaria();
		fetchMock.mockReset();
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		delete process.env.CTRIBUTARIA_HOMOLOGACAO_URL;
		delete process.env.CTRIBUTARIA_PRODUCAO_URL;
		delete process.env.CTRIBUTARIA_CLASSIFICACAO_PREFIX;
	});

	it("resolve URLs base padrão por ambiente e aceita override via env", () => {
		expect(obterBaseUrlCtributaria("homologacao")).toBe(
			"https://cliente.consultatributaria.com.br/v2",
		);
		expect(obterBaseUrlCtributaria("producao")).toBe(
			"https://cliente.consultatributaria.com.br/v1",
		);

		process.env.CTRIBUTARIA_HOMOLOGACAO_URL =
			"https://sandbox.ctributaria.local/v2/";
		expect(obterBaseUrlCtributaria("homologacao")).toBe(
			"https://sandbox.ctributaria.local/v2",
		);
	});

	it("autentica em POST /login gerando SHA1 minúsculo da senha e JWT HS256 com payload exato do Guia V5", async () => {
		const tokenRetornado =
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbGllbnRlIn0.assinaturaMock123";
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ token: tokenRetornado, campoNovoIgnorado: 42 }),
		);

		const creds = credenciaisBase();
		const resultado = await autenticarCtributaria(creds);

		expect(resultado.token).toBe(tokenRetornado);
		expect(fetchMock).toHaveBeenCalledTimes(1);

		const [urlChamada, initChamada] = fetchMock.mock.calls[0]!;
		expect(urlChamada).toBe(
			"https://cliente.consultatributaria.com.br/v2/login",
		);
		expect(initChamada?.method).toBe("POST");

		const headers = initChamada?.headers as Record<string, string>;
		const authJwt = headers.Authorization;
		expect(authJwt).toBeDefined();
		expect(authJwt.startsWith("Bearer ")).toBe(false);

		const partes = authJwt.split(".");
		expect(partes).toHaveLength(3);

		const headerDecodificado = JSON.parse(
			Buffer.from(partes[0]!, "base64url").toString("utf8"),
		);
		const payloadDecodificado = JSON.parse(
			Buffer.from(partes[1]!, "base64url").toString("utf8"),
		);

		const sha1Esperado = createHash("sha1")
			.update("SenhaSuperSecreta@2026", "utf8")
			.digest("hex")
			.toLowerCase();

		expect(headerDecodificado).toEqual({ alg: "HS256", typ: "JWT" });
		expect(payloadDecodificado).toEqual({
			aud: "aud-parceiro-mais-gestao",
			login: "cliente.supermercado",
			Secret: sha1Esperado,
			tipo: "client",
			call: "auth",
			plataform: "API",
		});

		const assinaturaEsperada = createHmac("sha256", "ChaveAssinaturaJwt123")
			.update(`${partes[0]}.${partes[1]}`)
			.digest("base64url");
		expect(partes[2]).toBe(assinaturaEsperada);
	});

	it("respeita formatoAuthHeader 'bearer' e oculta senha, SHA1 e JWT em mensagens de erro", async () => {
		const senha = "MinhaSenhaUltraConfidencial99";
		const sha1 = createHash("sha1").update(senha, "utf8").digest("hex");
		const jwtVazadoServidor =
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJsb2dpbiI6InRlc3RlIn0.segredoAssinaturaToken";

		fetchMock.mockResolvedValueOnce(
			criarRespostaJson(
				{
					error: true,
					message: `Credencial inválida para ${senha} (${sha1}) token=${jwtVazadoServidor}`,
				},
				401,
			),
		);

		const creds = credenciaisBase({
			secret: senha,
			formatoAuthHeader: "bearer",
		});

		await expect(autenticarCtributaria(creds)).rejects.toSatisfy((erro) => {
			expect(erro).toBeInstanceOf(CtributariaApiError);
			const apiErr = erro as CtributariaApiError;
			expect(apiErr.status).toBe(401);
			expect(apiErr.message).not.toContain(senha);
			expect(apiErr.message).not.toContain(sha1);
			expect(apiErr.message).not.toContain(jwtVazadoServidor);
			return true;
		});

		const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<
			string,
			string
		>;
		expect(headers.Authorization).toMatch(/^Bearer eyJ/);
	});

	it("reutiliza token em cache de 24h (com margem de 30min) e faz retry automático em HTTP 401", async () => {
		const tokenAntigo =
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2IjoxfQ.tokenAntigoAssinatura";
		const tokenNovo =
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2IjoyfQ.tokenNovoAssinatura12";
		const salvarToken = vi.fn().mockResolvedValue(undefined);

		// 1ª chamada usa tokenPersistido válido (> 30min restantes), sem bater em /login
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson([{ lote: 1730, tamanho: 50 }]),
		);

		const creds = credenciaisBase({
			tokenPersistido: {
				token: tokenAntigo,
				expiraEm: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
			},
			salvarTokenPersistido: salvarToken,
		});

		const consulta1 = await consultarLotesDisponiveisCtributaria(creds);
		expect(consulta1.disponivel).toBe(true);
		expect(consulta1.lotes[0]?.lote).toBe("1730");
		expect(fetchMock).toHaveBeenCalledTimes(1);

		// 2ª chamada simula expiração antecipada no servidor (HTTP 401) -> renova em /login e refaz GET
		fetchMock
			.mockResolvedValueOnce(
				criarRespostaJson({ message: "Token expirado" }, 401),
			)
			.mockResolvedValueOnce(criarRespostaJson({ token: tokenNovo }))
			.mockResolvedValueOnce(
				criarRespostaJson([{ lote: 1731, tamanho: 120, campoExtra: "ok" }]),
			);

		const consulta2 = await consultarLotesDisponiveisCtributaria(creds);
		expect(consulta2.disponivel).toBe(true);
		expect(consulta2.lotes[0]?.lote).toBe("1731");
		expect(fetchMock).toHaveBeenCalledTimes(4);
		expect(salvarToken).toHaveBeenCalledTimes(1);
		expect(salvarToken.mock.calls[0]?.[0]?.token).toBe(tokenNovo);
	});

	it("ignora token persistido quando faltam menos de 30 minutos para expirar", async () => {
		const tokenRenovado =
			"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyZW5vdmFkbyI6dHJ1ZX0.assinaturaRenovada1";

		fetchMock
			.mockResolvedValueOnce(criarRespostaJson({ token: tokenRenovado }))
			.mockResolvedValueOnce(
				criarRespostaJson({ message: "Nao ha lote disponivel" }, 400),
			);

		const creds = credenciaisBase({
			idempresa: "emp-quase-expirado",
			tokenPersistido: {
				token: "token-prestes-a-expirar",
				expiraEm: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15min < 30min
			},
		});

		const sublote = await buscarSubloteDisponivelCtributaria(creds);
		expect(sublote.disponivel).toBe(false);
		expect(sublote.status).toBe("SEM_LOTE");
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(fetchMock.mock.calls[0]?.[0]).toContain("/login");
	});

	it("trata sucesso e erro HTTP 400 com lista 'invalidos' em enviarItensCtributaria", async () => {
		const creds = credenciaisBase({
			tokenPersistido: {
				token: "token-valido-envio",
				expiraEm: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
			},
		});

		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({
				message: "Itens recebidos com sucesso",
				lote: 9901,
				metadadoNovo: "ignoradoComSeguranca",
			}),
		);

		const envioOk = await enviarItensCtributaria(creds, [
			{ codProd: 10, descricao: "ARROZ 5KG", ean: "7891000100103" },
		]);
		expect(envioOk.ok).toBe(true);
		expect(envioOk.lote).toBe("9901");
		expect(envioOk.invalidos).toHaveLength(0);

		fetchMock.mockResolvedValueOnce(
			criarRespostaJson(
				{
					message: "Existem itens inválidos no lote",
					invalidos: [
						{
							codProd: 11,
							campo: "ean",
							motivo: "EAN não pode conter letras",
							atributoSurpresaApi: true,
						},
					],
				},
				400,
			),
		);

		const envioInvalido = await enviarItensCtributaria(creds, [
			{ codProd: 11, descricao: "ITEM RUIM", ean: "SEMGTIN" },
		]);
		expect(envioInvalido.ok).toBe(false);
		expect(envioInvalido.status).toBe(400);
		expect(envioInvalido.invalidos).toHaveLength(1);
		expect(envioInvalido.invalidos[0]?.codProd).toBe(11);
		expect(envioInvalido.invalidos[0]?.atributoSurpresaApi).toBe(true);
	});

	it("trata buscalote com itens + campos novos (.passthrough), 'Nao ha lote disponivel', 'Lote Vazio' e confirmalote", async () => {
		const creds = credenciaisBase({
			tokenPersistido: {
				token: "token-valido-lote",
				expiraEm: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
			},
		});

		// 1. Sublote com itens e campos inéditos
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({
				lote: 1730,
				posicao: 100,
				tamanho: 250,
				novoAtributoHeaderLote: "v5.9",
				itens: [
					{
						codProd: 101,
						descricao: "LEITE INTEGRAL 1L",
						impEstaduais: { cstIcmsSaida: "060" },
						campoSurpresaNoItem: { flag: true },
					},
				],
			}),
		);

		const subloteOk = await buscarSubloteDisponivelCtributaria(creds);
		expect(subloteOk.disponivel).toBe(true);
		if (subloteOk.disponivel) {
			expect(subloteOk.lote).toBe("1730");
			expect(subloteOk.posicao).toBe(100);
			expect(subloteOk.tamanhoTotal).toBe(250);
			expect(subloteOk.itens).toHaveLength(1);
			expect(subloteOk.itens[0]?.campoSurpresaNoItem).toEqual({ flag: true });
		}

		// 2. Confirmação PUT /confirmalote
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ message: "Posição confirmada" }),
		);
		const confirmacao = await confirmarRecebimentoLoteCtributaria(creds, {
			lote: "1730",
			posicao: 100,
		});
		expect(confirmacao.confirmado).toBe(true);
		const bodyConfirmacao = JSON.parse(
			String(fetchMock.mock.calls[1]?.[1]?.body),
		);
		expect(bodyConfirmacao).toEqual({ lote: 1730, posicao: 100 });

		// 3. HTTP 400 "Lote Vazio"
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ message: "Lote Vazio" }, 400),
		);
		const loteVazio = await buscarSubloteDisponivelCtributaria(creds);
		expect(loteVazio.disponivel).toBe(false);
		expect(loteVazio.status).toBe("LOTE_VAZIO");

		// 4. HTTP 400 "Não há lote disponível"
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ message: "Não há lote disponível" }, 400),
		);
		const semLote = await buscarSubloteDisponivelCtributaria(creds);
		expect(semLote.disponivel).toBe(false);
		expect(semLote.status).toBe("SEM_LOTE");
	});

	it("consulta produto unitário e classificação mercadológica com fallback de prefixo em 404", async () => {
		const creds = credenciaisBase({
			tokenPersistido: {
				token: "token-unitario",
				expiraEm: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
			},
		});

		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ codProd: 32702, descricao: "REFRIGERANTE 2L" }),
		);
		const porCodigo = await buscarProdutoPorCodigoCtributaria(creds, "32702");
		expect(porCodigo.encontrado).toBe(true);
		expect(porCodigo.item?.codProd).toBe(32702);

		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ message: "Produto não encontrado" }, 404),
		);
		const porEan = await buscarProdutoPorEanCtributaria(creds, "7890000000000");
		expect(porEan.encontrado).toBe(false);

		// Classificação: /integration/tributacao retorna 404 de rota -> fallback /integracao/tributacao responde 200
		fetchMock
			.mockResolvedValueOnce(
				criarRespostaJson({ message: "Cannot POST /integration/tributacao/getMarketingClassificationByCode" }, 404),
			)
			.mockResolvedValueOnce(
				criarRespostaJson({
					codSecao: "01",
					descSecao: "Mercearia",
					codGrupo: "10",
					descGrupo: "Bebidas",
				}),
			);

		const classifCodigo = await buscarClassificacaoPorCodigoCtributaria(
			creds,
			32702,
		);
		expect(classifCodigo.encontrado).toBe(true);
		expect(classifCodigo.item?.descSecao).toBe("Mercearia");
		expect(fetchMock.mock.calls[3]?.[0]).toContain(
			"/integracao/tributacao/getMarketingClassificationByCode",
		);

		process.env.CTRIBUTARIA_CLASSIFICACAO_PREFIX = "/custom-merc";
		fetchMock.mockResolvedValueOnce(
			criarRespostaJson({ codSecao: "02", descSecao: "Limpeza" }),
		);
		const classifEan = await buscarClassificacaoPorEanCtributaria(
			creds,
			"7891111222233",
		);
		expect(classifEan.encontrado).toBe(true);
		expect(fetchMock.mock.calls[4]?.[0]).toContain(
			"/custom-merc/getMarketingClassificationByEan",
		);
	});
});
