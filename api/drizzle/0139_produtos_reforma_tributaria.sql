ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaoibs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualreducaocbs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotibsuf" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotibsmun" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualdiferimentoibs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualdiferimentocbs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualcreditopresumidoibs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "percentualcreditopresumidocbs" numeric(7, 4);
--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN IF NOT EXISTS "aliquotacbsnominal" numeric(7, 4);
