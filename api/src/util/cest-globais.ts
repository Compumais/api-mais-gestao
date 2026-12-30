import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { CEST, NovoCEST } from "@/model/cest-mode.js";
import {
	atualizarCest,
	criarCestsEmLote,
	listarCestsGlobais,
} from "@/repositories/cest-repositories.js";

type CestGlobaisJsonItem = {
	codigo: string;
	descricao: string;
	descricaoncm: string;
	inativo: number;
};

type CestGlobaisArquivo = {
	fonte?: string;
	atualizadoAte?: string;
	dataExtracao?: string;
	cest: CestGlobaisJsonItem[];
};

export type CestGlobalSincronizavel = {
	codigo: string;
	descricao: string;
	descricaoncm: string;
	inativo: number;
};

function normalizarCodigoCest(codigo: string): string {
	return codigo.replace(/\D/g, "");
}

function resolverArquivoCestGlobais(): string {
	const relativoBuild = join(
		dirname(fileURLToPath(import.meta.url)),
		"../data/cest-globais.json",
	);

	if (existsSync(relativoBuild)) {
		return relativoBuild;
	}

	return join(process.cwd(), "drizzle/seeds/cest-seed.data.json");
}

export function carregarCestsGlobaisJson(): CestGlobaisArquivo {
	const conteudo = readFileSync(resolverArquivoCestGlobais(), "utf-8");
	const dados = JSON.parse(conteudo) as CestGlobaisArquivo;

	if (!Array.isArray(dados.cest) || dados.cest.length === 0) {
		throw new Error("Arquivo de CEST globais inválido ou vazio");
	}

	return dados;
}

export function montarCestsGlobais(): CestGlobalSincronizavel[] {
	const dados = carregarCestsGlobaisJson();
	const vistos = new Set<string>();
	const registros: CestGlobalSincronizavel[] = [];

	for (const item of dados.cest) {
		const codigo = normalizarCodigoCest(item.codigo);
		if (!codigo || vistos.has(codigo)) {
			continue;
		}

		vistos.add(codigo);
		registros.push({
			codigo,
			descricao: item.descricao.trim(),
			descricaoncm: item.descricaoncm.trim(),
			inativo: item.inativo ?? 0,
		});
	}

	return registros;
}

function precisaAtualizar(
	existente: CEST,
	oficial: CestGlobalSincronizavel,
): boolean {
	return (
		existente.descricao !== oficial.descricao ||
		existente.descricaoncm !== oficial.descricaoncm ||
		(existente.inativo ?? 0) !== oficial.inativo
	);
}

export async function sincronizarCestsGlobais(): Promise<void> {
	const oficiais = montarCestsGlobais();
	const existentes = await listarCestsGlobais();
	const porCodigo = new Map<string, CEST>();

	for (const registro of existentes) {
		if (!porCodigo.has(registro.codigo)) {
			porCodigo.set(registro.codigo, registro);
		}
	}

	const novos: NovoCEST[] = [];
	const codigosOficiais = new Set<string>();

	for (const oficial of oficiais) {
		codigosOficiais.add(oficial.codigo);
		const existente = porCodigo.get(oficial.codigo);

		if (!existente) {
			novos.push({
				id: randomUUID(),
				idempresa: null,
				codigo: oficial.codigo,
				descricao: oficial.descricao,
				descricaoncm: oficial.descricaoncm,
				inativo: oficial.inativo,
			});
			continue;
		}

		if (precisaAtualizar(existente, oficial)) {
			await atualizarCest(existente.id, {
				descricao: oficial.descricao,
				descricaoncm: oficial.descricaoncm,
				inativo: oficial.inativo,
			});
		}
	}

	if (novos.length > 0) {
		await criarCestsEmLote(novos);
	}

	for (const existente of existentes) {
		if (codigosOficiais.has(existente.codigo)) {
			continue;
		}

		if ((existente.inativo ?? 0) === 1) {
			continue;
		}

		await atualizarCest(existente.id, { inativo: 1 });
	}
}

let sincronizacaoEmAndamento: Promise<void> | null = null;

export async function garantirCestsGlobais(): Promise<void> {
	if (!sincronizacaoEmAndamento) {
		sincronizacaoEmAndamento = sincronizarCestsGlobais().catch((erro) => {
			sincronizacaoEmAndamento = null;
			throw erro;
		});
	}

	await sincronizacaoEmAndamento;
}
