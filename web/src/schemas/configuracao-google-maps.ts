import { z } from "zod";

export const configuracaoGoogleMapsSchema = z.object({
	chave: z
		.string()
		.trim()
		.max(200, "A chave pode ter no máximo 200 caracteres")
		.regex(/^[A-Za-z0-9_-]*$/, "Use apenas letras, números, _ e -")
		.refine((valor) => valor.length === 0 || valor.length >= 20, {
			message: "Informe a chave completa da API do Google Maps",
		}),
});

export type ConfiguracaoGoogleMapsForm = z.infer<
	typeof configuracaoGoogleMapsSchema
>;
