import { z } from "zod";

const IMAGEM_MAX_LENGTH = 700_000;
export const AJUDA_IMAGEM_MAX_BYTES = 5 * 1024 * 1024;

const imagemAjudaSchema = z.string().refine(
	(valor) =>
		valor.startsWith("/ajuda-posts/imagens/") ||
		(valor.startsWith("data:image/") && valor.length <= IMAGEM_MAX_LENGTH),
	{
		message: "Imagem inválida ou muito grande.",
	},
);

export const ajudaPostFormSchema = z.object({
	titulo: z.string().min(1, "Título é obrigatório").max(200),
	subtitulo: z.string().max(300).optional().or(z.literal("")),
	categoria: z.string().max(100).optional().or(z.literal("")),
	descricao: z.string().min(1, "Descrição é obrigatória"),
	capa: z.union([imagemAjudaSchema, z.literal(""), z.null()]).optional(),
	imagens: z.array(imagemAjudaSchema).max(10).optional(),
	publicado: z.boolean().optional(),
});

export type AjudaPostFormData = z.infer<typeof ajudaPostFormSchema>;
