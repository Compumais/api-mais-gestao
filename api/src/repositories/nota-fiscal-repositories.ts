import {
	and,
	asc,
	count,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lte,
	ne,
	notInArray,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { DadosImportacaoItem } from "@/model/nota-fiscal-importacao-model.js";
import type {
	NotaFiscalItem,
	NovoNotaFiscalItem,
} from "@/model/nota-fiscal-item-model";
import type { NovaNotaFiscal } from "@/model/nota-fiscal-model";
import {
	cfop,
	entidade,
	nfeserie,
	notafiscal,
	notafiscalitem,
	produtos,
	unidademedida,
	vendapdvgourmet,
} from "@/repositories/schema.js";
import {
	condicaoAmbienteFiscalProducao,
	resolverAmbienteSefaz,
} from "@/util/ambiente-sefaz.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import {
	STATUS_NF_CONFIRMADA,
	STATUS_NF_QUE_NAO_BLOQUEIAM_CHAVE,
	STATUS_RASCUNHO_IMPORTACAO,
} from "@/util/nota-fiscal-constants.js";
import { db } from "./connection";

export const ORDENAR_NOTAS_FISCAIS_CAMPOS = [
	"numeronotafiscal",
	"numero",
	"serie",
	"razaosocial",
	"emissao",
	"entradasaida",
	"valortotalnota",
	"status",
	"chavenfe",
	"numeronfse",
	"tipoambientenfe",
	"datainclusao",
] as const;

export type OrdenarNotasFiscaisCampo =
	(typeof ORDENAR_NOTAS_FISCAIS_CAMPOS)[number];

const COLUNAS_ORDENACAO_NOTAS_FISCAIS = {
	numeronotafiscal: notafiscal.numeronotafiscal,
	numero: notafiscal.numero,
	serie: notafiscal.serie,
	razaosocial: notafiscal.razaosocial,
	emissao: notafiscal.emissao,
	entradasaida: notafiscal.entradasaida,
	valortotalnota: notafiscal.valortotalnota,
	status: notafiscal.status,
	chavenfe: notafiscal.chavenfe,
	numeronfse: notafiscal.numeronfse,
	tipoambientenfe: notafiscal.tipoambientenfe,
	datainclusao: notafiscal.datainclusao,
} as const;

function adicionarFiltroTextoNota(
	where: SQL[],
	coluna: Parameters<typeof ilike>[0],
	valor: string | undefined,
) {
	if (valor?.trim()) {
		where.push(ilike(coluna, `%${valor.trim()}%`));
	}
}

const COLUNAS_ITEM_NF = [
	"id",
	"idnotafiscal",
	"idproduto",
	"idlocalestoque",
	"descricao",
	"quantidade",
	"precounitario",
	"total",
	"desconto",
	"idcfop",
	"cfop",
	"idncm",
	"ncm",
	"idunidademedida",
	"unidade",
	"situacaotributaria",
	"cstpis",
	"cstcofins",
	"percentualicms",
	"baseicms",
	"icms",
	"aliquotapis",
	"aliquotacofins",
	"basepis",
	"pis",
	"basecofins",
	"cofins",
	"pisretido",
	"cofinsretido",
	"baseicmsst",
	"valoricmsst",
	"aliquotaicmsst",
	"valorfcpst",
	"cstibs",
	"classtributariaibs",
	"baseibscbs",
	"aliquotibsuf",
	"valoribsuf",
	"aliquotibsmun",
	"valoribsmun",
	"valoribs",
	"aliquotacbs",
	"valorcbs",
	"cest",
	"ipi",
	"inss",
	"frete",
	"seguro",
	"outrasdespesas",
	"origem",
	"custoaquisicao",
	"referenciafornecedor",
	"informacaoadicional",
	"contador",
	"tipo",
	"currenttimemillis",
	"dadosimportacao",
] as const;

function montarItemParaInsert(
	item: NovoNotaFiscalItem,
): Record<string, unknown> {
	const dados: Record<string, unknown> = {};

	for (const coluna of COLUNAS_ITEM_NF) {
		if (item[coluna] !== undefined) {
			dados[coluna] = item[coluna];
		}
	}

	return dados;
}

export async function criarNotaFiscalComItens(
	notaFiscal: NovaNotaFiscal,
	itens: NovoNotaFiscalItem[],
) {
	return db.transaction(async (tx) => {
		const [notaCriada] = await tx
			.insert(notafiscal)
			.values(notaFiscal)
			.returning();

		if (!notaCriada) {
			return { notaFiscal: null, itens: [] };
		}

		const itensCriados: NotaFiscalItem[] = [];

		for (const item of itens) {
			const [itemCriado] = await tx
				.insert(notafiscalitem)
				.values(montarItemParaInsert(item) as NovoNotaFiscalItem)
				.returning();

			if (itemCriado) {
				itensCriados.push(itemCriado);
			}
		}

		return { notaFiscal: notaCriada, itens: itensCriados };
	});
}

export async function registrarNotaFiscalContingenciaPdv(
	notaFiscal: NovaNotaFiscal,
	idvenda: string | undefined,
	numeroUsado: number,
) {
	return db.transaction(async (tx) => {
		const [notaCriada] = await tx
			.insert(notafiscal)
			.values(notaFiscal)
			.returning();
		if (!notaCriada) {
			return null;
		}

		const [serie] = await tx
			.select()
			.from(nfeserie)
			.where(
				and(
					eq(nfeserie.idempresa, notaFiscal.idempresa),
					eq(nfeserie.modelo, "65"),
					eq(nfeserie.serie, String(notaFiscal.serie)),
					eq(
						nfeserie.ambiente,
						resolverAmbienteSefaz(notaFiscal.tipoambientenfe),
					),
				),
			)
			.for("update");
		if (serie && numeroUsado >= serie.numeroproximo) {
			await tx
				.update(nfeserie)
				.set({
					numeroproximo: numeroUsado + 1,
					atualizadoem: new Date().toISOString(),
				})
				.where(eq(nfeserie.id, serie.id));
		}

		if (idvenda) {
			await tx
				.update(vendapdvgourmet)
				.set({ idnotafiscalnfce: notaCriada.id })
				.where(
					and(
						eq(vendapdvgourmet.id, idvenda),
						eq(vendapdvgourmet.idempresa, notaFiscal.idempresa),
						isNull(vendapdvgourmet.idnotafiscalnfce),
					),
				);
		}

		return notaCriada;
	});
}

