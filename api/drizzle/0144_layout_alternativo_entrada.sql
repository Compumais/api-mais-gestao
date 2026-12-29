ALTER TABLE "configuracao_nota_entrada" ADD COLUMN IF NOT EXISTS "layoutalternativoentrada" smallint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "produtofornecedor" ADD COLUMN IF NOT EXISTS "fatorconversao" varchar(20);
