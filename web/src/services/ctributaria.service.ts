import { api } from "@/lib/axios";

export type CtributariaAmbiente = "homologacao" | "producao";
export type CtributariaFormatoAuthHeader = "raw" | "bearer";
export type CtributariaFrequenciaReenvio = "semanal" | "quinzenal" | "mensal";
export type CtributariaModoEnvioNovos = "diario" | "imediato";

export type CtributariaEnvioTipo =
	| "CARGA_INICIAL"
	| "PERIODICO"
	| "DIARIO"
	| "IMEDIATO"
	| "MANUAL"
	| "HOMOLOGACAO_5_2";

export type CtributariaEnvioStatus =
	| "PENDENTE"
	| "ENVIANDO"
	| "CONCLUIDO"
	| "PARCIAL"
	| "ERRO";

export type CtributariaLoteStatus =
	| "RECEBENDO"
	| "AGUARDANDO_REVISAO"
	| "PARCIALMENTE_REVISADO"
	| "CONCLUIDO"
	| "ERRO";

export type CtributariaStatusRevisaoItem =
	| "PENDENTE"
	| "SEM_DIVERGENCIA"
	| "APROVADO"
	| "RECUSADO"
	| "REVERTIDO"
	| "PRODUTO_NAO_ENCONTRADO"
	| "ERRO_APLICACAO";

