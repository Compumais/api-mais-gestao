import { randomUUID } from "node:crypto";
import type { HttpResponse } from "@/model/http-model.js";
import type { NovoProduto } from "@/model/produto-model.js";
import { buscarCestPorCodigo } from "@/repositories/cest-repositories.js";
import { db } from "@/repositories/connection.js";
import {
	atualizarStatusRevisaoCtributariaLoteItem,
	buscarCtributariaConfiguracaoPorEmpresa,
	buscarCtributariaLoteItensPorIds,
	buscarCtributariaLotePorId,
	recalcularContadoresCtributariaLote,
} from "@/repositories/ctributaria-repositories.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { atualizarProdutoComHistorico } from "@/repositories/produto-historico-repositories.js";
import {
	atualizarTributacaoVariacoes,
	buscarProdutoPorId,
} from "@/repositories/produtos-repositories.js";
import { criarAuditoriaService } from "@/service/auditoria/criar-auditoria.js";
import type {
	ItemRetornoNormalizadoCtributaria,
	SnapshotTributarioProduto,
} from "@/util/ctributaria-mapeamento.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";

function hojeFormatado(): string {
	return new Date().toISOString().slice(0, 10);
}

function montarCamposRestauracaoDeSnapshot(
	snapshot: SnapshotTributarioProduto,
): Partial<NovoProduto> {
	return {
		ncm: snapshot.ncm ?? undefined,
		origem: snapshot.origem,
		situacaotributaria: snapshot.cstIcms,
		aliquotaicmsinterna: snapshot.aliquotaIcmsInterna,
		aliquotareducaoicmsnfcesat: snapshot.aliquotaIcmsPdv,
		percentualreducaoicms: snapshot.reducaoBcIcms,
		aliquotafcpnf: snapshot.fcp,
		percentualmva: snapshot.mva,
		motivodesoneracaoicms: snapshot.motivoDesoneracao,
		codigobeneficiofiscal: snapshot.codBeneficio,
		cstpisentrada: snapshot.cstPisCofinsEntrada,
		cstcofinsentrada: snapshot.cstPisCofinsEntrada,
		aliquotapisentrada: snapshot.aliquotaPisEntrada,
		aliquotaconfinsentrada: snapshot.aliquotaCofinsEntrada,
		cstpis: snapshot.cstPisCofinsSaida,
		cstcofins: snapshot.cstPisCofinsSaida,
		aliquotapis: snapshot.aliquotaPisSaida,
		aliquotacofins: snapshot.aliquotaCofinsSaida,
		naturezareceitapiscofins: snapshot.naturezaReceita,
		cstibs: snapshot.ibsCbsCst,
		classtributariaibs: snapshot.ibsCbsClassTrib,
		aliquotaibsuf: snapshot.aliquotaIbsUf,
		percentualreducaoibsuf: snapshot.reducaoIbsUf,
		aliquotaibsmun: snapshot.aliquotaIbsMun,
		percentualreducaoibsmun: snapshot.reducaoIbsMun,
		aliquotacbs: snapshot.aliquotaCbs,
		percentualreducaocbs: snapshot.reducaoCbs,
		cstis: snapshot.isCst,
		classtributariais: snapshot.isClassTrib,
		aliquotais: snapshot.aliquotaIs,
		ctributarialeifederal: snapshot.leiFederal,
		ctributarialeiestadual: snapshot.leiEstadual,
	};
}

export async function aprovarItensLoteCtributariaService(
	idempresa: string,
	idusuario: string,
	idsItens: string[],
	ip?: string,
): Promise<
	HttpResponse<{
		aprovados: number;
		erros: Array<{ idItem: string; motivo: string }>;
	}>
> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	if (!idsItens || idsItens.length === 0) {
		return httpBadRequest("Selecione ao menos um item para aprovar");
	}

	const config = await buscarCtributariaConfiguracaoPorEmpresa(idempresa);
	const itens = await buscarCtributariaLoteItensPorIds(idempresa, idsItens);

	if (itens.length === 0) {
		return httpNaoEncontrado("Nenhum item encontrado para aprovação");
	}

	const agoraIso = new Date().toISOString();
	const hoje = hojeFormatado();
	let aprovados = 0;
	const erros: Array<{ idItem: string; motivo: string }> = [];
	const lotesAfetados = new Set<string>();

	for (const item of itens) {
		lotesAfetados.add(item.idlote);

		if (!item.idproduto) {
			erros.push({
				idItem: item.id,
				motivo: "Produto não encontrado no cadastro local",
			});
			continue;
		}

		try {
			const lote = await buscarCtributariaLotePorId(idempresa, item.idlote);
			const dadosNorm =
				(item.dadosctributaria as Partial<ItemRetornoNormalizadoCtributaria> | null) ??
				{};
			const camposBase = (dadosNorm.patchProduto ?? {}) as Partial<NovoProduto>;

			let idCestResolvido: string | null | undefined;
			if (dadosNorm.limparCest) {
				idCestResolvido = null;
			} else if (dadosNorm.codCestNormalizado) {
				const cest = await buscarCestPorCodigo(
					dadosNorm.codCestNormalizado,
					idempresa,
				);
				if (cest) {
					idCestResolvido = cest.id;
				}
			}

			const payloadAtualizacao: Partial<NovoProduto> = {
				...camposBase,
				...(idCestResolvido !== undefined ? { idcest: idCestResolvido } : {}),
				...(config?.desvincularidtaxaufnaaprovacao ? { idtaxauf: null } : {}),
				dataalteracao: hoje,
				origemtributacao: "CTRIBUTARIA",
				tributacaobloqueada: config?.bloquearalteracaomanual ?? true,
				ctributariaultimaatualizacaoem: agoraIso,
				ctributariaultimolote: lote?.numerolote ?? item.idlote,
			};

			await db.transaction(async (tx) => {
				await atualizarProdutoComHistorico(
					item.idproduto!,
					payloadAtualizacao,
					{ idusuario, ip },
				);

				const produto = await buscarProdutoPorId(item.idproduto!);
				if (produto && !produto.idprodutopai) {
					await atualizarTributacaoVariacoes(item.idproduto!, payloadAtualizacao);
				}

				await atualizarStatusRevisaoCtributariaLoteItem(
					idempresa,
					item.id,
					{
						statusrevisao: "APROVADO",
						revisadopor: idusuario,
						revisadoem: agoraIso,
						motivorecusa: null,
					},
					tx,
				);
			});

			aprovados++;
		} catch (error) {
			const motivo =
				error instanceof Error ? error.message : "Erro ao aplicar tributação";
			erros.push({ idItem: item.id, motivo });
			await atualizarStatusRevisaoCtributariaLoteItem(idempresa, item.id, {
				statusrevisao: "ERRO_APLICACAO",
				motivorecusa: motivo,
				revisadopor: idusuario,
				revisadoem: agoraIso,
			});
		}
	}

	for (const idLote of lotesAfetados) {
		await recalcularContadoresCtributariaLote(idempresa, idLote);
	}

	await criarAuditoriaService({
		id: randomUUID(),
		acao: "aprovar_itens_lote_ctributaria",
		idusuario,
		recurso: "ctributarialoteitem",
		idrecurso: idsItens[0] ?? null,
		idempresa,
		criadoem: agoraIso,
		metadados: {
			idsItens,
			aprovados,
			totalErros: erros.length,
		},
	});

	return httpOk({ aprovados, erros });
}

