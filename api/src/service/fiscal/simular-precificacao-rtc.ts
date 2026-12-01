import { randomUUID } from "node:crypto";
import type { HttpResponse } from "@/model/http-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { buscarEmpresaFiscalPorEmpresa } from "@/repositories/empresa-fiscal-repositories.js";
import {
	criarPrecificacaoRtc,
	listarPrecificacaoRtcPorProduto,
} from "@/repositories/precificacao-rtc-repositories.js";
import { buscarProdutoPorId } from "@/repositories/produtos-repositories.js";
import {
	ErroCalculoRtc,
	simularPrecoMercadoriaRtc,
	type SimulacaoPrecoRtc,
} from "@/service/fiscal/aplicar-calculo-rtc.js";
import { ErroCalculadoraRtc } from "@/lib/calculadora-rtc-client.js";
import {
	httpBadRequest,
	httpErroInterno,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";

export type PrecificacaoRtcResposta = SimulacaoPrecoRtc & {
	idproduto: string;
	uf: string;
	municipioIbge: string;
};

function numeroOuNulo(valor: string | number | null | undefined): number | null {
	if (valor == null || valor === "") return null;
	const numero = typeof valor === "number" ? valor : Number(valor);
	return Number.isFinite(numero) ? numero : null;
}

function textoMoeda(valor: number): string {
	return valor.toFixed(2);
}

async function carregarContexto(params: {
	idusuario: string;
	idproduto: string;
	preco: number;
}): Promise<
	| { ok: false; resposta: HttpResponse<never> }
	| {
			ok: true;
			produto: NonNullable<Awaited<ReturnType<typeof buscarProdutoPorId>>>;
			fiscal: NonNullable<Awaited<ReturnType<typeof buscarEmpresaFiscalPorEmpresa>>>;
	  }
> {
	if (!(params.preco > 0)) {
		return {
			ok: false,
			resposta: httpBadRequest("Informe o preço da mercadoria maior que zero."),
		};
	}
	const produto = await buscarProdutoPorId(params.idproduto);
	if (!produto) return { ok: false, resposta: httpNaoEncontrado() };
	const pertence = await verificarUsuarioPertenceEmpresa(
		params.idusuario,
		produto.idempresa,
	);
	if (!pertence) return { ok: false, resposta: httpProibido() };
	const fiscal = await buscarEmpresaFiscalPorEmpresa(produto.idempresa);
	if (!fiscal) {
		return {
			ok: false,
			resposta: httpBadRequest(
				"Cadastre os dados fiscais da empresa antes de consultar o IBS/CBS.",
			),
		};
	}
	return { ok: true, produto, fiscal };
}

export async function simularPrecificacaoRtcService(params: {
	idusuario: string;
	idproduto: string;
	preco: number;
}): Promise<HttpResponse<PrecificacaoRtcResposta>> {
	const contexto = await carregarContexto(params);
	if (!contexto.ok) return contexto.resposta;
	try {
		const simulacao = await simularPrecoMercadoriaRtc({
			crt: contexto.fiscal.crt,
			municipioIbge: contexto.fiscal.codigomunicipioibge,
			uf: contexto.fiscal.uf,
			simples: contexto.fiscal,
			preco: params.preco,
			ncm: contexto.produto.ncm,
			cst: contexto.produto.cstibs,
			cClassTrib: contexto.produto.classtributariaibs,
			aliquotaIbs: numeroOuNulo(contexto.produto.aliquotaiibs),
			aliquotaCbs: numeroOuNulo(contexto.produto.aliquotacbs),
			descricao: contexto.produto.nome,
		});
		return httpOk({
			...simulacao,
			idproduto: contexto.produto.id,
			uf: (contexto.fiscal.uf ?? "").trim().toUpperCase(),
			municipioIbge: String(contexto.fiscal.codigomunicipioibge ?? ""),
		});
	} catch (erro) {
		if (erro instanceof ErroCalculadoraRtc) {
			return {
				success: false,
				status: 503,
				error: erro.message,
				code: "RTC_INDISPONIVEL",
			};
		}
		if (erro instanceof ErroCalculoRtc) {
			return httpBadRequest(erro.message);
		}
		console.error(erro);
		return httpErroInterno();
	}
}

export async function registrarPrecificacaoRtcService(params: {
	idusuario: string;
	simulacao: PrecificacaoRtcResposta;
}): Promise<HttpResponse<PrecificacaoRtcResposta>> {
	const contexto = await carregarContexto({
		idusuario: params.idusuario,
		idproduto: params.simulacao.idproduto,
		preco: params.simulacao.precoMercadoria,
	});
	if (!contexto.ok) return contexto.resposta;
	const soma = Number(
		(
			params.simulacao.precoMercadoria +
			params.simulacao.valorIbs +
			params.simulacao.valorCbs
		).toFixed(2),
	);
	if (Math.abs(soma - params.simulacao.total) > 0.02) {
		return httpBadRequest(
			"O total com imposto por fora não fecha com o preço, o IBS e a CBS.",
		);
	}
	await criarPrecificacaoRtc({
		id: randomUUID(),
		idproduto: contexto.produto.id,
		idempresa: contexto.produto.idempresa,
		idusuario: params.idusuario,
		precovenda: textoMoeda(params.simulacao.precoMercadoria),
		basecalculo: textoMoeda(params.simulacao.baseCalculo),
		valoriibsuf: textoMoeda(params.simulacao.valorIbsUf),
		valoriibsmun: textoMoeda(params.simulacao.valorIbsMun),
		valoriibs: textoMoeda(params.simulacao.valorIbs),
		valorcbs: textoMoeda(params.simulacao.valorCbs),
		total: textoMoeda(params.simulacao.total),
		datafatogerador: params.simulacao.dataFatoGerador,
		simulado: params.simulacao.simulado ? 1 : 0,
	});
	return httpOk(params.simulacao);
}

export async function listarPrecificacaoRtcService(params: {
	idusuario: string;
	idproduto: string;
}) {
	const produto = await buscarProdutoPorId(params.idproduto);
	if (!produto) return httpNaoEncontrado();
	const pertence = await verificarUsuarioPertenceEmpresa(
		params.idusuario,
		produto.idempresa,
	);
	if (!pertence) return httpProibido();
	const registros = await listarPrecificacaoRtcPorProduto(params.idproduto);
	return httpOk({ data: registros });
}
