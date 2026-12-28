CREATE TABLE IF NOT EXISTS "ctributariaconfiguracao" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"habilitado" boolean DEFAULT false NOT NULL,
	"ambiente" varchar(20) DEFAULT 'homologacao' NOT NULL,
	"aud" varchar(120),
	"login" varchar(120) NOT NULL,
	"secretcriptografado" text NOT NULL,
	"jwtsecretcriptografado" text,
	"formatoauthheader" varchar(20) DEFAULT 'raw' NOT NULL,
	"tokenjwtcriptografado" text,
	"tokenexpiraem" timestamp(3),
	"bloquearalteracaomanual" boolean DEFAULT true NOT NULL,
	"desvincularidtaxaufnaaprovacao" boolean DEFAULT false NOT NULL,
	"habilitarclassificacaomercadologica" boolean DEFAULT false NOT NULL,
	"frequenciareenvioperiodico" varchar(20) DEFAULT 'mensal' NOT NULL,
	"modoenvionovos" varchar(20) DEFAULT 'diario' NOT NULL,
	"horariobuscalotes" varchar(5) DEFAULT '05:00' NOT NULL,
	"cargainicialconcluida" boolean DEFAULT false NOT NULL,
	"ultimacargainicialem" timestamp(3),
	"ultimoreenvioperiodicoem" timestamp(3),
	"proximoreenvioperiodicoem" timestamp(3),
	"ultimoenviodiarioem" timestamp(3),
	"ultimabuscalotesem" timestamp(3),
	"ultimoerro" text,
	"criadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"atualizadoem" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ctributariaconfiguracao_idempresa_key"
	ON "ctributariaconfiguracao" USING btree ("idempresa");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributariaconfiguracao"
		ADD CONSTRAINT "ctributariaconfiguracao_idempresa_fkey"
		FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ctributariaenvio" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"tipo" varchar(30) NOT NULL,
	"status" varchar(20) NOT NULL,
	"totalitens" integer DEFAULT 0 NOT NULL,
	"itensenviados" integer DEFAULT 0 NOT NULL,
	"itenscomerro" integer DEFAULT 0 NOT NULL,
	"idusuario" text,
	"resumo" jsonb,
	"erro" text,
	"iniciadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"finalizadoem" timestamp(3)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributariaenvio_idempresa_iniciadoem_idx"
	ON "ctributariaenvio" USING btree ("idempresa", "iniciadoem");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributariaenvio_idempresa_status_idx"
	ON "ctributariaenvio" USING btree ("idempresa", "status");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributariaenvio"
		ADD CONSTRAINT "ctributariaenvio_idempresa_fkey"
		FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributariaenvio"
		ADD CONSTRAINT "ctributariaenvio_idusuario_fkey"
		FOREIGN KEY ("idusuario") REFERENCES "public"."usuarios"("id")
		ON DELETE set null ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ctributarialote" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"numerolote" varchar(80) NOT NULL,
	"tamanhototal" integer DEFAULT 0 NOT NULL,
	"ultimaposicaoconfirmada" integer DEFAULT 0 NOT NULL,
	"totalitensrecebidos" integer DEFAULT 0 NOT NULL,
	"itensdivergentes" integer DEFAULT 0 NOT NULL,
	"itensaprovados" integer DEFAULT 0 NOT NULL,
	"itensrecusados" integer DEFAULT 0 NOT NULL,
	"status" varchar(30) NOT NULL,
	"confirmadonaapi" boolean DEFAULT false NOT NULL,
	"confirmadoem" timestamp(3),
	"metadadosapi" jsonb,
	"ultimoerro" text,
	"recebidoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"atualizadoem" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ctributarialote_idempresa_numerolote_key"
	ON "ctributarialote" USING btree ("idempresa", "numerolote");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributarialote_idempresa_status_idx"
	ON "ctributarialote" USING btree ("idempresa", "status");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributarialote"
		ADD CONSTRAINT "ctributarialote_idempresa_fkey"
		FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ctributarialoteitem" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"idlote" text NOT NULL,
	"idproduto" text,
	"codprod" varchar(60) NOT NULL,
	"ean" varchar(20),
	"descricaoapi" varchar(200),
	"posicaolote" integer,
	"statusrevisao" varchar(30) DEFAULT 'PENDENTE' NOT NULL,
	"possuidivergencia" boolean DEFAULT false NOT NULL,
	"camposdivergentes" jsonb NOT NULL,
	"snapshotatual" jsonb NOT NULL,
	"dadosctributaria" jsonb NOT NULL,
	"payloadbruto" jsonb NOT NULL,
	"alertas" jsonb,
	"motivorecusa" text,
	"revisadopor" text,
	"revisadoem" timestamp(3),
	"criadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ctributarialoteitem_idlote_codprod_key"
	ON "ctributarialoteitem" USING btree ("idlote", "codprod");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributarialoteitem_idempresa_statusrevisao_idx"
	ON "ctributarialoteitem" USING btree ("idempresa", "statusrevisao");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributarialoteitem_idempresa_idproduto_idx"
	ON "ctributarialoteitem" USING btree ("idempresa", "idproduto");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ctributarialoteitem_idlote_possuidivergencia_idx"
	ON "ctributarialoteitem" USING btree ("idlote", "possuidivergencia");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributarialoteitem"
		ADD CONSTRAINT "ctributarialoteitem_idempresa_fkey"
		FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributarialoteitem"
		ADD CONSTRAINT "ctributarialoteitem_idlote_fkey"
		FOREIGN KEY ("idlote") REFERENCES "public"."ctributarialote"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributarialoteitem"
		ADD CONSTRAINT "ctributarialoteitem_idproduto_fkey"
		FOREIGN KEY ("idproduto") REFERENCES "public"."produtos"("id")
		ON DELETE set null ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributarialoteitem"
		ADD CONSTRAINT "ctributarialoteitem_revisadopor_fkey"
		FOREIGN KEY ("revisadopor") REFERENCES "public"."usuarios"("id")
		ON DELETE set null ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ctributariaclassificacaomercadologica" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"codigosecao" varchar(30) NOT NULL,
	"descricaosecao" varchar(120) NOT NULL,
	"codigogrupo" varchar(30) NOT NULL,
	"descricaogrupo" varchar(120) NOT NULL,
	"codigosubgrupo" varchar(30) NOT NULL,
	"descricaosubgrupo" varchar(120) NOT NULL,
	"codigofamilia" varchar(30) NOT NULL,
	"descricaofamilia" varchar(120) NOT NULL,
	"payloadbruto" jsonb,
	"criadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"atualizadoem" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ctrib_class_merc_empresa_hierarquia_key"
	ON "ctributariaclassificacaomercadologica" USING btree (
		"idempresa",
		"codigosecao",
		"codigogrupo",
		"codigosubgrupo",
		"codigofamilia"
	);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ctributariaclassificacaomercadologica"
		ADD CONSTRAINT "ctributariaclassificacaomercadologica_idempresa_fkey"
		FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id")
		ON DELETE cascade ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "codigobeneficiofiscal" varchar(12);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "codigobeneficiofiscalentrada" varchar(12);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaicmsdesonerado" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "naturezareceitapiscofins" varchar(10);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotafot" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "cestabasica" boolean DEFAULT false;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaoentrada" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualmvainterestadual" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaostsaida" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributarialeifederal" text;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributarialeiestadual" text;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaibsuf" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaoibsuf" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaefetivaibsuf" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaibsmun" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaoibsmun" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaefetivaibsmun" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaocbs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotaefetivacbs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "cstis" varchar(3);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "classtributariais" varchar(6);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotais" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "origemtributacao" varchar(20) DEFAULT 'MANUAL' NOT NULL;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "tributacaobloqueada" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributariapendenteenvio" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributariaultimoenvioem" timestamp(3);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributariaultimaatualizacaoem" timestamp(3);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "ctributariaultimolote" varchar(80);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "idclassificacaomercadologica" text;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "produtos"
		ADD CONSTRAINT "produtos_idclassificacaomercadologica_fkey"
		FOREIGN KEY ("idclassificacaomercadologica")
		REFERENCES "public"."ctributariaclassificacaomercadologica"("id")
		ON DELETE set null ON UPDATE cascade;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vendapdvitem_idempresa_idproduto_idx"
	ON "vendapdvitem" USING btree ("idempresa", "idproduto");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "movimentoestoque_idempresa_idproduto_data_idx"
	ON "movimentoestoque" USING btree ("idempresa", "idproduto", "data");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "produtos_idempresa_ctrib_pendente_idx"
	ON "produtos" USING btree ("idempresa", "ctributariapendenteenvio")
	WHERE "ctributariapendenteenvio" = true;
