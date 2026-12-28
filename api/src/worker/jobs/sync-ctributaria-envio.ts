import {
	listarEmpresasComCtributariaHabilitada,
	registrarErroCtributariaConfiguracao,
} from "@/repositories/ctributaria-repositories.js";
import { enviarProdutosCtributariaService } from "@/service/ctributaria/enviar-produtos-ctributaria.js";
import type { JobContext, JobResult } from "../types.js";

function horaAtualBrasilia(agora: Date): string {
	return agora.toLocaleTimeString("pt-BR", {
		timeZone: "America/Sao_Paulo",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
}

export async function executarSyncCtributariaEnvio(
	contexto: JobContext,
): Promise<JobResult> {
	const empresas = await listarEmpresasComCtributariaHabilitada();
	let processadas = 0;
	let ignoradas = 0;
	const horaAtual = horaAtualBrasilia(contexto.agora);
	const agoraMs = contexto.agora.getTime();

	for (const config of empresas) {
		try {
			const precisaPeriodico =
				Boolean(config.proximoreenvioperiodicoem) &&
				new Date(config.proximoreenvioperiodicoem!).getTime() <= agoraMs;

			if (precisaPeriodico) {
				await enviarProdutosCtributariaService({
					idempresa: config.idempresa,
					tipo: "PERIODICO",
				});
				processadas++;
				continue;
			}

			if (config.modoenvionovos === "imediato") {
				await enviarProdutosCtributariaService({
					idempresa: config.idempresa,
					tipo: "IMEDIATO",
				});
				processadas++;
				continue;
			}

			// Modo diário: envia às 22h (horário de Brasília)
			if (horaAtual.slice(0, 2) === "22") {
				await enviarProdutosCtributariaService({
					idempresa: config.idempresa,
					tipo: "DIARIO",
				});
				processadas++;
			} else {
				ignoradas++;
			}
		} catch (error) {
			const mensagem =
				error instanceof Error
					? error.message
					: "Erro no job sync_ctributaria_envio";
			console.error(
				`[sync-ctributaria-envio] Erro na empresa ${config.idempresa}:`,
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