export async function buscarNotaFiscalPorId(id: string) {
	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(eq(notafiscal.id, id))
		.limit(1);

	return registro;
}

/**
 * Recupera NFC-e criada durante a emissão que ficou sem vínculo na venda.
 * O id da venda é persistido no snapshot dadosimportacao antes do vínculo.
 */
export async function buscarNotaFiscalNfcePorVendaPdv(
	idempresa: string,
	idvenda: string,
) {
	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.idempresa, idempresa),
				eq(notafiscal.modelo, "65"),
				sql`${notafiscal.dadosimportacao}->>'idvenda' = ${idvenda}`,
			),
		)
		.orderBy(desc(notafiscal.datainclusao))
		.limit(1);

	return registro;
}

export async function listarItensPorNotaFiscal(idnotafiscal: string) {
	return db
		.select()
		.from(notafiscalitem)
		.where(eq(notafiscalitem.idnotafiscal, idnotafiscal))
		.orderBy(notafiscalitem.contador);
}

export async function listarNotasFiscaisPorNumeros(
	idempresa: string,
	numeros: string[],
) {
	if (numeros.length === 0) return [];

	return db
		.select()
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.idempresa, idempresa),
				or(
					inArray(notafiscal.numero, numeros),
					inArray(notafiscal.numeronotafiscal, numeros),
				),
			),
		);
}

export type ListarNotasFiscaisPorEmpresaParametros = {
	idempresa: string;
	q?: string | undefined;
	numero?: string | undefined;
	identidade?: string | undefined;
	status?: number | undefined;
	tipoorigem?: number | undefined;
	modelo?: string | undefined;
	idcfop?: string | undefined;
	dataInicio?: string | undefined;
	dataFim?: string | undefined;
	/** Dia único YYYY-MM-DD em `entradasaida` */
	entradasaida?: string | undefined;
	razaosocial?: string | undefined;
	chavenfe?: string | undefined;
	serie?: string | undefined;
	numeronfse?: string | undefined;
	/** 1 produção / 2 homologação — filtra `tipoambientenfe` */
	tipoambientenfe?: number | undefined;
	excluirRascunhos?: boolean | undefined;
	somenteRascunhos?: boolean | undefined;
	ordenarPor?: OrdenarNotasFiscaisCampo | undefined;
	ordem?: "asc" | "desc" | undefined;
	page?: number;
	limit?: number;
};

