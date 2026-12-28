import type {
	ctributariaclassificacaomercadologica,
	ctributariaconfiguracao,
	ctributariaenvio,
	ctributarialote,
	ctributarialoteitem,
} from "@/repositories/schema.js";

export type CtributariaAmbiente = "homologacao" | "producao";
export type CtributariaFormatoAuthHeader = "raw" | "bearer";
export type CtributariaFrequenciaReenvio = "semanal" | "quinzenal" | "mensal";
export type CtributariaModoEnvioNovos = "diario" | "imediato";
export type CtributariaOrigemTributacao = "MANUAL" | "CTRIBUTARIA";

export type CtributariaEnvioTipo =
	| "CARGA_INICIAL"
	| "PERIODICO"
	| "DIARIO"
	| "IMEDIATO"
	| "MANUAL"
	| "HOMOLOGACAO_5_2";

export type CtributariaEnvioStatus =
	| "PENDENTE"
	| "ENVIANDO"
	| "CONCLUIDO"
	| "PARCIAL"
	| "ERRO";

export type CtributariaLoteStatus =
	| "RECEBENDO"
	| "AGUARDANDO_REVISAO"
	| "PARCIALMENTE_REVISADO"
	| "CONCLUIDO"
	| "ERRO";

export type CtributariaStatusRevisaoItem =
	| "PENDENTE"
	| "SEM_DIVERGENCIA"
	| "APROVADO"
	| "RECUSADO"
	| "REVERTIDO"
	| "PRODUTO_NAO_ENCONTRADO"
	| "ERRO_APLICACAO";

export type CtributariaConfiguracao =
	typeof ctributariaconfiguracao.$inferSelect;
export type NovaCtributariaConfiguracao =
	typeof ctributariaconfiguracao.$inferInsert;

export type CtributariaEnvio = typeof ctributariaenvio.$inferSelect;
export type NovoCtributariaEnvio = typeof ctributariaenvio.$inferInsert;

export type CtributariaLote = typeof ctributarialote.$inferSelect;
export type NovoCtributariaLote = typeof ctributarialote.$inferInsert;

export type CtributariaLoteItem = typeof ctributarialoteitem.$inferSelect;
export type NovoCtributariaLoteItem = typeof ctributarialoteitem.$inferInsert;

export type CtributariaClassificacaoMercadologica =
	typeof ctributariaclassificacaomercadologica.$inferSelect;
export type NovaCtributariaClassificacaoMercadologica =
	typeof ctributariaclassificacaomercadologica.$inferInsert;

export type DiagnosticoPreEnvioCtributaria = {
	ativos: number;
	elegiveis12Meses: number;
	pendentesEnvio: number;
	semCodigo: number;
	semNcm: number;
	semEanOuSemGtin: number;
	bloqueadosCtributaria: number;
};