export async function recusarItensLoteCtributariaService(
	idempresa: string,
	idusuario: string,
	idsItens: string[],
	motivo?: string | null,
): Promise<HttpResponse<{ recusados: number }>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	if (!idsItens || idsItens.length === 0) {
		return httpBadRequest("Selecione ao menos um item para recusar");
	}

	const itens = await buscarCtributariaLoteItensPorIds(idempresa, idsItens);
	if (itens.length === 0) {
		return httpNaoEncontrado("Nenhum item encontrado para recusa");
	}

	const agoraIso = new Date().toISOString();
	const lotesAfetados = new Set<string>();
	let recusados = 0;

	for (const item of itens) {
		lotesAfetados.add(item.idlote);
		await atualizarStatusRevisaoCtributariaLoteItem(idempresa, item.id, {
			statusrevisao: "RECUSADO",
			motivorecusa: motivo?.trim() || null,
			revisadopor: idusuario,
			revisadoem: agoraIso,
		});
		recusados++;
	}

	for (const idLote of lotesAfetados) {
		await recalcularContadoresCtributariaLote(idempresa, idLote);
	}

	await criarAuditoriaService({
		id: randomUUID(),
		acao: "recusar_itens_lote_ctributaria",
		idusuario,
		recurso: "ctributarialoteitem",
		idrecurso: idsItens[0] ?? null,
		idempresa,
		criadoem: agoraIso,
		metadados: {
			idsItens,
			recusados,
			motivo: motivo ?? null,
		},
	});

	return httpOk({ recusados });
}

export async function reverterItemLoteCtributariaService(
	idempresa: string,
	idusuario: string,
	idItem: string,
	ip?: string,
): Promise<HttpResponse<{ revertido: boolean; idItem: string }>> {
	const pertence = await verificarUsuarioPertenceEmpresa(idusuario, idempresa);
	if (!pertence) {
		return httpProibido();
	}

	const itens = await buscarCtributariaLoteItensPorIds(idempresa, [idItem]);
	const item = itens[0];
	if (!item) {
		return httpNaoEncontrado("Item do lote não encontrado");
	}

	if (!item.idproduto || !item.snapshotatual) {
		return httpBadRequest(
			"Não há snapshot anterior salvo para reverter este item",
		);
	}

	const snapshotAnterior =
		item.snapshotatual as unknown as SnapshotTributarioProduto;
	const payloadRestauracao = montarCamposRestauracaoDeSnapshot(snapshotAnterior);

	if (snapshotAnterior.cest) {
		const cest = await buscarCestPorCodigo(snapshotAnterior.cest, idempresa);
		if (cest) {
			payloadRestauracao.idcest = cest.id;
		}
	} else {
		payloadRestauracao.idcest = null;
	}

	payloadRestauracao.dataalteracao = hojeFormatado();

	const agoraIso = new Date().toISOString();

	await db.transaction(async (tx) => {
		await atualizarProdutoComHistorico(item.idproduto!, payloadRestauracao, {
			idusuario,
			ip,
		});

		const produto = await buscarProdutoPorId(item.idproduto!);
		if (produto && !produto.idprodutopai) {
			await atualizarTributacaoVariacoes(item.idproduto!, payloadRestauracao);
		}

		await atualizarStatusRevisaoCtributariaLoteItem(
			idempresa,
			item.id,
			{
				statusrevisao: "REVERTIDO",
				revisadopor: idusuario,
				revisadoem: agoraIso,
			},
			tx,
		);
	});

	await recalcularContadoresCtributariaLote(idempresa, item.idlote);

	await criarAuditoriaService({
		id: randomUUID(),
		acao: "reverter_item_lote_ctributaria",
		idusuario,
		recurso: "ctributarialoteitem",
		idrecurso: item.id,
		idempresa,
		criadoem: agoraIso,
		metadados: {
			idItem: item.id,
			idProduto: item.idproduto,
			idLote: item.idlote,
		},
	});

	return httpOk({ revertido: true, idItem: item.id });
}
