import type { HttpResponse } from "@/model/http-model.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import { buscarEntidadePorId } from "@/repositories/entidade-repositories.js";
import {
	atualizarVendaPdvGourmet,
	buscarVendaPdvGourmetPorId,
} from "@/repositories/venda-pdv-gourmet-repositories.js";
import { montarItensEmissaoPdv } from "@/service/nfce-emissao/montar-itens-emissao-pdv.js";
import {
	emitirNfeVendaService,
	type ResultadoEmissaoNfeVenda,
} from "@/service/nfe-emissao/emitir-nfe-venda.js";
import { httpBadRequest, httpNaoEncontrado, httpOk } from "@/util/http-util.js";
import { validarDestinatarioNfePdv } from "@/util/validar-destinatario-nfe-pdv.js";

export type ResultadoEmissaoNfePdv = {
	emitida: boolean;
	modelo: "55";
	idnotafiscal?: string;
	chave?: string;
	protocolo?: string;
	cStat?: string;
	xMotivo?: string;
	erro?: string;
	pendencias?: Array<{ codigo: string; mensagem: string }>;
};

export async function emitirNfeVendaPdvService(params: {
	idempresa: string;
	idusuario: string;
	idvenda: string;
}): Promise<HttpResponse<ResultadoEmissaoNfePdv>> {
	const venda = await buscarVendaPdvGourmetPorId(params.idvenda);
	if (!venda || venda.idempresa !== params.idempresa) {
		return httpNaoEncontrado("Venda não encontrada");
	}

	if (!venda.identidade) {
		return httpBadRequest("Venda com CNPJ exige cliente vinculado");
	}

	const entidade = await buscarEntidadePorId(venda.identidade);
	const pendenciasDestinatario = validarDestinatarioNfePdv(entidade);
	if (pendenciasDestinatario.length > 0) {
		return httpOk({
			emitida: false,
			modelo: "55",
			erro: pendenciasDestinatario.join("; "),
			pendencias: pendenciasDestinatario.map((mensagem, indice) => ({
				codigo: `DEST_${indice + 1}`,
				mensagem,
			})),
		});
	}

	const empresaFiscal = await buscarEmpresaFiscalPorEmpresa(params.idempresa);
	const { itens, pendencias } = await montarItensEmissaoPdv(
		params.idvenda,
		empresaFiscal?.crt ?? 3,
	);
	if (pendencias.length > 0) {
		return httpOk({
			emitida: false,
			modelo: "55",
			erro: pendencias.join("; "),
			pendencias: pendencias.map((mensagem, indice) => ({
				codigo: `ITEM_${indice + 1}`,
				mensagem,
			})),
		});
	}

	if (itens.length === 0) {
		return httpBadRequest("Venda sem itens válidos para NF-e");
	}

	const resultado = await emitirNfeVendaService({
		idusuario: params.idusuario,
		idempresa: params.idempresa,
		iddestinatario: venda.identidade,
		indPres: 1,
		itens,
		gerarEstoque: false,
		gerarFinanceiro: false,
	});

	if (!resultado.success) {
		const mensagem =
			(resultado as { error?: string; message?: string }).error ??
			(resultado as { message?: string }).message ??
			"Falha na emissão da NF-e 55";
		return httpOk({
			emitida: false,
			modelo: "55",
			erro: mensagem,
		});
	}

	const body = resultado.body as ResultadoEmissaoNfeVenda | undefined;
	const autorizado = body?.cStat === "100" || Boolean(body?.chave);
	if (!body?.idnotafiscal || !autorizado) {
		const pendenciasEmissao = body?.pendencias;
		const erro =
			body?.xMotivo ??
			pendenciasEmissao?.map((p) => p.mensagem).join("; ") ??
			"NF-e 55 não autorizada";
		return httpOk({
			emitida: false,
			modelo: "55",
			...(body?.idnotafiscal ? { idnotafiscal: body.idnotafiscal } : {}),
			...(body?.chave ? { chave: body.chave } : {}),
			...(body?.cStat ? { cStat: body.cStat } : {}),
			...(body?.xMotivo ? { xMotivo: body.xMotivo } : {}),
			...(pendenciasEmissao ? { pendencias: pendenciasEmissao } : {}),
			erro,
		});
	}

	await atualizarVendaPdvGourmet(params.idvenda, {
		idnotafiscalnfe: body.idnotafiscal,
		modelodocumentofiscal: "55",
	});

	return httpOk({
		emitida: true,
		modelo: "55",
		idnotafiscal: body.idnotafiscal,
		...(body.chave ? { chave: body.chave } : {}),
		...(body.protocolo ? { protocolo: body.protocolo } : {}),
		...(body.cStat ? { cStat: body.cStat } : {}),
		...(body.xMotivo ? { xMotivo: body.xMotivo } : {}),
	});
}