export async function listarNotasFiscaisPorEmpresa({
	idempresa,
	q,
	numero,
	identidade,
	status,
	tipoorigem,
	modelo,
	idcfop,
	dataInicio,
	dataFim,
	entradasaida,
	razaosocial,
	chavenfe,
	serie,
	numeronfse,
	tipoambientenfe,
	excluirRascunhos = false,
	somenteRascunhos = false,
	ordenarPor,
	ordem = "desc",
	page = 1,
	limit = 10,
}: ListarNotasFiscaisPorEmpresaParametros) {
	const where: SQL[] = [eq(notafiscal.idempresa, idempresa)];

	if (somenteRascunhos) {
		where.push(eq(notafiscal.status, STATUS_RASCUNHO_IMPORTACAO));
	} else if (excluirRascunhos) {
		where.push(ne(notafiscal.status, STATUS_RASCUNHO_IMPORTACAO));
	}

	if (q?.trim()) {
		const texto = q.trim();
		const termo = `%${texto}%`;
		const textoNormalizado = texto.replace(",", ".");
		const termoNormalizado = `%${textoNormalizado}%`;
		const digitos = texto.replace(/\D/g, "");
		const condicoesBusca: SQL[] = [
			ilike(notafiscal.numero, termo),
			ilike(notafiscal.numeronotafiscal, termo),
			ilike(notafiscal.numeronfse, termo),
			ilike(notafiscal.serie, termo),
			ilike(
				sql`coalesce(${notafiscal.serie}, '') || '-' || coalesce(${notafiscal.numeronotafiscal}, ${notafiscal.numero}, '')`,
				termo,
			),
			ilike(notafiscal.razaosocial, termo),
			ilike(notafiscal.cnpjcpf, termo),
			ilike(notafiscal.cnpjemissor, termo),
			ilike(notafiscal.chavenfe, termo),
			ilike(notafiscal.protocolonfe, termo),
			ilike(notafiscal.codigoautenticidadenfse, termo),
			ilike(notafiscal.observacao, termo),
			ilike(notafiscal.mensagemtransmissaonfe, termo),
			ilike(sql`${notafiscal.valortotalnota}::text`, termoNormalizado),
			ilike(
				sql`replace(coalesce(${notafiscal.valortotalnota}::text, ''), '.', ',')`,
				termo,
			),
			ilike(sql`${notafiscal.emissao}::text`, termo),
			ilike(sql`to_char(${notafiscal.emissao}, 'DD/MM/YYYY')`, termo),
			ilike(sql`${notafiscal.entradasaida}::text`, termo),
			ilike(sql`to_char(${notafiscal.entradasaida}, 'DD/MM/YYYY')`, termo),
			ilike(sql`${notafiscal.datahoraemissao}::text`, termo),
			ilike(
				sql`to_char(${notafiscal.datahoraemissao}, 'DD/MM/YYYY HH24:MI')`,
				termo,
			),
			ilike(
				sql`case ${notafiscal.tipoambientenfe}
					when 1 then 'Produção Producao'
					when 2 then 'Homologação Homologacao'
					else ''
				end`,
				termo,
			),
			ilike(
				sql`case ${notafiscal.status}
					when 1 then 'Confirmada'
					when 2 then 'Cancelada'
					when 90 then 'Pendente'
					when 91 then 'Transmitindo'
					when 92 then 'Aguardando consulta'
					when 93 then 'Conflito'
					when 94 then 'Recuperando'
					when 99 then 'Rascunho'
					when 100 then 'Autorizada'
					when 101 then 'Cancelada'
					when 102 then 'Inutilizada'
					when 110 then 'Rejeitada'
					when 135 then 'Cancelada (fora do prazo)'
					when 301 then 'Denegada'
					else coalesce(${notafiscal.status}::text, 'Registrada Pendente')
				end`,
				termo,
			),
		];

		if (digitos) {
			const termoDigitos = `%${digitos}%`;
			condicoesBusca.push(
				ilike(
					sql`regexp_replace(coalesce(${notafiscal.cnpjcpf}, ''), '[^0-9]', '', 'g')`,
					termoDigitos,
				),
				ilike(
					sql`regexp_replace(coalesce(${notafiscal.cnpjemissor}, ''), '[^0-9]', '', 'g')`,
					termoDigitos,
				),
				ilike(
					sql`regexp_replace(coalesce(${notafiscal.chavenfe}, ''), '[^0-9]', '', 'g')`,
					termoDigitos,
				),
			);
		}

		const buscaOr = or(...condicoesBusca);
		if (buscaOr) {
			where.push(buscaOr);
		}
	}

	if (numero?.trim()) {
		const termo = `%${numero.trim()}%`;
		where.push(
			or(
				ilike(notafiscal.numero, termo),
				ilike(notafiscal.numeronotafiscal, termo),
			)!,
		);
	}

	if (identidade) {
		where.push(eq(notafiscal.identidade, identidade));
	}

	if (status !== undefined) {
		where.push(eq(notafiscal.status, status));
	}

	if (tipoorigem !== undefined) {
		where.push(eq(notafiscal.tipoorigem, tipoorigem));
	}

	if (modelo) {
		where.push(eq(notafiscal.modelo, modelo));
	}

	if (idcfop) {
		where.push(eq(notafiscal.idcfop, idcfop));
	}

	if (dataInicio) {
		where.push(gte(notafiscal.emissao, dataInicio));
	}

	if (dataFim) {
		where.push(lte(notafiscal.emissao, dataFim));
	}

	if (entradasaida?.trim()) {
		const dia = entradasaida.trim();
		where.push(
			and(
				gte(notafiscal.entradasaida, dia),
				lte(notafiscal.entradasaida, dia),
			)!,
		);
	}

	adicionarFiltroTextoNota(where, notafiscal.razaosocial, razaosocial);
	adicionarFiltroTextoNota(where, notafiscal.chavenfe, chavenfe);
	adicionarFiltroTextoNota(where, notafiscal.serie, serie);
	adicionarFiltroTextoNota(where, notafiscal.numeronfse, numeronfse);

	if (tipoambientenfe === 2) {
		where.push(eq(notafiscal.tipoambientenfe, 2));
	} else if (tipoambientenfe === 1) {
		// Legado sem ambiente gravado trata-se como produção
		where.push(
			or(
				eq(notafiscal.tipoambientenfe, 1),
				isNull(notafiscal.tipoambientenfe),
			)!,
		);
	}

	const offset = (page - 1) * limit;
	const orderBy =
		ordenarPor && COLUNAS_ORDENACAO_NOTAS_FISCAIS[ordenarPor]
			? ordem === "asc"
				? asc(COLUNAS_ORDENACAO_NOTAS_FISCAIS[ordenarPor])
				: desc(COLUNAS_ORDENACAO_NOTAS_FISCAIS[ordenarPor])
			: desc(notafiscal.datainclusao);

	const filtro = and(...where);

	const [totalCount, notas] = await Promise.all([
		db.select({ value: count() }).from(notafiscal).where(filtro),
		db
			.select()
			.from(notafiscal)
			.where(filtro)
			.orderBy(orderBy)
			.limit(limit)
			.offset(offset),
	]);

	return {
		notas,
		total: totalCount[0]?.value ?? 0,
	};
}

export const ORDENAR_NFCE_CAMPOS = [
	"datahoraemissao",
	"datahoraautorizacao",
	"emissao",
	"numeronotafiscal",
	"idvenda",
	"valortotalnota",
	"status",
	"tipoambientenfe",
	"chavenfe",
	"datainclusao",
] as const;

export type OrdenarNfceCampo = (typeof ORDENAR_NFCE_CAMPOS)[number];

const IDVENDA_NFCE_SQL = sql<string | null>`coalesce(
	${vendapdvgourmet.id},
	${notafiscal.dadosimportacao}->>'idvenda'
)`;

const COLUNAS_ORDENACAO_NFCE = {
	datahoraemissao: notafiscal.datahoraemissao,
	datahoraautorizacao: notafiscal.datahoraautorizacao,
	emissao: notafiscal.emissao,
	numeronotafiscal: notafiscal.numeronotafiscal,
	idvenda: IDVENDA_NFCE_SQL,
	valortotalnota: notafiscal.valortotalnota,
	status: notafiscal.status,
	tipoambientenfe: notafiscal.tipoambientenfe,
	chavenfe: notafiscal.chavenfe,
	datainclusao: notafiscal.datainclusao,
} as const;

