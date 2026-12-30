import type { PoolClient } from "pg";
import { v4 as uuidv4 } from "uuid";
import { gravarXmlNfceArquivo } from "../fiscal/xml-local";
import {
	montarItemPizzaMeioAMeio,
	produtoEhPizza,
} from "../util/pizza-meio-a-meio";
import {
	arredondarMoeda,
	filtrarItensAbertosConta,
	mensagemErroCancelarItem,
	recalcularTotaisConta,
	type TotaisContaGourmet,
	valorRestante,
} from "./conta-gourmet";
import {
	execute,
	garantirMesas,
	getConfig,
	query,
	queryOne,
	setConfig,
	withTransaction,
} from "./database";
import { mesaTemContaAberta } from "./estado-mesa";
import { registrarVistoria, type AtorVistoria } from "./vistoria";
import {
	agruparItensVendidosTurno,
	type ItemVendidoTurnoAgrupado,
} from "./itens-vendidos-turno";
import {
	type LancamentoPagamento,
	type MeioPagamento,
	meioPrincipal,
	type StatusLancamentoPagamento,
	totaisParaSync,
	validarFechamentoPagamentos,
} from "./pagamento";
import {
	ehModalidadeEntrega,
	gerarSenhaChamada,
	type ModalidadePedido,
	mensagemErroCancelarConta,
	normalizarModalidade,
	origemVendaPorModalidade,
	parseBairrosEntrega,
	podeFecharDelivery,
	proximoStatusEntrega,
	resolverTaxaEntrega,
	rotuloProducaoEntrega,
	type StatusEntrega,
} from "./pedido-entrega";
import {
	calcularConferenciaCaixa,
	montarResumoTurnoCaixa,
	type ResumoTurnoCaixa,
	type VendaParaResumoTurno,
} from "./resumo-turno-caixa";

export type { ItemVendidoTurnoAgrupado } from "./itens-vendidos-turno";
export type {
	LancamentoPagamento,
	MeioPagamento,
	StatusLancamentoPagamento,
} from "./pagamento";
export type { ResumoTurnoCaixa } from "./resumo-turno-caixa";

export type SessaoLocal = {
	token: string | null;
	userid: string | null;
	username: string | null;
	idempresa: string | null;
	nomeempresa: string | null;
	roles?: string | null;
	modulogourmet?: string | null;
};

export type ProdutoLocal = {
	id: string;
	descricao: string;
	preco: number;
	unidademedida: string | null;
	idunidademedida: string | null;
	pesavel: number;
	ean: string | null;
	codigo: number | null;
	idgrupo: string | null;
	idgrupogourmet: string | null;
	espizza: number;
	imagem: string | null;
	caminhoimagem: string | null;
	imagemremota: string | null;
	ncm: string | null;
	cest: string | null;
	cfop: string | null;
	cst: string | null;
	csosn: string | null;
	origem: number | null;
	aliquotaicms: string | null;
	pis_cst: string | null;
	aliquotapis: string | null;
	cofins_cst: string | null;
	aliquotacofins: string | null;
};

export type GrupoLocal = {
	id: string;
	nome: string;
	caminhoimagem?: string | null;
	imagemremota?: string | null;
};

export type ClienteLocal = {
	id: string;
	nome: string;
	razaosocial: string | null;
	cnpjcpf: string | null;
	telefone: string | null;
	email: string | null;
};

export type BandeiraCartaoLocal = {
	id: string;
	codigo: string | null;
	descricao: string;
};

export type MeioPagamentoLocal = {
	id: string;
	descricao: string;
	formapagamentonfe: string | null;
	aprazo: number;
};

export type ClienteVenda = {
	id: string;
	nome: string;
	cnpjcpf: string | null;
};

function dadosClienteVenda(cliente?: ClienteVenda | null): {
	idcliente: string | null;
	nomecliente: string | null;
	cnpjcpf: string | null;
} {
	if (!cliente?.id) {
		return { idcliente: null, nomecliente: null, cnpjcpf: null };
	}
	const nome = cliente.nome.trim();
	return {
		idcliente: cliente.id,
		nomecliente: nome || null,
		cnpjcpf: cliente.cnpjcpf?.trim() || null,
	};
}

export type ItemCarrinho = {
	id?: string;
	idproduto: string;
	descricao: string;
	quantidade: number;
	precounitario: number;
	precototal: number;
	unidademedida?: string | null;
	idunidademedida?: string | null;
	observacao?: string | null;
};

export type ItemCarrinhoPersistido = ItemCarrinho & { id: string };

export type VendaLocal = {
	id: string;
	idempresa: string;
	numeropdv: number;
	origem: string;
	status: string;
	meio_pagamento: string;
	valortotal: number;
	valordinheiro: number;
	valorpix: number;
	valorcartao: number;
	valortroco: number;
	valordesconto?: number;
	valoracrescimo?: number;
	valortaxaservico?: number;
	valorcouvert?: number;
	valorentrega?: number;
	criadoem: string;
	idremoto: string | null;
	sync_status: string;
	nfce_status: string;
	idnfce_local: string | null;
	nfce_sync_em?: string | null;
	/** Numeração da NFC-e local (quando houver registro em nfce_local). */
	nfce_serie?: number | null;
	nfce_numero?: number | null;
	nfce_chave?: string | null;
	nfce_data_contingencia?: string | null;
	nfce_ultimo_erro?: string | null;
	nfce_revisao_manual?: number | null;
	outbox_tentativas?: number | null;
	outbox_ultimo_erro?: string | null;
	outbox_status?: string | null;
	outbox_classificacao_erro?: string | null;
	idcliente?: string | null;
	nomecliente?: string | null;
	cnpjcpf?: string | null;
	idconta?: string | null;
	numero_mesa?: number | null;
	senha_chamada?: string | null;
};

export type ContaMesaLocal = {
	id: string;
	numero_mesa: number;
	status: string;
	nomecliente: string | null;
	abertoem: string;
	valortotal: number;
	numeropessoas: number;
	subtotal: number;
	valordesconto: number;
	valoracrescimo: number;
	valortaxaservico: number;
	valorcouvert: number;
	valorentrega: number;
	taxa_ativa: number;
	valorpago: number;
	valorrestante: number;
	modalidade: "mesa" | "delivery" | "retirada";
	telefone: string | null;
	endereco: string | null;
	bairro: string | null;
	complemento: string | null;
	referencia: string | null;
	status_entrega: string | null;
	senha_chamada: string | null;
	idcliente: string | null;
	orderidintegracao: string | null;
	obs: string | null;
	itens: Array<{
		id: string;
		idproduto: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		precototal: number;
		observacao: string | null;
		/** 1 = já pago (permanece na lista da comanda com estilo riscado). */
		pago: number;
	}>;
};

export type ClientePdvLocal = {
	id: string;
	nome: string;
	telefone: string | null;
	cnpjcpf: string | null;
	endereco: string | null;
	bairro: string | null;
	complemento: string | null;
	referencia: string | null;
	atualizadoem: string;
};

export type PedidoFilaLocal = {
	id: string;
	client_order_id: string;
	idconta: string;
	numero_mesa: number;
	nomecliente: string | null;
	idproduto: string;
	descricao: string;
	quantidade: number;
	observacao: string | null;
	observacao_pedido: string | null;
	mesa_fisica: string | null;
	localizacao: string | null;
	garcom: string | null;
	status: string;
	criadoem: string;
	entregueem: string | null;
};

export type OutboxItem = {
	id: string;
	tipo: string;
	payload: string;
	status: string;
	tentativas: number;
	ultimo_erro: string | null;
	idempotency_key: string | null;
	prioridade: number;
	proxima_tentativa: string | null;
	classificacao_erro: string | null;
	bloqueado_ate: string | null;
	worker_id: string | null;
	criadoem: string;
};

export async function obterSessao(): Promise<SessaoLocal> {
	const row = await queryOne<SessaoLocal>("SELECT * FROM sessao WHERE id = 1");
	if (!row) {
		throw new Error("Sessão local não inicializada");
	}
	return row;
}

export async function salvarSessao(
	dados: Partial<SessaoLocal>,
): Promise<SessaoLocal> {
	const atual = await obterSessao();
	const next = { ...atual, ...dados };
	await execute(
		`UPDATE sessao SET token = $1, userid = $2, username = $3, idempresa = $4, nomeempresa = $5, roles = $6, modulogourmet = $7, atualizadoem = $8 WHERE id = 1`,
		[
			next.token,
			next.userid,
			next.username,
			next.idempresa,
			next.nomeempresa,
			next.roles,
			next.modulogourmet,
			new Date().toISOString(),
		],
	);
	return obterSessao();
}

export async function limparSessao(): Promise<void> {
	await salvarSessao({
		token: null,
		userid: null,
		username: null,
		idempresa: null,
		nomeempresa: null,
		roles: null,
		modulogourmet: null,
	});
}

export type EmpresaUsuarioLocal = { id: string; nome: string };

export type UsuarioCacheLocal = {
	id: string;
	email: string;
	nome: string;
	password_hash: string | null;
	perfil: string;
	ativo: number;
	empresas_json: string;
	atualizadoem: string;
};

export type UsuarioCacheUpsertInput = {
	id: string;
	email: string;
	nome: string;
	passwordHash?: string | null;
	/** Se true e passwordHash for null/vazio, limpa o hash local. */
	limparHash?: boolean;
	perfil?: string[] | string | null;
	ativo?: boolean | number;
	empresa?: EmpresaUsuarioLocal | null;
	empresas?: EmpresaUsuarioLocal[] | null;
};

function parseEmpresasJson(
	valor: string | null | undefined,
): EmpresaUsuarioLocal[] {
	if (!valor?.trim()) return [];
	try {
		const parsed = JSON.parse(valor) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter((item): item is EmpresaUsuarioLocal =>
				Boolean(
					item &&
						typeof item === "object" &&
						typeof (item as EmpresaUsuarioLocal).id === "string" &&
						(item as EmpresaUsuarioLocal).id.trim(),
				),
			)
			.map((item) => ({
				id: item.id.trim(),
				nome:
					typeof item.nome === "string" && item.nome.trim()
						? item.nome.trim()
						: item.id.trim(),
			}));
	} catch {
		return [];
	}
}

function mesclarEmpresas(
	atual: EmpresaUsuarioLocal[],
	extras: EmpresaUsuarioLocal[],
): EmpresaUsuarioLocal[] {
	const mapa = new Map<string, EmpresaUsuarioLocal>();
	for (const e of [...atual, ...extras]) {
		if (!e.id.trim()) continue;
		mapa.set(e.id, {
			id: e.id,
			nome: e.nome.trim() || e.id,
		});
	}
	return [...mapa.values()].sort((a, b) =>
		a.nome.localeCompare(b.nome, "pt-BR"),
	);
}

function serializarPerfil(
	perfil: string[] | string | null | undefined,
): string {
	if (Array.isArray(perfil)) return JSON.stringify(perfil);
	if (typeof perfil === "string" && perfil.trim()) {
		try {
			const parsed = JSON.parse(perfil) as unknown;
			if (Array.isArray(parsed)) return JSON.stringify(parsed);
		} catch {
			// string simples
		}
		return JSON.stringify(
			perfil
				.split(/[,\s]+/)
				.map((p) => p.trim())
				.filter(Boolean),
		);
	}
	return "[]";
}

export async function upsertUsuariosCache(
	usuarios: UsuarioCacheUpsertInput[],
): Promise<void> {
	if (!usuarios.length) return;
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const u of usuarios) {
			const email = u.email.trim().toLowerCase();
			if (!u.id || !email) continue;
			const existente = await queryOne<UsuarioCacheLocal>(
				"SELECT * FROM usuario_cache WHERE id = $1",
				[u.id],
				client,
			);
			const empresasAtuais = parseEmpresasJson(existente?.empresas_json);
			const extras: EmpresaUsuarioLocal[] = [];
			if (u.empresa?.id) extras.push(u.empresa);
			if (u.empresas?.length) extras.push(...u.empresas);
			const empresas = mesclarEmpresas(empresasAtuais, extras);
			const perfil = serializarPerfil(u.perfil ?? existente?.perfil ?? "[]");
			const ativo =
				u.ativo === undefined
					? (existente?.ativo ?? 1)
					: u.ativo === false || u.ativo === 0
						? 0
						: 1;
			let passwordHash = existente?.password_hash ?? null;
			if (u.limparHash) {
				passwordHash = null;
			} else if (typeof u.passwordHash === "string" && u.passwordHash.trim()) {
				passwordHash = u.passwordHash.trim();
			}

			await execute(
				`INSERT INTO usuario_cache (
					id, email, nome, password_hash, perfil, ativo, empresas_json, atualizadoem
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
				ON CONFLICT (id) DO UPDATE SET
					email = excluded.email,
					nome = excluded.nome,
					password_hash = excluded.password_hash,
					perfil = excluded.perfil,
					ativo = excluded.ativo,
					empresas_json = excluded.empresas_json,
					atualizadoem = excluded.atualizadoem`,
				[
					u.id,
					email,
					u.nome.trim() || email,
					passwordHash,
					perfil,
					ativo,
					JSON.stringify(empresas),
					agora,
				],
				client,
			);
		}
	});
}

/**
 * Remove a empresa dos usuários que não vieram no sync e desativa quem ficar sem empresas.
 */
export async function desativarUsuariosAusentesDaEmpresa(
	idempresa: string,
	idsPresentes: string[],
): Promise<void> {
	const presentes = new Set(idsPresentes.filter(Boolean));
	const rows = await query<UsuarioCacheLocal>("SELECT * FROM usuario_cache");
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const row of rows) {
			if (presentes.has(row.id)) continue;
			const empresas = parseEmpresasJson(row.empresas_json);
			if (!empresas.some((e) => e.id === idempresa)) continue;
			const restantes = empresas.filter((e) => e.id !== idempresa);
			await execute(
				`UPDATE usuario_cache
				 SET empresas_json = $1, ativo = $2, atualizadoem = $3
				 WHERE id = $4`,
				[
					JSON.stringify(restantes),
					restantes.length > 0 ? row.ativo : 0,
					agora,
					row.id,
				],
				client,
			);
		}
	});
}

export async function buscarUsuarioCachePorLogin(
	login: string,
): Promise<UsuarioCacheLocal | null> {
	const termo = login.trim();
	if (!termo) return null;
	const porEmail = await queryOne<UsuarioCacheLocal>(
		`SELECT * FROM usuario_cache
		 WHERE LOWER(email) = LOWER($1) AND ativo = 1
		 LIMIT 1`,
		[termo],
	);
	if (porEmail) return porEmail;
	return (
		(await queryOne<UsuarioCacheLocal>(
			`SELECT * FROM usuario_cache
			 WHERE LOWER(nome) = LOWER($1) AND ativo = 1
			 LIMIT 1`,
			[termo],
		)) ?? null
	);
}

export async function buscarUsuarioCachePorId(
	id: string,
): Promise<UsuarioCacheLocal | null> {
	const termo = id.trim();
	if (!termo) return null;
	return (
		(await queryOne<UsuarioCacheLocal>(
			`SELECT * FROM usuario_cache WHERE id = $1 AND ativo = 1 LIMIT 1`,
			[termo],
		)) ?? null
	);
}

export function empresasDoUsuarioCache(
	usuario: UsuarioCacheLocal,
): EmpresaUsuarioLocal[] {
	return parseEmpresasJson(usuario.empresas_json);
}

export async function listarUsuariosCacheLocal(): Promise<
	Array<{
		id: string;
		email: string;
		nome: string;
		perfil: string;
		ativo: number;
		password_hash: string | null;
		empresas_json: string;
	}>
> {
	return query(
		`SELECT id, email, nome, perfil, ativo, password_hash, empresas_json
		 FROM usuario_cache
		 WHERE ativo = 1
		 ORDER BY nome`,
	);
}

const PRODUTO_SELECT =
	"id, descricao, preco, unidademedida, idunidademedida, pesavel, ean, codigo, idgrupo, idgrupogourmet, espizza, imagem, caminhoimagem, imagemremota, ncm, cest, cfop, cst, csosn, origem, aliquotaicms, pis_cst, aliquotapis, cofins_cst, aliquotacofins";

function padraoIlike(termo: string): string {
	return `%${termo.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

function padraoIlikePrefixo(termo: string): string {
	return `${termo.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

export type ProdutoUpsertInput = {
	id: string;
	descricao: string;
	preco: number;
	unidademedida?: string | null;
	idunidademedida?: string | null;
	pesavel?: number | null;
	ean?: string | null;
	codigo?: number | null;
	idgrupo?: string | null;
	idgrupogourmet?: string | null;
	espizza?: number | null;
	imagem?: string | null;
	caminhoimagem?: string | null;
	imagemremota?: string | null;
	ncm?: string | null;
	cest?: string | null;
	cfop?: string | null;
	cst?: string | null;
	csosn?: string | null;
	origem?: number | null;
	aliquotaicms?: string | null;
	pis_cst?: string | null;
	aliquotapis?: string | null;
	cofins_cst?: string | null;
	aliquotacofins?: string | null;
};

export async function upsertProdutos(
	produtos: ProdutoUpsertInput[],
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const p of produtos) {
			await execute(
				`INSERT INTO produto_cache (
					id, descricao, preco, unidademedida, idunidademedida, pesavel, ean, codigo,
					idgrupo, idgrupogourmet, espizza, imagem, caminhoimagem, imagemremota,
					ncm, cest, cfop, cst, csosn, origem, aliquotaicms,
					pis_cst, aliquotapis, cofins_cst, aliquotacofins,
					inativo, atualizadoem
				)
				 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, 0, $26)
				 ON CONFLICT (id) DO UPDATE SET
					descricao = excluded.descricao,
					preco = excluded.preco,
					unidademedida = excluded.unidademedida,
					idunidademedida = excluded.idunidademedida,
					pesavel = excluded.pesavel,
					ean = excluded.ean,
					codigo = excluded.codigo,
					idgrupo = excluded.idgrupo,
					idgrupogourmet = excluded.idgrupogourmet,
					espizza = excluded.espizza,
					imagem = excluded.imagem,
					caminhoimagem = excluded.caminhoimagem,
					imagemremota = excluded.imagemremota,
					ncm = excluded.ncm,
					cest = excluded.cest,
					cfop = excluded.cfop,
					cst = excluded.cst,
					csosn = excluded.csosn,
					origem = excluded.origem,
					aliquotaicms = excluded.aliquotaicms,
					pis_cst = excluded.pis_cst,
					aliquotapis = excluded.aliquotapis,
					cofins_cst = excluded.cofins_cst,
					aliquotacofins = excluded.aliquotacofins,
					inativo = 0,
					atualizadoem = excluded.atualizadoem`,
				[
					p.id,
					p.descricao,
					p.preco,
					p.unidademedida ?? null,
					p.idunidademedida ?? null,
					p.pesavel === 1 ? 1 : 0,
					p.ean ?? null,
					p.codigo ?? null,
					p.idgrupo ?? null,
					p.idgrupogourmet ?? null,
					p.espizza ? 1 : 0,
					p.imagem ?? null,
					p.caminhoimagem ?? null,
					p.imagemremota ?? null,
					p.ncm ?? null,
					p.cest ?? null,
					p.cfop ?? null,
					p.cst ?? null,
					p.csosn ?? null,
					p.origem ?? null,
					p.aliquotaicms ?? null,
					p.pis_cst ?? null,
					p.aliquotapis ?? null,
					p.cofins_cst ?? null,
					p.aliquotacofins ?? null,
					agora,
				],
				client,
			);
		}
	});
}

/** Marca como inativos os produtos locais que não vieram na carga completa. */
export async function marcarProdutosAusentesInativos(
	idsAtivos: string[],
): Promise<void> {
	if (!idsAtivos.length) {
		await execute(`UPDATE produto_cache SET inativo = 1 WHERE inativo = 0`);
		return;
	}
	await execute(
		`UPDATE produto_cache SET inativo = 1
		 WHERE inativo = 0 AND NOT (id = ANY($1::text[]))`,
		[idsAtivos],
	);
}

export async function upsertGrupos(
	grupos: Array<{ id: string; nome: string }>,
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const g of grupos) {
			await execute(
				`INSERT INTO grupo (id, nome, atualizadoem)
				 VALUES ($1, $2, $3)
				 ON CONFLICT (id) DO UPDATE SET
					nome = excluded.nome,
					atualizadoem = excluded.atualizadoem`,
				[g.id, g.nome, agora],
				client,
			);
		}
	});
}

export async function listarGruposLocal(): Promise<GrupoLocal[]> {
	return query<GrupoLocal>(
		`SELECT DISTINCT g.id, g.nome
		 FROM grupo g
		 JOIN produto_cache p ON p.idgrupo = g.id AND p.inativo = 0
		 ORDER BY g.nome`,
	);
}

export async function upsertGruposGourmet(
	grupos: Array<{
		id: string;
		nome: string;
		caminhoimagem?: string | null;
		imagemremota?: string | null;
	}>,
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const g of grupos) {
			await execute(
				`INSERT INTO grupo_gourmet (id, nome, caminhoimagem, imagemremota, atualizadoem)
				 VALUES ($1, $2, $3, $4, $5)
				 ON CONFLICT (id) DO UPDATE SET
					nome = excluded.nome,
					caminhoimagem = excluded.caminhoimagem,
					imagemremota = excluded.imagemremota,
					atualizadoem = excluded.atualizadoem`,
				[g.id, g.nome, g.caminhoimagem ?? null, g.imagemremota ?? null, agora],
				client,
			);
		}
	});
}

export async function listarGruposGourmetLocal(): Promise<GrupoLocal[]> {
	return query<GrupoLocal>(
		`SELECT DISTINCT g.id, g.nome, g.caminhoimagem, g.imagemremota
		 FROM grupo_gourmet g
		 JOIN produto_cache p ON p.idgrupogourmet = g.id AND p.inativo = 0
		 ORDER BY g.nome`,
	);
}

