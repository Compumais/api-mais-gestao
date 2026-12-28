import { z } from "zod";

export const ctributariaAmbienteSchema = z.enum(["homologacao", "producao"]);
export const ctributariaFormatoAuthHeaderSchema = z.enum(["raw", "bearer"]);
export const ctributariaFrequenciaReenvioSchema = z.enum([
	"semanal",
	"quinzenal",
	"mensal",
]);
export const ctributariaModoEnvioNovosSchema = z.enum(["diario", "imediato"]);

export const ctributariaConfiguracaoFormSchema = z.object({
	habilitado: z.boolean(),
	ambiente: ctributariaAmbienteSchema,
	login: z.string().max(120, "Máximo de 120 caracteres"),
	secret: z.string().max(255, "Máximo de 255 caracteres"),
	aud: z.string().max(120, "Máximo de 120 caracteres"),
	formatoauthheader: ctributariaFormatoAuthHeaderSchema,
	bloquearalteracaomanual: z.boolean(),
	desvincularidtaxaufnaaprovacao: z.boolean(),
	habilitarclassificacaomercadologica: z.boolean(),
	frequenciareenvioperiodico: ctributariaFrequenciaReenvioSchema,
	modoenvionovos: ctributariaModoEnvioNovosSchema,
	horariobuscalotes: z
		.string()
		.regex(/^\d{2}:\d{2}$/, "Informe o horário no formato HH:MM"),
});

export type CtributariaConfiguracaoFormData = z.infer<
	typeof ctributariaConfiguracaoFormSchema
>;

export const ctributariaRecusaFormSchema = z.object({
	motivo: z.string().max(500, "Máximo de 500 caracteres").optional(),
});

export type CtributariaRecusaFormData = z.infer<
	typeof ctributariaRecusaFormSchema
>;

export const ctributariaDesbloqueioFormSchema = z.object({
	motivo: z
		.string()
		.trim()
		.min(1, "Informe o motivo do desbloqueio")
		.max(500, "Máximo de 500 caracteres"),
});

export type CtributariaDesbloqueioFormData = z.infer<
	typeof ctributariaDesbloqueioFormSchema
>;

export const ctributariaConsultaIndividualFormSchema = z
	.object({
		codigo: z.string().max(60, "Máximo de 60 caracteres").optional(),
		ean: z.string().max(30, "Máximo de 30 caracteres").optional(),
	})
	.refine((v) => Boolean(v.codigo?.trim() || v.ean?.trim()), {
		message: "Informe o código interno ou o EAN do produto",
		path: ["codigo"],
	});

export type CtributariaConsultaIndividualFormData = z.infer<
	typeof ctributariaConsultaIndividualFormSchema
>;

export const ctributariaFiltrosGridSchema = z.object({
	somenteDivergentes: z.boolean(),
	statusrevisao: z.string(),
	categoria: z.string(),
	busca: z.string().max(120),
});

export type CtributariaFiltrosGridData = z.infer<
	typeof ctributariaFiltrosGridSchema
>;