export type ListarNfcePorEmpresaParametros = {
	idempresa: string;
	status?: number | undefined;
	numero?: string | undefined;
	chavenfe?: string | undefined;
	idvenda?: string | undefined;
	dataInicio?: string | undefined;
	dataFim?: string | undefined;
	/** 1 produção / 2 homologação — filtra `tipoambientenfe` */
	tipoambientenfe?: number | undefined;
	ordenarPor?: OrdenarNfceCampo | undefined;
	ordem?: "asc" | "desc" | undefined;
	page?: number;
	limit?: number;
};

export type NfceListagem = {
	idnotafiscal: string;
	idvenda: string | null;
	numeronotafiscal: string | null;
	serie: string | null;
	chavenfe: string | null;
	protocolonfe: string | null;
	status: number | null;
	valortotalnota: string | null;
	emissao: string | null;
	datahoraemissao: string | null;
	datahoraautorizacao: string | null;
	datainclusao: string | null;
	tipoambientenfe: number | null;
	mensagemtransmissaonfe: string | null;
	codigostatusprotocolonfe: number | null;
};

export type NfceListagemBruta = NfceListagem & {
	valortotalvenda: string | null;
	datacriacaovenda: string | null;
};

export type ListarNfcePendentesParametros = ListarNfcePorEmpresaParametros;

export type NfcePendenteListagem = NfceListagem;

export async function listarNfcePorEmpresa({
	idempresa,
	status,
	numero,
	chavenfe,
	idvenda,
	dataInicio,
	dataFim,
	tipoambientenfe,
	ordenarPor,
	ordem = "desc",
	page = 1,
	limit = 20,
}: ListarNfcePorEmpresaParametros) {
	const where: SQL[] = [
		eq(notafiscal.idempresa, idempresa),
		eq(notafiscal.modelo, "65"),
		ne(notafiscal.status, STATUS_RASCUNHO_IMPORTACAO),
		// Pendência de pré-validação é editável mesmo sem numeração fiscal.
		// Inutilizadas (102) sempre listam — numeração pode estar só no protocolo.
		sql`(
			${notafiscal.status} = ${NFE_STATUS.INUTILIZADA}
			or ${notafiscal.dadosimportacao}->>'preValidacao' = 'true'
			or not (
				(
					coalesce(${notafiscal.numeronotafiscal}, '') = ''
					or ${notafiscal.numeronotafiscal} ~ '^0+$'
				)
				and length(regexp_replace(coalesce(${notafiscal.chavenfe}, ''), '[^0-9]', '', 'g')) <> 44
			)
		)`,
	];

	if (status !== undefined) {
		where.push(eq(notafiscal.status, status));
	}

	if (numero?.trim()) {
		const termo = `%${numero.trim()}%`;
		where.push(
			or(
				ilike(notafiscal.numero, termo),
				ilike(notafiscal.numeronotafiscal, termo),
			)!,
		);
	}

	adicionarFiltroTextoNota(where, notafiscal.chavenfe, chavenfe);

	if (idvenda?.trim()) {
		const termo = `%${idvenda.trim()}%`;
		where.push(sql`${IDVENDA_NFCE_SQL} ilike ${termo}`);
	}

	if (dataInicio) {
		where.push(gte(notafiscal.emissao, dataInicio));
	}

	if (dataFim) {
		where.push(lte(notafiscal.emissao, dataFim));
	}

	if (tipoambientenfe === 2) {
		where.push(
			or(
				eq(notafiscal.tipoambientenfe, 2),
				eq(notafiscal.status, NFE_STATUS.INUTILIZADA),
			)!,
		);
	} else if (tipoambientenfe === 1) {
		where.push(
			or(
				eq(notafiscal.tipoambientenfe, 1),
				isNull(notafiscal.tipoambientenfe),
				eq(notafiscal.status, NFE_STATUS.INUTILIZADA),
			)!,
		);
	}

	const offset = (page - 1) * limit;
	const orderBy =
		ordenarPor && COLUNAS_ORDENACAO_NFCE[ordenarPor]
			? ordem === "asc"
				? asc(COLUNAS_ORDENACAO_NFCE[ordenarPor])
				: desc(COLUNAS_ORDENACAO_NFCE[ordenarPor])
			: desc(notafiscal.datainclusao);

	const joinVenda = or(
		eq(vendapdvgourmet.idnotafiscalnfce, notafiscal.id),
		eq(vendapdvgourmet.id, sql`${notafiscal.dadosimportacao}->>'idvenda'`),
	);

	const filtro = and(...where);

	const [totalCount, registros] = await Promise.all([
		db
			.select({ value: sql<number>`count(distinct ${notafiscal.id})` })
			.from(notafiscal)
			.leftJoin(vendapdvgourmet, joinVenda)
			.where(filtro),
		db
			.select({
				idnotafiscal: notafiscal.id,
				idvenda: IDVENDA_NFCE_SQL,
				numeronotafiscal: notafiscal.numeronotafiscal,
				serie: notafiscal.serie,
				chavenfe: notafiscal.chavenfe,
				protocolonfe: notafiscal.protocolonfe,
				status: notafiscal.status,
				valortotalnota: notafiscal.valortotalnota,
				valortotalvenda: vendapdvgourmet.valortotal,
				datacriacaovenda: vendapdvgourmet.datacriacao,
				emissao: notafiscal.emissao,
				datahoraemissao: notafiscal.datahoraemissao,
				datahoraautorizacao: notafiscal.datahoraautorizacao,
				datainclusao: notafiscal.datainclusao,
				tipoambientenfe: notafiscal.tipoambientenfe,
				mensagemtransmissaonfe: notafiscal.mensagemtransmissaonfe,
				codigostatusprotocolonfe: notafiscal.codigostatusprotocolonfe,
			})
			.from(notafiscal)
			.leftJoin(vendapdvgourmet, joinVenda)
			.where(filtro)
			.orderBy(orderBy)
			.limit(limit)
			.offset(offset),
	]);

	return {
		notas: registros as NfceListagemBruta[],
		total: Number(totalCount[0]?.value ?? 0),
	};
}