export async function upsertClientes(
	clientes: Array<{
		id: string;
		nome: string;
		razaosocial?: string | null;
		cnpjcpf?: string | null;
		telefone?: string | null;
		email?: string | null;
	}>,
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const item of clientes) {
			await execute(
				`INSERT INTO cliente (id, nome, razaosocial, cnpjcpf, telefone, email, inativo, atualizadoem)
				 VALUES ($1, $2, $3, $4, $5, $6, 0, $7)
				 ON CONFLICT (id) DO UPDATE SET
					nome = excluded.nome,
					razaosocial = excluded.razaosocial,
					cnpjcpf = excluded.cnpjcpf,
					telefone = excluded.telefone,
					email = excluded.email,
					inativo = 0,
					atualizadoem = excluded.atualizadoem`,
				[
					item.id,
					item.nome,
					item.razaosocial ?? null,
					item.cnpjcpf ?? null,
					item.telefone ?? null,
					item.email ?? null,
					agora,
				],
				client,
			);
		}
	});
}

export async function buscarClientesLocal(
	termo = "",
	limit = 20,
): Promise<ClienteLocal[]> {
	const q = termo.trim();
	if (!q) {
		return query<ClienteLocal>(
			`SELECT id, nome, razaosocial, cnpjcpf, telefone, email
			 FROM cliente WHERE inativo = 0
			 ORDER BY nome LIMIT $1`,
			[limit],
		);
	}
	const contem = padraoIlike(q);
	const prefixo = padraoIlikePrefixo(q);
	return query<ClienteLocal>(
		`SELECT id, nome, razaosocial, cnpjcpf, telefone, email
		 FROM cliente
		 WHERE inativo = 0 AND (
			nome ILIKE $1 ESCAPE '\\'
			OR COALESCE(razaosocial, '') ILIKE $1 ESCAPE '\\'
			OR COALESCE(cnpjcpf, '') ILIKE $1 ESCAPE '\\'
			OR COALESCE(telefone, '') ILIKE $1 ESCAPE '\\'
		 )
		 ORDER BY
			CASE WHEN nome ILIKE $2 ESCAPE '\\' THEN 0 ELSE 1 END,
			nome
		 LIMIT $3`,
		[contem, prefixo, limit],
	);
}

export async function upsertBandeirasCartao(
	bandeiras: Array<{
		id: string;
		codigo?: string | null;
		descricao: string;
	}>,
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const item of bandeiras) {
			await execute(
				`INSERT INTO bandeira_cartao (id, codigo, descricao, inativo, atualizadoem)
				 VALUES ($1, $2, $3, 0, $4)
				 ON CONFLICT (id) DO UPDATE SET
					codigo = excluded.codigo,
					descricao = excluded.descricao,
					inativo = 0,
					atualizadoem = excluded.atualizadoem`,
				[item.id, item.codigo ?? null, item.descricao, agora],
				client,
			);
		}
	});
}

export async function listarBandeirasCartaoLocal(): Promise<
	BandeiraCartaoLocal[]
> {
	return query<BandeiraCartaoLocal>(
		`SELECT id, codigo, descricao
		 FROM bandeira_cartao WHERE inativo = 0
		 ORDER BY descricao`,
	);
}

export async function upsertMeiosPagamento(
	meios: Array<{
		id: string;
		descricao: string;
		formapagamentonfe?: string | null;
		aprazo?: number | null;
	}>,
): Promise<void> {
	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const item of meios) {
			await execute(
				`INSERT INTO meio_pagamento (id, descricao, formapagamentonfe, aprazo, inativo, atualizadoem)
				 VALUES ($1, $2, $3, $4, 0, $5)
				 ON CONFLICT (id) DO UPDATE SET
					descricao = excluded.descricao,
					formapagamentonfe = excluded.formapagamentonfe,
					aprazo = excluded.aprazo,
					inativo = 0,
					atualizadoem = excluded.atualizadoem`,
				[
					item.id,
					item.descricao,
					item.formapagamentonfe ?? null,
					Number(item.aprazo) === 1 ? 1 : 0,
					agora,
				],
				client,
			);
		}
	});
}

export async function listarMeiosPagamentoLocal(): Promise<
	MeioPagamentoLocal[]
> {
	return query<MeioPagamentoLocal>(
		`SELECT id, descricao, formapagamentonfe, aprazo
		 FROM meio_pagamento WHERE inativo = 0
		 ORDER BY descricao`,
	);
}

export async function listarProdutosPorGrupoGourmet(
	idgrupogourmet: string,
	termo = "",
	limit = 200,
): Promise<ProdutoLocal[]> {
	const q = termo.trim();
	if (!idgrupogourmet) {
		if (!q) {
			return query<ProdutoLocal>(
				`SELECT ${PRODUTO_SELECT}
				 FROM produto_cache
				 WHERE inativo = 0 AND idgrupogourmet IS NOT NULL AND idgrupogourmet <> ''
				 ORDER BY descricao LIMIT $1`,
				[limit],
			);
		}
		return query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache
			 WHERE inativo = 0 AND idgrupogourmet IS NOT NULL AND idgrupogourmet <> ''
				AND (descricao ILIKE $1 ESCAPE '\\' OR ean ILIKE $2 ESCAPE '\\')
			 ORDER BY descricao LIMIT $3`,
			[padraoIlike(q), padraoIlike(q), limit],
		);
	}
	if (!q) {
		return query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND idgrupogourmet = $1
			 ORDER BY descricao LIMIT $2`,
			[idgrupogourmet, limit],
		);
	}
	return query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupogourmet = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')
		 ORDER BY descricao LIMIT $4`,
		[idgrupogourmet, padraoIlike(q), padraoIlike(q), limit],
	);
}

export async function listarPizzasLocal(
	excetoId = "",
	limit = 200,
): Promise<ProdutoLocal[]> {
	if (!excetoId) {
		return query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache
			 WHERE inativo = 0 AND espizza = 1
			 ORDER BY descricao LIMIT $1`,
			[limit],
		);
	}
	return query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND espizza = 1 AND id <> $1
		 ORDER BY descricao LIMIT $2`,
		[excetoId, limit],
	);
}

export type MapeamentoImpressoraGourmet = {
	idgrupogourmet: string;
	nome: string;
	destino: string;
	impressora_nome: string;
	host: string;
	porta: number;
};

export async function listarMapeamentoImpressorasGourmet(): Promise<
	MapeamentoImpressoraGourmet[]
> {
	const rows = await query<{
		idgrupogourmet: string;
		nome: string;
		destino: string | null;
		impressora_nome: string | null;
		host: string | null;
		porta: number | null;
	}>(
		`SELECT g.id AS idgrupogourmet, g.nome,
			COALESCE(i.destino, '') AS destino,
			COALESCE(i.impressora_nome, '') AS impressora_nome,
			COALESCE(i.host, '') AS host,
			COALESCE(i.porta, 9100) AS porta
		 FROM grupo_gourmet g
		 LEFT JOIN impressora_grupo_gourmet i ON i.idgrupogourmet = g.id
		 ORDER BY g.nome`,
	);
	return rows.map((row) => ({
		...row,
		destino: row.destino || (row.impressora_nome ? "sistema" : ""),
		impressora_nome: row.impressora_nome ?? "",
		host: row.host ?? "",
		porta: Number(row.porta) || 9100,
	}));
}

export async function salvarMapeamentoImpressorasGourmet(
	itens: Array<{
		idgrupogourmet: string;
		destino?: string;
		impressora_nome?: string;
		host?: string;
		porta?: number;
	}>,
): Promise<void> {
	await withTransaction(async (client) => {
		await execute("DELETE FROM impressora_grupo_gourmet", [], client);
		for (const item of itens) {
			const destino = (item.destino ?? "").trim();
			if (destino !== "sistema" && destino !== "rede") {
				continue;
			}
			const nome = (item.impressora_nome ?? "").trim();
			const host = (item.host ?? "").trim();
			const porta = Number(item.porta) > 0 ? Number(item.porta) : 9100;
			if (destino === "sistema" && !nome) {
				continue;
			}
			if (destino === "rede" && !host) {
				continue;
			}
			await execute(
				`INSERT INTO impressora_grupo_gourmet (idgrupogourmet, impressora_nome, destino, host, porta)
				 VALUES ($1, $2, $3, $4, $5)`,
				[item.idgrupogourmet, nome, destino, host, porta],
				client,
			);
		}
	});
}

export async function obterDestinoGrupoGourmet(
	idgrupogourmet: string,
): Promise<{
	tipo: "sistema" | "rede";
	nome?: string;
	host?: string;
	porta?: number;
} | null> {
	const row = await queryOne<{
		destino: string;
		impressora_nome: string;
		host: string;
		porta: number;
	}>(
		`SELECT destino, impressora_nome, host, porta
		 FROM impressora_grupo_gourmet WHERE idgrupogourmet = $1`,
		[idgrupogourmet],
	);
	if (!row) {
		return null;
	}
	const destino = row.destino?.trim() || (row.impressora_nome ? "sistema" : "");
	if (destino === "rede") {
		const host = row.host?.trim();
		if (!host) {
			return null;
		}
		return {
			tipo: "rede",
			host,
			porta: Number(row.porta) || 9100,
		};
	}
	if (destino === "sistema") {
		const nome = row.impressora_nome?.trim();
		if (!nome) {
			return null;
		}
		return { tipo: "sistema", nome };
	}
	return null;
}

export async function buscarProdutosLocal(
	termo = "",
	limit = 50,
): Promise<ProdutoLocal[]> {
	const q = termo.trim();
	if (!q) {
		return query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0
			 ORDER BY descricao LIMIT $1`,
			[limit],
		);
	}
	const contem = padraoIlike(q);
	const prefixo = padraoIlikePrefixo(q);
	return query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND (
			descricao ILIKE $1 ESCAPE '\\'
			OR ean ILIKE $1 ESCAPE '\\'
			OR id ILIKE $1 ESCAPE '\\'
			OR CAST(codigo AS TEXT) ILIKE $1 ESCAPE '\\'
		 )
		 ORDER BY
			CASE WHEN descricao ILIKE $2 ESCAPE '\\' THEN 0 ELSE 1 END,
			descricao
		 LIMIT $3`,
		[contem, prefixo, limit],
	);
}

export async function listarProdutosPorGrupo(
	idgrupo: string,
	termo = "",
	limit = 200,
): Promise<ProdutoLocal[]> {
	const q = termo.trim();
	if (!q) {
		return query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND idgrupo = $1
			 ORDER BY descricao LIMIT $2`,
			[idgrupo, limit],
		);
	}
	return query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupo = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')
		 ORDER BY descricao LIMIT $4`,
		[idgrupo, padraoIlike(q), padraoIlike(q), limit],
	);
}

export type PaginacaoProdutosLocal = {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

export type PaginaProdutosLocal = {
	produtos: ProdutoLocal[];
	paginacao: PaginacaoProdutosLocal;
};

function normalizarPaginacaoLocal(
	page?: number,
	limit?: number,
): { page: number; limit: number; offset: number } {
	const pagina = Math.max(1, Math.trunc(Number(page) || 1));
	const tamanho = Math.min(100, Math.max(1, Math.trunc(Number(limit) || 24)));
	return { page: pagina, limit: tamanho, offset: (pagina - 1) * tamanho };
}

function montarPaginaProdutos(
	produtos: ProdutoLocal[],
	total: number,
	page: number,
	limit: number,
): PaginaProdutosLocal {
	return {
		produtos,
		paginacao: {
			page,
			limit,
			total,
			totalPages: total > 0 ? Math.ceil(total / limit) : 0,
		},
	};
}

export async function buscarProdutosLocalPaginado(
	termo = "",
	page = 1,
	limit = 24,
): Promise<PaginaProdutosLocal> {
	const q = termo.trim();
	const pag = normalizarPaginacaoLocal(page, limit);
	if (!q) {
		const totalRow = await queryOne<{ total: string | number }>(
			`SELECT COUNT(*)::int AS total FROM produto_cache WHERE inativo = 0`,
		);
		const produtos = await query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0
			 ORDER BY descricao LIMIT $1 OFFSET $2`,
			[pag.limit, pag.offset],
		);
		return montarPaginaProdutos(
			produtos,
			Number(totalRow?.total ?? 0),
			pag.page,
			pag.limit,
		);
	}
	const contem = padraoIlike(q);
	const prefixo = padraoIlikePrefixo(q);
	const filtro = `inativo = 0 AND (
			descricao ILIKE $1 ESCAPE '\\'
			OR ean ILIKE $1 ESCAPE '\\'
			OR id ILIKE $1 ESCAPE '\\'
			OR CAST(codigo AS TEXT) ILIKE $1 ESCAPE '\\'
		 )`;
	const totalRow = await queryOne<{ total: string | number }>(
		`SELECT COUNT(*)::int AS total FROM produto_cache WHERE ${filtro}`,
		[contem],
	);
	const produtos = await query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE ${filtro}
		 ORDER BY
			CASE WHEN descricao ILIKE $2 ESCAPE '\\' THEN 0 ELSE 1 END,
			descricao
		 LIMIT $3 OFFSET $4`,
		[contem, prefixo, pag.limit, pag.offset],
	);
	return montarPaginaProdutos(
		produtos,
		Number(totalRow?.total ?? 0),
		pag.page,
		pag.limit,
	);
}

export async function listarProdutosPorGrupoPaginado(
	idgrupo: string,
	page = 1,
	limit = 24,
	termo = "",
): Promise<PaginaProdutosLocal> {
	const q = termo.trim();
	const pag = normalizarPaginacaoLocal(page, limit);
	if (!q) {
		const totalRow = await queryOne<{ total: string | number }>(
			`SELECT COUNT(*)::int AS total
			 FROM produto_cache WHERE inativo = 0 AND idgrupo = $1`,
			[idgrupo],
		);
		const produtos = await query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND idgrupo = $1
			 ORDER BY descricao LIMIT $2 OFFSET $3`,
			[idgrupo, pag.limit, pag.offset],
		);
		return montarPaginaProdutos(
			produtos,
			Number(totalRow?.total ?? 0),
			pag.page,
			pag.limit,
		);
	}
	const totalRow = await queryOne<{ total: string | number }>(
		`SELECT COUNT(*)::int AS total
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupo = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')`,
		[idgrupo, padraoIlike(q), padraoIlike(q)],
	);
	const produtos = await query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupo = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')
		 ORDER BY descricao LIMIT $4 OFFSET $5`,
		[idgrupo, padraoIlike(q), padraoIlike(q), pag.limit, pag.offset],
	);
	return montarPaginaProdutos(
		produtos,
		Number(totalRow?.total ?? 0),
		pag.page,
		pag.limit,
	);
}

export async function listarProdutosPorGrupoGourmetPaginado(
	idgrupogourmet: string,
	page = 1,
	limit = 24,
	termo = "",
): Promise<PaginaProdutosLocal> {
	const q = termo.trim();
	const pag = normalizarPaginacaoLocal(page, limit);
	if (!idgrupogourmet) {
		return buscarProdutosLocalPaginado(q, pag.page, pag.limit);
	}
	if (!q) {
		const totalRow = await queryOne<{ total: string | number }>(
			`SELECT COUNT(*)::int AS total
			 FROM produto_cache WHERE inativo = 0 AND idgrupogourmet = $1`,
			[idgrupogourmet],
		);
		const produtos = await query<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND idgrupogourmet = $1
			 ORDER BY descricao LIMIT $2 OFFSET $3`,
			[idgrupogourmet, pag.limit, pag.offset],
		);
		return montarPaginaProdutos(
			produtos,
			Number(totalRow?.total ?? 0),
			pag.page,
			pag.limit,
		);
	}
	const totalRow = await queryOne<{ total: string | number }>(
		`SELECT COUNT(*)::int AS total
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupogourmet = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')`,
		[idgrupogourmet, padraoIlike(q), padraoIlike(q)],
	);
	const produtos = await query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT}
		 FROM produto_cache
		 WHERE inativo = 0 AND idgrupogourmet = $1
		   AND (descricao ILIKE $2 ESCAPE '\\' OR ean ILIKE $3 ESCAPE '\\')
		 ORDER BY descricao LIMIT $4 OFFSET $5`,
		[idgrupogourmet, padraoIlike(q), padraoIlike(q), pag.limit, pag.offset],
	);
	return montarPaginaProdutos(
		produtos,
		Number(totalRow?.total ?? 0),
		pag.page,
		pag.limit,
	);
}

export async function buscarProdutoPorCodigo(
	codigo: number,
): Promise<ProdutoLocal | null> {
	if (!Number.isInteger(codigo) || codigo < 1) {
		return null;
	}
	return (
		(await queryOne<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND codigo = $1
			 LIMIT 1`,
			[codigo],
		)) ?? null
	);
}

