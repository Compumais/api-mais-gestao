-- IBS/CBS e cClassTrib da NF-e de entrada. Colunas nulas preservam notas antigas.
ALTER TABLE "notafiscal"
	ADD COLUMN IF NOT EXISTS "baseibscbs" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "valoribsuf" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "valoribsmun" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "valoribs" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "valorcbs" numeric(12, 2);
--> statement-breakpoint
ALTER TABLE "notafiscalitem"
	ADD COLUMN IF NOT EXISTS "cstibs" varchar(3),
	ADD COLUMN IF NOT EXISTS "classtributariaibs" varchar(10),
	ADD COLUMN IF NOT EXISTS "baseibscbs" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "aliquotibsuf" numeric(7, 4),
	ADD COLUMN IF NOT EXISTS "valoribsuf" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "aliquotibsmun" numeric(7, 4),
	ADD COLUMN IF NOT EXISTS "valoribsmun" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "valoribs" numeric(12, 2),
	ADD COLUMN IF NOT EXISTS "aliquotacbs" numeric(7, 4),
	ADD COLUMN IF NOT EXISTS "valorcbs" numeric(12, 2);
