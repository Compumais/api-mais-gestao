import { randomUUID } from "node:crypto";
import {
	autenticarCtributaria,
	criarCredenciaisCtributariaDeConfiguracao,
	limparCacheTokenCtributaria,
} from "@/lib/ctributaria-client.js";
import type {
	CtributariaAmbiente,
	CtributariaConfiguracao,
	CtributariaFormatoAuthHeader,
	CtributariaFrequenciaReenvio,
	CtributariaModoEnvioNovos,
} from "@/model/ctributaria-model.js";
import type { HttpResponse } from "@/model/http-model.js";
import {
	atualizarTokenCtributariaConfiguracao,
	buscarCtributariaConfiguracaoPorEmpresa,
	registrarErroCtributariaConfiguracao,
	upsertCtributariaConfiguracao,
} from "@/repositories/ctributaria-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import { criptografarTexto } from "@/util/criptografia-certificado.js";
import { httpBadRequest, httpOk, httpProibido } from "@/util/http-util.js";

export type ConfiguracaoCtributariaResposta = {
	id: string;
	idempresa: string;
	habilitado: boolean;
	ambiente: string;
	aud: string | null;
	login: string;
	formatoauthheader: string;
	possuiSecret: boolean;
	possuiJwtSecret: boolean;
	tokenValido: boolean;
	tokenexpiraem: string | null;
	bloquearalteracaomanual: boolean;
	desvincularidtaxaufnaaprovacao: boolean;
	habilitarclassificacaomercadologica: boolean;
	frequenciareenvioperiodico: string;
	modoenvionovos: string;
	horariobuscalotes: string;
	cargainicialconcluida: boolean;
	ultimacargainicialem: string | null;
	ultimoreenvioperiodicoem: string | null;
	proximoreenvioperiodicoem: string | null;
	ultimoenviodiarioem: string | null;
	ultimabuscalotesem: string | null;
	ultimoerro: string | null;
	criadoem: string;
	atualizadoem: string;
};

export type SalvarConfiguracaoCtributariaDados = {
	habilitado?: boolean | undefined;
	ambiente?: CtributariaAmbiente | undefined;
	aud?: string | null | undefined;
	login?: string | undefined;
	secret?: string | null | undefined;
	jwtSecret?: string | null | undefined;
	formatoauthheader?: CtributariaFormatoAuthHeader | undefined;
	bloquearalteracaomanual?: boolean | undefined;
	desvincularidtaxaufnaaprovacao?: boolean | undefined;
	habilitarclassificacaomercadologica?: boolean | undefined;
	frequenciareenvioperiodico?: CtributariaFrequenciaReenvio | undefined;
	modoenvionovos?: CtributariaModoEnvioNovos | undefined;
	horariobuscalotes?: string | undefined;
};

export function calcularProximoReenvioPeriodico(
	frequencia: string,
	referencia: Date = new Date(),
): string {
	const proximo = new Date(referencia.getTime());
	if (frequencia === "semanal") {
		proximo.setDate(proximo.getDate() + 7);
	} else if (frequencia === "quinzenal") {
		proximo.setDate(proximo.getDate() + 15);
	} else {
		proximo.setDate(proximo.getDate() + 30);
	}
	return proximo.toISOString();
}

export function mascararConfiguracaoCtributaria(
	config: CtributariaConfiguracao,
): ConfiguracaoCtributariaResposta {
	const agoraMs = Date.now();
	const expiraMs = config.tokenexpiraem
		? new Date(config.tokenexpiraem).getTime()
		: Number.NaN;
	const tokenValido =
		Boolean(config.tokenjwtcriptografado) &&
		Number.isFinite(expiraMs) &&
		expiraMs > agoraMs;

	return {
		id: config.id,
		idempresa: config.idempresa,
		habilitado: config.habilitado,
		ambiente: config.ambiente,
		aud: config.aud,
		login: config.login,
		formatoauthheader: config.formatoauthheader,
		possuiSecret: Boolean(config.secretcriptografado),
		possuiJwtSecret: Boolean(config.jwtsecretcriptografado),
		tokenValido,
		tokenexpiraem: config.tokenexpiraem,
		bloquearalteracaomanual: config.bloquearalteracaomanual,
		desvincularidtaxaufnaaprovacao: config.desvincularidtaxaufnaaprovacao,
		habilitarclassificacaomercadologica:
			config.habilitarclassificacaomercadologica,
		frequenciareenvioperiodico: config.frequenciareenvioperiodico,
		modoenvionovos: config.modoenvionovos,
		horariobuscalotes: config.horariobuscalotes,
		cargainicialconcluida: config.cargainicialconcluida,
		ultimacargainicialem: config.ultimacargainicialem,
		ultimoreenvioperiodicoem: config.ultimoreenvioperiodicoem,
		proximoreenvioperiodicoem: config.proximoreenvioperiodicoem,
		ultimoenviodiarioem: config.ultimoenviodiarioem,
		ultimabuscalotesem: config.ultimabuscalotesem,
		ultimoerro: config.ultimoerro,
		criadoem: config.criadoem,
		atualizadoem: config.atualizadoem,
	};
}

export async function buscarConfiguracaoCtributariaService(
	idempresa: string,
	idusuario: string,
): Promise<HttpResponse<ConfiguracaoCtributariaResposta | null>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpOk(null);
	}

	return httpOk(mascararConfiguracaoCtributaria(config));
}

