CREATE TABLE IF NOT EXISTS "configuracao_nota_entrada" (
	"id" text PRIMARY KEY NOT NULL,
	"idempresa" text NOT NULL,
	"sugestoesvinculoproduto" smallint DEFAULT 1 NOT NULL,
	"obrigatoriedadeprecovenda" smallint DEFAULT 1 NOT NULL,
	"atualizadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "configuracao_nota_entrada_idempresa_fkey" FOREIGN KEY ("idempresa") REFERENCES "empresas"("id") ON DELETE cascade ON UPDATE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "configuracao_nota_entrada_idempresa_key" ON "configuracao_nota_entrada" ("idempresa");
