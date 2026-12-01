import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { atualizarNotaFiscal } from "@/repositories/nota-fiscal-repositories.js";
import { arquivarNotaFiscalXmlSeNaoExistir } from "@/repositories/nota-fiscal-xml-repositories.js";
import {
	salvarXmlEventoEmDisco,
	type TipoXmlNfe,
} from "@/util/xml-storage.js";

export type ArquivarXmlNotaFiscalParametros = {
	idnotafiscal: string;
	idempresa: string;
	xml: string;
	chavenfe?: string | null | undefined;
	protocolonfe?: string | null | undefined;
	tipo?: TipoXmlNfe;
};

export async function arquivarXmlNotaFiscal({
	idnotafiscal,
	idempresa,
	xml,
	chavenfe,
	protocolonfe,
	tipo = "assinado",
}: ArquivarXmlNotaFiscalParametros) {
	const hashsha256 = createHash("sha256").update(xml, "utf8").digest("hex");
	const tamanhobytes = Buffer.byteLength(xml, "utf8");
	const identificador = chavenfe?.trim() || idnotafiscal;

	let caminhoanexo: string | null = null;

	try {
		caminhoanexo = await salvarXmlEventoEmDisco(
			idempresa,
			identificador,
			tipo,
			xml,
		);
	} catch (erro) {
		console.error("Falha ao salvar XML em disco:", erro);
	}

	if (tipo === "autorizado") {
		await atualizarNotaFiscal(idnotafiscal, { arquivoxmlautorizada: xml });
	}

	return arquivarNotaFiscalXmlSeNaoExistir({
		id: uuidv4(),
		idnotafiscal,
		idempresa,
		chavenfe: chavenfe?.trim() || null,
		protocolonfe: protocolonfe?.trim() || null,
		hashsha256,
		tamanhobytes,
		caminhoanexo,
		tipoxml: tipo,
		criadoem: new Date().toISOString(),
	});
}
