import { randomUUID } from "node:crypto";
import {
	criarCredenciaisCtributariaDeConfiguracao,
	CtributariaApiError,
	enviarItensCtributaria,
} from "@/lib/ctributaria-client.js";
import type {
	CtributariaConfiguracao,
	CtributariaEnvio,
	CtributariaEnvioStatus,
	CtributariaEnvioTipo,
	DiagnosticoPreEnvioCtributaria,
} from "@/model/ctributaria-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarCtributariaEnvio,
	atualizarTokenCtributariaConfiguracao,
	buscarCtributariaConfiguracaoPorEmpresa,
	criarCtributariaEnvio,
	listarCtributariaEnviosPorEmpresa,
	listarProdutosElegiveisCargaCtributaria,
	listarProdutosPendentesEnvioCtributaria,
	marcarProdutosEnviadosCtributaria,
	obterDiagnosticoPreEnvioCtributaria,
	registrarErroCtributariaConfiguracao,
	upsertCtributariaConfiguracao,
} from "@/repositories/ctributaria-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	montarItemEnvioCtributaria,
	type PayloadItemEnvioCtributaria,
} from "@/util/ctributaria-mapeamento.js";
import { httpBadRequest, httpOk, httpProibido } from "@/util/http-util.js";
import { calcularProximoReenvioPeriodico } from "./configuracao-ctributaria.js";

const TAMANHO_CHUNK_ENVIO = 200;

function criarCredenciaisComPersistenciaToken(
	config: CtributariaConfiguracao,
) {
	return criarCredenciaisCtributariaDeConfiguracao(config, {
		salvarTokenPersistido: async ({ tokenJwtCriptografado, expiraEm }) => {
			if (tokenJwtCriptografado) {
				await atualizarTokenCtributariaConfiguracao(config.idempresa, {
					tokenjwtcriptografado: tokenJwtCriptografado,
					tokenexpiraem: expiraEm,
				});
			}
		},
	});
}

function aplicarCenarioHomologacao52(
	item: PayloadItemEnvioCtributaria,
	indice: number,
): PayloadItemEnvioCtributaria {
	switch (indice) {
		case 0:
			return item;
		case 1:
			return { ...item, ean: "SEM GTIN" };
		case 2:
			return {
				...item,
				impFederais: { ...item.impFederais, codCest: "" },
			};
		case 3:
			return {
				...item,
				impFederais: {
					...item.impFederais,
					cstPisCofinsEntrada: "70",
					cstPisCofinsSaida: "04",
				},
			};
		case 4:
			return {
				...item,
				impEstaduais: {
					...item.impEstaduais,
					cstIcmsSaida: "060",
					aliqIcmsInterna: "0.00",
				},
			};
		case 5:
			return {
				...item,
				impEstaduais: {
					...item.impEstaduais,
					cstIcmsSaida: "020",
					perReducaoSaida: "33.33",
				},
			};
		case 6:
			return {
				...item,
				impEstaduais: {
					...item.impEstaduais,
					cstIcmsSaida: "040",
					MotivoDesoneracao: "9",
				},
			};
		case 7:
			return {
				...item,
				impEstaduais: {
					...item.impEstaduais,
					cstIcmsSaida: "000",
					aliqIcmsInterna: "18.00",
					perFcp: "2.00",
				},
			};
		case 8:
			return {
				...item,
				IBSCBS: {
					...item.IBSCBS,
					CST: "000",
					cClassTrib: "000001",
				},
			};
		case 9:
			return {
				...item,
				impFederais: {
					...item.impFederais,
					cstPisCofinsEntrada: "73",
					cstPisCofinsSaida: "06",
				},
			};
		default:
			return item;
	}
}

export async function obterDiagnosticoEnvioCtributariaService(
	idempresa: string,
	idusuario: string,
): Promise<HttpResponse<DiagnosticoPreEnvioCtributaria>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const diagnostico = await obterDiagnosticoPreEnvioCtributaria(idempresa);
	return httpOk(diagnostico);
}

