-- Catálogo NCM global (idempresa nulo), no mesmo modelo da CEST.
ALTER TABLE "ncm" ALTER COLUMN "idempresa" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "ncm"
	ADD COLUMN IF NOT EXISTS "datainicio" varchar(10),
	ADD COLUMN IF NOT EXISTS "datafim" varchar(10),
	ADD COLUMN IF NOT EXISTS "ato" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ncm_codigo_global_uidx"
	ON "ncm" ("codigo")
	WHERE "idempresa" IS NULL;
