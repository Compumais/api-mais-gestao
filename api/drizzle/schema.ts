import {
	integer,
	pgTable,
	text,
	timestamp,
	varchar,
} from "drizzle-orm/pg-core";

export const prismaMigrations = pgTable("_prisma_migrations", {
	id: varchar({ length: 36 }).primaryKey().notNull(),
	checksum: varchar({ length: 64 }).notNull(),
	finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
	migrationName: varchar("migration_name", { length: 255 }).notNull(),
	logs: text(),
	rolledBackAt: timestamp("rolled_back_at", {
		withTimezone: true,
		mode: "string",
	}),
	startedAt: timestamp("started_at", { withTimezone: true, mode: "string" })
		.defaultNow()
		.notNull(),
	appliedStepsCount: integer("applied_steps_count").default(0).notNull(),
});

export * from "./tables/ajuda-posts.js";
export * from "./tables/ajuda-post-reacoes.js";
export * from "./tables/apuracao-efd-ajuste.js";
export * from "./tables/area.js";
export * from "./tables/assinaturas.js";
export * from "./tables/atalho-pdv.js";
export * from "./tables/audit-logs.js";
export * from "./tables/automacao.js";
export * from "./tables/banco.js";
export * from "./tables/banco-imagem-codigo.js";
export * from "./tables/banco-imagem-grupo.js";
export * from "./tables/banco-imagem-produto.js";
export * from "./tables/bandeira-cartao.js";
export * from "./tables/bi-consulta.js";
export * from "./tables/bi-dashboard-layout.js";
export * from "./tables/bi-widget.js";
export * from "./tables/apropriacao-centro-custo.js";
export * from "./tables/budget-centro-custo.js";
export * from "./tables/budget.js";
export * from "./tables/config-financeiro-empresa.js";
export * from "./tables/criterio-rateio-linha.js";
export * from "./tables/criterio-rateio.js";
export * from "./tables/cardapio-delivery.js";
export * from "./tables/centro-custo.js";
export * from "./tables/certificado-digital.js";
export * from "./tables/cest.js";
export * from "./tables/cfop.js";
export * from "./tables/cfop-depara.js";
export * from "./tables/cfop-padrao.js";
export * from "./tables/clientes-asaas.js";
export * from "./tables/codigo-reduzido-conta-contabil.js";
export * from "./tables/condicao-pagamento.js";
export * from "./tables/configuracao-email-smtp.js";
export * from "./tables/configuracao-nota-entrada.js";
export * from "./tables/configuracao-ordem-servico.js";
export * from "./tables/configuracao-pdv.js";
export * from "./tables/configuracao-plataforma.js";
export * from "./tables/configuracoes.js";
export * from "./tables/configuracoes-usuario.js";
export * from "./tables/conta-contabil.js";
export * from "./tables/conta-corrente.js";
export * from "./tables/conta-corrente-lancamento.js";
export * from "./tables/conta-mesa.js";
export * from "./tables/conta-mesa-item.js";
export * from "./tables/contabilidade-empresa.js";
export * from "./tables/contas.js";
export * from "./tables/contrato.js";
export * from "./tables/contrato-cobranca.js";
export * from "./tables/contrato-faturamento-lote.js";
export * from "./tables/cotacao-compra.js";
export * from "./tables/cotacao-compra-item.js";
export * from "./tables/cotacao-compra-proposta.js";
export * from "./tables/cotacao-compra-proposta-item.js";
export * from "./tables/custo-produto.js";
export * from "./tables/ctributaria-classificacao-mercadologica.js";
export * from "./tables/ctributaria-configuracao.js";
export * from "./tables/ctributaria-envio.js";
export * from "./tables/ctributaria-lote.js";
export * from "./tables/ctributaria-lote-item.js";
export * from "./tables/precificacao-rtc.js";
export * from "./tables/dav.js";
export * from "./tables/dav-item.js";
export * from "./tables/dav-item-lote.js";
export * from "./tables/departamento.js";
export * from "./tables/dominio-envio.js";
export * from "./tables/dominio-integracao.js";
export * from "./tables/empresa-fiscal.js";
export * from "./tables/empresa-nfe-sync.js";
export * from "./tables/empresas.js";
export * from "./tables/enquatramento-ipi.js";
export * from "./tables/entidade.js";
export * from "./tables/equipamento.js";
export * from "./tables/locacao.js";
export * from "./tables/locacao-item.js";
export * from "./tables/entidade-conta-contabil.js";
export * from "./tables/fator-conversao.js";
export * from "./tables/features-saas.js";
export * from "./tables/fechamento-caixa.js";
export * from "./tables/ficha-producao.js";
export * from "./tables/ficha-producao-item.js";
export * from "./tables/financeiro.js";
export * from "./tables/financeiro-lancamento.js";
export * from "./tables/grupo-gourmet.js";
export * from "./tables/hierarquia.js";
export * from "./tables/ibpt-aliquota.js";
export * from "./tables/informativos.js";
export * from "./tables/integracao-contabil-configuracao.js";
export * from "./tables/inventario-fiscal.js";
export * from "./tables/local-estoque.js";
export * from "./tables/local-retirada.js";
export * from "./tables/lote.js";
export * from "./tables/marca.js";
export * from "./tables/metas-dashboard.js";
export * from "./tables/modelo-impressao-ordem-servico.js";
export * from "./tables/modelo-impressao-pedido.js";
export * from "./tables/modulos-saas.js";
export * from "./tables/motivo-baixa-financeiro.js";
export * from "./tables/motivo-rebaixa.js";
export * from "./tables/movimento-estoque.js";
export * from "./tables/ncm.js";
export * from "./tables/nfce-configuracao.js";
export * from "./tables/nfe-configuracao.js";
export * from "./tables/nfe-inbound-documento.js";
export * from "./tables/nfe-serie.js";
export * from "./tables/nfse-configuracao.js";
export * from "./tables/nfse-serie.js";
export * from "./tables/nota-fiscal.js";
export * from "./tables/nota-fiscal-item.js";
export * from "./tables/nota-fiscal-item-lote.js";
export * from "./tables/nota-fiscal-xml.js";
export * from "./tables/notificacoes.js";
export * from "./tables/objeto.js";
export * from "./tables/operacao-fiscal.js";
export * from "./tables/ordem-servico.js";
export * from "./tables/ordem-servico-evento.js";
export * from "./tables/ordem-servico-faturamento.js";
export * from "./tables/ordem-servico-item.js";
export * from "./tables/ordem-servico-item-lote.js";
export * from "./tables/parametrizacao-tributos.js";
export * from "./tables/pedido-compra.js";
export * from "./tables/pedido-cardapio-delivery.js";
export * from "./tables/pedido-compra-item.js";
export * from "./tables/plano-contas.js";
export * from "./tables/plano-contas-conta-contabil.js";
export * from "./tables/plano-saas-features.js";
export * from "./tables/planos-saas.js";
export * from "./tables/prioridades.js";
export * from "./tables/produto-fornecedor.js";
export * from "./tables/produto-imagem.js";
export * from "./tables/produto-relatorio-estruturas.js";
export * from "./tables/produtos.js";
export * from "./tables/receita-sem-contribuicao.js";
export * from "./tables/registro-producao.js";
export * from "./tables/registro-producao-item.js";
export * from "./tables/regra-fiscal.js";
export * from "./tables/remessa-bancaria.js";
export * from "./tables/remessa-bancaria-item.js";
export * from "./tables/retorno-bancario.js";
export * from "./tables/retorno-bancario-item.js";
export * from "./tables/conciliacao-cielo.js";
export * from "./tables/conciliacao-cielo-item.js";
export * from "./tables/saldo-estoque.js";
export * from "./tables/servicos-nfse.js";
export * from "./tables/sessoes.js";
export * from "./tables/tarefa-execucao.js";
export * from "./tables/taxauf.js";
export * from "./tables/terminal-pdv.js";
export * from "./tables/tipo-cobranca.js";
export * from "./tables/grupo-contrato.js";
export * from "./tables/tipo-contrato.js";
export * from "./tables/tipo-documento-financeiro.js";
export * from "./tables/tipo-ordem-servico-evento.js";
export * from "./tables/tipo-problema.js";
export * from "./tables/unidade-medida.js";
export * from "./tables/usuario-empresa.js";
export * from "./tables/usuario-modulos.js";
export * from "./tables/usuarios.js";
export * from "./tables/venda-pdv-item.js";
export * from "./tables/venda-pdv-pagamento.js";
export * from "./tables/vendas-pdv-gourmet.js";
export * from "./tables/verificacoes.js";