export async function atualizarNotaFiscal(
	id: string,
	dados: Partial<NovaNotaFiscal>,
) {
	const [registro] = await db
		.update(notafiscal)
		.set({
			...dados,
			dataalteracao: dados.dataalteracao ?? new Date().toISOString(),
		})
		.where(eq(notafiscal.id, id))
		.returning();

	return registro;
}

export async function substituirItensNotaFiscal(
	idnotafiscal: string,
	itens: NovoNotaFiscalItem[],
) {
	return db.transaction(async (tx) => {
		await tx
			.delete(notafiscalitem)
			.where(eq(notafiscalitem.idnotafiscal, idnotafiscal));

		const itensCriados: NotaFiscalItem[] = [];

		for (const item of itens) {
			const [itemCriado] = await tx
				.insert(notafiscalitem)
				.values(montarItemParaInsert(item) as NovoNotaFiscalItem)
				.returning();

			if (itemCriado) {
				itensCriados.push(itemCriado);
			}
		}

		return itensCriados;
	});
}

export async function excluirNotaFiscal(id: string) {
	const [registro] = await db
		.delete(notafiscal)
		.where(eq(notafiscal.id, id))
		.returning();

	return registro;
}

export async function buscarNotaFiscalRascunhoPorId(
	id: string,
	idempresa: string,
) {
	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.id, id),
				eq(notafiscal.idempresa, idempresa),
				eq(notafiscal.status, STATUS_RASCUNHO_IMPORTACAO),
			),
		)
		.limit(1);

	return registro;
}

/**
 * Busca NFC-e (modelo 65) ativa pela série/número na empresa.
 * Ignora status que não bloqueiam chave (rascunho/cancelada compra).
 */
export async function buscarNotaFiscalNfcePorSerieNumero(
	idempresa: string,
	serie: string | number,
	numero: string | number,
	tipoambientenfe?: number | null,
) {
	const serieNorm = String(serie).replace(/\D/g, "");
	const numeroNorm = String(numero).replace(/\D/g, "");
	if (!serieNorm || !numeroNorm) {
		return undefined;
	}

	const where = [
		eq(notafiscal.idempresa, idempresa),
		eq(notafiscal.modelo, "65"),
		eq(notafiscal.serie, serieNorm),
		eq(notafiscal.numeronotafiscal, numeroNorm),
		or(
			isNull(notafiscal.status),
			notInArray(notafiscal.status, [...STATUS_NF_QUE_NAO_BLOQUEIAM_CHAVE]),
		),
	];

	if (tipoambientenfe === 1 || tipoambientenfe === 2) {
		where.push(eq(notafiscal.tipoambientenfe, tipoambientenfe));
	}

	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(and(...where))
		.orderBy(desc(notafiscal.datainclusao))
		.limit(1);

	return registro;
}

export async function listarNfceAguardandoConciliacao(limite = 20) {
	return db
		.select()
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.modelo, "65"),
				or(
					inArray(notafiscal.status, [
						NFE_STATUS.TRANSMITINDO,
						NFE_STATUS.PENDENTE_CONSULTA,
						NFE_STATUS.RECUPERANDO,
						NFE_STATUS.CONFLITO,
					]),
					and(
						eq(notafiscal.status, NFE_STATUS.REJEITADA),
						inArray(notafiscal.codigostatusprotocolonfe, [204, 539]),
					),
				),
			),
		)
		.orderBy(desc(notafiscal.datainclusao))
		.limit(limite);
}

/**
 * Busca nota pela chave NF-e que ainda bloqueia reentrada
 * (ignora rascunho de importação e compra cancelada).
 */
export async function buscarNotaFiscalPorChaveNfe(
	idempresa: string,
	chavenfe: string,
	excluirId?: string | undefined,
) {
	const where = [
		eq(notafiscal.idempresa, idempresa),
		eq(notafiscal.chavenfe, chavenfe),
		or(
			isNull(notafiscal.status),
			notInArray(notafiscal.status, [...STATUS_NF_QUE_NAO_BLOQUEIAM_CHAVE]),
		),
	];

	if (excluirId) {
		where.push(ne(notafiscal.id, excluirId));
	}

	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(and(...where))
		.limit(1);

	return registro;
}

/**
 * Nota de compra da empresa com a mesma chave, ou com o mesmo
 * número + série + emitente. Inclui rascunho; ignora compra cancelada.
 */
