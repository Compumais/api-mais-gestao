import type { HttpResponse } from "@/model/http-model.js";
import { buscarEmpresaPorId } from "@/repositories/empresa-repositories.js";
import { httpBadRequest } from "@/util/http-util.js";
import { parseNFeXml } from "@/util/nfe-xml-parser.js";
import { validarDestinatarioNfeEntrada } from "@/util/validar-destinatario-nfe-entrada.js";

export async function garantirDestinatarioNfeEntradaDaEmpresa({
	idempresa,
	xml,
	documentoDestinatario,
}: {
	idempresa: string;
	xml?: string | null | undefined;
	documentoDestinatario?: string | null | undefined;
}): Promise<HttpResponse<never> | null> {
	let destinatario = documentoDestinatario;

	if (destinatario === undefined && xml !== undefined) {
		if (!xml?.trim()) {
			return httpBadRequest(
				"Não é possível dar entrada nesta NF-e: o XML da nota não está disponível para conferir o CNPJ/CPF do destinatário.",
			);
		}

		try {
			destinatario = parseNFeXml(xml).cnpjdestinatario;
		} catch (erro) {
			return httpBadRequest(
				`Falha ao processar o XML: ${erro instanceof Error ? erro.message : "XML inválido"}`,
			);
		}
	}

	const empresa = await buscarEmpresaPorId(idempresa);
	const resultado = validarDestinatarioNfeEntrada({
		documentoDestinatario: destinatario,
		cnpjEmpresa: empresa?.cnpj,
	});

	if (!resultado.ok) {
		return httpBadRequest(resultado.mensagem);
	}

	return null;
}
