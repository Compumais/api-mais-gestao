import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import { verificarUsuarioPertenceEmpresa } from "@/repositories/entidade-repositories.js";
import {
	localizarNotaEntradaDuplicada,
	urlNotaEntradaExistente,
} from "@/service/nota-fiscal/garantir-nota-entrada-nao-duplicada.js";
import { httpErroInterno, httpNaoAutorizado, httpProibido } from "@/util/http-util.js";
import { parseNFeXml } from "@/util/nfe-xml-parser.js";

const querySchema = z.object({
	idempresa: z.string(),
	chave: z.string().optional(),
	numero: z.string().optional(),
	serie: z.string().optional(),
	cnpjemissor: z.string().optional(),
	xml: z.string().optional(),
});

export async function consultarDuplicidadeImportacao(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const dados = querySchema.parse({
			...(request.query as object),
			...(typeof request.body === "object" && request.body !== null
				? request.body
				: {}),
		});

		const usuarioPertenceEmpresa = await verificarUsuarioPertenceEmpresa(
			request.user.id,
			dados.idempresa,
		);
		if (!usuarioPertenceEmpresa) {
			return reply.status(httpProibido().status).send(httpProibido());
		}

		let chave = dados.chave;
		let numero = dados.numero;
		let serie = dados.serie;
		let cnpjemissor = dados.cnpjemissor;

		if (dados.xml) {
			const xml = parseNFeXml(dados.xml);
			chave = chave ?? xml.chavenfe;
			numero = numero ?? xml.numeronotafiscal ?? xml.numero;
			serie = serie ?? xml.serie;
			cnpjemissor = cnpjemissor ?? xml.cnpjemissor;
		}

		const existente = await localizarNotaEntradaDuplicada({
			idempresa: dados.idempresa,
			chavenfe: chave,
			numero,
			serie,
			cnpjemissor,
		});

		if (!existente) {
			return reply.status(200).send({ duplicada: false, notaExistente: null });
		}

		return reply.status(200).send({
			duplicada: true,
			notaExistente: {
				id: existente.id,
				status: existente.status ?? null,
				url: urlNotaEntradaExistente(existente.id, existente.status),
				numero: existente.numeronotafiscal ?? existente.numero,
				serie: existente.serie,
			},
			mensagem:
				existente.status === 99
					? "Já existe um rascunho desta NF-e nesta empresa."
					: "Já existe uma nota de entrada com esta chave ou com o mesmo número, série e emitente.",
		});
	} catch (error) {
		console.error(error);
		if (error instanceof z.ZodError) {
			return reply.status(400).send({
				error: "Erro de validação",
				code: "VALIDATION_ERROR",
				details: error.issues,
			});
		}
		return reply.status(httpErroInterno().status).send(httpErroInterno());
	}
}
