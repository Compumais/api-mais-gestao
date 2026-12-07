ALTER TABLE "ajuda_posts" ADD COLUMN IF NOT EXISTS "categoria" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ajuda_posts_categoria_idx" ON "ajuda_posts" USING btree ("categoria");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ajuda_post_reacoes" (
	"id" text PRIMARY KEY NOT NULL,
	"postid" text NOT NULL,
	"usuarioid" text NOT NULL,
	"tipo" text NOT NULL,
	"criadoem" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"atualizadoem" timestamp(3) NOT NULL,
	CONSTRAINT "ajuda_post_reacoes_tipo_chk" CHECK ("tipo" IN ('like', 'dislike')),
	CONSTRAINT "ajuda_post_reacoes_postid_fkey" FOREIGN KEY ("postid") REFERENCES "public"."ajuda_posts"("id") ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ajuda_post_reacoes_usuarioid_fkey" FOREIGN KEY ("usuarioid") REFERENCES "public"."usuarios"("id") ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ajuda_post_reacoes_post_usuario_uidx" ON "ajuda_post_reacoes" USING btree ("postid","usuarioid");