export async function buscarNotaFiscalEntradaDuplicada({
	idempresa,
	chavenfe,
	numero,
	serie,
	cnpjemissor,
	excluirId,
	apenasConfirmadas,
}: {
	idempresa: string;
	chavenfe?: string | null | undefined;
	numero?: string | null | undefined;
	serie?: string | null | undefined;
	cnpjemissor?: string | null | undefined;
	excluirId?: string | undefined;
	apenasConfirmadas?: boolean | undefined;
}) {
	const chave = chavenfe?.replace(/\D/g, "") ?? "";
	const numeroNormalizado = (numero ?? "").trim();
	const serieNormalizada = (serie ?? "").trim();
	const cnpjNormalizado = (cnpjemissor ?? "").replace(/\D/g, "");

	const alternativas: SQL[] = [];

	if (chave.length === 44) {
		alternativas.push(eq(notafiscal.chavenfe, chave));
	}

	if (numeroNormalizado && cnpjNormalizado) {
		const numeroSemZeros = numeroNormalizado.replace(/^0+/, "") || "0";
		alternativas.push(
			and(
				sql`regexp_replace(coalesce(${notafiscal.cnpjemissor}, ''), '[^0-9]', '', 'g') = ${cnpjNormalizado}`,
				sql`regexp_replace(trim(coalesce(${notafiscal.serie}, '')), '^0+', '') = ${serieNormalizada.replace(/^0+/, "") || "0"}`,
				or(
					sql`trim(coalesce(${notafiscal.numeronotafiscal}, ${notafiscal.numero}, '')) = ${numeroNormalizado}`,
					sql`regexp_replace(trim(coalesce(${notafiscal.numeronotafiscal}, ${notafiscal.numero}, '')), '^0+', '') = ${numeroSemZeros}`,
				),
			) as SQL,
		);
	}

	if (alternativas.length === 0) {
		return undefined;
	}

	const condicaoDuplicidade = or(...alternativas);
	if (!condicaoDuplicidade) {
		return undefined;
	}

	const filtros = [
		eq(notafiscal.idempresa, idempresa),
		or(eq(notafiscal.tipoorigem, 0), isNull(notafiscal.tipoorigem)),
		or(isNull(notafiscal.status), ne(notafiscal.status, 2)),
		condicaoDuplicidade,
	];

	if (excluirId) {
		filtros.push(ne(notafiscal.id, excluirId));
	}

	if (apenasConfirmadas) {
		filtros.push(
			or(
				isNull(notafiscal.status),
				notInArray(notafiscal.status, [...STATUS_NF_QUE_NAO_BLOQUEIAM_CHAVE]),
			),
		);
	}

	const [registro] = await db
		.select()
		.from(notafiscal)
		.where(and(...filtros))
		.limit(1);

	return registro;
}

export async function buscarNotasFiscaisPorChavesNfe(
	idempresa: string,
	chaves: string[],
): Promise<Map<string, { id: string; status: number }>> {
	if (chaves.length === 0) {
		return new Map();
	}

	const registros = await db
		.select({
			id: notafiscal.id,
			chavenfe: notafiscal.chavenfe,
			status: notafiscal.status,
		})
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.idempresa, idempresa),
				inArray(notafiscal.chavenfe, chaves),
				or(
					isNull(notafiscal.status),
					notInArray(notafiscal.status, [...STATUS_NF_QUE_NAO_BLOQUEIAM_CHAVE]),
				),
			),
		);

	const mapa = new Map<string, { id: string; status: number }>();
	for (const registro of registros) {
		if (registro.chavenfe && registro.status !== null) {
			mapa.set(registro.chavenfe, {
				id: registro.id,
				status: registro.status,
			});
		}
	}

	return mapa;
}

export async function buscarItemNotaFiscalPorId(
	id: string,
	idnotafiscal: string,
) {
	const [registro] = await db
		.select()
		.from(notafiscalitem)
		.where(
			and(
				eq(notafiscalitem.id, id),
				eq(notafiscalitem.idnotafiscal, idnotafiscal),
			),
		)
		.limit(1);

	return registro;
}

export async function atualizarItemNotaFiscal(
	id: string,
	dados: Partial<NovoNotaFiscalItem> & {
		dadosimportacao?: DadosImportacaoItem | null | undefined;
	},
) {
	const [registro] = await db
		.update(notafiscalitem)
		.set(dados)
		.where(eq(notafiscalitem.id, id))
		.returning();

	return registro;
}

export async function finalizarRascunhoNotaFiscal(
	id: string,
	dadosNota: Partial<NovaNotaFiscal>,
	itens: Array<Partial<NovoNotaFiscalItem> & { id: string }>,
) {
	return db.transaction(async (tx) => {
		const [notaAtualizada] = await tx
			.update(notafiscal)
			.set(dadosNota)
			.where(eq(notafiscal.id, id))
			.returning();

		if (!notaAtualizada) {
			return { notaFiscal: null, itens: [] as NotaFiscalItem[] };
		}

		const itensAtualizados: NotaFiscalItem[] = [];

		for (const item of itens) {
			const { id: idItem, ...dadosItem } = item;
			const [itemAtualizado] = await tx
				.update(notafiscalitem)
				.set(dadosItem)
				.where(eq(notafiscalitem.id, idItem))
				.returning();

			if (itemAtualizado) {
				itensAtualizados.push(itemAtualizado);
			}
		}

		return { notaFiscal: notaAtualizada, itens: itensAtualizados };
	});
}

export async function contarNotasFiscaisPorSerie(idserie: string) {
	const [resultado] = await db
		.select({ value: count() })
		.from(notafiscal)
		.where(eq(notafiscal.idserie, idserie));

	return resultado?.value ?? 0;
}

export async function buscarUltimoNumeroPorSeries(
	ids: string[],
): Promise<Map<string, number>> {
	const mapa = new Map<string, number>();
	if (!ids.length) {
		return mapa;
	}

	const rows = await db
		.select({
			idserie: notafiscal.idserie,
			ultimo: sql<number | null>`MAX(
				CASE
					WHEN ${notafiscal.numeronotafiscal} ~ '^[0-9]+$'
					THEN (${notafiscal.numeronotafiscal})::int
					ELSE NULL
				END
			)`,
		})
		.from(notafiscal)
		.where(and(inArray(notafiscal.idserie, ids), isNotNull(notafiscal.idserie)))
		.groupBy(notafiscal.idserie);

	for (const row of rows) {
		if (!row.idserie) continue;
		const ultimo = Number(row.ultimo);
		if (Number.isFinite(ultimo) && ultimo > 0) {
			mapa.set(row.idserie, ultimo);
		}
	}

	return mapa;
}

export type ListarNotasParaExportacaoXmlContabilidadeParametros = {
	idempresa: string;
	dataInicio: string;
	dataFim: string;
};