export async function enviarProdutosCtributariaService(params: {
	idempresa: string;
	idusuario?: string | undefined;
	tipo: CtributariaEnvioTipo;
}): Promise<HttpResponse<CtributariaEnvio>> {
	const { idempresa, idusuario, tipo } = params;

	if (idusuario) {
		const pertence = await verificarUsuarioPertenceEmpresa(
			idusuario,
			idempresa,
		);
		if (!pertence) {
			return httpProibido();
		}
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpBadRequest(
			"Configuração CTributária não encontrada para esta empresa",
		);
	}

	if (tipo === "HOMOLOGACAO_5_2" && config.ambiente !== "homologacao") {
		return httpBadRequest(
			"O envio de homologação 5.2 só é permitido quando o ambiente está configurado como 'homologacao'",
		);
	}

	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(idempresa);
	const contextoFiscal = {
		crt: empresaFiscal?.crt ?? null,
	};

	const produtosSelecionados =
		tipo === "DIARIO" || tipo === "IMEDIATO"
			? await listarProdutosPendentesEnvioCtributaria(idempresa)
			: await listarProdutosElegiveisCargaCtributaria(idempresa);

	const produtosParaEnvio =
		tipo === "HOMOLOGACAO_5_2"
			? produtosSelecionados.slice(0, 11)
			: produtosSelecionados;

	const agoraIso = new Date().toISOString();
	const envio = await criarCtributariaEnvio({
		id: randomUUID(),
		idempresa,
		tipo,
		status: "ENVIANDO",
		totalitens: produtosParaEnvio.length,
		itensenviados: 0,
		itenscomerro: 0,
		iniciadoem: agoraIso,
		finalizadoem: null,
		erro: null,
		resumo: null,
		idusuario: idusuario ?? null,
	});

	if (!envio) {
		return httpBadRequest("Não foi possível registrar o envio CTributária");
	}

	if (produtosParaEnvio.length === 0) {
		const finalizado = await atualizarCtributariaEnvio(idempresa, envio.id, {
			status: "CONCLUIDO",
			totalitens: 0,
			itensenviados: 0,
			itenscomerro: 0,
			finalizadoem: new Date().toISOString(),
			resumo: { mensagem: "Nenhum produto elegível/pendente para envio" },
		});
		return httpOk(finalizado ?? envio);
	}

	const credenciais = criarCredenciaisComPersistenciaToken(config);
	const itensComProduto = produtosParaEnvio.map((produto, indice) => {
		const itemBase = montarItemEnvioCtributaria({
			produto,
			...contextoFiscal,
		});
		const item =
			tipo === "HOMOLOGACAO_5_2"
				? aplicarCenarioHomologacao52(itemBase, indice)
				: itemBase;
		return { produto, item };
	});

	let totalEnviados = 0;
	let totalInvalidos = 0;
	let ultimoHttpStatus: number | null = null;
	const invalidosColetados: unknown[] = [];
	const errosChunks: string[] = [];
	const idsProdutosAceitos: string[] = [];

	for (let i = 0; i < itensComProduto.length; i += TAMANHO_CHUNK_ENVIO) {
		const chunk = itensComProduto.slice(i, i + TAMANHO_CHUNK_ENVIO);
		const payloadChunk = chunk.map((entry) => entry.item);

		try {
			const resposta = await enviarItensCtributaria(credenciais, payloadChunk);
			ultimoHttpStatus = resposta.status;
			const invalidosChunk = resposta.invalidos ?? [];
			totalInvalidos += invalidosChunk.length;

			if (invalidosChunk.length > 0) {
				invalidosColetados.push(...invalidosChunk);
			}

			const codigosInvalidos = new Set(
				invalidosChunk
					.map((inv) => {
						if (inv && typeof inv === "object" && "codProd" in inv) {
							return String((inv as { codProd?: unknown }).codProd ?? "");
						}
						return "";
					})
					.filter(Boolean),
			);

			for (const entry of chunk) {
				const codStr = String(entry.item.codProd);
				if (!codigosInvalidos.has(codStr)) {
					idsProdutosAceitos.push(entry.produto.id);
					totalEnviados++;
				}
			}
		} catch (error) {
			if (error instanceof CtributariaApiError) {
				ultimoHttpStatus = error.status;
			}
			if (error instanceof CtributariaApiError && error.status === 400) {
				const invalidos = Array.isArray(error.detalhes?.invalidos)
					? error.detalhes.invalidos
					: [error.detalhes ?? { mensagem: error.message }];
				invalidosColetados.push(...invalidos);
				totalInvalidos += chunk.length;
			} else {
				const msg =
					error instanceof Error ? error.message : "Erro ao enviar lote";
				errosChunks.push(msg);
			}
		}
	}

	const fimIso = new Date().toISOString();

	if (idsProdutosAceitos.length > 0) {
		await marcarProdutosEnviadosCtributaria(
			idempresa,
			idsProdutosAceitos,
			fimIso,
		);
	}

	let statusFinal: CtributariaEnvioStatus = "CONCLUIDO";
	if (totalEnviados === 0 && (errosChunks.length > 0 || totalInvalidos > 0)) {
		statusFinal = "ERRO";
	} else if (errosChunks.length > 0 || totalInvalidos > 0) {
		statusFinal = "PARCIAL";
	}

	const erroFinal = errosChunks.length > 0 ? errosChunks.join("; ") : null;
	if (erroFinal) {
		await registrarErroCtributariaConfiguracao(idempresa, erroFinal);
	}

	const atualizacaoConfig: Partial<CtributariaConfiguracao> = {
		atualizadoem: fimIso,
	};
	if (tipo === "CARGA_INICIAL" && totalEnviados > 0) {
		atualizacaoConfig.cargainicialconcluida = true;
		atualizacaoConfig.ultimacargainicialem = fimIso;
	}
	if (tipo === "PERIODICO" && totalEnviados > 0) {
		atualizacaoConfig.ultimoreenvioperiodicoem = fimIso;
		atualizacaoConfig.proximoreenvioperiodicoem =
			calcularProximoReenvioPeriodico(config.frequenciareenvioperiodico);
	}
	if (tipo === "DIARIO" && totalEnviados > 0) {
		atualizacaoConfig.ultimoenviodiarioem = fimIso;
	}
	if (
		atualizacaoConfig.ultimacargainicialem ||
		atualizacaoConfig.ultimoreenvioperiodicoem ||
		atualizacaoConfig.ultimoenviodiarioem
	) {
		await upsertCtributariaConfiguracao({
			...config,
			...atualizacaoConfig,
		});
	}

	const envioFinal = await atualizarCtributariaEnvio(idempresa, envio.id, {
		status: statusFinal,
		itensenviados: totalEnviados,
		itenscomerro: totalInvalidos,
		finalizadoem: fimIso,
		erro: erroFinal,
		resumo: {
			httpStatus: ultimoHttpStatus,
			invalidos: invalidosColetados.slice(0, 200),
			totalErrosChunks: errosChunks.length,
		},
	});

	return httpOk(envioFinal ?? envio);
}

export async function listarEnviosCtributariaService(
	idempresa: string,
	idusuario: string,
	filtros?: {
		limite?: number | undefined;
		offset?: number | undefined;
	},
): Promise<HttpResponse<{ envios: CtributariaEnvio[]; total: number }>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const limit = filtros?.limite ?? 20;
	const page =
		filtros?.offset !== undefined ? Math.floor(filtros.offset / limit) + 1 : 1;

	const resultado = await listarCtributariaEnviosPorEmpresa({
		idempresa,
		page,
		limit,
	});

	return httpOk({
		envios: resultado.envios,
		total: resultado.total,
	});
}
