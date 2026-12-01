ALTER TABLE "empresafiscal" ADD COLUMN IF NOT EXISTS "cativsn" varchar(2);--> statement-breakpoint
ALTER TABLE "empresafiscal" ADD COLUMN IF NOT EXISTS "anexossimples" varchar(32);--> statement-breakpoint
ALTER TABLE "empresafiscal" ADD COLUMN IF NOT EXISTS "fatorrsimples" varchar(5);--> statement-breakpoint
ALTER TABLE "empresafiscal" ADD COLUMN IF NOT EXISTS "pibssn" varchar(40);--> statement-breakpoint
ALTER TABLE "empresafiscal" ADD COLUMN IF NOT EXISTS "pcbssn" varchar(40);