export type NotaFiscalExportacaoXml = {
	id: string;
	modelo: string | null;
	chavenfe: string | null;
	emissao: string | null;
	status: number | null;
};

const STATUS_NFE_AUTORIZADA = 100;

const STATUS_XML_EXPORTACAO_CONTABILIDADE = [
	NFE_STATUS.AUTORIZADA,
	NFE_STATUS.CANCELADA,
	NFE_STATUS.CANCELADA_FORA_PRAZO,
] as const;

export async function listarNotasParaExportacaoXmlContabilidade({
	idempresa,
	dataInicio,
	dataFim,
}: ListarNotasParaExportacaoXmlContabilidadeParametros): Promise<
	NotaFiscalExportacaoXml[]
> {
	return db
		.select({
			id: notafiscal.id,
			modelo: notafiscal.modelo,
			chavenfe: notafiscal.chavenfe,
			emissao: notafiscal.emissao,
			status: notafiscal.status,
		})
		.from(notafiscal)
		.where(
			and(
				eq(notafiscal.idempresa, idempresa),
				condicaoAmbienteFiscalProducao(notafiscal.tipoambientenfe),
				inArray(notafiscal.status, [...STATUS_XML_EXPORTACAO_CONTABILIDADE]),
				gte(notafiscal.emissao, dataInicio),
				lte(notafiscal.emissao, dataFim),
				isNotNull(notafiscal.chavenfe),
				or(
					and(eq(notafiscal.modelo, "55"), eq(notafiscal.tipoorigem, 1)),
					eq(notafiscal.modelo, "65"),
				),
			),
		)
		.orderBy(desc(notafiscal.emissao));
}

export type RelatorioFiscalNotaItem = {
	id: string;
	emissao: string | null;
	numero: string | null;
	numeronotafiscal: string | null;
	chavenfe: string | null;
	modelo: string | null;
	tipoorigem: number | null;
	valortotalnota: string | null;
	baseicms: string | null;
	icms: string | null;
	pis: string | null;
	cofins: string | null;
	status: number | null;
	parceiroNome: string | null;
	cfopCodigo: string | null;
	cfopDescricao: string | null;
};

export type RelatorioFiscalProdutoItem = {
	id: string;
	idnotafiscal: string;
	codigo: string | null;
	descricao: string | null;
	quantidade: string | null;
	unidade: string | null;
	precounitario: string | null;
	total: string | null;
	cfop: string | null;
	baseicms: string | null;
	icms: string | null;
};

export type RelatorioFiscalNotaComProdutos = RelatorioFiscalNotaItem & {
	produtos: RelatorioFiscalProdutoItem[];
};

export type ListarNotasRelatorioFiscalParametros = {
	idempresa: string;
	dataInicio: string;
	dataFim: string;
};

const COLUNAS_RELATORIO_FISCAL = {
	id: notafiscal.id,
	emissao: notafiscal.emissao,
	numero: notafiscal.numero,
	numeronotafiscal: notafiscal.numeronotafiscal,
	chavenfe: notafiscal.chavenfe,
	modelo: notafiscal.modelo,
	tipoorigem: notafiscal.tipoorigem,
	valortotalnota: notafiscal.valortotalnota,
	baseicms: notafiscal.baseicms,
	icms: notafiscal.icms,
	pis: notafiscal.pis,
	cofins: notafiscal.cofins,
	status: notafiscal.status,
	parceiroNome: sql<
		string | null
	>`coalesce(${entidade.razaosocial}, ${entidade.nome})`,
	cfopCodigo: sql<string | null>`coalesce(
		${cfop.codigo},
		(
			select string_agg(distinct coalesce(nullif(nfi.cfop, ''), cfi.codigo), ', ')
			from notafiscalitem nfi
			left join cfop cfi on cfi.id = nfi.idcfop
			where nfi.idnotafiscal = ${notafiscal.id}
		)
	)`,
	cfopDescricao: cfop.descricao,
};

function filtrosPeriodoRelatorio(
	idempresa: string,
	dataInicio: string,
	dataFim: string,
) {
	return [
		eq(notafiscal.idempresa, idempresa),
		gte(notafiscal.emissao, dataInicio),
		lte(notafiscal.emissao, dataFim),
		ne(notafiscal.status, STATUS_RASCUNHO_IMPORTACAO),
		condicaoAmbienteFiscalProducao(notafiscal.tipoambientenfe),
	];
}

export async function listarNotasRelatorioFiscalCompras({
	idempresa,
	dataInicio,
	dataFim,
}: ListarNotasRelatorioFiscalParametros): Promise<RelatorioFiscalNotaItem[]> {
	return db
		.select(COLUNAS_RELATORIO_FISCAL)
		.from(notafiscal)
		.leftJoin(entidade, eq(notafiscal.identidade, entidade.id))
		.leftJoin(cfop, eq(notafiscal.idcfop, cfop.id))
		.where(
			and(
				...filtrosPeriodoRelatorio(idempresa, dataInicio, dataFim),
				eq(notafiscal.tipoorigem, 0),
				eq(notafiscal.status, STATUS_NF_CONFIRMADA),
			),
		)
		.orderBy(desc(notafiscal.emissao));
}

export async function listarNotasRelatorioFiscalVendas({
	idempresa,
	dataInicio,
	dataFim,
}: ListarNotasRelatorioFiscalParametros): Promise<RelatorioFiscalNotaItem[]> {
	return db
		.select(COLUNAS_RELATORIO_FISCAL)
		.from(notafiscal)
		.leftJoin(entidade, eq(notafiscal.identidade, entidade.id))
		.leftJoin(cfop, eq(notafiscal.idcfop, cfop.id))
		.where(
			and(
				...filtrosPeriodoRelatorio(idempresa, dataInicio, dataFim),
				eq(notafiscal.status, STATUS_NFE_AUTORIZADA),
				isNotNull(notafiscal.chavenfe),
				or(eq(notafiscal.tipoorigem, 1), eq(notafiscal.modelo, "65")),
			),
		)
		.orderBy(desc(notafiscal.emissao));
}