export async function buscarProdutoPorEan(
	ean: string,
): Promise<ProdutoLocal | null> {
	const codigo = ean.trim();
	if (!codigo) {
		return null;
	}
	return (
		(await queryOne<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT}
			 FROM produto_cache WHERE inativo = 0 AND (ean = $1 OR id = $2)
			 LIMIT 1`,
			[codigo, codigo],
		)) ?? null
	);
}

export async function buscarProdutoPorId(
	id: string,
): Promise<ProdutoLocal | null> {
	if (!id) {
		return null;
	}
	return (
		(await queryOne<ProdutoLocal>(
			`SELECT ${PRODUTO_SELECT} FROM produto_cache WHERE id = $1 LIMIT 1`,
			[id],
		)) ?? null
	);
}

export async function listarAtalhos(): Promise<ProdutoLocal[]> {
	return query<ProdutoLocal>(
		`SELECT p.id, p.descricao, p.preco, p.unidademedida, p.idunidademedida, p.pesavel, p.ean, p.codigo, p.idgrupo, p.idgrupogourmet, p.espizza, p.imagem, p.caminhoimagem
		 FROM atalho a
		 JOIN produto_cache p ON p.id = a.idproduto
		 WHERE p.inativo = 0
		 ORDER BY a.ordem`,
	);
}

export async function listarCatalogoCarga(): Promise<{
	grupos: GrupoLocal[];
	gruposGourmet: GrupoLocal[];
	produtos: ProdutoLocal[];
	atalhos: ProdutoLocal[];
	clientes: ClienteLocal[];
	bandeiras: BandeiraCartaoLocal[];
	meiosPagamento: MeioPagamentoLocal[];
	usuarios: Array<{
		id: string;
		email: string;
		nome: string;
		perfil: string;
		ativo: number;
		password_hash: string | null;
		empresas_json: string;
	}>;
	atualizadoem: string;
}> {
	const grupos = await query<GrupoLocal>(
		"SELECT id, nome FROM grupo ORDER BY nome",
	);
	const gruposGourmet = await query<GrupoLocal>(
		"SELECT id, nome, caminhoimagem, imagemremota FROM grupo_gourmet ORDER BY nome",
	);
	const produtos = await query<ProdutoLocal>(
		`SELECT ${PRODUTO_SELECT} FROM produto_cache WHERE inativo = 0 ORDER BY descricao`,
	);
	const atalhos = await listarAtalhos();
	const clientes = await buscarClientesLocal("", 5000);
	const bandeiras = await listarBandeirasCartaoLocal();
	const meiosPagamento = await listarMeiosPagamentoLocal();
	const usuarios = await listarUsuariosCacheLocal();
	return {
		grupos,
		gruposGourmet,
		produtos,
		atalhos,
		clientes,
		bandeiras,
		meiosPagamento,
		usuarios,
		atualizadoem: new Date().toISOString(),
	};
}

export async function salvarAtalhos(ids: string[]): Promise<void> {
	await withTransaction(async (client) => {
		await execute("DELETE FROM atalho", [], client);
		for (let i = 0; i < ids.length; i++) {
			await execute(
				"INSERT INTO atalho (ordem, idproduto) VALUES ($1, $2)",
				[i + 1, ids[i]],
				client,
			);
		}
	});
}

export function prioridadeOutbox(tipo: string): number {
	if (tipo === "criar_venda") return 5;
	if (tipo === "transmitir_nfce_contingencia") return 10;
	return 100;
}

export async function enfileirarOutbox(
	tipo: string,
	payload: unknown,
	client?: PoolClient,
): Promise<string> {
	const id = uuidv4();
	const chave = chaveIdempotenciaOutbox(tipo, payload);
	const prioridade = prioridadeOutbox(tipo);
	const row = await queryOne<{ id: string }>(
		`INSERT INTO outbox (
			id, tipo, payload, status, tentativas, idempotency_key, prioridade, criadoem
		 ) VALUES ($1, $2, $3, 'pendente', 0, $4, $5, $6)
		 ON CONFLICT (idempotency_key)
		 WHERE idempotency_key IS NOT NULL AND status IN ('pendente', 'processando')
		 DO UPDATE SET payload = excluded.payload,
			prioridade = LEAST(outbox.prioridade, excluded.prioridade)
		 RETURNING id`,
		[
			id,
			tipo,
			JSON.stringify(payload),
			chave,
			prioridade,
			new Date().toISOString(),
		],
		client,
	);
	return row?.id ?? id;
}

export function chaveIdempotenciaOutbox(
	tipo: string,
	payload: unknown,
): string | null {
	if (!payload || typeof payload !== "object") return null;
	const dados = payload as Record<string, unknown>;
	const ordem =
		tipo === "transmitir_nfce_contingencia"
			? [
					dados.idvenda,
					dados.idlocal,
					dados.idnfce_local,
					dados.idnfce,
					dados.chave,
				]
			: [
					dados.idlocal,
					dados.idvenda,
					dados.idnfce_local,
					dados.idnfce,
					dados.chave,
				];
	const identidade = ordem
		.map((valor) => (valor == null ? "" : String(valor).trim()))
		.find(Boolean);
	return identidade ? `${tipo}:${identidade}` : null;
}

export async function listarOutboxPendentes(limit = 50): Promise<OutboxItem[]> {
	return query<OutboxItem>(
		`SELECT id, tipo, payload, status, tentativas, ultimo_erro,
		        idempotency_key, prioridade, proxima_tentativa,
		        classificacao_erro, criadoem
		 FROM outbox
		 WHERE status = 'pendente'
		   AND (proxima_tentativa IS NULL OR proxima_tentativa <= $1)
		 ORDER BY prioridade ASC, criadoem ASC LIMIT $2`,
		[new Date().toISOString(), limit],
	);
}

export async function reivindicarOutboxPendentes(
	workerId: string,
	limit = 1,
	leaseMs = 15 * 60_000,
): Promise<OutboxItem[]> {
	return withTransaction(async (client) => {
		const agora = new Date();
		const agoraIso = agora.toISOString();
		const bloqueadoAte = new Date(agora.getTime() + leaseMs).toISOString();
		await execute(
			`UPDATE outbox
			 SET status = 'pendente', worker_id = NULL, bloqueado_ate = NULL
			 WHERE status = 'processando'
			   AND (bloqueado_ate IS NULL OR bloqueado_ate <= $1)`,
			[agoraIso],
			client,
		);
		return query<OutboxItem>(
			`WITH candidatos AS (
				SELECT id
				FROM outbox
				WHERE status = 'pendente'
				  AND (proxima_tentativa IS NULL OR proxima_tentativa <= $1)
				ORDER BY prioridade ASC, criadoem ASC
				FOR UPDATE SKIP LOCKED
				LIMIT $2
			 )
			 UPDATE outbox
			 SET status = 'processando', worker_id = $3, bloqueado_ate = $4
			 FROM candidatos
			 WHERE outbox.id = candidatos.id
			 RETURNING outbox.id, outbox.tipo, outbox.payload, outbox.status, outbox.tentativas,
				outbox.ultimo_erro, outbox.idempotency_key, outbox.prioridade,
				outbox.proxima_tentativa, outbox.classificacao_erro, outbox.bloqueado_ate,
				outbox.worker_id, outbox.criadoem`,
			[agoraIso, limit, workerId, bloqueadoAte],
			client,
		);
	});
}

export async function marcarOutboxConcluido(
	id: string,
	workerId?: string,
): Promise<void> {
	await execute(
		`UPDATE outbox SET status = 'concluido', processadoem = $1,
		 ultimo_erro = NULL, proxima_tentativa = NULL, classificacao_erro = NULL,
		 worker_id = NULL, bloqueado_ate = NULL
		 WHERE id = $2
		   AND ($3::text IS NULL OR (status = 'processando' AND worker_id = $3))`,
		[new Date().toISOString(), id, workerId ?? null],
	);
}

export async function marcarOutboxErro(
	id: string,
	erro: string,
	opcoes?: {
		classificacao?: "transitorio" | "permanente";
		proximaTentativa?: string | null;
		workerId?: string;
	},
): Promise<void> {
	const permanente = opcoes?.classificacao === "permanente";
	await execute(
		`UPDATE outbox SET tentativas = tentativas + 1, ultimo_erro = $1,
		 classificacao_erro = $2, proxima_tentativa = $3,
		 status = CASE WHEN $4 THEN 'cancelado' ELSE 'pendente' END,
		 worker_id = NULL, bloqueado_ate = NULL,
		 processadoem = CASE WHEN $4 THEN $5 ELSE processadoem END
		 WHERE id = $6
		   AND ($7::text IS NULL OR (status = 'processando' AND worker_id = $7))`,
		[
			erro,
			opcoes?.classificacao ?? "transitorio",
			opcoes?.proximaTentativa ?? null,
			permanente,
			new Date().toISOString(),
			id,
			opcoes?.workerId ?? null,
		],
	);
}

export async function contarOutboxPendentes(): Promise<number> {
	const row = await queryOne<{ total: number }>(
		`SELECT COUNT(*)::int as total FROM outbox WHERE status = 'pendente'`,
	);
	return row?.total ?? 0;
}

/** NFC-e locais ainda aguardando transmissão à SEFAZ (não inclui conflito de numeração). */
export async function contarNfcePendentesTransmissao(): Promise<number> {
	const row = await queryOne<{ total: number }>(
		`SELECT COUNT(*)::int AS total
		 FROM venda
		 WHERE nfce_status IN (
			'pendente',
			'pendente_contingencia',
			'contingencia',
			'erro',
			'erro_config'
		 )`,
	);
	return row?.total ?? 0;
}

export async function contarOutboxFalhasPermanentes(): Promise<number> {
	const row = await queryOne<{ total: number }>(
		`SELECT COUNT(*)::int AS total
		 FROM outbox
		 WHERE status = 'cancelado' AND classificacao_erro = 'permanente'`,
	);
	return row?.total ?? 0;
}

export async function obterSyncMeta(chave: string): Promise<string | null> {
	const row = await queryOne<{ valor: string }>(
		"SELECT valor FROM sync_meta WHERE chave = $1",
		[chave],
	);
	return row?.valor ?? null;
}

/** Conclui outbox `criar_venda` já espelhado online (evita duplicar na retaguarda). */
export async function concluirOutboxCriarVendaLocal(
	idlocal: string,
): Promise<void> {
	for (const item of await listarOutboxPendentes(200)) {
		if (item.tipo !== "criar_venda") continue;
		try {
			const payload = JSON.parse(item.payload) as { idlocal?: string };
			if (payload.idlocal === idlocal) {
				await marcarOutboxConcluido(item.id);
			}
		} catch {
			// payload inválido — deixa a fila tratar
		}
	}
}

export async function caixaAberto(): Promise<{
	id: string;
	numeropdv: number;
	abertoem: string;
	valorabertura: number;
	idusuario: string | null;
	username: string | null;
	idremoto: string | null;
} | null> {
	const sessao = await obterSessao();
	if (!sessao.userid) {
		return null;
	}
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	return (
		(await queryOne<{
			id: string;
			numeropdv: number;
			abertoem: string;
			valorabertura: number;
			idusuario: string | null;
			username: string | null;
			idremoto: string | null;
		}>(
			`SELECT id, numeropdv, abertoem, valorabertura, idusuario, username, idremoto
			 FROM caixa_turno
			 WHERE status = 'aberto' AND idusuario = $1 AND numeropdv = $2
			 ORDER BY abertoem DESC LIMIT 1`,
			[sessao.userid, numeropdv],
		)) ?? null
	);
}

export async function caixaAbertoOutroOperador(): Promise<{
	username: string | null;
	abertoem: string;
} | null> {
	const sessao = await obterSessao();
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	if (!sessao.userid) {
		return (
			(await queryOne<{ username: string | null; abertoem: string }>(
				`SELECT username, abertoem FROM caixa_turno
				 WHERE status = 'aberto' AND numeropdv = $1
				 ORDER BY abertoem DESC LIMIT 1`,
				[numeropdv],
			)) ?? null
		);
	}
	return (
		(await queryOne<{ username: string | null; abertoem: string }>(
			`SELECT username, abertoem FROM caixa_turno
			 WHERE status = 'aberto' AND numeropdv = $1
			   AND (idusuario IS NULL OR idusuario <> $2)
			 ORDER BY abertoem DESC LIMIT 1`,
			[numeropdv, sessao.userid],
		)) ?? null
	);
}

/**
 * Operador do turno mais recente deste terminal (aberto tem preferência).
 * Serve de autor no sync quando ninguém está logado (PDV como serviço).
 */
export async function operadorUltimoTurnoCaixa(): Promise<string | null> {
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	const row = await queryOne<{ idusuario: string }>(
		`SELECT idusuario FROM caixa_turno
		 WHERE numeropdv = $1 AND idusuario IS NOT NULL AND idusuario <> ''
		 ORDER BY (status = 'aberto') DESC, abertoem DESC
		 LIMIT 1`,
		[numeropdv],
	);
	return row?.idusuario ?? null;
}

export async function abrirCaixa(valorabertura: number): Promise<{
	id: string;
	abertoem: string;
	valorabertura: number;
}> {
	const existente = await caixaAberto();
	if (existente) {
		return existente;
	}
	const sessao = await obterSessao();
	if (!sessao.idempresa || !sessao.userid) {
		throw new Error("Faça login antes de abrir o caixa");
	}
	const id = uuidv4();
	const agora = new Date().toISOString();
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	await execute(
		`INSERT INTO caixa_turno (
			id, idempresa, numeropdv, idusuario, username, abertoem, valorabertura, status, sync_status
		) VALUES ($1, $2, $3, $4, $5, $6, $7, 'aberto', 'pendente')`,
		[
			id,
			sessao.idempresa,
			numeropdv,
			sessao.userid,
			sessao.username,
			agora,
			valorabertura,
		],
	);
	await enfileirarOutbox("abrir_caixa", {
		idlocal: id,
		idempresa: sessao.idempresa,
		idusuario: sessao.userid,
		numeropdv,
		valorabertura,
		abertoem: agora,
	});
	return { id, abertoem: agora, valorabertura };
}

export type CaixaTurnoLocal = {
	id: string;
	idempresa: string;
	numeropdv: number;
	idusuario: string | null;
	username: string | null;
	abertoem: string;
	fechadoem: string | null;
	valorabertura: number;
	valorfechamento: number | null;
	status: string;
	idremoto: string | null;
};

export async function obterCaixaTurno(
	id: string,
): Promise<CaixaTurnoLocal | null> {
	return (
		(await queryOne<CaixaTurnoLocal>(
			`SELECT id, idempresa, numeropdv, idusuario, username, abertoem, fechadoem,
		        valorabertura, valorfechamento, status, idremoto
		 FROM caixa_turno WHERE id = $1`,
			[id],
		)) ?? null
	);
}

export async function atualizarCaixaIdRemoto(
	id: string,
	idremoto: string,
): Promise<void> {
	await execute(
		`UPDATE caixa_turno SET idremoto = $1, sync_status = 'sincronizado' WHERE id = $2`,
		[idremoto, id],
	);
}

export async function calcularResumoTurno(caixa: {
	id?: string;
	numeropdv: number;
	abertoem: string;
	valorabertura: number;
}): Promise<ResumoTurnoCaixa> {
	const [vendas, sangriasRow] = await Promise.all([
		query<VendaParaResumoTurno>(
			`SELECT
				v.valortotal,
				v.valordinheiro,
				v.valorpix,
				v.valorcartao,
				v.valortroco,
				COALESCE((
					SELECT SUM(p.valor) FROM pagamento p
					WHERE p.idvenda = v.id
						AND p.meio = 'DINHEIRO'
						AND COALESCE(p.status, 'ok') = 'ok'
				), 0) AS lanc_dinheiro,
				COALESCE((
					SELECT SUM(p.valor) FROM pagamento p
					WHERE p.idvenda = v.id
						AND p.meio = 'PIX'
						AND COALESCE(p.status, 'ok') = 'ok'
				), 0) AS lanc_pix,
				COALESCE((
					SELECT SUM(p.valor) FROM pagamento p
					WHERE p.idvenda = v.id
						AND p.meio = 'CARTAO'
						AND COALESCE(p.status, 'ok') = 'ok'
						AND lpad(
							regexp_replace(COALESCE(p.formapagamentonfe, ''), '[^0-9]', '', 'g'),
							2,
							'0'
						) = '04'
				), 0) AS lanc_cartaodebito,
				COALESCE((
					SELECT SUM(p.valor) FROM pagamento p
					WHERE p.idvenda = v.id
						AND p.meio = 'CARTAO'
						AND COALESCE(p.status, 'ok') = 'ok'
						AND lpad(
							regexp_replace(COALESCE(p.formapagamentonfe, ''), '[^0-9]', '', 'g'),
							2,
							'0'
						) IS DISTINCT FROM '04'
				), 0) AS lanc_cartaocredito
			 FROM venda v
			 WHERE v.numeropdv = $1 AND v.criadoem >= $2 AND v.status = 'fechada'
			 ORDER BY v.criadoem`,
			[caixa.numeropdv, caixa.abertoem],
		),
		caixa.id
			? queryOne<{ total: number }>(
					`SELECT COALESCE(SUM(valor), 0) AS total
					 FROM sangria_caixa
					 WHERE idcaixaturno = $1 OR (numeropdv = $2 AND criadoem >= $3)`,
					[caixa.id, caixa.numeropdv, caixa.abertoem],
				)
			: queryOne<{ total: number }>(
					`SELECT COALESCE(SUM(valor), 0) AS total
					 FROM sangria_caixa
					 WHERE numeropdv = $1 AND criadoem >= $2`,
					[caixa.numeropdv, caixa.abertoem],
				),
	]);
	return montarResumoTurnoCaixa({
		valorabertura: caixa.valorabertura,
		sangria: Number(sangriasRow?.total ?? 0),
		vendas,
	});
}

export type SangriaCaixaLocal = {
	id: string;
	idcaixaturno: string;
	idempresa: string;
	numeropdv: number;
	idusuario: string | null;
	username: string | null;
	valor: number;
	motivo: string | null;
	criadoem: string;
	sync_status: string;
};

export async function listarSangriasTurno(caixa: {
	id?: string;
	numeropdv: number;
	abertoem: string;
}): Promise<SangriaCaixaLocal[]> {
	if (caixa.id) {
		return query<SangriaCaixaLocal>(
			`SELECT id, idcaixaturno, idempresa, numeropdv, idusuario, username, valor, motivo, criadoem, sync_status
			 FROM sangria_caixa
			 WHERE idcaixaturno = $1 OR (numeropdv = $2 AND criadoem >= $3)
			 ORDER BY criadoem ASC`,
			[caixa.id, caixa.numeropdv, caixa.abertoem],
		);
	}
	return query<SangriaCaixaLocal>(
		`SELECT id, idcaixaturno, idempresa, numeropdv, idusuario, username, valor, motivo, criadoem, sync_status
		 FROM sangria_caixa
		 WHERE numeropdv = $1 AND criadoem >= $2
		 ORDER BY criadoem ASC`,
		[caixa.numeropdv, caixa.abertoem],
	);
}

export async function listarSangriasTurnoAberto(): Promise<SangriaCaixaLocal[]> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	return listarSangriasTurno(caixa);
}

export async function registrarSangriaCaixa(params: {
	valor: number;
	motivo?: string | null;
	senha?: string;
}): Promise<{
	sangria: SangriaCaixaLocal;
	resumo: ResumoTurnoCaixa;
	saldoRestanteGaveta: number;
	nomeempresa: string | null;
}> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	const valor = Number(params.valor);
	if (!Number.isFinite(valor) || valor <= 0) {
		throw new Error("O valor da retirada deve ser maior que zero");
	}
	await exigirSenhaGerencial(params.senha);

	const resumoAtual = await calcularResumoTurno(caixa);
	if (valor > resumoAtual.saldoCaixaFisico) {
		const saldoFormatado = resumoAtual.saldoCaixaFisico.toLocaleString("pt-BR", {
			style: "currency",
			currency: "BRL",
		});
		throw new Error(
			`Valor da retirada excede o saldo em dinheiro disponível na gaveta (${saldoFormatado})`,
		);
	}

	const sessao = await obterSessao();
	const id = uuidv4();
	const agora = new Date().toISOString();
	const motivo = params.motivo?.trim() || null;

	await execute(
		`INSERT INTO sangria_caixa (
			id, idcaixaturno, idempresa, numeropdv, idusuario, username, valor, motivo, criadoem, sync_status
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pendente')`,
		[
			id,
			caixa.id,
			sessao.idempresa || caixa.idempresa,
			caixa.numeropdv,
			sessao.userid || caixa.idusuario,
			sessao.username || caixa.username,
			valor,
			motivo,
			agora,
		],
	);

	const resumoNovo = await calcularResumoTurno(caixa);
	const sangria: SangriaCaixaLocal = {
		id,
		idcaixaturno: caixa.id,
		idempresa: sessao.idempresa || caixa.idempresa,
		numeropdv: caixa.numeropdv,
		idusuario: sessao.userid || caixa.idusuario,
		username: sessao.username || caixa.username,
		valor,
		motivo,
		criadoem: agora,
		sync_status: "pendente",
	};

	return {
		sangria,
		resumo: resumoNovo,
		saldoRestanteGaveta: resumoNovo.saldoCaixaFisico,
		nomeempresa: sessao.nomeempresa ?? null,
	};
}

export async function listarItensVendidosTurnoAberto(): Promise<
	ItemVendidoTurnoAgrupado[]
> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	return listarItensVendidosTurno(caixa);
}

export async function listarItensVendidosTurno(caixa: {
	numeropdv: number;
	abertoem: string;
}): Promise<ItemVendidoTurnoAgrupado[]> {
	const linhas = await query<{
		idproduto: string;
		descricao: string;
		quantidade: number;
	}>(
		`SELECT iv.idproduto, iv.descricao, iv.quantidade
		 FROM item_venda iv
		 INNER JOIN venda v ON v.id = iv.idvenda
		 WHERE v.numeropdv = $1
		   AND v.criadoem >= $2
		   AND v.status = 'fechada'
		 ORDER BY iv.descricao`,
		[caixa.numeropdv, caixa.abertoem],
	);
	return agruparItensVendidosTurno(linhas);
}

export type VendaTurnoResumo = {
	id: string;
	criadoem: string;
	valortotal: number;
	origem: string;
	numeroComanda: number | null;
	rotulo: string;
};

export async function listarVendasTurno(caixa: {
	numeropdv: number;
	abertoem: string;
}): Promise<VendaTurnoResumo[]> {
	const linhas = await query<{
		id: string;
		criadoem: string;
		valortotal: number;
		origem: string;
		numero_mesa: number | null;
	}>(
		`SELECT v.id, v.criadoem, v.valortotal, v.origem, c.numero_mesa
		 FROM venda v
		 LEFT JOIN conta_mesa c ON c.id = v.idconta
		 WHERE v.numeropdv = $1
		   AND v.criadoem >= $2
		   AND v.status = 'fechada'
		 ORDER BY v.criadoem ASC`,
		[caixa.numeropdv, caixa.abertoem],
	);
	return linhas.map((row) => {
		const numero =
			row.numero_mesa != null && Number.isFinite(Number(row.numero_mesa))
				? Number(row.numero_mesa)
				: null;
		let rotulo = "Balcão";
		if (numero != null) {
			rotulo = `Comanda/Mesa ${numero}`;
		} else if (row.origem && row.origem !== "rapida") {
			rotulo = row.origem;
		}
		return {
			id: row.id,
			criadoem: row.criadoem,
			valortotal: Number(row.valortotal) || 0,
			origem: row.origem,
			numeroComanda: numero,
			rotulo,
		};
	});
}

export async function listarVendasTurnoAberto(): Promise<VendaTurnoResumo[]> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	return listarVendasTurno(caixa);
}

export async function calcularResumoTurnoAberto(): Promise<ResumoTurnoCaixa> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	return calcularResumoTurno(caixa);
}

export async function fecharCaixa(params: {
	saldoinformado: number;
	observacao?: string | null;
}): Promise<{
	numeropdv: number;
	username: string | null;
	abertoem: string;
	fechadoem: string;
	resumo: ResumoTurnoCaixa;
	conferencia: ReturnType<typeof calcularConferenciaCaixa>;
	observacao: string | null;
	nomeempresa: string | null;
	itensVendidos: ItemVendidoTurnoAgrupado[];
	vendasTurno: VendaTurnoResumo[];
}> {
	const caixa = await caixaAberto();
	if (!caixa) {
		throw new Error("Nenhum caixa aberto para este operador");
	}
	const [resumo, itensVendidos, vendasTurno] = await Promise.all([
		calcularResumoTurno(caixa),
		listarItensVendidosTurno(caixa),
		listarVendasTurno(caixa),
	]);
	const conferencia = calcularConferenciaCaixa(
		params.saldoinformado,
		resumo.saldoCaixaFisico,
	);
	const agora = new Date().toISOString();
	const observacao = params.observacao?.trim() || null;
	const obsSangria =
		resumo.sangria > 0
			? `[Sangrias: ${resumo.sangria.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}]`
			: null;
	const observacaoOutbox =
		[observacao, obsSangria].filter(Boolean).join(" ") || null;
	await execute(
		`UPDATE caixa_turno SET status = 'fechado', fechadoem = $1, valorfechamento = $2, sync_status = 'pendente' WHERE id = $3`,
		[agora, conferencia.saldoinformado, caixa.id],
	);
	const sessao = await obterSessao();
	await enfileirarOutbox("fechamento_caixa", {
		idlocal: caixa.id,
		idremoto: caixa.idremoto,
		idempresa: sessao.idempresa,
		idusuario: caixa.idusuario,
		numeropdv: caixa.numeropdv,
		valorabertura: caixa.valorabertura,
		sangria: resumo.sangria,
		abertoem: caixa.abertoem,
		fechadoem: agora,
		saldoinformado: conferencia.saldoinformado,
		saldoconferido: conferencia.saldoinformado,
		saldoapurado: resumo.saldoapurado,
		saldoCaixaFisico: resumo.saldoCaixaFisico,
		sobra: conferencia.sobra,
		falta: conferencia.falta,
		observacao: observacaoOutbox,
		qtdVendas: resumo.qtdVendas,
		pagamentos: resumo.pagamentos,
		valorfechamento: conferencia.saldoinformado,
	});
	return {
		numeropdv: caixa.numeropdv,
		username: caixa.username,
		abertoem: caixa.abertoem,
		fechadoem: agora,
		resumo,
		conferencia,
		observacao,
		nomeempresa: sessao.nomeempresa,
		itensVendidos,
		vendasTurno,
	};
}

