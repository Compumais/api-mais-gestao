import type { FastifyReply, FastifyRequest } from "fastify";
import z from "zod";
import type { ConfiguracaoNotaEntradaResposta } from "@/model/configuracao-nota-entrada-model.js";
import { salvarConfiguracaoNotaEntradaService } from "@/service/configuracao-nota-entrada/salvar-configuracao-nota-entrada.js";
import { httpErroInterno, httpNaoAutorizado } from "@/util/http-util.js";

const bodySchema = z.object({
	idempresa: z.string().uuid(),
	sugestoes_vinculo_produto: z.enum(["0", "1"]).optional(),
	obrigatoriedade_preco_venda: z.enum(["0", "1"]).optional(),
	layout_alternativo_entrada: z.enum(["0", "1"]).optional(),
	exigir_lote_entrada: z.enum(["0", "1"]).optional(),
});

export async function salvarConfiguracaoNotaEntrada(
	request: FastifyRequest,
	reply: FastifyReply,
) {
	try {
		if (!request.user) {
			return reply.status(httpNaoAutorizado().status).send(httpNaoAutorizado());
		}

		const body = bodySchema.parse(request.body);
		const dados: Partial<ConfiguracaoNotaEntradaResposta> = {};
		if (body.sugestoes_vinculo_produto !== undefined) {
			dados.sugestoes_vinculo_produto = body.sugestoes_vinculo_produto;
		}
		if (body.obrigatoriedade_preco_venda !== undefined) {
			dados.obrigatoriedade_preco_venda = body.obrigatoriedade_preco_venda;
		}
		if (body.layout_alternativo_entrada !== undefined) {
			dados.layout_alternativo_entrada = body.layout_alternativo_entrada;
		}
		if (body.exigir_lote_entrada !== undefined) {
			dados.exigir_lote_entrada = body.exigir_lote_entrada;
		}

		const resultado = await salvarConfiguracaoNotaEntradaService({
			idusuario: request.user.id,
			idempresa: body.idempresa,
			dados,
		});

		if (!resultado.success) {
			return reply.status(resultado.status).send(resultado);
		}

		return reply.status(resultado.status).send(resultado.body);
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
