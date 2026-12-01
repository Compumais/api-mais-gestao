import { baixarDanfseGateway } from "@/lib/nfse-gateway-client.js";
import {
	ErroCalculadoraRtc,
	gerarDanfseRtc,
} from "@/lib/calculadora-rtc-client.js";
import type { HttpResponse } from "@/model/http-model.js";
import { MODELO_NFSE } from "@/constants/nfse-emissao.js";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import { buscarNotaFiscalPorId } from "@/repositories/nota-fiscal-repositories.js";
import { montarCredenciaisGatewayNfse } from "@/service/nfse-emissao/montar-credenciais-gateway-nfse.js";
import {
	httpBadRequest,
	httpNaoEncontrado,
	httpOk,
	httpProibido,
} from "@/util/http-util.js";
import { NFE_STATUS } from "@/util/nfe-status.js";
import { obterXmlAutorizadoNotaFiscal } from "@/util/obter-xml-nota-fiscal.js";

type BaixarDanfseNfseResposta = {
	pdf: Buffer;
	filename: string;
};

function situacaoDanfse(nota: {
	status?: number | null;
	dadosimportacao?: unknown;
}): 0 | 1 | 2 | null {
	if (nota.status === NFE_STATUS.AUTORIZADA) return 0;
	if (
		nota.status === NFE_STATUS.CANCELADA ||
		nota.status === NFE_STATUS.CANCELADA_FORA_PRAZO
	) {
		const dados = nota.dadosimportacao;
		if (
			dados &&
			typeof dados === "object" &&
			"protocoloSubstituicao" in dados &&
			typeof dados.protocoloSubstituicao === "string" &&
			dados.protocoloSubstituicao.trim()
		) {
			return 1;
		}
		return 2;
	}
	return null;
}

export async function baixarDanfseNfseService(params: {
	idusuario: string;
	idnotafiscal: string;
}): Promise<HttpResponse<BaixarDanfseNfseResposta>> {
	const nota = await buscarNotaFiscalPorId(params.idnotafiscal);
	if (!nota) return httpNaoEncontrado();

	const pertence = await verificarUsuarioPertenceEmpresa(
		params.idusuario,
		nota.idempresa,
	);
	if (!pertence) return httpProibido();

	if (nota.modelo !== MODELO_NFSE) {
		return httpBadRequest("DANFSe disponível apenas para NFS-e");
	}

	const stc = situacaoDanfse(nota);
	if (stc == null) {
		return httpBadRequest("DANFSe disponível para NFS-e autorizada, substituída ou cancelada");
	}

	const xml = await obterXmlAutorizadoNotaFiscal(params.idnotafiscal);
	if (xml?.includes("<")) {
		try {
			const pdf = await gerarDanfseRtc(xml, { stc });
			const chave = (nota.codigoautenticidadenfse ?? params.idnotafiscal).replace(
				/[^\w.-]/g,
				"",
			);
			return httpOk({ pdf, filename: `danfse-${chave}.pdf` });
		} catch (erro) {
			if (!(erro instanceof ErroCalculadoraRtc)) throw erro;
		}
	}

	const credenciais = await montarCredenciaisGatewayNfse(nota.idempresa);
	if (!credenciais.ok) {
		return httpBadRequest(
			credenciais.pendencias.map((item) => item.mensagem).join("; ") ||
				"Não foi possível baixar o DANFSe no ambiente nacional",
		);
	}
	const chaveAcesso = (nota.codigoautenticidadenfse ?? "").replace(/\D/g, "");
	if (chaveAcesso.length !== 50) {
		return httpBadRequest(
			"XML autorizado indisponível e a chave de acesso da NFS-e não tem 50 dígitos para o DANFSe nacional",
		);
	}
	const reserva = await baixarDanfseGateway({
		configJson: credenciais.configJson,
		pfxBase64: credenciais.pfxBase64,
		senha: credenciais.senha,
		chaveAcesso,
	});
	if (!reserva.sucesso || !reserva.pdfBase64) {
		return httpBadRequest(reserva.erro ?? "Falha ao baixar o DANFSe no ambiente nacional");
	}
	return httpOk({
		pdf: Buffer.from(reserva.pdfBase64, "base64"),
		filename: `danfse-${chaveAcesso}.pdf`,
	});
}