export async function listarLancamentosVenda(
	idvenda: string,
	client?: PoolClient,
): Promise<LancamentoPagamento[]> {
	const rows = await query<{
		id: string;
		meio: MeioPagamento;
		valor: number;
		nsu: string | null;
		autorizacao: string | null;
		bandeira: string | null;
		status: StatusLancamentoPagamento;
		descricao: string | null;
		formapagamentonfe: string | null;
		idtipodocumentofinanceiro: string | null;
		aprazo: number | null;
	}>(
		`SELECT id, meio, valor, nsu, autorizacao, bandeira, status,
		        descricao, formapagamentonfe, idtipodocumentofinanceiro, aprazo
		 FROM pagamento WHERE idvenda = $1 ORDER BY criadoem`,
		[idvenda],
		client,
	);
	return rows.map((row) => ({
		id: row.id,
		meio: row.meio,
		valor: Number(row.valor),
		nsu: row.nsu,
		autorizacao: row.autorizacao,
		bandeira: row.bandeira,
		status: row.status ?? "ok",
		descricao: row.descricao,
		formapagamentonfe: row.formapagamentonfe,
		idtipodocumentofinanceiro: row.idtipodocumentofinanceiro,
		aprazo: Number(row.aprazo ?? 0) === 1 ? 1 : 0,
	}));
}

async function gravarLancamentosVenda(
	client: PoolClient,
	idvenda: string,
	lancamentos: LancamentoPagamento[],
	agora: string,
): Promise<void> {
	for (const lanc of lancamentos) {
		await execute(
			`INSERT INTO pagamento (
				id, idvenda, meio, valor, nsu, autorizacao, bandeira, status,
				descricao, formapagamentonfe, idtipodocumentofinanceiro, aprazo, criadoem
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
			[
				lanc.id ?? uuidv4(),
				idvenda,
				lanc.meio,
				lanc.valor,
				lanc.nsu ?? null,
				lanc.autorizacao ?? null,
				lanc.bandeira ?? null,
				lanc.status ?? "ok",
				lanc.descricao ?? null,
				lanc.formapagamentonfe ?? null,
				lanc.idtipodocumentofinanceiro ?? null,
				lanc.aprazo === 1 ? 1 : 0,
				agora,
			],
			client,
		);
	}
}

type ContaGourmetRow = {
	id: string;
	numero_mesa: number;
	status: string;
	nomecliente: string | null;
	abertoem: string;
	valortotal: number;
	numeropessoas?: number | null;
	valordesconto?: number | null;
	valoracrescimo?: number | null;
	valortaxaservico?: number | null;
	valorcouvert?: number | null;
	taxa_ativa?: number | null;
	modalidade?: string | null;
	telefone?: string | null;
	endereco?: string | null;
	bairro?: string | null;
	complemento?: string | null;
	referencia?: string | null;
	valorentrega?: number | null;
	status_entrega?: string | null;
	senha_chamada?: string | null;
	idcliente?: string | null;
	orderidintegracao?: string | null;
	obs?: string | null;
};

async function percentualTaxaConfig(): Promise<number> {
	const n = Number(await getConfig("taxa_servico_percentual", "10"));
	return Number.isFinite(n) && n >= 0 ? n : 10;
}

async function couvertConfig(): Promise<number> {
	const n = Number(await getConfig("couvert_valor", "0"));
	return Number.isFinite(n) && n >= 0 ? n : 0;
}

async function listarItensDaConta(
	idconta: string,
	client?: PoolClient,
): Promise<ContaMesaLocal["itens"]> {
	const rows = await query<{
		id: string;
		idproduto: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		precototal: number;
		observacao: string | null;
		pago: number | string | null;
	}>(
		`SELECT id, idproduto, descricao, quantidade, precounitario, precototal, observacao,
		        COALESCE(pago, 0)::int as pago
		 FROM item_conta
		 WHERE idconta = $1
		 ORDER BY criadoem`,
		[idconta],
		client,
	);
	return rows.map((row) => ({
		...row,
		pago: Number(row.pago) === 1 ? 1 : 0,
	}));
}

/** Somente itens em aberto — usado no recálculo de totais da conta. */
async function listarItensAbertos(
	idconta: string,
	client?: PoolClient,
): Promise<ContaMesaLocal["itens"]> {
	return filtrarItensAbertosConta(await listarItensDaConta(idconta, client));
}

async function somarPagoConta(
	idconta: string,
	client?: PoolClient,
): Promise<number> {
	const row = await queryOne<{ total: number | string | null }>(
		`SELECT COALESCE(SUM(valor), 0) as total
		 FROM conta_pagamento
		 WHERE idconta = $1 AND COALESCE(status, 'ok') = 'ok'`,
		[idconta],
		client,
	);
	return arredondarMoeda(Number(row?.total ?? 0));
}

async function listarPagamentosConta(
	idconta: string,
	client?: PoolClient,
): Promise<LancamentoPagamento[]> {
	const rows = await query<{
		id: string;
		meio: MeioPagamento;
		valor: number;
		nsu: string | null;
		autorizacao: string | null;
		bandeira: string | null;
		status: StatusLancamentoPagamento;
	}>(
		`SELECT id, meio, valor, nsu, autorizacao, bandeira, status
		 FROM conta_pagamento WHERE idconta = $1 ORDER BY criadoem`,
		[idconta],
		client,
	);
	return rows.map((row) => ({
		id: row.id,
		meio: row.meio,
		valor: Number(row.valor),
		nsu: row.nsu,
		autorizacao: row.autorizacao,
		bandeira: row.bandeira,
		status: row.status ?? "ok",
	}));
}

async function persistirTotaisConta(
	idconta: string,
	totais: TotaisContaGourmet,
	taxaAtiva: boolean,
	client?: PoolClient,
): Promise<void> {
	await execute(
		`UPDATE conta_mesa SET
			valortotal = $1,
			numeropessoas = $2,
			valordesconto = $3,
			valoracrescimo = $4,
			valortaxaservico = $5,
			valorcouvert = $6,
			taxa_ativa = $7,
			valorentrega = $8,
			sync_status = 'pendente'
		 WHERE id = $9`,
		[
			totais.valortotal,
			totais.numeropessoas,
			totais.valordesconto,
			totais.valoracrescimo,
			totais.valortaxaservico,
			totais.valorcouvert,
			taxaAtiva ? 1 : 0,
			totais.valorentrega || 0,
			idconta,
		],
		client,
	);
}

async function recalcularContaPersistida(
	idconta: string,
	client?: PoolClient,
): Promise<TotaisContaGourmet> {
	const conta = await queryOne<ContaGourmetRow>(
		"SELECT * FROM conta_mesa WHERE id = $1",
		[idconta],
		client,
	);
	if (!conta) {
		throw new Error("Conta inválida");
	}
	const itens = await listarItensAbertos(idconta, client);
	const modalidade = normalizarModalidade(conta.modalidade);
	const percentualTaxa = ehModalidadeEntrega(modalidade)
		? 0
		: await percentualTaxaConfig();
	const pessoas = ehModalidadeEntrega(modalidade)
		? 1
		: Number(conta.numeropessoas) || 1;
	const valorcouvert = ehModalidadeEntrega(modalidade)
		? 0
		: Number(conta.valorcouvert) || 0;
	const valorentrega = ehModalidadeEntrega(modalidade)
		? arredondarMoeda(Number(conta.valorentrega) || 0)
		: 0;
	const totais = recalcularTotaisConta(itens, {
		numeropessoas: pessoas,
		taxaAtiva: ehModalidadeEntrega(modalidade)
			? false
			: Number(conta.taxa_ativa) === 1,
		percentualTaxa,
		couvertUnitario: valorcouvert / Math.max(1, pessoas),
		desconto: Number(conta.valordesconto) || 0,
		acrescimo: Number(conta.valoracrescimo) || 0,
		valorentrega,
	});
	await persistirTotaisConta(
		idconta,
		totais,
		ehModalidadeEntrega(modalidade) ? false : Number(conta.taxa_ativa) === 1,
		client,
	);
	return totais;
}

function montarContaLocal(
	conta: ContaGourmetRow,
	itens: ContaMesaLocal["itens"],
	valorpago: number,
): ContaMesaLocal {
	const itensAbertos = filtrarItensAbertosConta(itens);
	const subtotal = arredondarMoeda(
		itensAbertos.reduce((acc, i) => acc + Number(i.precototal), 0),
	);
	const valortotal = arredondarMoeda(Number(conta.valortotal) || 0);
	const modalidade = normalizarModalidade(conta.modalidade);
	return {
		id: conta.id,
		numero_mesa: conta.numero_mesa,
		status: conta.status,
		nomecliente: conta.nomecliente,
		abertoem: conta.abertoem,
		valortotal,
		numeropessoas: Number(conta.numeropessoas) || 1,
		subtotal,
		valordesconto: arredondarMoeda(Number(conta.valordesconto) || 0),
		valoracrescimo: arredondarMoeda(Number(conta.valoracrescimo) || 0),
		valortaxaservico: arredondarMoeda(Number(conta.valortaxaservico) || 0),
		valorcouvert: arredondarMoeda(Number(conta.valorcouvert) || 0),
		valorentrega: arredondarMoeda(Number(conta.valorentrega) || 0),
		taxa_ativa: Number(conta.taxa_ativa) === 1 ? 1 : 0,
		valorpago,
		valorrestante: valorRestante(valortotal, valorpago),
		modalidade,
		telefone: conta.telefone ?? null,
		endereco: conta.endereco ?? null,
		bairro: conta.bairro ?? null,
		complemento: conta.complemento ?? null,
		referencia: conta.referencia ?? null,
		status_entrega: conta.status_entrega ?? null,
		senha_chamada: conta.senha_chamada ?? null,
		idcliente: conta.idcliente ?? null,
		orderidintegracao: conta.orderidintegracao ?? null,
		obs: conta.obs ?? null,
		itens,
	};
}

export async function criarVendaRapida(params: {
	itens: ItemCarrinho[];
	lancamentos: LancamentoPagamento[];
	troco?: number;
	cliente?: ClienteVenda | null;
	valordesconto?: number;
}): Promise<VendaLocal> {
	const sessao = await obterSessao();
	if (!sessao.idempresa || !sessao.userid) {
		throw new Error("Sessão inválida");
	}
	if (!(await caixaAberto())) {
		throw new Error("Abra o caixa antes de vender");
	}
	if (!params.itens.length) {
		throw new Error("Carrinho vazio");
	}

	const id = uuidv4();
	const agora = new Date().toISOString();
	const subtotal = arredondarMoeda(
		params.itens.reduce((acc, i) => acc + i.precototal, 0),
	);
	const desconto = arredondarMoeda(
		Math.min(Math.max(0, Number(params.valordesconto) || 0), subtotal),
	);
	const total = arredondarMoeda(Math.max(0, subtotal - desconto));
	const fechamento = validarFechamentoPagamentos({
		total,
		lancamentos: params.lancamentos,
		troco: params.troco,
	});
	const sync = totaisParaSync(fechamento.efetivos, fechamento.troco);
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	const cliente = dadosClienteVenda(params.cliente);
	const itensComId: ItemCarrinhoPersistido[] = params.itens.map((item) => ({
		...item,
		id: item.id ?? uuidv4(),
	}));

	const venda = await withTransaction(async (client) => {
		await execute(
			`INSERT INTO venda (
				id, idempresa, numeropdv, origem, status, meio_pagamento,
				valortotal, valordinheiro, valorpix, valorcartao, valortroco,
				valordesconto,
				criadoem, sync_status, nfce_status, idcliente, nomecliente, cnpjcpf
			) VALUES ($1, $2, $3, 'rapida', 'fechada', $4, $5, $6, $7, $8, $9, $10, $11, 'pendente', 'pendente', $12, $13, $14)`,
			[
				id,
				sessao.idempresa,
				numeropdv,
				fechamento.meio,
				total,
				sync.valordinheiro,
				sync.valorpix,
				arredondarMoeda(sync.valorcartaocredito + sync.valorcartaodebito),
				fechamento.troco,
				desconto,
				agora,
				cliente.idcliente,
				cliente.nomecliente,
				cliente.cnpjcpf,
			],
			client,
		);

		for (const item of itensComId) {
			await execute(
				`INSERT INTO item_venda (id, idvenda, idproduto, descricao, quantidade, precounitario, precototal)
				 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
				[
					item.id,
					id,
					item.idproduto,
					item.descricao,
					item.quantidade,
					item.precounitario,
					item.precototal,
				],
				client,
			);
		}

		await gravarLancamentosVenda(client, id, fechamento.efetivos, agora);

		const row = await queryOne<VendaLocal>(
			"SELECT * FROM venda WHERE id = $1",
			[id],
			client,
		);
		if (!row) {
			throw new Error("Falha ao gravar venda");
		}
		return row;
	});

	await enfileirarOutbox("criar_venda", {
		idlocal: id,
		meio: fechamento.meio,
		pagamentos: fechamento.efetivos,
		valordinheiro: sync.valordinheiro,
		valorpix: sync.valorpix,
		valorcartao: arredondarMoeda(
			sync.valorcartaocredito + sync.valorcartaodebito,
		),
		itens: itensComId,
		valortotal: total,
		valortroco: fechamento.troco,
		valordesconto: desconto,
		identidade: cliente.idcliente,
	});

	return venda;
}

/** Teto do histórico de vendas na UI (antes era 200 e cortava o caixa). */
export const LIMITE_HISTORICO_VENDAS = 5000;
export const LIMITE_HISTORICO_VENDAS_MAX = 20_000;

export function normalizarLimiteHistoricoVendas(limit?: number): number {
	const n = Number(limit);
	if (!Number.isFinite(n) || n < 1) return LIMITE_HISTORICO_VENDAS;
	return Math.min(Math.floor(n), LIMITE_HISTORICO_VENDAS_MAX);
}

export async function listarVendas(
	limit = LIMITE_HISTORICO_VENDAS,
): Promise<VendaLocal[]> {
	const lim = normalizarLimiteHistoricoVendas(limit);
	return query<VendaLocal>(
		`SELECT v.*,
			c.numero_mesa AS numero_mesa,
			c.senha_chamada AS senha_chamada,
			n.serie AS nfce_serie,
			n.numero AS nfce_numero,
			n.chave AS nfce_chave,
			n.data_contingencia AS nfce_data_contingencia,
			n.ultimo_erro AS nfce_ultimo_erro,
			n.revisao_manual AS nfce_revisao_manual,
			o.tentativas AS outbox_tentativas,
			o.ultimo_erro AS outbox_ultimo_erro
		 FROM venda v
		 LEFT JOIN conta_mesa c ON c.id = v.idconta
		 LEFT JOIN LATERAL (
			SELECT serie, numero, chave, data_contingencia, ultimo_erro, revisao_manual
			FROM nfce_local
			WHERE idvenda = v.id
			ORDER BY criadoem DESC
			LIMIT 1
		 ) n ON true
		 LEFT JOIN LATERAL (
			SELECT tentativas, ultimo_erro
			FROM outbox
			WHERE status IN ('pendente', 'processando')
			  AND payload LIKE '%' || v.id || '%'
			ORDER BY criadoem DESC
			LIMIT 1
		 ) o ON true
		 ORDER BY v.criadoem DESC
		 LIMIT $1`,
		[lim],
	);
}

export async function listarVendasComRemoto(
	limit = 40,
): Promise<Array<Pick<VendaLocal, "id" | "idremoto" | "nfce_status">>> {
	return query<Pick<VendaLocal, "id" | "idremoto" | "nfce_status">>(
		`SELECT id, idremoto, nfce_status FROM venda
		 WHERE idremoto IS NOT NULL AND nfce_status <> 'nao_fiscal'
		 ORDER BY criadoem DESC LIMIT $1`,
		[limit],
	);
}

export type VendaCandidataReconciliacaoNfce = {
	id: string;
	idremoto: string | null;
	nfce_status: string;
	idnfce: string | null;
	serie: number | null;
	numero: number | null;
	chave: string | null;
	protocolo: string | null;
	xml: string | null;
	motivo_contingencia: string | null;
	data_contingencia: string | null;
};

export async function listarVendasCandidatasReconciliacaoNfce(): Promise<
	VendaCandidataReconciliacaoNfce[]
> {
	return query<VendaCandidataReconciliacaoNfce>(
		`SELECT v.id, v.idremoto, v.nfce_status,
		        n.id AS idnfce, n.serie, n.numero, n.chave, n.protocolo, n.xml,
		        n.motivo_contingencia, n.data_contingencia
		 FROM venda v
		 LEFT JOIN LATERAL (
			SELECT id, serie, numero, chave, protocolo, xml,
			       motivo_contingencia, data_contingencia
			FROM nfce_local
			WHERE idvenda = v.id
			ORDER BY criadoem DESC
			LIMIT 1
		 ) n ON true
		 WHERE (
			v.nfce_status NOT IN ('nenhuma', 'nao_fiscal', 'autorizada', 'cancelada', 'inutilizada')
			OR v.idremoto IS NULL
			OR v.nfce_sync_em IS NULL
		 )
		   AND (v.nfce_status NOT IN ('nenhuma', 'nao_fiscal') OR n.id IS NOT NULL)
		 ORDER BY v.criadoem ASC`,
	);
}

/** Vendas com fila de sync ou NFC-e ainda não refletida na retaguarda. */
export async function listarVendasNaoSincronizadas(
	limit = 100,
): Promise<VendaLocal[]> {
	return query<VendaLocal>(
		`SELECT v.*,
			c.numero_mesa AS numero_mesa,
			c.senha_chamada AS senha_chamada,
			n.serie AS nfce_serie,
			n.numero AS nfce_numero,
			n.chave AS nfce_chave,
			o.tentativas AS outbox_tentativas,
			o.ultimo_erro AS outbox_ultimo_erro,
			o.status AS outbox_status,
			o.classificacao_erro AS outbox_classificacao_erro
		 FROM venda v
		 LEFT JOIN conta_mesa c ON c.id = v.idconta
		 LEFT JOIN LATERAL (
			SELECT serie, numero, chave
			FROM nfce_local
			WHERE idvenda = v.id
			ORDER BY criadoem DESC
			LIMIT 1
		 ) n ON true
		 LEFT JOIN LATERAL (
			SELECT tentativas, ultimo_erro, status, classificacao_erro
			FROM outbox
			WHERE tipo = 'criar_venda'
			  AND status IN ('pendente', 'processando', 'cancelado')
			  AND payload LIKE '%' || v.id || '%'
			ORDER BY
				CASE status
					WHEN 'processando' THEN 0
					WHEN 'pendente' THEN 1
					ELSE 2
				END,
				criadoem DESC
			LIMIT 1
		 ) o ON true
		 WHERE v.sync_status = 'pendente'
		    OR v.nfce_status IN ('pendente', 'pendente_contingencia', 'contingencia', 'conflito_numeracao', 'conflito_identidade', 'revisao_manual')
		    OR (v.nfce_status = 'erro' AND v.idremoto IS NOT NULL)
		 ORDER BY v.criadoem DESC
		 LIMIT $1`,
		[limit],
	);
}

export type ResultadoRepararFilaSync = {
	orfasReenfileiradas: number;
	canceladosReativados: number;
	backoffsLiberados: number;
};

/**
 * Antes do envio manual: recria fila para cupons órfãos, reativa cancelados
 * permanentes ainda com sync pendente e zera backoff de criar_venda.
 */
export async function repararFilaSyncVendasPendentes(): Promise<ResultadoRepararFilaSync> {
	const resultado: ResultadoRepararFilaSync = {
		orfasReenfileiradas: 0,
		canceladosReativados: 0,
		backoffsLiberados: 0,
	};

	const liberados = await query<{ id: string }>(
		`UPDATE outbox
		 SET proxima_tentativa = NULL
		 WHERE tipo = 'criar_venda'
		   AND status = 'pendente'
		   AND proxima_tentativa IS NOT NULL
		 RETURNING id`,
	);
	resultado.backoffsLiberados = liberados.length;

	const vendas = await query<{ id: string }>(
		`SELECT id FROM venda
		 WHERE sync_status = 'pendente' AND idremoto IS NULL
		 ORDER BY criadoem ASC
		 LIMIT 200`,
	);

	for (const { id } of vendas) {
		const ativo = await queryOne<{ id: string; status: string }>(
			`SELECT id, status FROM outbox
			 WHERE tipo = 'criar_venda'
			   AND status IN ('pendente', 'processando')
			   AND payload LIKE '%' || $1 || '%'
			 ORDER BY criadoem DESC
			 LIMIT 1`,
			[id],
		);
		if (ativo) continue;

		const cancelado = await queryOne<{ id: string }>(
			`SELECT id FROM outbox
			 WHERE tipo = 'criar_venda'
			   AND status = 'cancelado'
			   AND payload LIKE '%' || $1 || '%'
			 ORDER BY criadoem DESC
			 LIMIT 1`,
			[id],
		);
		if (cancelado) {
			await execute(
				`UPDATE outbox
				 SET status = 'pendente',
				     proxima_tentativa = NULL,
				     classificacao_erro = NULL,
				     worker_id = NULL,
				     bloqueado_ate = NULL,
				     processadoem = NULL
				 WHERE id = $1`,
				[cancelado.id],
			);
			resultado.canceladosReativados += 1;
			continue;
		}

		await enfileirarCriarVendaAPartirLocal(id);
		resultado.orfasReenfileiradas += 1;
	}

	return resultado;
}

export async function obterVenda(id: string): Promise<
	| (VendaLocal & {
			itens: ItemCarrinhoPersistido[];
			pagamentos: LancamentoPagamento[];
	  })
	| null