export async function listarNotasRelatorioFiscalContabilidade({
	idempresa,
	dataInicio,
	dataFim,
}: ListarNotasRelatorioFiscalParametros): Promise<RelatorioFiscalNotaItem[]> {
	return db
		.select(COLUNAS_RELATORIO_FISCAL)
		.from(notafiscal)
		.leftJoin(entidade, eq(notafiscal.identidade, entidade.id))
		.leftJoin(cfop, eq(notafiscal.idcfop, cfop.id))
		.where(
			and(
				...filtrosPeriodoRelatorio(idempresa, dataInicio, dataFim),
				or(
					and(
						eq(notafiscal.tipoorigem, 0),
						eq(notafiscal.status, STATUS_NF_CONFIRMADA),
					),
					and(
						eq(notafiscal.status, STATUS_NFE_AUTORIZADA),
						isNotNull(notafiscal.chavenfe),
						or(
							and(eq(notafiscal.modelo, "55"), eq(notafiscal.tipoorigem, 1)),
							eq(notafiscal.modelo, "65"),
						),
					),
				),
			),
		)
		.orderBy(desc(notafiscal.emissao));
}

export async function listarItensRelatorioFiscal(
	idsNotas: string[],
): Promise<RelatorioFiscalProdutoItem[]> {
	if (idsNotas.length === 0) return [];

	return db
		.select({
			id: notafiscalitem.id,
			idnotafiscal: notafiscalitem.idnotafiscal,
			codigo: sql<
				string | null
			>`coalesce(nullif(${notafiscalitem.produto}, ''), ${produtos.codigo}::text)`,
			descricao: sql<
				string | null
			>`coalesce(nullif(${notafiscalitem.descricao}, ''), ${produtos.descricao}, ${produtos.nome})`,
			quantidade: notafiscalitem.quantidade,
			unidade: sql<
				string | null
			>`coalesce(nullif(${notafiscalitem.unidade}, ''), ${unidademedida.codigo})`,
			precounitario: notafiscalitem.precounitario,
			total: notafiscalitem.total,
			cfop: sql<
				string | null
			>`coalesce(${notafiscalitem.cfop}, ${cfop.codigo})`,
			baseicms: notafiscalitem.baseicms,
			icms: notafiscalitem.icms,
		})
		.from(notafiscalitem)
		.leftJoin(produtos, eq(notafiscalitem.idproduto, produtos.id))
		.leftJoin(cfop, eq(notafiscalitem.idcfop, cfop.id))
		.leftJoin(
			unidademedida,
			eq(notafiscalitem.idunidademedida, unidademedida.id),
		)
		.where(inArray(notafiscalitem.idnotafiscal, idsNotas))
		.orderBy(notafiscalitem.idnotafiscal, notafiscalitem.contador);
}

const STATUS_NOTA_PENDENTE_CORRECAO = [90, 110, 301] as const;

export type ContarNfcePendentesPeriodoParametros = {
	idempresa: string;
	dataInicio: string;
	dataFim: string;
};

export type ContarNotasPendentesCorrecaoParametros = {
	idempresa: string;
	incluirNfe?: boolean;
	incluirNfce?: boolean;
	somenteProducao?: boolean;
	dataInicio?: string;
	dataFim?: string;
};

export type ContagemNotasPendentesCorrecao = {
	nfe: number;
	nfce: number;
	total: number;
};

/** NF-e (55) e/ou NFC-e (65) pendente/rejeitada/denegada. */
export async function contarNotasFiscaisPendentesCorrecao({
	idempresa,
	incluirNfe = true,
	incluirNfce = true,
	somenteProducao = false,
	dataInicio,
	dataFim,
}: ContarNotasPendentesCorrecaoParametros): Promise<ContagemNotasPendentesCorrecao> {
	const modelos: string[] = [];
	if (incluirNfe) modelos.push("55");
	if (incluirNfce) modelos.push("65");

	if (modelos.length === 0) {
		return { nfe: 0, nfce: 0, total: 0 };
	}

	const condicoes = [
		eq(notafiscal.idempresa, idempresa),
		inArray(notafiscal.modelo, modelos),
		inArray(notafiscal.status, [...STATUS_NOTA_PENDENTE_CORRECAO]),
	];
	if (somenteProducao) {
		condicoes.push(condicaoAmbienteFiscalProducao(notafiscal.tipoambientenfe));
	}

	if (dataInicio) {
		condicoes.push(gte(notafiscal.emissao, dataInicio));
	}
	if (dataFim) {
		condicoes.push(lte(notafiscal.emissao, dataFim));
	}

	const linhas = await db
		.select({
			modelo: notafiscal.modelo,
			value: count(),
		})
		.from(notafiscal)
		.where(and(...condicoes))
		.groupBy(notafiscal.modelo);

	let nfe = 0;
	let nfce = 0;
	for (const linha of linhas) {
		if (linha.modelo === "55") nfe = linha.value;
		if (linha.modelo === "65") nfce = linha.value;
	}

	return { nfe, nfce, total: nfe + nfce };
}

/** NFC-e (modelo 65) pendente/rejeitada/denegada no per�odo de emiss�o. */
export async function contarNfcePendentesNoPeriodo({
	idempresa,
	dataInicio,
	dataFim,
}: ContarNfcePendentesPeriodoParametros): Promise<number> {
	const resultado = await contarNotasFiscaisPendentesCorrecao({
		idempresa,
		incluirNfe: false,
		incluirNfce: true,
		somenteProducao: true,
		dataInicio,
		dataFim,
	});
	return resultado.nfce;
}
