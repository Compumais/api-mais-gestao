ALTER TABLE "configuracao_pdv"
	ADD COLUMN IF NOT EXISTS "emitirnfe55cnpj" smallint DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "vendapdvgourmet"
	ADD COLUMN IF NOT EXISTS "idnotafiscalnfe" text,
	ADD COLUMN IF NOT EXISTS "modelodocumentofiscal" varchar(2);