> {
	const venda = await queryOne<VendaLocal>(
		`SELECT v.*,
			n.serie AS nfce_serie,
			n.numero AS nfce_numero,
			n.chave AS nfce_chave
		 FROM venda v
		 LEFT JOIN LATERAL (
			SELECT serie, numero, chave
			FROM nfce_local
			WHERE idvenda = v.id
			ORDER BY criadoem DESC
			LIMIT 1
		 ) n ON true
		 WHERE v.id = $1`,
		[id],
	);
	if (!venda) {
		return null;
	}
	const itens = await query<ItemCarrinhoPersistido>(
		`SELECT id, idproduto, descricao, quantidade, precounitario, precototal
		 FROM item_venda WHERE idvenda = $1`,
		[id],
	);
	const pagamentos = await listarLancamentosVenda(id);
	return { ...venda, itens, pagamentos };
}

async function enfileirarCriarVendaAPartirLocal(idlocal: string): Promise<void> {
	const venda = await obterVenda(idlocal);
	if (!venda) {
		throw new Error(`Venda local não encontrada para reenfileirar: ${idlocal}`);
	}
	const pagamentos = venda.pagamentos.filter(
		(p) => (p.status ?? "ok") !== "cancelado",
	);
	const sync = totaisParaSync(pagamentos, Number(venda.valortroco ?? 0));
	const meio =
		venda.meio_pagamento?.trim() ||
		meioPrincipal(pagamentos) ||
		"DINHEIRO";
	await enfileirarOutbox("criar_venda", {
		idlocal: venda.id,
		meio,
		pagamentos,
		valordinheiro: sync.valordinheiro,
		valorpix: sync.valorpix,
		valorcartao: arredondarMoeda(
			sync.valorcartaocredito + sync.valorcartaodebito,
		),
		itens: venda.itens.map((i) => ({
			id: i.id,
			idproduto: i.idproduto,
			descricao: i.descricao,
			quantidade: i.quantidade,
			precounitario: i.precounitario,
			precototal: i.precototal,
		})),
		valortotal: Number(venda.valortotal),
		valortroco: Number(venda.valortroco ?? 0),
		valordesconto: Number(venda.valordesconto ?? 0),
		valoracrescimo: Number(venda.valoracrescimo ?? 0),
		valortaxaservico: Number(venda.valortaxaservico ?? 0),
		valorcouvert: Number(venda.valorcouvert ?? 0),
		valorentrega: Number(venda.valorentrega ?? 0),
		origem: venda.origem,
		idconta_local: venda.idconta ?? undefined,
		numero_mesa: venda.numero_mesa ?? undefined,
		identidade: venda.idcliente ?? undefined,
	});
}

export async function atualizarVendaSync(
	idlocal: string,
	dados: {
		idremoto?: string;
		sync_status?: string;
		nfce_status?: string;
		idnfce_local?: string;
	},
): Promise<void> {
	const atual = await obterVenda(idlocal);
	if (!atual) {
		return;
	}
	await execute(
		`UPDATE venda SET idremoto = COALESCE($1, idremoto), sync_status = COALESCE($2, sync_status),
		 nfce_sync_em = CASE
			WHEN $3::text IS NOT NULL AND nfce_status IS DISTINCT FROM $3::text THEN NULL
			ELSE nfce_sync_em
		 END,
		 nfce_status = COALESCE($3, nfce_status), idnfce_local = COALESCE($4, idnfce_local) WHERE id = $5`,
		[
			dados.idremoto ?? null,
			dados.sync_status ?? null,
			dados.nfce_status ?? null,
			dados.idnfce_local ?? null,
			idlocal,
		],
	);
}

export async function marcarVendaNfceSincronizada(
	idlocal: string,
	sincronizadaEm = new Date().toISOString(),
): Promise<void> {
	await execute("UPDATE venda SET nfce_sync_em = $1 WHERE id = $2", [
		sincronizadaEm,
		idlocal,
	]);
}

/** Marca venda local como cancelada (não fiscal / sem NFC-e SEFAZ). */
export async function marcarVendaCanceladaLocal(
	idlocal: string,
): Promise<void> {
	await execute(
		`UPDATE venda SET status = 'cancelada', nfce_status = 'cancelada' WHERE id = $1`,
		[idlocal],
	);
}

/** Descarta outbox pendente de criar_venda para a venda local (antes do sync). */
export async function cancelarOutboxCriarVendaPendente(
	idlocal: string,
): Promise<number> {
	const pendentes = await query<{ id: string; payload: string }>(
		`SELECT id, payload FROM outbox WHERE status = 'pendente' AND tipo = 'criar_venda'`,
	);
	const agora = new Date().toISOString();
	let cancelados = 0;
	for (const item of pendentes) {
		try {
			const payload = JSON.parse(item.payload) as { idlocal?: string };
			if (payload.idlocal !== idlocal) continue;
			await execute(
				`UPDATE outbox SET status = 'cancelado', processadoem = $1 WHERE id = $2`,
				[agora, item.id],
			);
			cancelados++;
		} catch {
			// payload inválido — ignora
		}
	}
	return cancelados;
}

export async function limparContasVazias(): Promise<number> {
	const vazias = await query<{ id: string; numero_mesa: number }>(
		`SELECT c.id, c.numero_mesa
		 FROM conta_mesa c
		 WHERE c.status = 'aberta'
		   AND NOT EXISTS (
		     SELECT 1 FROM item_conta i
		     WHERE i.idconta = c.id AND COALESCE(i.pago, 0) = 0
		   )
		   AND NOT EXISTS (
		     SELECT 1 FROM conta_pagamento p
		     WHERE p.idconta = c.id AND COALESCE(p.status, 'ok') = 'ok'
		   )`,
	);

	await withTransaction(async (client) => {
		for (const conta of vazias) {
			if (conta.numero_mesa > 0) {
				await execute(
					`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL
					 WHERE numero = $1 AND (idconta = $2 OR idconta IS NULL)`,
					[conta.numero_mesa, conta.id],
					client,
				);
			}
			await execute("DELETE FROM conta_mesa WHERE id = $1", [conta.id], client);

			const pendentes = await query<{ id: string; payload: string }>(
				`SELECT id, payload FROM outbox WHERE status = 'pendente' AND tipo = 'conta_mesa'`,
				[],
				client,
			);
			const agora = new Date().toISOString();
			for (const o of pendentes) {
				try {
					const p = JSON.parse(o.payload) as {
						idlocal?: string;
						idconta?: string;
					};
					if (p.idlocal === conta.id || p.idconta === conta.id) {
						await execute(
							`UPDATE outbox SET status = 'cancelado', processadoem = $1 WHERE id = $2`,
							[agora, o.id],
							client,
						);
					}
				} catch {
					// payload inválido: ignora
				}
			}
		}

		await execute(
			`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL
			 WHERE status = 'ocupada'
			   AND (
			     idconta IS NULL
			     OR idconta NOT IN (SELECT id FROM conta_mesa WHERE status = 'aberta')
			   )`,
			[],
			client,
		);
	});
	return vazias.length;
}

/** Descarta itens, libera a mesa/comanda/pedido e cancela outbox pendente da conta. */
export async function cancelarContaMesa(
	idconta: string,
	ator?: AtorVistoria | null,
): Promise<void> {
	const conta = await obterContaMesa(idconta);
	const rotulo =
		(await getConfig("modelo_atendimento", "mesa")) === "comanda"
			? "Comanda"
			: "Mesa";
	const recusa = mensagemErroCancelarConta({
		contaValida: Boolean(conta && conta.status === "aberta"),
		modalidade: conta?.modalidade,
		status: conta?.status,
		statusEntrega: conta?.status_entrega,
		valorpago: conta?.valorpago ?? 0,
		numeroMesa: conta?.numero_mesa ?? 0,
		rotuloAtendimento: rotulo,
	});
	if (recusa) throw new Error(recusa);
	if (!conta) {
		throw new Error("Conta inválida");
	}
	const entrega = ehModalidadeEntrega(normalizarModalidade(conta.modalidade));
	const numero = conta.numero_mesa;
	const agora = new Date().toISOString();

	await withTransaction(async (client) => {
		await execute(
			"DELETE FROM item_conta WHERE idconta = $1",
			[idconta],
			client,
		);
		await execute(
			"DELETE FROM conta_pagamento WHERE idconta = $1",
			[idconta],
			client,
		);
		await execute(
			`UPDATE pedido_fila SET status = 'entregue', entregueem = $1
			 WHERE idconta = $2 AND status = 'pendente'`,
			[agora, idconta],
			client,
		);
		if (!entrega) {
			await execute(
				`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL
			 WHERE numero = $1 AND (idconta = $2 OR idconta IS NULL)`,
				[numero, idconta],
				client,
			);
		}
		await execute("DELETE FROM conta_mesa WHERE id = $1", [idconta], client);

		const pendentes = await query<{ id: string; payload: string }>(
			`SELECT id, payload FROM outbox WHERE status = 'pendente' AND tipo = 'conta_mesa'`,
			[],
			client,
		);
		for (const o of pendentes) {
			try {
				const p = JSON.parse(o.payload) as {
					idlocal?: string;
					idconta?: string;
				};
				if (p.idlocal === idconta || p.idconta === idconta) {
					await execute(
						`UPDATE outbox SET status = 'cancelado', processadoem = $1 WHERE id = $2`,
						[agora, o.id],
						client,
					);
				}
			} catch {
				// payload inválido: ignora
			}
		}
	});

	for (const item of conta.itens) {
		await registrarVistoria({
			acao: "exclusao",
			idconta: conta.id,
			numeroMesa: conta.numero_mesa,
			nomecliente: conta.nomecliente,
			usuario: ator?.usuario,
			origem: ator?.origem,
			iditem: item.id,
			descricao: item.descricao,
			quantidade: item.quantidade,
			precounitario: item.precounitario,
			precototal: item.precototal,
			detalhe: "Conta cancelada",
		});
	}
	await registrarVistoria({
		acao: "fechamento",
		idconta: conta.id,
		numeroMesa: conta.numero_mesa,
		nomecliente: conta.nomecliente,
		usuario: ator?.usuario,
		origem: ator?.origem,
		valortotal: conta.valortotal,
		descricao: "Conta cancelada",
		detalhe: "Cancelada sem recebimento",
	});
}

export async function listarMesas(): Promise<
	Array<{
		numero: number;
		status: string;
		idconta: string | null;
		nomecliente: string | null;
		telefone: string | null;
		valortotal: number;
		abertoem: string | null;
		ultimoLancamento: string | null;
		statusAtividade: "livre" | "consumindo" | "ociosa";
		qtdItens: number;
	}>
> {
	const limiarMin = Number(await getConfig("tempo_ociosidade_min", "15"));
	const limiarMs = (limiarMin === 30 ? 30 : 15) * 60 * 1000;
	const agora = Date.now();

	const rows = await query<{
		numero: number;
		status: string;
		idconta: string | null;
		nomecliente: string | null;
		telefone: string | null;
		valortotal: number;
		abertoem: string | null;
		ultimo_lancamento: string | null;
		qtd_itens: number;
	}>(
		`SELECT m.numero, m.status, m.idconta, m.nomecliente,
			c.telefone as telefone,
			COALESCE(c.valortotal, 0) as valortotal,
			c.abertoem as abertoem,
			(
				SELECT MAX(i.criadoem) FROM item_conta i WHERE i.idconta = m.idconta
			) as ultimo_lancamento,
			(
				SELECT COUNT(*)::int FROM item_conta i
				WHERE i.idconta = m.idconta AND COALESCE(i.pago, 0) = 0
			) as qtd_itens
		 FROM mesa m
		 LEFT JOIN conta_mesa c ON c.id = m.idconta AND c.status = 'aberta'
		 ORDER BY m.numero`,
	);

	return rows.map((row) => {
		const realmenteOcupada = mesaTemContaAberta({
			statusMesa: row.status,
			idconta: row.idconta,
			abertoem: row.abertoem,
		});
		let statusAtividade: "livre" | "consumindo" | "ociosa" = "livre";
		if (realmenteOcupada) {
			const referencia = row.ultimo_lancamento ?? row.abertoem;
			const refMs = referencia ? new Date(referencia).getTime() : Number.NaN;
			if (!Number.isFinite(refMs) || agora - refMs > limiarMs) {
				statusAtividade = "ociosa";
			} else {
				statusAtividade = "consumindo";
			}
		}
		return {
			numero: row.numero,
			status: realmenteOcupada ? "ocupada" : "livre",
			idconta: realmenteOcupada ? row.idconta : null,
			nomecliente: realmenteOcupada ? row.nomecliente : null,
			valortotal: realmenteOcupada ? row.valortotal : 0,
			abertoem: realmenteOcupada ? row.abertoem : null,
			ultimoLancamento: realmenteOcupada ? row.ultimo_lancamento : null,
			statusAtividade,
			qtdItens: realmenteOcupada ? row.qtd_itens : 0,
		};
	});
}

export async function listarNumerosComPendencia(): Promise<string[]> {
	const rows = await query<{ numero: number }>(
		`SELECT m.numero
		 FROM mesa m
		 INNER JOIN conta_mesa c ON c.id = m.idconta AND c.status = 'aberta'
		 WHERE m.status = 'ocupada'
		   AND EXISTS (
		     SELECT 1 FROM item_conta i
		     WHERE i.idconta = m.idconta AND COALESCE(i.pago, 0) = 0
		   )
		 ORDER BY m.numero`,
	);
	return rows.map((row) => String(row.numero));
}

export async function obterMesa(numero: number): Promise<{
	numero: number;
	status: string;
	idconta: string | null;
	nomecliente: string | null;
	valortotal: number;
	qtdItens: number;
}> {
	const lista = await listarMesas();
	const mesa = lista.find((m) => m.numero === numero);
	if (!mesa) {
		const rotulo =
			(await getConfig("modelo_atendimento", "mesa")) === "comanda"
				? "Comanda"
				: "Mesa";
		throw new Error(`${rotulo} não encontrada`);
	}
	return {
		numero: mesa.numero,
		status: mesa.status,
		idconta: mesa.idconta,
		nomecliente: mesa.nomecliente,
		valortotal: mesa.valortotal,
		qtdItens: mesa.qtdItens,
	};
}

export async function obterContaPorNumero(
	numero: number,
): Promise<ContaMesaLocal | null> {
	const mesa = await queryOne<{ status: string; idconta: string | null }>(
		"SELECT status, idconta FROM mesa WHERE numero = $1",
		[numero],
	);
	if (!mesa || mesa.status !== "ocupada" || !mesa.idconta) {
		return null;
	}
	const conta = await obterContaMesa(mesa.idconta);
	if (!conta || conta.status !== "aberta") {
		return null;
	}
	return conta;
}

export async function abrirContaMesa(
	numero: number,
	nomecliente?: string,
	telefone?: string | null,
): Promise<ContaMesaLocal> {
	const sessao = await obterSessao();
	if (!sessao.idempresa) {
		throw new Error("Empresa não selecionada");
	}
	const telefoneLimpo = telefone?.trim() || null;
	const id = await withTransaction(async (client) => {
		const mesa = await queryOne<{ status: string; idconta: string | null }>(
			"SELECT status, idconta FROM mesa WHERE numero = $1 FOR UPDATE",
			[numero],
			client,
		);
		if (!mesa) {
			const rotulo =
				(await getConfig("modelo_atendimento", "mesa")) === "comanda"
					? "Comanda"
					: "Mesa";
			throw new Error(`${rotulo} não encontrada`);
		}
		if (mesa.status === "ocupada" && mesa.idconta) {
			const existente = await queryOne<{ status: string }>(
				"SELECT status FROM conta_mesa WHERE id = $1",
				[mesa.idconta],
				client,
			);
			if (existente?.status === "aberta") {
				return mesa.idconta;
			}
		}

		const novoId = uuidv4();
		const agora = new Date().toISOString();
		await execute(
			`INSERT INTO conta_mesa (
				id, numero_mesa, idempresa, status, nomecliente, telefone, abertoem, valortotal,
				numeropessoas, valordesconto, valortaxaservico, valorcouvert, taxa_ativa,
				modalidade, valorentrega, sync_status
			) VALUES ($1, $2, $3, 'aberta', $4, $5, $6, 0, 1, 0, 0, 0, 0, 'mesa', 0, 'pendente')`,
			[
				novoId,
				numero,
				sessao.idempresa,
				nomecliente ?? null,
				telefoneLimpo,
				agora,
			],
			client,
		);
		await execute(
			`UPDATE mesa SET status = 'ocupada', idconta = $1, nomecliente = $2 WHERE numero = $3`,
			[novoId, nomecliente ?? null, numero],
			client,
		);
		await enfileirarOutbox(
			"conta_mesa",
			{
				acao: "abrir",
				idlocal: novoId,
				numero,
				nomecliente: nomecliente ?? null,
				telefone: telefoneLimpo,
			},
			client,
		);
		return novoId;
	});

	const criada = await obterContaMesa(id);
	if (!criada) {
		throw new Error("Falha ao abrir conta");
	}
	return criada;
}

export async function obterContaMesa(
	id: string,
): Promise<ContaMesaLocal | null> {
	const conta = await queryOne<ContaGourmetRow>(
		"SELECT * FROM conta_mesa WHERE id = $1",
		[id],
	);
	if (!conta) {
		return null;
	}
	const itens = await listarItensDaConta(id);
	const valorpago = await somarPagoConta(id);
	return montarContaLocal(conta, itens, valorpago);
}

