CREATE TABLE IF NOT EXISTS "precificacaortc" (
	"id" text PRIMARY KEY NOT NULL,
	"idproduto" text NOT NULL,
	"idempresa" text NOT NULL,
	"idusuario" text,
	"precovenda" numeric(21, 10) NOT NULL,
	"basecalculo" numeric(21, 10) NOT NULL,
	"valoriibsuf" numeric(21, 10) NOT NULL,
	"valoriibsmun" numeric(21, 10) NOT NULL,
	"valoriibs" numeric(21, 10) NOT NULL,
	"valorcbs" numeric(21, 10) NOT NULL,
	"total" numeric(21, 10) NOT NULL,
	"datafatogerador" varchar(10) NOT NULL,
	"simulado" smallint DEFAULT 0 NOT NULL,
	"criadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "fk_precificacao_rtc_produto" FOREIGN KEY ("idproduto") REFERENCES "public"."produtos"("id") ON UPDATE cascade ON DELETE cascade,
	CONSTRAINT "fk_precificacao_rtc_empresa" FOREIGN KEY ("idempresa") REFERENCES "public"."empresas"("id") ON UPDATE cascade ON DELETE cascade,
	CONSTRAINT "fk_precificacao_rtc_usuario" FOREIGN KEY ("idusuario") REFERENCES "public"."usuarios"("id") ON UPDATE cascade ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "precificacaortc_produto_idx" ON "precificacaortc" USING btree ("idproduto","criadoem");
