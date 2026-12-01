import { cartaCorrecaoNfeGateway } from "@/lib/nfe-gateway-client.js";
import type { HttpResponse } from "@/model/http-model.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { buscarNotaFiscalPorId } from "@/repositories/nota-fiscal-repositories.js";
import { montarCredenciaisGatewayNfe } from "@/service/nfe-emissao/montar-credenciais-gateway-nfe.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import {
	MENSAGEM_NFCE_NO_FLUXO_NFE,
	notaEhModeloNfe55,
} from "@/util/modelo-documento-fiscal-fluxo.js";
import {
	normalizarTextoCartaCorrecao,
	validarCartaCorrecaoNfe,
} from "@/util/validar-eventos-nfe.js";
import { salvarXmlEventoEmDisco } from "@/util/xml-storage.js";

export type ResultadoCartaCorrecaoNfe = {
	idnotafiscal: string;
	nSeqEvento: number;
	cStat?: string;
	xMotivo?: string;
	protocolo?: string;
};

export type CartaCorrecaoNfeVendaParametros = {
	idusuario: string;
	idnotafiscal: string;
	correcao: string;
	sequencia?: number;
	permitirForaDoPrazo?: boolean;
};

/**
 * Registra Carta de Correção Eletrônica (CC-e, tpEvento = 110110) para NF-e modelo 55 autorizada.
 */
export async function cartaCorrecaoNfeVendaService({
	idusuario,
	idnotafiscal,
	correcao,
	sequencia = 1,
	permitirForaDoPrazo = false,
}: CartaCorrecaoNfeVendaParametros): Promise<
	HttpResponse<ResultadoCartaCorrecaoNfe>
> {
	const nota = await buscarNotaFiscalPorId(idnotafiscal);
	if (!nota) {
		return httpNaoEncontrado();
	}

	const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
		idusuario,
		nota.idempresa,
	);
	if (!usuarioPertenceEmpresa) {
		return httpProibido();
	}

	if (!notaEhModeloNfe55(nota.modelo)) {
		return httpBadRequest(MENSAGEM_NFCE_NO_FLUXO_NFE);
	}

	const validacao = validarCartaCorrecaoNfe(
		nota,
		correcao,
		sequencia,
		new Date(),
		{ permitirForaDoPrazo },
	);
	if (!validacao.ok) {
		return httpBadRequest(validacao.mensagem);
	}

	const credenciais = await montarCredenciaisGatewayNfe(nota.idempresa);
	if (!credenciais.ok) {
		return httpBadRequest(
			credenciais.pendencias.map((p) => p.mensagem).join("; "),
		);
	}

	const textoNormalizado = normalizarTextoCartaCorrecao(correcao);
	const chave = nota.chavenfe!.replace(/\D/g, "");

	const resposta = await cartaCorrecaoNfeGateway({
		configJson: credenciais.configJson,
		pfxBase64: credenciais.pfxBase64,
		senha: credenciais.senha,
		dados: {
			chave,
			correcao: textoNormalizado,
			sequencia,
		},
	});

	if (!resposta.sucesso) {
		return httpBadRequest(
			resposta.xMotivo ||
				resposta.erro ||
				`SEFAZ rejeitou a Carta de Correção (cStat ${resposta.cStat ?? "desconhecido"})`,
		);
	}

	if (resposta.xmlProtocolado) {
		await salvarXmlEventoEmDisco(
			nota.idempresa,
			`${chave}-seq${sequencia}`,
			"cce",
			resposta.xmlProtocolado,
		);
	}

	return httpOk({
		idnotafiscal: nota.id,
		nSeqEvento: resposta.nSeqEvento ?? sequencia,
		...(resposta.cStat ? { cStat: resposta.cStat } : {}),
		...(resposta.xMotivo ? { xMotivo: resposta.xMotivo } : {}),
		...(resposta.protocolo ? { protocolo: resposta.protocolo } : {}),
	});
}