const UUID_ITEM =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function adicionarItemConta(
	idconta: string,
	item: {
		idproduto: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		observacao?: string | null;
		iditem?: string | null;
	},
	ator?: AtorVistoria | null,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	const idInformado = item.iditem?.trim() || "";
	if (idInformado && !UUID_ITEM.test(idInformado)) {
		throw new Error("Identificador do item inválido");
	}
	if (idInformado) {
		const ja = await queryOne<{ id: string; idconta: string }>(
			"SELECT id, idconta FROM item_conta WHERE id = $1",
			[idInformado],
		);
		if (ja) {
			if (ja.idconta !== idconta) {
				throw new Error("Este lançamento já entrou em outra comanda.");
			}
			const atual = await obterContaMesa(idconta);
			if (!atual) {
				throw new Error("Falha ao atualizar conta");
			}
			return atual;
		}
	}
	const id = idInformado || uuidv4();
	const precototal = item.quantidade * item.precounitario;
	const agora = new Date().toISOString();
	const observacao = item.observacao?.trim() || null;
	await withTransaction(async (client) => {
		await execute(
			`INSERT INTO item_conta (id, idconta, idproduto, descricao, quantidade, precounitario, precototal, observacao, criadoem)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
			[
				id,
				idconta,
				item.idproduto,
				item.descricao,
				item.quantidade,
				item.precounitario,
				precototal,
				observacao,
				agora,
			],
			client,
		);
		await execute(
			`UPDATE conta_mesa SET sync_status = 'pendente' WHERE id = $1`,
			[idconta],
			client,
		);
		await recalcularContaPersistida(idconta, client);
	});

	await enfileirarOutbox("conta_mesa", {
		acao: "item",
		idconta,
		item: {
			idproduto: item.idproduto,
			descricao: item.descricao,
			quantidade: item.quantidade,
			precounitario: item.precounitario,
			observacao: item.observacao,
			precototal,
		},
	});

	await registrarVistoria({
		acao: "insercao",
		idconta,
		numeroMesa: conta.numero_mesa,
		nomecliente: conta.nomecliente,
		usuario: ator?.usuario,
		origem: ator?.origem,
		iditem: id,
		descricao: item.descricao,
		quantidade: item.quantidade,
		precounitario: item.precounitario,
		precototal,
		detalhe: observacao,
	});

	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao atualizar conta");
	}
	return atualizada;
}

/** Remove item não pago da conta e recalcula totais. Não fecha a mesa se ficar vazia. */
export async function cancelarItemConta(
	idconta: string,
	iditem: string,
	senha?: string,
	ator?: AtorVistoria | null,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	const item = await queryOne<{
		id: string;
		idconta: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		precototal: number;
		pago: number;
	}>(
		`SELECT id, idconta, descricao, quantidade, precounitario, precototal,
			COALESCE(pago, 0)::int as pago
		 FROM item_conta WHERE id = $1`,
		[iditem],
	);

	const erroInicial = mensagemErroCancelarItem({
		contaValida: Boolean(conta && conta.status === "aberta"),
		itemEncontrado: Boolean(item && item.idconta === idconta),
		itemPago: Number(item?.pago) === 1,
	});
	if (erroInicial) {
		throw new Error(erroInicial);
	}

	if (await senhaGerencialExigida()) {
		await exigirSenhaGerencial(senha);
	}

	await withTransaction(async (client) => {
		await execute(
			`DELETE FROM item_conta
			 WHERE id = $1 AND idconta = $2 AND COALESCE(pago, 0) = 0`,
			[iditem, idconta],
			client,
		);
		const totais = await recalcularContaPersistida(idconta, client);
		const valorpago = await somarPagoConta(idconta, client);
		const erroTotal = mensagemErroCancelarItem({
			contaValida: true,
			itemEncontrado: true,
			itemPago: false,
			valorPago: valorpago,
			totalAposCancelar: totais.valortotal,
		});
		if (erroTotal) {
			throw new Error(erroTotal);
		}
	});

	await enfileirarOutbox("conta_mesa", {
		acao: "cancelar_item",
		idconta,
		iditem,
	});

	if (conta && item) {
		await registrarVistoria({
			acao: "exclusao",
			idconta: conta.id,
			numeroMesa: conta.numero_mesa,
			nomecliente: conta.nomecliente,
			usuario: ator?.usuario,
			origem: ator?.origem,
			iditem: item.id,
			descricao: item.descricao,
			quantidade: item.quantidade,
			precounitario: item.precounitario,
			precototal: item.precototal,
			detalhe: "Item excluído",
		});
	}

	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao cancelar item");
	}
	return atualizada;
}

/** Cria a conta na primeira inserção; se já existir conta aberta, só lança o item. */
export async function adicionarItemNaMesa(
	numero: number,
	item: {
		idproduto: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		observacao?: string | null;
	},
	nomecliente?: string,
	ator?: AtorVistoria | null,
): Promise<ContaMesaLocal> {
	const existente = await obterContaPorNumero(numero);
	if (existente) {
		return adicionarItemConta(existente.id, item, ator);
	}
	const conta = await abrirContaMesa(numero, nomecliente);
	return adicionarItemConta(conta.id, item, ator);
}

export async function atualizarNomeClienteConta(
	idconta: string,
	nomecliente: string,
	telefone?: string | null,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	const nome = nomecliente.trim();
	if (!nome || nome.toLowerCase() === "cliente") {
		throw new Error("Informe o nome do cliente");
	}
	const telefoneLimpo =
		telefone === undefined ? conta.telefone : telefone?.trim() || null;
	await execute(
		`UPDATE conta_mesa
		 SET nomecliente = $1, telefone = $2, sync_status = 'pendente'
		 WHERE id = $3`,
		[nome, telefoneLimpo, idconta],
	);
	await execute("UPDATE mesa SET nomecliente = $1 WHERE idconta = $2", [
		nome,
		idconta,
	]);
	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao atualizar identificação");
	}
	return atualizada;
}

function normalizarTextoPedidoCurto(
	valor: string | null | undefined,
	limite = 80,
): string | null {
	const texto = valor?.trim() || "";
	if (!texto) return null;
	return texto.slice(0, limite);
}

export async function enviarPedidoConta(params: {
	idconta: string;
	clientOrderId: string;
	observacaoPedido?: string | null;
	mesaFisica?: string | null;
	localizacao?: string | null;
	garcom?: string | null;
	itens: Array<{
		idproduto: string;
		quantidade: number;
		observacao?: string | null;
		idprodutomeio?: string | null;
	}>;
}): Promise<
	ContaMesaLocal & {
		pedidoNovo: boolean;
		observacaoPedido: string | null;
		mesaFisica: string | null;
		localizacao: string | null;
		garcom: string | null;
		itensProducao: Array<{
			idproduto: string;
			descricao: string;
			quantidade: number;
			observacao?: string | null;
		}>;
	}
> {
	const clientOrderId = params.clientOrderId.trim();
	if (!clientOrderId) {
		throw new Error("Pedido sem identificador");
	}
	if (!params.itens.length) {
		throw new Error("Pedido sem itens");
	}
	const observacaoPedido = params.observacaoPedido?.trim() || null;
	const mesaFisica = normalizarTextoPedidoCurto(params.mesaFisica, 40);
	const localizacao = normalizarTextoPedidoCurto(params.localizacao, 80);
	const garcom = normalizarTextoPedidoCurto(params.garcom, 80);
	const existente = await queryOne<{ id: string }>(
		"SELECT id FROM pedido_fila WHERE client_order_id = $1 LIMIT 1",
		[clientOrderId],
	);
	if (existente) {
		const conta = await obterContaMesa(params.idconta);
		if (!conta) {
			throw new Error("Conta inválida");
		}
		return {
			...conta,
			pedidoNovo: false,
			observacaoPedido,
			mesaFisica,
			localizacao,
			garcom,
			itensProducao: [],
		};
	}

	const conta = await obterContaMesa(params.idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}

	const itensResolvidos: Array<{
		idproduto: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		observacao: string | null;
	}> = [];

	for (const linha of params.itens) {
		const produto = await buscarProdutoPorId(linha.idproduto);
		if (!produto) {
			throw new Error("Produto não encontrado no catálogo local");
		}
		const qtd = Number(linha.quantidade);
		if (!Number.isFinite(qtd) || qtd <= 0) {
			throw new Error("Quantidade inválida");
		}

		let idproduto = produto.id;
		let descricao = produto.descricao;
		let precounitario = produto.preco;
		let quantidade = qtd;

		const idMeio = linha.idprodutomeio?.trim();
		if (idMeio) {
			const segundo = await buscarProdutoPorId(idMeio);
			if (!segundo) {
				throw new Error("Segundo sabor não encontrado no catálogo local");
			}
			if (!produtoEhPizza(produto) || !produtoEhPizza(segundo)) {
				throw new Error("Meio a meio só é permitido entre produtos pizza");
			}
			if (produto.id === segundo.id) {
				throw new Error("Escolha dois sabores diferentes");
			}
			const montado = montarItemPizzaMeioAMeio(produto, segundo);
			idproduto = montado.idproduto;
			descricao = montado.descricao;
			precounitario = montado.precounitario;
			quantidade = qtd;
		}

		itensResolvidos.push({
			idproduto,
			descricao,
			quantidade,
			precounitario,
			observacao: linha.observacao?.trim() || null,
		});
	}

	const lancadosVistoria: Array<{
		id: string;
		descricao: string;
		quantidade: number;
		precounitario: number;
		precototal: number;
		observacao: string | null;
	}> = [];

	const pedidoNovo = await withTransaction(async (client) => {
		await execute(
			"SELECT pg_advisory_xact_lock(hashtext($1))",
			[clientOrderId],
			client,
		);
		const duplicado = await queryOne<{ id: string }>(
			"SELECT id FROM pedido_fila WHERE client_order_id = $1 LIMIT 1",
			[clientOrderId],
			client,
		);
		if (duplicado) return false;

		const contaTravada = await queryOne<ContaGourmetRow>(
			"SELECT * FROM conta_mesa WHERE id = $1 FOR UPDATE",
			[params.idconta],
			client,
		);
		if (!contaTravada || contaTravada.status !== "aberta") {
			throw new Error("Conta inválida ou já encerrada");
		}

		const agora = new Date().toISOString();
		for (const item of itensResolvidos) {
			const idItem = uuidv4();
			const precototal = item.quantidade * item.precounitario;
			lancadosVistoria.push({
				id: idItem,
				descricao: item.descricao,
				quantidade: item.quantidade,
				precounitario: item.precounitario,
				precototal,
				observacao: item.observacao,
			});
			await execute(
				`INSERT INTO item_conta (
					id, idconta, idproduto, descricao, quantidade, precounitario,
					precototal, observacao, criadoem
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
				[
					idItem,
					params.idconta,
					item.idproduto,
					item.descricao,
					item.quantidade,
					item.precounitario,
					precototal,
					item.observacao,
					agora,
				],
				client,
			);
			await execute(
				`INSERT INTO pedido_fila (
					id, client_order_id, idconta, numero_mesa, nomecliente,
					idproduto, descricao, quantidade, observacao, observacao_pedido,
					mesa_fisica, localizacao, garcom, status, criadoem
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pendente', $14)`,
				[
					uuidv4(),
					clientOrderId,
					params.idconta,
					contaTravada.numero_mesa,
					contaTravada.nomecliente,
					item.idproduto,
					item.descricao,
					item.quantidade,
					item.observacao,
					observacaoPedido,
					mesaFisica,
					localizacao,
					garcom,
					agora,
				],
				client,
			);
		}
		await execute(
			"UPDATE conta_mesa SET sync_status = 'pendente' WHERE id = $1",
			[params.idconta],
			client,
		);
		await recalcularContaPersistida(params.idconta, client);
		await enfileirarOutbox(
			"conta_mesa",
			{
				acao: "pedido",
				idconta: params.idconta,
				clientOrderId,
				itens: itensResolvidos,
			},
			client,
		);
		return true;
	});

	if (pedidoNovo) {
		for (const item of lancadosVistoria) {
			await registrarVistoria({
				acao: "insercao",
				idconta: params.idconta,
				numeroMesa: conta.numero_mesa,
				nomecliente: conta.nomecliente,
				usuario: garcom,
				origem: garcom ? "pos" : "pdv",
				iditem: item.id,
				descricao: item.descricao,
				quantidade: item.quantidade,
				precounitario: item.precounitario,
				precototal: item.precototal,
				detalhe: item.observacao,
			});
		}
	}

	const atualizada = await obterContaMesa(params.idconta);
	if (!atualizada) {
		throw new Error("Falha ao enviar pedido");
	}
	return {
		...atualizada,
		pedidoNovo,
		observacaoPedido,
		mesaFisica,
		localizacao,
		garcom,
		itensProducao: pedidoNovo ? itensResolvidos : [],
	};
}

export async function listarPedidosFila(
	pendentes: boolean,
): Promise<PedidoFilaLocal[]> {
	const inicioDia = new Date();
	inicioDia.setHours(0, 0, 0, 0);
	const since = inicioDia.toISOString();
	if (pendentes) {
		return query<PedidoFilaLocal>(
			`SELECT id, client_order_id, idconta, numero_mesa, nomecliente, idproduto,
				descricao, quantidade, observacao, observacao_pedido, mesa_fisica, localizacao,
				garcom, status, criadoem, entregueem
			 FROM pedido_fila
			 WHERE criadoem >= $1 AND status = 'pendente'
			 ORDER BY criadoem`,
			[since],
		);
	}
	return query<PedidoFilaLocal>(
		`SELECT id, client_order_id, idconta, numero_mesa, nomecliente, idproduto,
			descricao, quantidade, observacao, observacao_pedido, mesa_fisica, localizacao,
			garcom, status, criadoem, entregueem
		 FROM pedido_fila
		 WHERE criadoem >= $1
		 ORDER BY criadoem`,
		[since],
	);
}

export async function marcarPedidoEntregue(id: string): Promise<void> {
	const agora = new Date().toISOString();
	await execute(
		`UPDATE pedido_fila SET status = 'entregue', entregueem = $1
		 WHERE id = $2 AND status = 'pendente'`,
		[agora, id],
	);
}

export async function limparFilaPedidos(): Promise<void> {
	const agora = new Date().toISOString();
	await execute(
		`UPDATE pedido_fila SET status = 'entregue', entregueem = $1
		 WHERE status = 'pendente'`,
		[agora],
	);
}

