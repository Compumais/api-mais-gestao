import cron, { type ScheduledTask } from "node-cron";
import {
	liberarLockAgendador,
	tentarAdquirirLockAgendador,
} from "@/repositories/tarefa-execucao-repositories.js";
import { executarJob } from "./executar-job.js";
import { executarAlertasVencimento } from "./jobs/alertas-vencimento.js";
import { executarAlertasVencimentoCertificado } from "./jobs/alertas-vencimento-certificado.js";
import { executarConciliacaoPendente } from "./jobs/conciliacao-pendente.js";
import { executarConciliacaoNfcePendentes } from "./jobs/conciliar-nfce-pendentes.js";
import { executarProcessarAutomacoes } from "./jobs/processar-automacoes.js";
import { executarRelatoriosAutomaticos } from "./jobs/relatorios-automaticos.js";
import { executarSaldoBaixo } from "./jobs/saldo-baixo.js";
import { executarSyncDominio } from "./jobs/sync-dominio.js";
import { executarSyncInboundInvoices } from "./jobs/sync-inbound-invoices.js";
import { executarConsultarNfseContratos } from "./jobs/consultar-nfse-contratos.js";
import { executarSyncCtributariaEnvio } from "./jobs/sync-ctributaria-envio.js";
import { executarSyncCtributariaLotes } from "./jobs/sync-ctributaria-lotes.js";
import { executarVerificarCiclosPlano } from "./jobs/verificar-ciclos-plano.js";
import { executarLimpezaCnab } from "./jobs/cleanup_cnab_files.js";
import {
	LOCK_AGENDADOR_AUTOMACOES,
	LOCK_AGENDADOR_CTRIBUTARIA_ENVIO,
	LOCK_AGENDADOR_CTRIBUTARIA_LOTES,
	LOCK_AGENDADOR_DOMINIO,
	LOCK_AGENDADOR_INBOUND_NFE,
	LOCK_AGENDADOR_NFCE,
	LOCK_AGENDADOR_NFSE_CONTRATOS,
	LOCK_AGENDADOR_PRINCIPAL,
} from "./types.js";

let tarefasAgendadas: ScheduledTask[] = [];

async function executarCicloAlertas() {
	const adquiriu = await tentarAdquirirLockAgendador(LOCK_AGENDADOR_PRINCIPAL);
	if (!adquiriu) {
		return;
	}

	const contexto = { agora: new Date() };

	try {
		await executarJob("alerta_vencimento", executarAlertasVencimento, contexto);
		await executarJob(
			"alerta_vencimento_certificado",
			executarAlertasVencimentoCertificado,
			contexto,
		);
		await executarJob("saldo_baixo", executarSaldoBaixo, contexto);
		await executarJob(
			"conciliacao_pendente",
			executarConciliacaoPendente,
			contexto,
		);
		await executarJob(
			"relatorios_automaticos",
			executarRelatoriosAutomaticos,
			contexto,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo de alertas:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_PRINCIPAL);
	}
}

async function executarCicloPlanos() {
	const contexto = { agora: new Date() };

	try {
		await executarJob(
			"verificar_ciclos_plano",
			executarVerificarCiclosPlano,
			contexto,
		);
	} catch (error) {
		console.error("[agendador] Erro ao verificar ciclos de plano:", error);
	}
}

async function executarCicloInboundNfe() {
	const adquiriu = await tentarAdquirirLockAgendador(
		LOCK_AGENDADOR_INBOUND_NFE,
	);
	if (!adquiriu) {
		return;
	}

	const contexto = { agora: new Date() };

	try {
		await executarJob(
			"sync_inbound_nfe",
			executarSyncInboundInvoices,
			contexto,
			null,
			300_000,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo inbound NF-e:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_INBOUND_NFE);
	}
}

async function executarCicloAutomacoes() {
	const adquiriu = await tentarAdquirirLockAgendador(LOCK_AGENDADOR_AUTOMACOES);
	if (!adquiriu) {
		return;
	}

	const contexto = { agora: new Date() };

	try {
		await executarJob(
			"processar_automacoes",
			executarProcessarAutomacoes,
			contexto,
			null,
			900_000,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo de automações:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_AUTOMACOES);
	}
}

