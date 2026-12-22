ALTER TABLE "nfeconfiguracao" ALTER COLUMN "schema" SET DEFAULT 'PL_010i';
--> statement-breakpoint
ALTER TABLE "nfceconfiguracao" ALTER COLUMN "schema" SET DEFAULT 'PL_010i';
--> statement-breakpoint
UPDATE "nfeconfiguracao" SET "schema" = 'PL_010i' WHERE "schema" = 'PL_010_V1.30';
--> statement-breakpoint
UPDATE "nfceconfiguracao" SET "schema" = 'PL_010i' WHERE "schema" = 'PL_010_V1.30';