export async function fecharContaMesa(params: {
	idconta: string;
	lancamentos: LancamentoPagamento[];
	troco?: number;
	cliente?: ClienteVenda | null;
	ator?: AtorVistoria | null;
}): Promise<VendaLocal> {
	await recalcularContaPersistida(params.idconta);
	const conta = await obterContaMesa(params.idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	const itensAbertos = filtrarItensAbertosConta(conta.itens);
	if (!itensAbertos.length) {
		throw new Error("Conta sem itens");
	}
	const pode = podeFecharDelivery({
		modalidade: conta.modalidade,
		endereco: conta.endereco,
	});
	if (!pode.ok) {
		throw new Error(pode.motivo);
	}
	if (!(await caixaAberto())) {
		throw new Error("Abra o caixa antes de receber");
	}
	const jaPagos = await listarPagamentosConta(conta.id);
	const restante = validarFechamentoPagamentos({
		total: conta.valorrestante,
		lancamentos: params.lancamentos,
		troco: params.troco,
	});
	return gravarVendaMesa({
		conta,
		itens: itensAbertos,
		lancamentos: [...jaPagos, ...restante.efetivos],
		troco: restante.troco,
		total: conta.valortotal,
		valordesconto: conta.valordesconto,
		valoracrescimo: conta.valoracrescimo,
		valortaxaservico: conta.valortaxaservico,
		valorcouvert: conta.valorcouvert,
		valorentrega: conta.valorentrega,
		fecharConta: true,
		marcarItensIds: itensAbertos.map((i) => i.id),
		cliente: params.cliente,
		ator: params.ator,
	});
}

async function gravarVendaMesa(params: {
	conta: ContaMesaLocal;
	itens: ContaMesaLocal["itens"];
	lancamentos: LancamentoPagamento[];
	troco?: number;
	total: number;
	valordesconto: number;
	valoracrescimo?: number;
	valortaxaservico: number;
	valorcouvert: number;
	valorentrega?: number;
	fecharConta: boolean;
	marcarItensIds: string[];
	cliente?: ClienteVenda | null;
	ator?: AtorVistoria | null;
}): Promise<VendaLocal> {
	const sessao = await obterSessao();
	if (!sessao.idempresa) {
		throw new Error("Empresa não selecionada");
	}
	if (!(await caixaAberto())) {
		throw new Error("Abra o caixa antes de receber");
	}

	const idVenda = uuidv4();
	const agora = new Date().toISOString();
	const numeropdv = Number(await getConfig("numeropdv", "1"));
	const fechamento = validarFechamentoPagamentos({
		total: params.total,
		lancamentos: params.lancamentos,
		troco: params.troco,
	});
	const sync = totaisParaSync(fechamento.efetivos, fechamento.troco);
	const cliente = dadosClienteVenda(params.cliente);
	const nomecliente = cliente.nomecliente ?? params.conta.nomecliente ?? null;
	const origem = origemVendaPorModalidade(params.conta.modalidade);
	const valorentrega = arredondarMoeda(
		params.valorentrega ?? params.conta.valorentrega ?? 0,
	);
	const valoracrescimo = arredondarMoeda(Number(params.valoracrescimo) || 0);

	const venda = await withTransaction(async (client) => {
		await execute(
			`INSERT INTO venda (
				id, idempresa, numeropdv, origem, idconta, status, meio_pagamento,
				valortotal, valordinheiro, valorpix, valorcartao, valortroco,
				valordesconto, valoracrescimo, valortaxaservico, valorcouvert, valorentrega,
				criadoem, sync_status, nfce_status, idcliente, nomecliente, cnpjcpf
			) VALUES ($1, $2, $3, $4, $5, 'fechada', $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'pendente', 'pendente', $18, $19, $20)`,
			[
				idVenda,
				sessao.idempresa,
				numeropdv,
				origem,
				params.conta.id,
				fechamento.meio,
				params.total,
				sync.valordinheiro,
				sync.valorpix,
				arredondarMoeda(sync.valorcartaocredito + sync.valorcartaodebito),
				fechamento.troco,
				params.valordesconto,
				valoracrescimo,
				params.valortaxaservico,
				params.valorcouvert,
				valorentrega,
				agora,
				cliente.idcliente,
				nomecliente,
				cliente.cnpjcpf,
			],
			client,
		);

		for (const item of params.itens) {
			await execute(
				`INSERT INTO item_venda (id, idvenda, idproduto, descricao, quantidade, precounitario, precototal)
				 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
				[
					uuidv4(),
					idVenda,
					item.idproduto,
					item.descricao,
					item.quantidade,
					item.precounitario,
					item.precototal,
				],
				client,
			);
		}

		await gravarLancamentosVenda(client, idVenda, fechamento.efetivos, agora);

		if (params.marcarItensIds.length) {
			await execute(
				`UPDATE item_conta SET pago = 1 WHERE id = ANY($1::text[])`,
				[params.marcarItensIds],
				client,
			);
		}

		if (params.fecharConta) {
			await execute(
				`DELETE FROM conta_pagamento WHERE idconta = $1`,
				[params.conta.id],
				client,
			);
			await execute(
				`UPDATE conta_mesa SET status = 'fechada', fechadoem = $1, sync_status = 'pendente' WHERE id = $2`,
				[agora, params.conta.id],
				client,
			);
			if (params.conta.numero_mesa > 0) {
				await execute(
					`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL WHERE numero = $1`,
					[params.conta.numero_mesa],
					client,
				);
			}
		}

		const row = await queryOne<VendaLocal>(
			"SELECT * FROM venda WHERE id = $1",
			[idVenda],
			client,
		);
		if (!row) {
			throw new Error("Falha ao gravar venda da conta");
		}
		return row;
	});

	await enfileirarOutbox("criar_venda", {
		idlocal: idVenda,
		meio: fechamento.meio,
		pagamentos: fechamento.efetivos,
		valordinheiro: sync.valordinheiro,
		valorpix: sync.valorpix,
		valorcartao: arredondarMoeda(
			sync.valorcartaocredito + sync.valorcartaodebito,
		),
		itens: params.itens.map((i) => ({
			idproduto: i.idproduto,
			descricao: i.descricao,
			quantidade: i.quantidade,
			precounitario: i.precounitario,
			precototal: i.precototal,
		})),
		valortotal: params.total,
		valortroco: fechamento.troco,
		valordesconto: params.valordesconto,
		valoracrescimo,
		valortaxaservico: params.valortaxaservico,
		valorcouvert: params.valorcouvert,
		valorentrega,
		origem,
		idconta_local: params.conta.id,
		numero_mesa: params.conta.numero_mesa,
		identidade: cliente.idcliente,
	});

	if (params.fecharConta) {
		await registrarVistoria({
			acao: "fechamento",
			idconta: params.conta.id,
			numeroMesa: params.conta.numero_mesa,
			nomecliente: nomecliente,
			usuario: params.ator?.usuario,
			origem: params.ator?.origem,
			valortotal: params.total,
			descricao: "Conta recebida",
		});
	}

	return venda;
}

export async function aplicarAjustesConta(params: {
	idconta: string;
	numeropessoas?: number;
	taxaAtiva?: boolean;
	desconto?: number;
	acrescimo?: number;
	senha?: string;
}): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(params.idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}

	let desconto = conta.valordesconto;
	let acrescimo = conta.valoracrescimo;
	let precisaSenha = false;
	if (params.desconto !== undefined) {
		const novo = arredondarMoeda(Math.max(0, Number(params.desconto) || 0));
		if (Math.abs(novo - conta.valordesconto) > 0.009) {
			precisaSenha = true;
			desconto = novo;
		}
	}
	if (params.acrescimo !== undefined) {
		const novo = arredondarMoeda(Math.max(0, Number(params.acrescimo) || 0));
		if (Math.abs(novo - conta.valoracrescimo) > 0.009) {
			precisaSenha = true;
			acrescimo = novo;
		}
	}
	if (precisaSenha) {
		await exigirSenhaGerencial(params.senha);
	}

	const numeropessoas =
		params.numeropessoas !== undefined
			? Math.max(1, Math.floor(Number(params.numeropessoas) || 1))
			: conta.numeropessoas;
	const taxaAtiva =
		params.taxaAtiva !== undefined
			? Boolean(params.taxaAtiva)
			: conta.taxa_ativa === 1;
	const pessoasMudou =
		params.numeropessoas !== undefined && numeropessoas !== conta.numeropessoas;
	const forcarCouvert = params.numeropessoas !== undefined;
	const valorcouvert =
		pessoasMudou || forcarCouvert
			? arredondarMoeda(numeropessoas * (await couvertConfig()))
			: conta.valorcouvert;

	await execute(
		`UPDATE conta_mesa SET
			numeropessoas = $1,
			valordesconto = $2,
			valoracrescimo = $3,
			valorcouvert = $4,
			taxa_ativa = $5,
			sync_status = 'pendente'
		 WHERE id = $6`,
		[
			numeropessoas,
			desconto,
			acrescimo,
			valorcouvert,
			taxaAtiva ? 1 : 0,
			params.idconta,
		],
	);
	await recalcularContaPersistida(params.idconta);
	const atualizada = await obterContaMesa(params.idconta);
	if (!atualizada) {
		throw new Error("Falha ao atualizar a conta");
	}
	return atualizada;
}

export async function senhaGerencialDefinida(): Promise<boolean> {
	const hash = await getConfig("senha_gerencial_hash", "");
	return Boolean(hash);
}

/** Default sensato: habilitada quando a chave ainda não existe. */
export async function senhaGerencialHabilitada(): Promise<boolean> {
	const flag = await getConfig("senha_gerencial_habilitada", "1");
	return flag !== "0";
}

/** Senha definida e flag habilitada — operações devem pedir/validar senha. */
export async function senhaGerencialExigida(): Promise<boolean> {
	return (await senhaGerencialDefinida()) && (await senhaGerencialHabilitada());
}

export async function exigirSenhaGerencial(senha?: string): Promise<void> {
	const hash = await getConfig("senha_gerencial_hash", "");
	const salt = await getConfig("senha_gerencial_salt", "");
	if (!hash || !salt) {
		throw new Error("Defina a senha gerencial nas configurações do PDV");
	}
	if (!(await senhaGerencialHabilitada())) {
		return;
	}
	const { senhaGerencialConfere } = await import("./senha-gerencial");
	if (!senha || !senhaGerencialConfere(senha, salt, hash)) {
		throw new Error("Senha gerencial inválida");
	}
}

export async function validarSenhaGerencial(senha: string): Promise<boolean> {
	try {
		await exigirSenhaGerencial(senha);
		return true;
	} catch {
		return false;
	}
}

export async function registrarPagamentoConta(params: {
	idconta: string;
	lancamentos: LancamentoPagamento[];
	troco?: number;
	ator?: AtorVistoria | null;
}): Promise<{ conta: ContaMesaLocal; venda: VendaLocal | null }> {
	await recalcularContaPersistida(params.idconta);
	const conta = await obterContaMesa(params.idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	if (!filtrarItensAbertosConta(conta.itens).length) {
		throw new Error("Conta sem itens");
	}
	if (!(await caixaAberto())) {
		throw new Error("Abra o caixa antes de receber");
	}

	const restante = validarFechamentoPagamentos({
		total: conta.valorrestante,
		lancamentos: params.lancamentos,
		troco: params.troco,
	});

	if (conta.valorrestante - restante.soma <= 0.009) {
		const venda = await fecharContaMesa({
			idconta: params.idconta,
			lancamentos: params.lancamentos,
			troco: restante.troco,
			ator: params.ator,
		});
		return { conta: (await obterContaMesa(params.idconta)) ?? conta, venda };
	}

	const agora = new Date().toISOString();
	await withTransaction(async (client) => {
		for (const lanc of restante.efetivos) {
			await execute(
				`INSERT INTO conta_pagamento (
					id, idconta, meio, valor, nsu, autorizacao, bandeira, status, criadoem
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
				[
					lanc.id ?? uuidv4(),
					params.idconta,
					lanc.meio,
					lanc.valor,
					lanc.nsu ?? null,
					lanc.autorizacao ?? null,
					lanc.bandeira ?? null,
					lanc.status ?? "ok",
					agora,
				],
				client,
			);
		}
	});
	const atualizada = await obterContaMesa(params.idconta);
	if (!atualizada) {
		throw new Error("Falha ao registrar pagamento");
	}
	return { conta: atualizada, venda: null };
}

export async function fecharFatiaItens(params: {
	idconta: string;
	idsItens: string[];
	lancamentos: LancamentoPagamento[];
	troco?: number;
	cliente?: ClienteVenda | null;
	ator?: AtorVistoria | null;
}): Promise<{ conta: ContaMesaLocal | null; venda: VendaLocal }> {
	await recalcularContaPersistida(params.idconta);
	const conta = await obterContaMesa(params.idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	const ids = new Set(params.idsItens);
	const itensAbertos = filtrarItensAbertosConta(conta.itens);
	const itensFatia = itensAbertos.filter((i) => ids.has(i.id));
	if (!itensFatia.length) {
		throw new Error("Selecione os itens desta fatia");
	}
	if (itensFatia.length !== ids.size) {
		throw new Error("Há item inválido na fatia");
	}

	const totaisConta: TotaisContaGourmet = {
		subtotal: conta.subtotal,
		valordesconto: conta.valordesconto,
		valoracrescimo: conta.valoracrescimo,
		valortaxaservico: conta.valortaxaservico,
		valorcouvert: conta.valorcouvert,
		valorentrega: conta.valorentrega,
		valortotal: conta.valortotal,
		numeropessoas: conta.numeropessoas,
	};
	const { partirPorItens } = await import("./conta-gourmet");
	const restoIds = itensAbertos.filter((i) => !ids.has(i.id)).map((i) => i.id);
	const grupos = restoIds.length
		? [params.idsItens, restoIds]
		: [params.idsItens];
	const fatias = partirPorItens(
		itensAbertos.map((i) => ({ id: i.id, precototal: i.precototal })),
		grupos,
		totaisConta,
	);
	const fatia = fatias[0];
	if (!fatia) {
		throw new Error("Não foi possível calcular a fatia");
	}

	const venda = await gravarVendaMesa({
		conta,
		itens: itensFatia,
		lancamentos: params.lancamentos,
		troco: params.troco,
		total: fatia.total,
		valordesconto: fatia.desconto,
		valoracrescimo: fatia.acrescimo,
		valortaxaservico: fatia.taxa,
		valorcouvert: fatia.couvert,
		valorentrega: fatia.entrega,
		fecharConta: restoIds.length === 0,
		marcarItensIds: params.idsItens,
		cliente: params.cliente,
		ator: params.ator,
	});

	if (restoIds.length === 0) {
		return { conta: null, venda };
	}

	const descontoRestante = arredondarMoeda(
		conta.valordesconto - fatia.desconto,
	);
	const acrescimoRestante = arredondarMoeda(
		conta.valoracrescimo - fatia.acrescimo,
	);
	const couvertRestante = arredondarMoeda(conta.valorcouvert - fatia.couvert);
	const entregaRestante = arredondarMoeda(conta.valorentrega - fatia.entrega);
	await execute(
		`UPDATE conta_mesa SET valordesconto = $1, valoracrescimo = $2, valorcouvert = $3, valorentrega = $4, sync_status = 'pendente' WHERE id = $5`,
		[
			Math.max(0, descontoRestante),
			Math.max(0, acrescimoRestante),
			Math.max(0, couvertRestante),
			Math.max(0, entregaRestante),
			conta.id,
		],
	);
	await recalcularContaPersistida(conta.id);
	return { conta: await obterContaMesa(conta.id), venda };
}

export async function transferirConta(
	idconta: string,
	numeroDestino: number,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	if (conta.numero_mesa === numeroDestino) {
		return conta;
	}
	const destino = await queryOne<{
		status: string;
		idconta: string | null;
	}>("SELECT status, idconta FROM mesa WHERE numero = $1", [numeroDestino]);
	if (!destino) {
		throw new Error("Mesa de destino não encontrada");
	}
	if (destino.status === "ocupada" && destino.idconta) {
		const destConta = await obterContaMesa(destino.idconta);
		if (destConta && filtrarItensAbertosConta(destConta.itens).length > 0) {
			throw new Error("Destino já tem conta aberta. Use juntar mesas.");
		}
	}

	const origemNumero = conta.numero_mesa;
	await withTransaction(async (client) => {
		await execute(
			"UPDATE conta_mesa SET numero_mesa = $1, sync_status = 'pendente' WHERE id = $2",
			[numeroDestino, idconta],
			client,
		);
		await execute(
			`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL WHERE numero = $1`,
			[origemNumero],
			client,
		);
		await execute(
			`UPDATE mesa SET status = 'ocupada', idconta = $1, nomecliente = $2 WHERE numero = $3`,
			[idconta, conta.nomecliente, numeroDestino],
			client,
		);
		await execute(
			"UPDATE pedido_fila SET numero_mesa = $1 WHERE idconta = $2",
			[numeroDestino, idconta],
			client,
		);
	});
	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao transferir a conta");
	}
	return atualizada;
}

export async function transferirItens(params: {
	idcontaOrigem: string;
	idsItens: string[];
	numeroDestino: number;
	ator?: AtorVistoria | null;
}): Promise<{ origem: ContaMesaLocal | null; destino: ContaMesaLocal }> {
	const origem = await obterContaMesa(params.idcontaOrigem);
	if (!origem || origem.status !== "aberta") {
		throw new Error("Conta de origem inválida");
	}
	const ids = new Set(params.idsItens);
	const mover = filtrarItensAbertosConta(origem.itens).filter((i) =>
		ids.has(i.id),
	);
	if (!mover.length) {
		throw new Error("Selecione os itens para transferir");
	}
	if (mover.length !== ids.size) {
		throw new Error("Há item inválido ou já pago na transferência");
	}

	let destino = await obterContaPorNumero(params.numeroDestino);
	if (!destino) {
		destino = await abrirContaMesa(
			params.numeroDestino,
			origem.nomecliente ?? undefined,
		);
	}

	await withTransaction(async (client) => {
		await execute(
			`UPDATE item_conta SET idconta = $1 WHERE id = ANY($2::text[])`,
			[destino.id, mover.map((i) => i.id)],
			client,
		);
		await recalcularContaPersistida(origem.id, client);
		await recalcularContaPersistida(destino.id, client);
	});

	const origemAtual = await obterContaMesa(origem.id);
	if (
		origemAtual &&
		filtrarItensAbertosConta(origemAtual.itens).length === 0 &&
		origemAtual.valorpago <= 0
	) {
		await execute(
			`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL WHERE numero = $1`,
			[origem.numero_mesa],
		);
		await execute(
			`UPDATE conta_mesa SET status = 'fechada', fechadoem = $1 WHERE id = $2`,
			[new Date().toISOString(), origem.id],
		);
		await registrarVistoria({
			acao: "fechamento",
			idconta: origem.id,
			numeroMesa: origem.numero_mesa,
			nomecliente: origem.nomecliente,
			usuario: params.ator?.usuario,
			origem: params.ator?.origem,
			valortotal: 0,
			descricao: "Conta encerrada",
			detalhe: `Itens transferidos para a comanda ${params.numeroDestino}`,
		});
		return {
			origem: null,
			destino: (await obterContaMesa(destino.id)) as ContaMesaLocal,
		};
	}
	const destAtual = await obterContaMesa(destino.id);
	if (!destAtual) {
		throw new Error("Falha ao transferir itens");
	}
	return { origem: origemAtual, destino: destAtual };
}

export async function juntarContas(
	idOrigem: string,
	idDestino: string,
	ator?: AtorVistoria | null,
): Promise<ContaMesaLocal> {
	if (idOrigem === idDestino) {
		throw new Error("Escolha duas contas diferentes");
	}
	const origem = await obterContaMesa(idOrigem);
	const destino = await obterContaMesa(idDestino);
	if (!origem || origem.status !== "aberta") {
		throw new Error("Conta de origem inválida");
	}
	if (!destino || destino.status !== "aberta") {
		throw new Error("Conta de destino inválida");
	}

	await withTransaction(async (client) => {
		await execute(
			"UPDATE item_conta SET idconta = $1 WHERE idconta = $2 AND COALESCE(pago, 0) = 0",
			[idDestino, idOrigem],
			client,
		);
		await execute(
			"UPDATE pedido_fila SET idconta = $1, numero_mesa = $2 WHERE idconta = $3",
			[idDestino, destino.numero_mesa, idOrigem],
			client,
		);
		await execute(
			`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL WHERE numero = $1`,
			[origem.numero_mesa],
			client,
		);
		await execute(
			`UPDATE conta_mesa SET status = 'fechada', fechadoem = $1 WHERE id = $2`,
			[new Date().toISOString(), idOrigem],
			client,
		);
		await recalcularContaPersistida(idDestino, client);
	});

	await registrarVistoria({
		acao: "fechamento",
		idconta: origem.id,
		numeroMesa: origem.numero_mesa,
		nomecliente: origem.nomecliente,
		usuario: ator?.usuario,
		origem: ator?.origem,
		valortotal: origem.valortotal,
		descricao: "Conta encerrada",
		detalhe: `Juntada na comanda ${destino.numero_mesa}`,
	});

	const atualizada = await obterContaMesa(idDestino);
	if (!atualizada) {
		throw new Error("Falha ao juntar as contas");
	}
	return atualizada;
}

/** Une várias contas de origem na conta destino em uma única transação. */
export async function juntarVariasContas(
	idsOrigem: string[],
	idDestino: string,
	ator?: AtorVistoria | null,
): Promise<ContaMesaLocal> {
	const origensIds = [
		...new Set(idsOrigem.map((id) => id.trim()).filter(Boolean)),
	];
	if (!origensIds.length) {
		throw new Error("Selecione ao menos uma comanda para juntar");
	}
	if (origensIds.includes(idDestino)) {
		throw new Error("A conta atual não pode ser origem e destino");
	}
	const destino = await obterContaMesa(idDestino);
	if (!destino || destino.status !== "aberta") {
		throw new Error("Conta de destino inválida");
	}
	const origens: ContaMesaLocal[] = [];
	for (const idOrigem of origensIds) {
		const origem = await obterContaMesa(idOrigem);
		if (!origem || origem.status !== "aberta") {
			throw new Error("Conta de origem inválida");
		}
		origens.push(origem);
	}

	await withTransaction(async (client) => {
		for (const origem of origens) {
			await execute(
				"UPDATE item_conta SET idconta = $1 WHERE idconta = $2 AND COALESCE(pago, 0) = 0",
				[idDestino, origem.id],
				client,
			);
			await execute(
				"UPDATE pedido_fila SET idconta = $1, numero_mesa = $2 WHERE idconta = $3",
				[idDestino, destino.numero_mesa, origem.id],
				client,
			);
			await execute(
				`UPDATE mesa SET status = 'livre', idconta = NULL, nomecliente = NULL WHERE numero = $1`,
				[origem.numero_mesa],
				client,
			);
			await execute(
				`UPDATE conta_mesa SET status = 'fechada', fechadoem = $1 WHERE id = $2`,
				[new Date().toISOString(), origem.id],
				client,
			);
		}
		await recalcularContaPersistida(idDestino, client);
	});

	for (const origem of origens) {
		await registrarVistoria({
			acao: "fechamento",
			idconta: origem.id,
			numeroMesa: origem.numero_mesa,
			nomecliente: origem.nomecliente,
			usuario: ator?.usuario,
			origem: ator?.origem,
			valortotal: origem.valortotal,
			descricao: "Conta encerrada",
			detalhe: `Juntada na comanda ${destino.numero_mesa}`,
		});
	}

	const atualizada = await obterContaMesa(idDestino);
	if (!atualizada) {
		throw new Error("Falha ao juntar as contas");
	}
	return atualizada;
}

export async function salvarConfiguracoes(
	dados: Record<string, string>,
): Promise<Record<string, string>> {
	for (const [chave, valor] of Object.entries(dados)) {
		await setConfig(chave, valor);
	}
	if (dados.qtd_mesas) {
		await garantirMesas(Number(dados.qtd_mesas));
	}
	const result: Record<string, string> = {};
	for (const k of Object.keys(dados)) {
		result[k] = await getConfig(k);
	}
	return result;
}

async function ambienteNumeracaoNfceAtivo(): Promise<1 | 2> {
	return Number(await getConfig("fiscal_ambiente_ativo", "2")) === 1 ? 1 : 2;
}

export async function obterNumeracaoNfce(ambiente?: number): Promise<{
	serie: number;
	proximo_numero: number;
	csc_id: string | null;
	csc_token: string | null;
	cnpj: string | null;
	uf: string | null;
	ambiente: number;
}> {
	const ambienteEfetivo =
		ambiente === 1 || ambiente === 2
			? ambiente
			: await ambienteNumeracaoNfceAtivo();
	const row = await queryOne<{
		serie: number;
		proximo_numero: number;
		csc_id: string | null;
		csc_token: string | null;
		cnpj: string | null;
		uf: string | null;
		ambiente: number;
	}>("SELECT * FROM numeracao_nfce WHERE ambiente = $1", [ambienteEfetivo]);
	if (!row) {
		throw new Error("Numeração NFC-e não inicializada");
	}
	return row;
}

export async function atualizarNumeracaoNfce(dados: {
	serie?: number;
	proximo_numero?: number;
	csc_id?: string | null;
	csc_token?: string | null;
	cnpj?: string | null;
	uf?: string | null;
	ambiente?: number;
}): Promise<void> {
	const ambiente =
		dados.ambiente === 1 || dados.ambiente === 2
			? dados.ambiente
			: await ambienteNumeracaoNfceAtivo();
	const atual = await obterNumeracaoNfce(ambiente);
	await execute(
		`UPDATE numeracao_nfce SET
			serie = $1, proximo_numero = $2, csc_id = $3, csc_token = $4,
			cnpj = $5, uf = $6, ambiente = $7, atualizadoem = $8
		 WHERE ambiente = $7`,
		[
			dados.serie ?? atual.serie,
			dados.proximo_numero ?? atual.proximo_numero,
			dados.csc_id !== undefined ? dados.csc_id : atual.csc_id,
			dados.csc_token !== undefined ? dados.csc_token : atual.csc_token,
			dados.cnpj !== undefined ? dados.cnpj : atual.cnpj,
			dados.uf !== undefined ? dados.uf : atual.uf,
			ambiente,
			new Date().toISOString(),
		],
	);
	await setConfig("fiscal_ambiente_ativo", String(ambiente));
}

/**
 * Maior nNF que ainda ocupa a série: qualquer NFC-e local que não esteja
 * cancelada nem inutilizada. Nota só histórica nesses status não prende
 * o contador quando a retaguarda rebaixa a numeração.
 */
export async function obterMaxNumeroNfceOcupado(
	serie?: number,
	ambiente?: number,
): Promise<number | null> {
	const ambienteEfetivo =
		ambiente === 1 || ambiente === 2
			? ambiente
			: await ambienteNumeracaoNfceAtivo();
	const filtroStatus = `AND status NOT IN ('cancelada', 'inutilizada')`;
	const row =
		serie != null && Number.isFinite(serie) && serie >= 1
			? await queryOne<{ max: number | null }>(
					`SELECT MAX(numero)::int AS max
					 FROM nfce_local
					 WHERE serie = $1 AND ambiente = $2
					 ${filtroStatus}`,
					[serie, ambienteEfetivo],
				)
			: await queryOne<{ max: number | null }>(
					`SELECT MAX(numero)::int AS max
					 FROM nfce_local
					 WHERE ambiente = $1
					 ${filtroStatus}`,
					[ambienteEfetivo],
				);
	const max = row?.max;
	if (max == null || !Number.isFinite(max) || max < 1) {
		return null;
	}
	return max;
}

/** Maior nNF já usado no ambiente atual (opcionalmente filtrado pela série). */
export async function obterMaxNumeroNfceLocal(
	serie?: number,
	ambiente?: number,
): Promise<number | null> {
	const ambienteEfetivo =
		ambiente === 1 || ambiente === 2
			? ambiente
			: await ambienteNumeracaoNfceAtivo();
	const row =
		serie != null && Number.isFinite(serie) && serie >= 1
			? await queryOne<{ max: number | null }>(
					`SELECT MAX(numero)::int AS max
					 FROM nfce_local WHERE serie = $1 AND ambiente = $2`,
					[serie, ambienteEfetivo],
				)
			: await queryOne<{ max: number | null }>(
					`SELECT MAX(numero)::int AS max
					 FROM nfce_local WHERE ambiente = $1`,
					[ambienteEfetivo],
				);
	const max = row?.max;
	if (max == null || !Number.isFinite(max) || max < 1) {
		return null;
	}
	return max;
}

export async function numeroNfceLocalJaUsado(
	serie: number,
	numero: number,
	ambiente: number,
	excluirId?: string,
): Promise<boolean> {
	const row = excluirId
		? await queryOne<{ id: string }>(
				`SELECT id FROM nfce_local
				 WHERE serie = $1 AND numero = $2 AND ambiente = $3 AND id <> $4
				 LIMIT 1`,
				[serie, numero, ambiente, excluirId],
			)
		: await queryOne<{ id: string }>(
				`SELECT id FROM nfce_local
				 WHERE serie = $1 AND numero = $2 AND ambiente = $3 LIMIT 1`,
				[serie, numero, ambiente],
			);
	return Boolean(row);
}

/**
 * Reserva o próximo nNF livre na série atual. NFC-e cancelada ou inutilizada
 * não ocupa o número; as demais da mesma série e ambiente são puladas.
 */
export async function reservarNumeroNfce(): Promise<{
	serie: number;
	numero: number;
}> {
	const atual = await obterNumeracaoNfce();
	let numero = Math.max(1, Math.floor(atual.proximo_numero) || 1);
	const serie = atual.serie;
	const limite = numero + 10_000;
	while (numero < limite) {
		const ocupado = await queryOne<{ id: string }>(
			`SELECT id FROM nfce_local
			 WHERE serie = $1 AND numero = $2 AND ambiente = $3
			   AND status NOT IN ('cancelada', 'inutilizada')
			 LIMIT 1`,
			[serie, numero, atual.ambiente],
		);
		if (!ocupado) {
			await atualizarNumeracaoNfce({
				ambiente: atual.ambiente,
				proximo_numero: numero + 1,
			});
			return { serie, numero };
		}
		numero += 1;
	}
	throw new Error(
		"Não foi possível reservar um número NFC-e livre na série atual",
	);
}

export async function listarNfceLocalParaConflitoNumeracao(): Promise<
	Array<{
		id: string;
		idvenda: string;
		serie: number;
		numero: number;
		chave: string | null;
		status: string;
		tpemis: number;
		criadoem: string;
	}>
> {
	const ambiente = await ambienteNumeracaoNfceAtivo();
	return query<{
		id: string;
		idvenda: string;
		serie: number;
		numero: number;
		chave: string | null;
		status: string;
		tpemis: number;
		criadoem: string;
	}>(
		`SELECT id, idvenda, serie, numero, chave, status, tpemis, criadoem
		 FROM nfce_local
		 WHERE ambiente = $1
		   AND status NOT IN ('cancelada', 'inutilizada', 'conflito_numeracao')
		 ORDER BY serie, numero, criadoem`,
		[ambiente],
	);
}

export async function cancelarOutboxTransmitirContingenciaPendente(
	idvenda: string,
): Promise<number> {
	const itens = await query<{ id: string; payload: string }>(
		`SELECT id, payload FROM outbox
		 WHERE status IN ('pendente', 'processando')
		   AND tipo = 'transmitir_nfce_contingencia'`,
	);
	let cancelados = 0;
	const agora = new Date().toISOString();
	for (const item of itens) {
		try {
			const payload = JSON.parse(item.payload) as { idvenda?: string };
			if (String(payload.idvenda ?? "") !== idvenda) continue;
			await execute(
				`UPDATE outbox SET status = 'cancelado', processadoem = $1 WHERE id = $2`,
				[agora, item.id],
			);
			cancelados += 1;
		} catch {
			/* payload inválido */
		}
	}
	return cancelados;
}

export async function avancarNumeracaoNfceAposEmissao(
	serie: number,
	numero: number,
): Promise<void> {
	if (
		!Number.isFinite(serie) ||
		serie < 1 ||
		!Number.isFinite(numero) ||
		numero < 1
	) {
		return;
	}

	const atual = await obterNumeracaoNfce();
	const proximo = numero + 1;
	if (atual.serie !== serie) {
		await atualizarNumeracaoNfce({
			ambiente: atual.ambiente,
			serie,
			proximo_numero: Math.max(proximo, atual.proximo_numero),
		});
		return;
	}

	if (proximo > atual.proximo_numero) {
		await atualizarNumeracaoNfce({
			ambiente: atual.ambiente,
			proximo_numero: proximo,
		});
	}
}

async function persistirXmlNfceEmDisco(params: {
	chave?: string | null;
	serie: number;
	numero: number;
	xml?: string | null;
}): Promise<void> {
	if (!params.xml?.trim()) {
		return;
	}
	try {
		await gravarXmlNfceArquivo({
			chave: params.chave,
			serie: params.serie,
			numero: params.numero,
			xml: params.xml,
		});
	} catch {
		// XML no disco é cópia auxiliar — o banco continua sendo a fonte
	}
}

export async function salvarNfceLocal(dados: {
	id: string;
	idvenda: string;
	serie: number;
	numero: number;
	ambiente?: number;
	chave?: string;
	tpemis: number;
	status: string;
	xml?: string;
	qrcode?: string;
	protocolo?: string;
	motivo_contingencia?: string;
	data_contingencia?: string;
	xml_sha256?: string;
	revisao_manual?: boolean;
	transmitida?: boolean;
}): Promise<void> {
	const ambiente =
		dados.ambiente === 1 || dados.ambiente === 2
			? dados.ambiente
			: (await obterNumeracaoNfce()).ambiente;
	await execute(
		`INSERT INTO nfce_local (
			id, idvenda, serie, numero, ambiente, chave, tpemis, status, xml, qrcode, protocolo,
			motivo_contingencia, data_contingencia, xml_sha256, revisao_manual,
			transmitida, criadoem
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
		[
			dados.id,
			dados.idvenda,
			dados.serie,
			dados.numero,
			ambiente,
			dados.chave ?? null,
			dados.tpemis,
			dados.status,
			dados.xml ?? null,
			dados.qrcode ?? null,
			dados.protocolo ?? null,
			dados.motivo_contingencia ?? null,
			dados.data_contingencia ?? null,
			dados.xml_sha256 ?? null,
			dados.revisao_manual ? 1 : 0,
			dados.transmitida ? 1 : 0,
			new Date().toISOString(),
		],
	);
	await persistirXmlNfceEmDisco({
		chave: dados.chave,
		serie: dados.serie,
		numero: dados.numero,
		xml: dados.xml,
	});
	await atualizarVendaSync(dados.idvenda, {
		idnfce_local: dados.id,
		nfce_status: dados.status,
	});
}

export async function obterNfcePorVenda(idvenda: string): Promise<{
	id: string;
	chave: string | null;
	qrcode: string | null;
	status: string;
	tpemis: number;
	xml: string | null;
	serie: number;
	numero: number;
	protocolo: string | null;
	motivo_contingencia: string | null;
	data_contingencia: string | null;
	xml_sha256: string | null;
	xml_autorizado: string | null;
	revisao_manual: number;
	ultimo_erro: string | null;
} | null> {
	return (
		(await queryOne<{
			id: string;
			chave: string | null;
			qrcode: string | null;
			status: string;
			tpemis: number;
			xml: string | null;
			serie: number;
			numero: number;
			protocolo: string | null;
			motivo_contingencia: string | null;
			data_contingencia: string | null;
			xml_sha256: string | null;
			xml_autorizado: string | null;
			revisao_manual: number;
			ultimo_erro: string | null;
		}>(
			`SELECT id, chave, qrcode, status, tpemis, xml, serie, numero, protocolo,
			        motivo_contingencia, data_contingencia, xml_sha256, xml_autorizado,
			        revisao_manual, ultimo_erro
			 FROM nfce_local WHERE idvenda = $1 ORDER BY criadoem DESC LIMIT 1`,
			[idvenda],
		)) ?? null
	);
}

export async function atualizarNfceLocalCampos(
	id: string,
	dados: {
		xml?: string | null;
		chave?: string | null;
		qrcode?: string | null;
		protocolo?: string | null;
		serie?: number;
		numero?: number;
		status?: string;
		transmitida?: boolean;
		xmlAutorizado?: string | null;
		ultimoErro?: string | null;
		revisaoManual?: boolean;
	},
): Promise<void> {
	const atual = await queryOne<{
		xml: string | null;
		chave: string | null;
		qrcode: string | null;
		protocolo: string | null;
		serie: number;
		numero: number;
		status: string;
		transmitida: number;
		tpemis: number;
	}>(
		`SELECT xml, chave, qrcode, protocolo, serie, numero, status, transmitida, tpemis
		 FROM nfce_local WHERE id = $1`,
		[id],
	);
	if (!atual) return;
	const identidadeImutavel = atual.tpemis === 9 && Boolean(atual.xml?.trim());
	await execute(
		`UPDATE nfce_local SET xml = $1, chave = $2, qrcode = $3, protocolo = $4,
			serie = $5, numero = $6, status = $7, transmitida = $8,
			xml_autorizado = COALESCE($9, xml_autorizado),
			ultimo_erro = $10,
			revisao_manual = COALESCE($11, revisao_manual)
		 WHERE id = $12`,
		[
			identidadeImutavel ? atual.xml : (dados.xml ?? atual.xml),
			identidadeImutavel ? atual.chave : (dados.chave ?? atual.chave),
			identidadeImutavel ? atual.qrcode : (dados.qrcode ?? atual.qrcode),
			dados.protocolo ?? atual.protocolo,
			identidadeImutavel ? atual.serie : (dados.serie ?? atual.serie),
			identidadeImutavel ? atual.numero : (dados.numero ?? atual.numero),
			dados.status ?? atual.status,
			dados.transmitida != null
				? dados.transmitida
					? 1
					: 0
				: atual.transmitida,
			dados.xmlAutorizado ?? null,
			dados.ultimoErro ?? null,
			dados.revisaoManual == null ? null : dados.revisaoManual ? 1 : 0,
			id,
		],
	);
	await persistirXmlNfceEmDisco({
		chave: identidadeImutavel ? atual.chave : (dados.chave ?? atual.chave),
		serie: identidadeImutavel ? atual.serie : (dados.serie ?? atual.serie),
		numero: identidadeImutavel ? atual.numero : (dados.numero ?? atual.numero),
		xml: identidadeImutavel ? atual.xml : (dados.xml ?? atual.xml),
	});
}

export async function marcarNfceTransmitida(id: string): Promise<void> {
	await execute(
		`UPDATE nfce_local SET transmitida = 1, status = 'transmitida' WHERE id = $1`,
		[id],
	);
}

export async function listarNfceComXml(): Promise<
	Array<{
		id: string;
		chave: string | null;
		serie: number;
		numero: number;
		xml: string;
		criadoem: string;
	}>
> {
	return query<{
		id: string;
		chave: string | null;
		serie: number;
		numero: number;
		xml: string;
		criadoem: string;
	}>(
		`SELECT id, chave, serie, numero, xml, criadoem
		 FROM nfce_local
		 WHERE xml IS NOT NULL AND btrim(xml) <> ''
		 ORDER BY criadoem`,
	);
}

async function proximaSenhaChamadaDoDia(): Promise<string> {
	const inicio = new Date();
	inicio.setHours(0, 0, 0, 0);
	const row = await queryOne<{ total: number | string }>(
		`SELECT COUNT(*)::int as total
		 FROM conta_mesa
		 WHERE modalidade IN ('delivery', 'retirada')
		   AND abertoem >= $1
		   AND senha_chamada IS NOT NULL`,
		[inicio.toISOString()],
	);
	return gerarSenhaChamada((Number(row?.total) || 0) + 1);
}

async function taxaEntregaConfig(bairro?: string | null): Promise<number> {
	const padrao = Number(await getConfig("taxa_entrega_padrao", "0"));
	const tabela = parseBairrosEntrega(await getConfig("bairros_entrega", "[]"));
	return resolverTaxaEntrega({
		bairro,
		padrao: Number.isFinite(padrao) ? padrao : 0,
		tabelaBairros: tabela,
	});
}

export async function buscarClientesPdv(
	termo = "",
	limit = 30,
): Promise<ClientePdvLocal[]> {
	const q = termo.trim();
	if (!q) {
		return query<ClientePdvLocal>(
			`SELECT id, nome, telefone, cnpjcpf, endereco, bairro, complemento, referencia, atualizadoem
			 FROM cliente_pdv ORDER BY atualizadoem DESC LIMIT $1`,
			[limit],
		);
	}
	const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
	return query<ClientePdvLocal>(
		`SELECT id, nome, telefone, cnpjcpf, endereco, bairro, complemento, referencia, atualizadoem
		 FROM cliente_pdv
		 WHERE nome ILIKE $1 ESCAPE '\\'
		    OR telefone ILIKE $1 ESCAPE '\\'
		    OR COALESCE(cnpjcpf, '') ILIKE $1 ESCAPE '\\'
		 ORDER BY nome
		 LIMIT $2`,
		[like, limit],
	);
}

export async function salvarClientePdv(params: {
	id?: string;
	nome: string;
	telefone?: string | null;
	cnpjcpf?: string | null;
	endereco?: string | null;
	bairro?: string | null;
	complemento?: string | null;
	referencia?: string | null;
}): Promise<ClientePdvLocal> {
	const nome = params.nome.trim();
	if (!nome) {
		throw new Error("Informe o nome do cliente");
	}
	const id = params.id?.trim() || uuidv4();
	const agora = new Date().toISOString();
	await execute(
		`INSERT INTO cliente_pdv (
			id, nome, telefone, cnpjcpf, endereco, bairro, complemento, referencia, atualizadoem
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		ON CONFLICT (id) DO UPDATE SET
			nome = excluded.nome,
			telefone = excluded.telefone,
			cnpjcpf = excluded.cnpjcpf,
			endereco = excluded.endereco,
			bairro = excluded.bairro,
			complemento = excluded.complemento,
			referencia = excluded.referencia,
			atualizadoem = excluded.atualizadoem`,
		[
			id,
			nome,
			params.telefone?.trim() || null,
			params.cnpjcpf?.trim() || null,
			params.endereco?.trim() || null,
			params.bairro?.trim() || null,
			params.complemento?.trim() || null,
			params.referencia?.trim() || null,
			agora,
		],
	);
	const row = await queryOne<ClientePdvLocal>(
		`SELECT id, nome, telefone, cnpjcpf, endereco, bairro, complemento, referencia, atualizadoem
		 FROM cliente_pdv WHERE id = $1`,
		[id],
	);
	if (!row) {
		throw new Error("Falha ao salvar cliente");
	}
	return row;
}

export async function abrirPedidoEntrega(params: {
	modalidade: "delivery" | "retirada";
	nomecliente?: string | null;
	telefone?: string | null;
	endereco?: string | null;
	bairro?: string | null;
	complemento?: string | null;
	referencia?: string | null;
	valorentrega?: number | null;
	idcliente?: string | null;
	obs?: string | null;
	orderidintegracao?: string | null;
}): Promise<ContaMesaLocal> {
	const sessao = await obterSessao();
	if (!sessao.idempresa) {
		throw new Error("Empresa não selecionada");
	}
	const modalidade = params.modalidade;
	if (modalidade !== "delivery" && modalidade !== "retirada") {
		throw new Error("Modalidade inválida");
	}
	const endereco = params.endereco?.trim() || null;
	const pode = podeFecharDelivery({ modalidade, endereco });
	if (modalidade === "delivery" && !pode.ok) {
		throw new Error(pode.motivo);
	}

	const bairro = params.bairro?.trim() || null;
	const valorentrega =
		params.valorentrega != null && Number.isFinite(Number(params.valorentrega))
			? arredondarMoeda(Math.max(0, Number(params.valorentrega)))
			: modalidade === "delivery"
				? await taxaEntregaConfig(bairro)
				: 0;

	const id = uuidv4();
	const agora = new Date().toISOString();
	const senha = await proximaSenhaChamadaDoDia();
	const orderid = params.orderidintegracao?.trim() || null;

	await execute(
		`INSERT INTO conta_mesa (
			id, numero_mesa, idempresa, status, nomecliente, abertoem, valortotal,
			numeropessoas, valordesconto, valortaxaservico, valorcouvert, taxa_ativa,
			modalidade, telefone, endereco, bairro, complemento, referencia,
			valorentrega, status_entrega, senha_chamada, idcliente, orderidintegracao,
			obs, sync_status
		) VALUES (
			$1, 0, $2, 'aberta', $3, $4, $5, 1, 0, 0, 0, 0,
			$6, $7, $8, $9, $10, $11, $12, 'recebido', $13, $14, $15, $16, 'pendente'
		)`,
		[
			id,
			sessao.idempresa,
			params.nomecliente?.trim() || null,
			agora,
			valorentrega,
			modalidade,
			params.telefone?.trim() || null,
			endereco,
			bairro,
			params.complemento?.trim() || null,
			params.referencia?.trim() || null,
			valorentrega,
			senha,
			params.idcliente?.trim() || null,
			orderid,
			params.obs?.trim() || null,
		],
	);

	const criada = await obterContaMesa(id);
	if (!criada) {
		throw new Error("Falha ao abrir pedido de entrega");
	}
	return criada;
}

export async function listarPedidosEntrega(
	statusFiltro?: string | null,
): Promise<ContaMesaLocal[]> {
	const params: unknown[] = [];
	let where =
		"WHERE modalidade IN ('delivery', 'retirada') AND status = 'aberta'";
	if (statusFiltro?.trim()) {
		params.push(statusFiltro.trim());
		where += ` AND status_entrega = $${params.length}`;
	}
	const rows = await query<ContaGourmetRow>(
		`SELECT * FROM conta_mesa ${where} ORDER BY abertoem DESC`,
		params,
	);
	const result: ContaMesaLocal[] = [];
	for (const row of rows) {
		const itens = await listarItensDaConta(row.id);
		const valorpago = await somarPagoConta(row.id);
		result.push(montarContaLocal(row, itens, valorpago));
	}
	return result;
}

/** Pedidos delivery/retirada ainda em "recebido" (novos, aguardando operador). */
export async function contarPedidosEntregaNovos(): Promise<number> {
	const rows = await query<{ total: string }>(
		`SELECT COUNT(*)::text AS total
		 FROM conta_mesa
		 WHERE modalidade IN ('delivery', 'retirada')
		   AND status = 'aberta'
		   AND COALESCE(NULLIF(TRIM(status_entrega), ''), 'recebido') = 'recebido'`,
	);
	return Number(rows[0]?.total ?? 0);
}

export async function atualizarStatusEntrega(
	idconta: string,
	status?: StatusEntrega | null,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	if (!ehModalidadeEntrega(conta.modalidade)) {
		throw new Error("Conta não é delivery/retirada");
	}
	const atual = (conta.status_entrega || "recebido") as StatusEntrega;
	const proximo =
		status ?? proximoStatusEntrega(atual, conta.modalidade as ModalidadePedido);
	if (!proximo) {
		throw new Error("Não há próximo status de entrega");
	}
	if (status) {
		const ordemDelivery: StatusEntrega[] = [
			"recebido",
			"producao",
			"saiu",
			"entregue",
		];
		const ordemRetirada: StatusEntrega[] = ["recebido", "producao", "entregue"];
		const ordem =
			conta.modalidade === "retirada" ? ordemRetirada : ordemDelivery;
		if (!ordem.includes(status)) {
			throw new Error("Status de entrega inválido");
		}
	}
	await execute(
		`UPDATE conta_mesa SET status_entrega = $1, sync_status = 'pendente' WHERE id = $2`,
		[proximo, idconta],
	);
	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao atualizar status");
	}
	return atualizada;
}

export async function aplicarTaxaEntrega(
	idconta: string,
	valorentrega: number,
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	if (!ehModalidadeEntrega(conta.modalidade)) {
		throw new Error("Conta não é delivery/retirada");
	}
	await execute(
		`UPDATE conta_mesa SET valorentrega = $1, sync_status = 'pendente' WHERE id = $2`,
		[arredondarMoeda(Math.max(0, Number(valorentrega) || 0)), idconta],
	);
	await recalcularContaPersistida(idconta);
	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao aplicar taxa de entrega");
	}
	return atualizada;
}

export async function atualizarDadosEntrega(
	idconta: string,
	dados: {
		nomecliente?: string | null;
		telefone?: string | null;
		endereco?: string | null;
		bairro?: string | null;
		complemento?: string | null;
		referencia?: string | null;
		obs?: string | null;
	},
): Promise<ContaMesaLocal> {
	const conta = await obterContaMesa(idconta);
	if (!conta || conta.status !== "aberta") {
		throw new Error("Conta inválida");
	}
	if (!ehModalidadeEntrega(conta.modalidade)) {
		throw new Error("Conta não é delivery/retirada");
	}
	await execute(
		`UPDATE conta_mesa SET
			nomecliente = COALESCE($1, nomecliente),
			telefone = COALESCE($2, telefone),
			endereco = COALESCE($3, endereco),
			bairro = COALESCE($4, bairro),
			complemento = COALESCE($5, complemento),
			referencia = COALESCE($6, referencia),
			obs = COALESCE($7, obs),
			sync_status = 'pendente'
		 WHERE id = $8`,
		[
			dados.nomecliente !== undefined
				? dados.nomecliente?.trim() || null
				: null,
			dados.telefone !== undefined ? dados.telefone?.trim() || null : null,
			dados.endereco !== undefined ? dados.endereco?.trim() || null : null,
			dados.bairro !== undefined ? dados.bairro?.trim() || null : null,
			dados.complemento !== undefined
				? dados.complemento?.trim() || null
				: null,
			dados.referencia !== undefined ? dados.referencia?.trim() || null : null,
			dados.obs !== undefined ? dados.obs?.trim() || null : null,
			idconta,
		],
	);
	const atualizada = await obterContaMesa(idconta);
	if (!atualizada) {
		throw new Error("Falha ao atualizar dados de entrega");
	}
	return atualizada;
}

export async function rotuloOrigemConta(
	conta: ContaMesaLocal,
): Promise<string> {
	if (ehModalidadeEntrega(conta.modalidade)) {
		return rotuloProducaoEntrega({
			modalidade: conta.modalidade,
			senhaChamada: conta.senha_chamada,
			protocolo: conta.orderidintegracao,
		});
	}
	const modelo =
		(await getConfig("modelo_atendimento", "mesa")) === "comanda"
			? "comanda"
			: "mesa";
	const nome = modelo === "comanda" ? "Comanda" : "Mesa";
	return `${nome} ${conta.numero_mesa}`;
}

async function resolverProdutoIngest(codigoOuId: string): Promise<{
	id: string;
	descricao: string;
	preco: number;
} | null> {
	const chave = codigoOuId.trim();
	if (!chave) return null;
	const porId = await buscarProdutoPorId(chave);
	if (porId) {
		return { id: porId.id, descricao: porId.descricao, preco: porId.preco };
	}
	const porEan = await buscarProdutoPorEan(chave);
	if (porEan) {
		return { id: porEan.id, descricao: porEan.descricao, preco: porEan.preco };
	}
	const codigoNum = Number(chave);
	if (Number.isInteger(codigoNum) && codigoNum > 0) {
		const porCodigo = await buscarProdutoPorCodigo(codigoNum);
		if (porCodigo) {
			return {
				id: porCodigo.id,
				descricao: porCodigo.descricao,
				preco: porCodigo.preco,
			};
		}
	}
	return null;
}

export async function ingestPedidoDelivery(params: {
	protocol: string;
	modalidade?: "delivery" | "retirada";
	nomecliente?: string | null;
	telefone?: string | null;
	endereco?: string | null;
	bairro?: string | null;
	complemento?: string | null;
	referencia?: string | null;
	documento?: string | null;
	valorentrega?: number | null;
	obs?: string | null;
	itens: Array<{
		idproduto?: string | null;
		ean?: string | null;
		codigo?: string | null;
		codigoproduto?: string | null;
		nomeproduto?: string | null;
		quantidade: number;
		precounitario?: number | null;
		observacao?: string | null;
		idprodutomeio?: string | null;
	}>;
}): Promise<{
	action: "created" | "already_exists";
	conta: ContaMesaLocal;
	itensProducao: Array<{
		idproduto: string;
		descricao: string;
		quantidade: number;
		observacao?: string | null;
	}>;
}> {
	const protocol = params.protocol.trim();
	if (!protocol) {
		throw new Error("Protocolo obrigatório");
	}
	const existente = await queryOne<ContaGourmetRow>(
		`SELECT * FROM conta_mesa
		 WHERE orderidintegracao = $1 AND status = 'aberta'
		 LIMIT 1`,
		[protocol],
	);
	if (existente) {
		const conta = await obterContaMesa(existente.id);
		if (!conta) {
			throw new Error("Conta existente inválida");
		}
		return { action: "already_exists", conta, itensProducao: [] };
	}

	if (!params.itens.length) {
		throw new Error("Pedido sem itens");
	}

	const faltantes: string[] = [];
	const resolvidos: Array<{
		idproduto: string;
		quantidade: number;
		observacao?: string | null;
		precounitario?: number;
		idprodutomeio?: string | null;
	}> = [];

	for (const item of params.itens) {
		const chave =
			item.idproduto?.trim() ||
			item.ean?.trim() ||
			item.codigo?.trim() ||
			item.codigoproduto?.trim() ||
			"";
		const produto = await resolverProdutoIngest(chave);
		if (!produto) {
			faltantes.push(chave || item.nomeproduto || "(sem código)");
			continue;
		}
		const qtd = Number(item.quantidade);
		if (!Number.isFinite(qtd) || qtd <= 0) {
			throw new Error(`Quantidade inválida para ${produto.descricao}`);
		}
		resolvidos.push({
			idproduto: produto.id,
			quantidade: qtd,
			observacao: item.observacao?.trim() || null,
			idprodutomeio: item.idprodutomeio?.trim() || null,
			precounitario:
				item.precounitario != null &&
				Number.isFinite(Number(item.precounitario))
					? Number(item.precounitario)
					: undefined,
		});
	}

	if (faltantes.length) {
		throw new Error(
			`Produtos não encontrados no catálogo local: ${faltantes.join(", ")}`,
		);
	}

	const modalidade = params.modalidade === "retirada" ? "retirada" : "delivery";
	const conta = await abrirPedidoEntrega({
		modalidade,
		nomecliente: params.nomecliente,
		telefone: params.telefone,
		endereco: params.endereco,
		bairro: params.bairro,
		complemento: params.complemento,
		referencia: params.referencia,
		valorentrega: params.valorentrega,
		obs: params.obs,
		orderidintegracao: protocol,
	});

	const enviado = await enviarPedidoConta({
		idconta: conta.id,
		clientOrderId: protocol,
		itens: resolvidos.map((r) => ({
			idproduto: r.idproduto,
			quantidade: r.quantidade,
			observacao: r.observacao,
			idprodutomeio: r.idprodutomeio,
		})),
	});

	await execute(
		`UPDATE conta_mesa SET status_entrega = 'producao', sync_status = 'pendente' WHERE id = $1`,
		[conta.id],
	);

	const atualizada = await obterContaMesa(conta.id);
	if (!atualizada) {
		throw new Error("Falha ao ingerir pedido");
	}

	return {
		action: "created",
		conta: atualizada,
		itensProducao: enviado.itensProducao,
	};
}
