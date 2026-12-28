import {
	listarEmpresasComCtributariaHabilitada,
	registrarErroCtributariaConfiguracao,
} from "@/repositories/ctributaria-repositories.js";
import { sincronizarLotesCtributariaService } from "@/service/ctributaria/buscar-lotes-ctributaria.js";
import type { JobContext, JobResult } from "../types.js";

function horaAtualBrasilia(agora: Date): string {
	return agora.toLocaleTimeString("pt-BR", {
		timeZone: "America/Sao_Paulo",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
}

export async function executarSyncCtributariaLotes(
	contexto: JobContext,
): Promise<JobResult> {
	const empresas = await listarEmpresasComCtributariaHabilitada();
	let processadas = 0;
	let ignoradas = 0;
	const horaAtual = horaAtualBrasilia(contexto.agora).slice(0, 2);

	for (const config of empresas) {
		try {
			const horarioAlvo = (config.horariobuscalotes || "06:00").slice(0, 2);
			if (horaAtual !== horarioAlvo) {
				ignoradas++;
				continue;
			}

			await sincronizarLotesCtributariaService({
				idempresa: config.idempresa,
			});
			processadas++;
		} catch (error) {
			const mensagem =
				error instanceof Error
					? error.message
					: "Erro no job sync_ctributaria_lotes";
			console.error(
				`[sync-ctributaria-lotes] Erro na empresa ${config.idempresa}:`,
				error,
			);
			await registrarErroCtributariaConfiguracao(config.idempresa, mensagem);
		}
	}

	return {
		processadas,
		notificacoes: 0,
		ignoradas,
	};
}