async function executarCicloConciliacaoNfce() {
	const adquiriu = await tentarAdquirirLockAgendador(LOCK_AGENDADOR_NFCE);
	if (!adquiriu) {
		return;
	}

	try {
		await executarJob(
			"conciliar_nfce",
			executarConciliacaoNfcePendentes,
			{ agora: new Date() },
			null,
			180_000,
		);
	} catch (error) {
		console.error("[agendador] Erro na conciliação de NFC-e:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_NFCE);
	}
}

async function executarCicloDominio() {
	const adquiriu = await tentarAdquirirLockAgendador(LOCK_AGENDADOR_DOMINIO);
	if (!adquiriu) {
		return;
	}

	const contexto = { agora: new Date() };

	try {
		await executarJob(
			"sync_dominio",
			executarSyncDominio,
			contexto,
			null,
			180_000,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo Domínio:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_DOMINIO);
	}
}

async function executarCicloNfseContratos() {
	const adquiriu = await tentarAdquirirLockAgendador(
		LOCK_AGENDADOR_NFSE_CONTRATOS,
	);
	if (!adquiriu) {
		return;
	}

	try {
		await executarJob(
			"consultar_nfse_contratos",
			executarConsultarNfseContratos,
			{ agora: new Date() },
			null,
			180_000,
		);
	} catch (error) {
		console.error("[agendador] Erro na consulta NFS-e de contratos:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_NFSE_CONTRATOS);
	}
}

async function executarCicloCtributariaEnvio() {
	const adquiriu = await tentarAdquirirLockAgendador(
		LOCK_AGENDADOR_CTRIBUTARIA_ENVIO,
	);
	if (!adquiriu) {
		return;
	}

	try {
		await executarJob(
			"sync_ctributaria_envio",
			executarSyncCtributariaEnvio,
			{ agora: new Date() },
			null,
			300_000,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo CTributária envio:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_CTRIBUTARIA_ENVIO);
	}
}

async function executarCicloCtributariaLotes() {
	const adquiriu = await tentarAdquirirLockAgendador(
		LOCK_AGENDADOR_CTRIBUTARIA_LOTES,
	);
	if (!adquiriu) {
		return;
	}

	try {
		await executarJob(
			"sync_ctributaria_lotes",
			executarSyncCtributariaLotes,
			{ agora: new Date() },
			null,
			600_000,
		);
	} catch (error) {
		console.error("[agendador] Erro no ciclo CTributária lotes:", error);
	} finally {
		await liberarLockAgendador(LOCK_AGENDADOR_CTRIBUTARIA_LOTES);
	}
}

export function iniciarAgendador() {
	if (tarefasAgendadas.length > 0) {
		return;
	}

	const cronAlertas = cron.schedule("*/5 * * * *", () => {
		void executarCicloAlertas();
	});

	const cronPlanos = cron.schedule("0 6 * * *", () => {
		void executarCicloPlanos();
	});

	const cronInboundNfe = cron.schedule("*/10 * * * *", () => {
		void executarCicloInboundNfe();
	});

	const cronAutomacoes = cron.schedule("*/5 * * * *", () => {
		void executarCicloAutomacoes();
	});

	const cronDominio = cron.schedule("*/2 * * * *", () => {
		void executarCicloDominio();
	});

	const cronNfce = cron.schedule("*/10 * * * *", () => {
		void executarCicloConciliacaoNfce();
	});

	const cronNfseContratos = cron.schedule("*/5 * * * *", () => {
		void executarCicloNfseContratos();
	});

	const cronCtributariaEnvio = cron.schedule("*/15 * * * *", () => {
		void executarCicloCtributariaEnvio();
	});

	const cronCtributariaLotes = cron.schedule("0 * * * *", () => {
		void executarCicloCtributariaLotes();
	});

	tarefasAgendadas = [
		cronAlertas,
		cronPlanos,
		cronInboundNfe,
		cronAutomacoes,
		cronDominio,
		cronNfce,
		cronNfseContratos,
		cronCtributariaEnvio,
		cronCtributariaLotes,
	];
	console.log(
		"[agendador] Iniciado — alertas/automações a cada 5 min, ciclos de plano às 06:00, inbound NF-e a cada 10 min, Domínio a cada 2 min, NFS-e contratos a cada 5 min",
	);
}

export function pararAgendador() {
	for (const tarefa of tarefasAgendadas) {
		tarefa.stop();
	}
	tarefasAgendadas = [];
}

export const JOBS_DISPONIVEIS = {
	alertasVencimento: () =>
		executarJob("alerta_vencimento", executarAlertasVencimento, {
			agora: new Date(),
		}),
	alertasVencimentoCertificado: () =>
		executarJob(
			"alerta_vencimento_certificado",
			executarAlertasVencimentoCertificado,
			{
				agora: new Date(),
			},
		),
	saldoBaixo: () =>
		executarJob("saldo_baixo", executarSaldoBaixo, { agora: new Date() }),
	conciliacaoPendente: () =>
		executarJob("conciliacao_pendente", executarConciliacaoPendente, {
			agora: new Date(),
		}),
	relatoriosAutomaticos: () =>
		executarJob("relatorios_automaticos", executarRelatoriosAutomaticos, {
			agora: new Date(),
		}),
	verificarCiclosPlano: () =>
		executarJob("verificar_ciclos_plano", executarVerificarCiclosPlano, {
			agora: new Date(),
		}),
	syncInboundInvoices: () =>
		executarJob(
			"sync_inbound_nfe",
			executarSyncInboundInvoices,
			{ agora: new Date() },
			null,
			300_000,
		),
	processarAutomacoes: () =>
		executarJob(
			"processar_automacoes",
			executarProcessarAutomacoes,
			{ agora: new Date() },
			null,
			900_000,
		),
	syncDominio: () =>
		executarJob(
			"sync_dominio",
			executarSyncDominio,
			{ agora: new Date() },
			null,
			180_000,
		),
	conciliarNfce: () =>
		executarJob(
			"conciliar_nfce",
			executarConciliacaoNfcePendentes,
			{ agora: new Date() },
			null,
			180_000,
		),
	consultarNfseContratos: () =>
		executarJob(
			"consultar_nfse_contratos",
			executarConsultarNfseContratos,
			{ agora: new Date() },
			null,
			180_000,
		),
	syncCtributariaEnvio: () =>
		executarJob(
			"sync_ctributaria_envio",
			executarSyncCtributariaEnvio,
			{ agora: new Date() },
			null,
			300_000,
		),
	syncCtributariaLotes: () =>
		executarJob(
			"sync_ctributaria_lotes",
			executarSyncCtributariaLotes,
			{ agora: new Date() },
			null,
			600_000,
		),
} as const;

export type NomeJobManual = keyof typeof JOBS_DISPONIVEIS;
