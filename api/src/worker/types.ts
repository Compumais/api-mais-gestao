import type { ConfiguracaoNotificacoes } from "@/model/configuracao-model.js";

export type TipoTarefaExecucao =
	| "alerta_vencimento"
	| "alerta_vencimento_certificado"
	| "saldo_baixo"
	| "conciliacao_pendente"
	| "relatorios_automaticos"
	| "verificar_ciclos_plano"
	| "sync_inbound_nfe"
	| "processar_automacoes"
	| "sync_dominio"
	| "conciliar_nfce"
	| "consultar_nfse_contratos"
	| "sync_ctributaria_envio"
	| "sync_ctributaria_lotes"
	| `automacao:${string}`;

export type JobContext = {
	agora: Date;
};

export type JobResult = {
	processadas: number;
	notificacoes: number;
	ignoradas: number;
	detalhes?: Record<string, unknown>;
};

export type JobHandler = (contexto: JobContext) => Promise<JobResult>;

export const LOCK_AGENDADOR_PRINCIPAL = 871_234_001;
export const LOCK_AGENDADOR_INBOUND_NFE = 871_234_002;
export const LOCK_AGENDADOR_AUTOMACOES = 871_234_003;
export const LOCK_AGENDADOR_DOMINIO = 871_234_004;
export const LOCK_AGENDADOR_NFCE = 871_234_005;
export const LOCK_AGENDADOR_NFSE_CONTRATOS = 871_234_006;
export const LOCK_AGENDADOR_CTRIBUTARIA_ENVIO = 871_234_007;
export const LOCK_AGENDADOR_CTRIBUTARIA_LOTES = 871_234_008;

export const CONFIGURACAO_NOTIFICACOES_PADRAO: ConfiguracaoNotificacoes = {
	alertasFinanceiros: {
		vencimentoContas: { habilitado: false, diasAntes: 7 },
		saldoBaixo: { habilitado: false, valorMinimo: "0" },
		transferenciasAcimaValor: { habilitado: false, valorLimite: "0" },
		conciliacoesPendentes: { habilitado: false, diasPendentes: 30 },
	},
	notificacoesEmail: {
		relatoriosAutomaticos: {
			habilitado: false,
			frequencia: null,
			horario: "08:00",
		},
		resumoMovimentacoes: {
			habilitado: false,
			frequencia: null,
		},
		alertasVencimento: { habilitado: false, diasAntes: 7 },
	},
};