export async function salvarConfiguracaoCtributariaService(
	idempresa: string,
	idusuario: string,
	dados: SalvarConfiguracaoCtributariaDados,
): Promise<HttpResponse<ConfiguracaoCtributariaResposta>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const atual = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	const agoraIso = new Date().toISOString();

	const loginNovo = (dados.login ?? atual?.login ?? "").trim();
	if (!loginNovo) {
		return httpBadRequest("Informe o login de integração CTributária");
	}

	const secretInformado = dados.secret?.trim();
	const jwtSecretInformado = dados.jwtSecret?.trim();

	const secretCriptografado = secretInformado
		? criptografarTexto(secretInformado)
		: (atual?.secretcriptografado ?? "");

	if (!secretCriptografado) {
		return httpBadRequest("Informe a senha (secret) de integração CTributária");
	}

	const jwtSecretCriptografado = jwtSecretInformado
		? criptografarTexto(jwtSecretInformado)
		: (atual?.jwtsecretcriptografado ?? null);

	const ambienteNovo =
		dados.ambiente ??
		(atual?.ambiente as CtributariaAmbiente | undefined) ??
		"homologacao";
	const formatoAuthNovo =
		dados.formatoauthheader ??
		(atual?.formatoauthheader as CtributariaFormatoAuthHeader | undefined) ??
		"raw";
	const audNovo = dados.aud !== undefined ? dados.aud : (atual?.aud ?? null);

	const credenciaisMudaram =
		!atual ||
		atual.ambiente !== ambienteNovo ||
		atual.formatoauthheader !== formatoAuthNovo ||
		atual.login !== loginNovo ||
		atual.aud !== audNovo ||
		Boolean(secretInformado) ||
		Boolean(jwtSecretInformado);

	const frequenciaNova =
		dados.frequenciareenvioperiodico ??
		atual?.frequenciareenvioperiodico ??
		"mensal";

	const proximoReenvio =
		atual?.proximoreenvioperiodicoem ??
		calcularProximoReenvioPeriodico(frequenciaNova);

	const salvo = await upsertCtributariaConfiguracao({
		id: atual?.id ?? randomUUID(),
		idempresa,
		habilitado: dados.habilitado ?? atual?.habilitado ?? false,
		ambiente: ambienteNovo,
		aud: audNovo,
		login: loginNovo,
		secretcriptografado: secretCriptografado,
		jwtsecretcriptografado: jwtSecretCriptografado,
		formatoauthheader: formatoAuthNovo,
		tokenjwtcriptografado: credenciaisMudaram
			? null
			: (atual?.tokenjwtcriptografado ?? null),
		tokenexpiraem: credenciaisMudaram ? null : (atual?.tokenexpiraem ?? null),
		bloquearalteracaomanual:
			dados.bloquearalteracaomanual ?? atual?.bloquearalteracaomanual ?? true,
		desvincularidtaxaufnaaprovacao:
			dados.desvincularidtaxaufnaaprovacao ??
			atual?.desvincularidtaxaufnaaprovacao ??
			false,
		habilitarclassificacaomercadologica:
			dados.habilitarclassificacaomercadologica ??
			atual?.habilitarclassificacaomercadologica ??
			false,
		frequenciareenvioperiodico: frequenciaNova,
		modoenvionovos: dados.modoenvionovos ?? atual?.modoenvionovos ?? "diario",
		horariobuscalotes:
			dados.horariobuscalotes ?? atual?.horariobuscalotes ?? "05:00",
		cargainicialconcluida: atual?.cargainicialconcluida ?? false,
		ultimacargainicialem: atual?.ultimacargainicialem ?? null,
		ultimoreenvioperiodicoem: atual?.ultimoreenvioperiodicoem ?? null,
		proximoreenvioperiodicoem: proximoReenvio,
		ultimoenviodiarioem: atual?.ultimoenviodiarioem ?? null,
		ultimabuscalotesem: atual?.ultimabuscalotesem ?? null,
		ultimoerro: credenciaisMudaram ? null : (atual?.ultimoerro ?? null),
		criadoem: atual?.criadoem ?? agoraIso,
		atualizadoem: agoraIso,
	});

	if (!salvo) {
		return httpBadRequest("Não foi possível salvar a configuração CTributária");
	}

	if (credenciaisMudaram) {
		limparCacheTokenCtributaria(idempresa);
	}

	await criarAuditoriaService({
		id: randomUUID(),
		acao: "salvar_configuracao_ctributaria",
		idusuario,
		recurso: "ctributariaconfiguracao",
		idrecurso: salvo.id,
		idempresa,
		criadoem: agoraIso,
		metadados: {
			habilitado: salvo.habilitado,
			ambiente: salvo.ambiente,
			formatoauthheader: salvo.formatoauthheader,
			credenciaisMudaram,
		},
	});

	return httpOk(mascararConfiguracaoCtributaria(salvo));
}

export async function testarConexaoCtributariaService(
	idempresa: string,
	idusuario: string,
): Promise<
	HttpResponse<{
		conectado: boolean;
		ambiente: string;
		tokenExpiraEm: string | null;
		mensagem: string;
	}>
> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	if (!config) {
		return httpBadRequest(
			"Configuração CTributária não encontrada para esta empresa",
		);
	}

	try {
		const credenciais = criarCredenciaisCtributariaDeConfiguracao(config);
		const auth = await autenticarCtributaria(credenciais);

		await atualizarTokenCtributariaConfiguracao(idempresa, {
			tokenjwtcriptografado: criptografarTexto(auth.token),
			tokenexpiraem: auth.expiraEm,
		});

		return httpOk({
			conectado: true,
			ambiente: config.ambiente,
			tokenExpiraEm: auth.expiraEm,
			mensagem: "Conexão autenticada com sucesso na API CTributária",
		});
	} catch (error) {
		const mensagem =
			error instanceof Error
				? error.message
				: "Falha ao autenticar na API CTributária";
		await registrarErroCtributariaConfiguracao(idempresa, mensagem);
		return httpBadRequest(mensagem, {
			code: "CTRIBUTARIA_AUTH_ERROR",
		});
	}
}