export type CtributariaConfiguracao = {
	id: string;
	idempresa: string;
	habilitado: boolean;
	ambiente: CtributariaAmbiente;
	aud: string | null;
	login: string;
	formatoauthheader: CtributariaFormatoAuthHeader;
	possuiSecret: boolean;
	possuiJwtSecret: boolean;
	tokenValido: boolean;
	tokenexpiraem: string | null;
	bloquearalteracaomanual: boolean;
	desvincularidtaxaufnaaprovacao: boolean;
	habilitarclassificacaomercadologica: boolean;
	frequenciareenvioperiodico: CtributariaFrequenciaReenvio;
	modoenvionovos: CtributariaModoEnvioNovos;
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

export type SalvarConfiguracaoCtributariaPayload = {
	idempresa: string;
	habilitado?: boolean;
	ambiente?: CtributariaAmbiente;
	aud?: string | null;
	login?: string;
	secret?: string | null;
	jwtSecret?: string | null;
	formatoauthheader?: CtributariaFormatoAuthHeader;
	bloquearalteracaomanual?: boolean;
	desvincularidtaxaufnaaprovacao?: boolean;
	habilitarclassificacaomercadologica?: boolean;
	frequenciareenvioperiodico?: CtributariaFrequenciaReenvio;
	modoenvionovos?: CtributariaModoEnvioNovos;
	horariobuscalotes?: string;
};

export type DiagnosticoPreEnvioCtributaria = {
	ativos: number;
	elegiveis12Meses: number;
	pendentesEnvio: number;
	semCodigo: number;
	semNcm: number;
	semEanOuSemGtin: number;
	bloqueadosCtributaria: number;
};

export type CtributariaEnvio = {
	id: string;
	idempresa: string;
	tipo: CtributariaEnvioTipo;
	status: CtributariaEnvioStatus;
	totalitens: number;
	itensenviados: number;
	itensinvalidos: number;
	httpstatus: number | null;
	erro: string | null;
	detalhesinvalidos: unknown;
	iniciadoem: string;
	finalizadoem: string | null;
	criadoem: string;
};

export type CtributariaLote = {
	id: string;
	idempresa: string;
	numerolote: string;
	status: CtributariaLoteStatus;
	confirmadonaapi: boolean;
	tamanhototal: number;
	ultimaposicaoconfirmada: number;
	totalitensrecebidos: number;
	itensdivergentes: number;
	itensaprovados: number;
	itensrecusados: number;
	recebidoem: string;
	atualizadoem: string;
	confirmadoem: string | null;
	ultimoerro: string | null;
};

export type CtributariaSnapshotTributario = {
	ncm?: string | null;
	cest?: string | null;
	origem?: number | string | null;
	cstIcms?: string | null;
	csosn?: string | null;
	cstIcmsNaoContrib?: string | null;
	csosnNaoContrib?: string | null;
	aliquotaIcmsInterna?: string | number | null;
	aliquotaIcmsNf?: string | number | null;
	aliquotaIcmsPdv?: string | number | null;
	reducaoBcIcms?: string | number | null;
	fcp?: string | number | null;
	mva?: string | number | null;
	motivoDesoneracao?: string | null;
	cBenef?: string | null;
	cstPisEntrada?: string | null;
	cstCofinsEntrada?: string | null;
	aliquotaPisEntrada?: string | number | null;
	aliquotaCofinsEntrada?: string | number | null;
	cstPisSaida?: string | null;
	cstCofinsSaida?: string | null;
	aliquotaPisSaida?: string | number | null;
	aliquotaCofinsSaida?: string | number | null;
	naturezaReceita?: string | null;
	cstIbs?: string | null;
	classTribIbs?: string | null;
	aliquotaIbs?: string | number | null;
	aliquotaCbs?: string | number | null;
	leiFederal?: string | null;
	leiEstadual?: string | null;
	[key: string]: unknown;
};

export type CtributariaLoteItem = {
	id: string;
	idlote: string;
	idempresa: string;
	idproduto: string | null;
	codprod: string;
	ean: string | null;
	descricao: string | null;
	statusrevisao: CtributariaStatusRevisaoItem;
	possuidivergencia: boolean;
	camposdivergentes: string[] | null;
	categoriasdivergentes: string[] | null;
	alertas: string[] | null;
	snapshotatual: CtributariaSnapshotTributario | null;
	snapshotctributaria: CtributariaSnapshotTributario | null;
	leifederal: string | null;
	leiestadual: string | null;
	motivorecusa: string | null;
	revisadoporem: string | null;
	revisadoem: string | null;
	criadoem: string;
	atualizadoem: string;
};

export type ConsultaProdutoCtributariaResposta = {
	produtoLocal?: {
		id: string;
		codigo: number | string | null;
		nome: string;
		ean: string | number | null;
	} | null;
	codProd?: string;
	ean?: string | null;
	descricao?: string | null;
	snapshotAtual: CtributariaSnapshotTributario | null;
	snapshotCtributaria: CtributariaSnapshotTributario;
	possuiDivergencia: boolean;
	camposDivergentes: string[];
	categoriasDivergentes: string[];
	alertas: string[];
	leiFederal?: string | null;
	leiEstadual?: string | null;
};

export type ClassificacaoMercadologicaCtributariaResposta = {
	codProd?: string;
	ean?: string | null;
	nivel1?: string | null;
	nivel2?: string | null;
	nivel3?: string | null;
	nivel4?: string | null;
	salvo?: boolean;
	dadosBrutos?: Record<string, unknown>;
};

export type ListarEnviosParams = {
	idempresa: string;
	limite?: number;
	offset?: number;
};

export type ListarLotesParams = {
	idempresa: string;
	status?: CtributariaLoteStatus;
	limite?: number;
	offset?: number;
};

export type ListarItensLoteParams = {
	idempresa: string;
	idLote: string;
	statusrevisao?: CtributariaStatusRevisaoItem;
	categoria?: string;
	busca?: string;
	limite?: number;
	offset?: number;
};

function normalizarEnvioCtributaria(
	bruto: Record<string, unknown>,
): CtributariaEnvio {
	const resumo =
		bruto.resumo && typeof bruto.resumo === "object" && !Array.isArray(bruto.resumo)
			? (bruto.resumo as Record<string, unknown>)
			: null;

	const itensInvalidos = Number(
		bruto.itensinvalidos ?? bruto.itenscomerro ?? 0,
	);
	const invalidosResumo = Array.isArray(resumo?.invalidos)
		? resumo.invalidos
		: null;
	const detalhesInvalidos =
		bruto.detalhesinvalidos !== undefined
			? bruto.detalhesinvalidos
			: invalidosResumo && invalidosResumo.length > 0
				? invalidosResumo
				: null;

	const statusStr = String(bruto.status ?? "PENDENTE") as CtributariaEnvioStatus;
	const httpBruto = bruto.httpstatus ?? resumo?.httpStatus;
	const httpStatus =
		typeof httpBruto === "number" && Number.isFinite(httpBruto)
			? httpBruto
			: itensInvalidos > 0
				? 400
				: statusStr === "CONCLUIDO"
					? 200
					: null;

	return {
		...(bruto as unknown as CtributariaEnvio),
		status: statusStr,
		itensinvalidos: Number.isFinite(itensInvalidos) ? itensInvalidos : 0,
		httpstatus: httpStatus,
		detalhesinvalidos: detalhesInvalidos,
	};
}

function normalizarListaStringsCampos(valor: unknown): string[] {
	if (!Array.isArray(valor)) return [];
	return valor
		.map((entry) => {
			if (typeof entry === "string") return entry;
			if (entry && typeof entry === "object" && "campo" in entry) {
				return String((entry as { campo?: unknown }).campo ?? "");
			}
			return "";
		})
		.filter(Boolean);
}

function normalizarListaAlertas(valor: unknown): string[] {
	if (!Array.isArray(valor)) return [];
	return valor
		.map((entry) => {
			if (typeof entry === "string") return entry;
			if (entry && typeof entry === "object" && "mensagem" in entry) {
				return String((entry as { mensagem?: unknown }).mensagem ?? "");
			}
			return "";
		})
		.filter(Boolean);
}

function normalizarLoteItemCtributaria(
	bruto: Record<string, unknown>,
): CtributariaLoteItem {
	const dadosCtrib =
		bruto.dadosctributaria &&
		typeof bruto.dadosctributaria === "object" &&
		!Array.isArray(bruto.dadosctributaria)
			? (bruto.dadosctributaria as Record<string, unknown>)
			: null;

	const snapshotSugerido =
		(bruto.snapshotctributaria as CtributariaSnapshotTributario | null | undefined) ??
		(dadosCtrib?.snapshot as CtributariaSnapshotTributario | null | undefined) ??
		null;

	const descricao =
		(typeof bruto.descricao === "string" && bruto.descricao.trim()) ||
		(typeof bruto.nomeproduto === "string" && bruto.nomeproduto.trim()) ||
		(typeof bruto.descricaoapi === "string" && bruto.descricaoapi.trim()) ||
		null;

	const leiFederal =
		(typeof bruto.leifederal === "string" ? bruto.leifederal : null) ??
		(typeof snapshotSugerido?.leiFederal === "string"
			? snapshotSugerido.leiFederal
			: null);
	const leiEstadual =
		(typeof bruto.leiestadual === "string" ? bruto.leiestadual : null) ??
		(typeof snapshotSugerido?.leiEstadual === "string"
			? snapshotSugerido.leiEstadual
			: null);

	return {
		...(bruto as unknown as CtributariaLoteItem),
		descricao,
		snapshotctributaria: snapshotSugerido,
		camposdivergentes: normalizarListaStringsCampos(bruto.camposdivergentes),
		alertas: normalizarListaAlertas(bruto.alertas),
		leifederal: leiFederal,
		leiestadual: leiEstadual,
	};
}

export const ctributariaService = {
	async buscarConfiguracao(
		idempresa: string,
	): Promise<CtributariaConfiguracao | null> {
		const { data } = await api.get<CtributariaConfiguracao | null>(
			"/ctributaria/configuracao",
			{ params: { idempresa } },
		);
		return data;
	},

	async salvarConfiguracao(
		payload: SalvarConfiguracaoCtributariaPayload,
	): Promise<CtributariaConfiguracao> {
		const { data } = await api.put<CtributariaConfiguracao>(
			"/ctributaria/configuracao",
			payload,
		);
		return data;
	},

	async testarConexao(
		idempresa: string,
	): Promise<{ ok: boolean; mensagem?: string; tokenexpiraem?: string | null }> {
		const { data } = await api.post<{
			ok: boolean;
			mensagem?: string;
			tokenexpiraem?: string | null;
		}>("/ctributaria/configuracao/testar", { idempresa });
		return data;
	},

	async obterDiagnostico(
		idempresa: string,
	): Promise<DiagnosticoPreEnvioCtributaria> {
		const { data } = await api.get<DiagnosticoPreEnvioCtributaria>(
			"/ctributaria/diagnostico-envio",
			{ params: { idempresa } },
		);
		return data;
	},

	async listarEnvios(params: ListarEnviosParams): Promise<CtributariaEnvio[]> {
		const { data } = await api.get<
			| Record<string, unknown>[]
			| {
					envios?: Record<string, unknown>[];
					itens?: Record<string, unknown>[];
					data?: Record<string, unknown>[];
			  }
		>("/ctributaria/envios", { params });
		const lista = Array.isArray(data)
			? data
			: (data.envios ?? data.itens ?? data.data ?? []);
		return lista.map(normalizarEnvioCtributaria);
	},

	async dispararEnvio(payload: {
		idempresa: string;
		tipo: CtributariaEnvioTipo;
	}): Promise<CtributariaEnvio> {
		const { data } = await api.post<Record<string, unknown>>(
			"/ctributaria/envios",
			payload,
		);
		return normalizarEnvioCtributaria(data);
	},

	async sincronizarLotes(idempresa: string): Promise<{
		lotesProcessados: number;
		lotes: CtributariaLote[];
	}> {
		const { data } = await api.post<{
			lotesProcessados: number;
			lotes: CtributariaLote[];
		}>("/ctributaria/lotes/sincronizar", { idempresa });
		return data;
	},

	async listarLotes(params: ListarLotesParams): Promise<CtributariaLote[]> {
		const { data } = await api.get<
			| CtributariaLote[]
			| {
					lotes?: CtributariaLote[];
					itens?: CtributariaLote[];
					data?: CtributariaLote[];
			  }
		>("/ctributaria/lotes", { params });
		if (Array.isArray(data)) return data;
		return data.lotes ?? data.itens ?? data.data ?? [];
	},

	async listarItensLote(
		params: ListarItensLoteParams,
	): Promise<CtributariaLoteItem[]> {
		const { idLote, ...query } = params;
		const { data } = await api.get<
			| Record<string, unknown>[]
			| {
					itens?: Record<string, unknown>[];
					data?: Record<string, unknown>[];
			  }
		>(`/ctributaria/lotes/${idLote}/itens`, { params: query });
		const lista = Array.isArray(data)
			? data
			: (data.itens ?? data.data ?? []);
		return lista.map(normalizarLoteItemCtributaria);
	},

	async aprovarItens(payload: {
		idempresa: string;
		idsItens: string[];
	}): Promise<{ aprovados: number; erros?: number }> {
		const { data } = await api.post<{ aprovados: number; erros?: number }>(
			"/ctributaria/lotes/itens/aprovar",
			payload,
		);
		return data;
	},

	async recusarItens(payload: {
		idempresa: string;
		idsItens: string[];
		motivo?: string | null;
	}): Promise<{ recusados: number }> {
		const { data } = await api.post<{ recusados: number }>(
			"/ctributaria/lotes/itens/recusar",
			payload,
		);
		return data;
	},

	async reverterItem(payload: {
		id: string;
		idempresa: string;
	}): Promise<{ revertido: boolean }> {
		const { data } = await api.post<{ revertido: boolean }>(
			`/ctributaria/lotes/itens/${payload.id}/reverter`,
			{ idempresa: payload.idempresa },
		);
		return data;
	},

	async consultarProduto(payload: {
		idempresa: string;
		idproduto?: string;
		codigo?: string;
		ean?: string;
	}): Promise<ConsultaProdutoCtributariaResposta> {
		const { data } = await api.post<ConsultaProdutoCtributariaResposta>(
			"/ctributaria/produtos/consultar",
			payload,
		);
		return data;
	},

	async consultarClassificacaoMercadologica(payload: {
		idempresa: string;
		idproduto?: string;
		codigo?: string;
		ean?: string;
		salvar?: boolean;
	}): Promise<ClassificacaoMercadologicaCtributariaResposta> {
		const { data } =
			await api.post<ClassificacaoMercadologicaCtributariaResposta>(
				"/ctributaria/produtos/classificacao-mercadologica",
				payload,
			);
		return data;
	},

	async desbloquearTributacaoProduto(payload: {
		id: string;
		idempresa: string;
		motivo: string;
	}): Promise<{ desbloqueado: boolean }> {
		const { data } = await api.patch<{ desbloqueado: boolean }>(
			`/ctributaria/produtos/${payload.id}/desbloquear`,
			{ idempresa: payload.idempresa, motivo: payload.motivo },
		);
		return data;
	},
};
