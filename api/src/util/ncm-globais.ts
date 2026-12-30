import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NCM, NovoNCM } from "@/model/ncm-model.js";
import {
	atualizarNcm,
	criarNcmsEmLote,
	listarNcmsGlobais,
} from "@/repositories/ncm-repositories.js";

export const TOTAL_NCM_OFICIAL = 15157;
export const TOTAL_NCM_OITO_DIGITOS = 10516;

type NcmOficialJsonItem = {
	Codigo: string;
	Descricao: string;
	Data_Inicio: string;
	Data_Fim: string;
	Tipo_Ato_Ini?: string;
	Numero_Ato_Ini?: string;
	Ano_Ato_Ini?: string;
};

type NcmOficialArquivo = {
	Data_Ultima_Atualizacao_NCM: string;
	Ato: string;
	Nomenclaturas: NcmOficialJsonItem[];
};

export type NcmGlobalSincronizavel = {
	codigo: string;
	descricao: string;
	datainicio: string;
	datafim: string;
	ato: string;
	inativo: number;
};

export function normalizarCodigoNcm(codigo: string): string {
	return codigo.replace(/\D/g, "");
}

function resolverArquivoNcmGlobais(): string {
	const relativoBuild = join(
		dirname(fileURLToPath(import.meta.url)),
		"../data/ncm-vigente.json",
	);

	if (existsSync(relativoBuild)) {
		return relativoBuild;
	}

	return join(process.cwd(), "drizzle/seeds/ncm-vigente-20261229.json");
}

function parseDataBr(data: string): Date | null {
	const partes = data.split("/");
	if (partes.length !== 3) {
		return null;
	}

	const dia = Number(partes[0]);
	const mes = Number(partes[1]);
	const ano = Number(partes[2]);
	if (!dia || !mes || !ano) {
		return null;
	}

	return new Date(Date.UTC(ano, mes - 1, dia));
}

function ncmEncerrado(dataFim: string, hoje = new Date()): boolean {
	if (dataFim === "31/12/9999") {
		return false;
	}

	const fim = parseDataBr(dataFim);
	if (!fim) {
		return false;
	}

	const hojeUtc = Date.UTC(
		hoje.getUTCFullYear(),
		hoje.getUTCMonth(),
		hoje.getUTCDate(),
	);
	return fim.getTime() < hojeUtc;
}

export function carregarNcmsGlobaisJson(): NcmOficialArquivo {
	const conteudo = readFileSync(resolverArquivoNcmGlobais(), "utf-8");
	const dados = JSON.parse(conteudo) as NcmOficialArquivo;

	if (
		!dados.Data_Ultima_Atualizacao_NCM ||
		!dados.Ato ||
		!Array.isArray(dados.Nomenclaturas)
	) {
		throw new Error("Arquivo de NCM oficial inválido");
	}

	if (dados.Nomenclaturas.length !== TOTAL_NCM_OFICIAL) {
		throw new Error(
			`Arquivo de NCM oficial deve ter ${TOTAL_NCM_OFICIAL} registros`,
		);
	}

	const codigos = new Set<string>();
	let oitoDigitos = 0;

	for (const item of dados.Nomenclaturas) {
		if (!item.Descricao?.trim()) {
			throw new Error("Arquivo de NCM oficial contém descrição vazia");
		}

		const codigo = normalizarCodigoNcm(item.Codigo);
		if (!codigo || codigos.has(codigo)) {
			throw new Error("Arquivo de NCM oficial contém código vazio ou duplicado");
		}

		codigos.add(codigo);
		if (codigo.length === 8) {
			oitoDigitos += 1;
		}

		if (item.Data_Fim !== "31/12/9999") {
			throw new Error(
				"Arquivo de NCM vigente desta carga deve ter Data_Fim 31/12/9999",
			);
		}
	}

	if (codigos.size !== TOTAL_NCM_OFICIAL) {
		throw new Error("Arquivo de NCM oficial deve ter códigos únicos");
	}

	if (oitoDigitos !== TOTAL_NCM_OITO_DIGITOS) {
		throw new Error(
			`Arquivo de NCM oficial deve ter ${TOTAL_NCM_OITO_DIGITOS} códigos de 8 dígitos`,
		);
	}

	return dados;
}

export function montarNcmsGlobais(): NcmGlobalSincronizavel[] {
	const dados = carregarNcmsGlobaisJson();

	return dados.Nomenclaturas.map((item) => ({
		codigo: normalizarCodigoNcm(item.Codigo),
		descricao: item.Descricao.trim(),
		datainicio: item.Data_Inicio,
		datafim: item.Data_Fim,
		ato: dados.Ato,
		inativo: ncmEncerrado(item.Data_Fim) ? 1 : 0,
	}));
}

function precisaAtualizar(existente: NCM, oficial: NcmGlobalSincronizavel) {
	return (
		(existente.descricao ?? "") !== oficial.descricao ||
		(existente.datainicio ?? "") !== oficial.datainicio ||
		(existente.datafim ?? "") !== oficial.datafim ||
		(existente.ato ?? "") !== oficial.ato ||
		(existente.inativo ?? 0) !== oficial.inativo
	);
}

export async function sincronizarNcmsGlobais(): Promise<void> {
	const oficiais = montarNcmsGlobais();
	const existentes = await listarNcmsGlobais();
	const porCodigo = new Map<string, NCM>();

	for (const registro of existentes) {
		const codigo = normalizarCodigoNcm(registro.codigo ?? "");
		if (codigo && !porCodigo.has(codigo)) {
			porCodigo.set(codigo, registro);
		}
	}

	const novos: NovoNCM[] = [];
	const codigosOficiais = new Set<string>();
	const agora = Date.now();

	for (const oficial of oficiais) {
		codigosOficiais.add(oficial.codigo);
		const existente = porCodigo.get(oficial.codigo);

		if (!existente) {
			novos.push({
				id: randomUUID(),
				idempresa: null,
				codigo: oficial.codigo,
				descricao: oficial.descricao,
				datainicio: oficial.datainicio,
				datafim: oficial.datafim,
				ato: oficial.ato,
				inativo: oficial.inativo,
				currenttimemillis: agora,
			});
			continue;
		}

		if (precisaAtualizar(existente, oficial)) {
			await atualizarNcm(existente.id, {
				codigo: oficial.codigo,
				descricao: oficial.descricao,
				datainicio: oficial.datainicio,
				datafim: oficial.datafim,
				ato: oficial.ato,
				inativo: oficial.inativo,
				currenttimemillis: agora,
			});
		}
	}

	if (novos.length > 0) {
		await criarNcmsEmLote(novos);
	}

	for (const existente of existentes) {
		const codigo = normalizarCodigoNcm(existente.codigo ?? "");
		if (codigo && codigosOficiais.has(codigo)) {
			continue;
		}

		if ((existente.inativo ?? 0) === 1) {
			continue;
		}

		await atualizarNcm(existente.id, {
			inativo: 1,
			currenttimemillis: agora,
		});
	}
}

let sincronizacaoEmAndamento: Promise<void> | null = null;

export async function garantirNcmsGlobais(): Promise<void> {
	if (!sincronizacaoEmAndamento) {
		sincronizacaoEmAndamento = sincronizarNcmsGlobais().catch((erro) => {
			sincronizacaoEmAndamento = null;
			throw erro;
		});
	}

	await sincronizacaoEmAndamento;
}
