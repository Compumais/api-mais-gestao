export const SCHEMA_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS config (
	chave TEXT PRIMARY KEY NOT NULL,
	valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessao (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	token TEXT,
	userid TEXT,
	username TEXT,
	idempresa TEXT,
	nomeempresa TEXT,
	roles TEXT,
	modulogourmet TEXT,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usuario_cache (
	id TEXT PRIMARY KEY NOT NULL,
	email TEXT NOT NULL,
	nome TEXT NOT NULL,
	password_hash TEXT,
	perfil TEXT NOT NULL DEFAULT '[]',
	ativo INTEGER NOT NULL DEFAULT 1,
	empresas_json TEXT NOT NULL DEFAULT '[]',
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grupo (
	id TEXT PRIMARY KEY NOT NULL,
	nome TEXT NOT NULL,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grupo_gourmet (
	id TEXT PRIMARY KEY NOT NULL,
	nome TEXT NOT NULL,
	caminhoimagem TEXT,
	imagemremota TEXT,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS impressora_grupo_gourmet (
	idgrupogourmet TEXT PRIMARY KEY NOT NULL,
	impressora_nome TEXT NOT NULL DEFAULT '',
	destino TEXT NOT NULL DEFAULT 'sistema',
	host TEXT NOT NULL DEFAULT '',
	porta INTEGER NOT NULL DEFAULT 9100
);

CREATE TABLE IF NOT EXISTS produto_cache (
	id TEXT PRIMARY KEY NOT NULL,
	descricao TEXT NOT NULL,
	preco DOUBLE PRECISION NOT NULL DEFAULT 0,
	unidademedida TEXT,
	idunidademedida TEXT,
	pesavel INTEGER NOT NULL DEFAULT 0,
	ean TEXT,
	codigo INTEGER,
	idgrupo TEXT,
	idgrupogourmet TEXT,
	espizza INTEGER NOT NULL DEFAULT 0,
	imagem TEXT,
	caminhoimagem TEXT,
	imagemremota TEXT,
	ncm TEXT,
	cest TEXT,
	cfop TEXT,
	cst TEXT,
	csosn TEXT,
	origem INTEGER,
	aliquotaicms TEXT,
	pis_cst TEXT,
	aliquotapis TEXT,
	cofins_cst TEXT,
	aliquotacofins TEXT,
	inativo INTEGER NOT NULL DEFAULT 0,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS atalho (
	ordem INTEGER NOT NULL,
	idproduto TEXT NOT NULL,
	PRIMARY KEY (ordem)
);

CREATE TABLE IF NOT EXISTS cliente (
	id TEXT PRIMARY KEY NOT NULL,
	nome TEXT NOT NULL,
	razaosocial TEXT,
	cnpjcpf TEXT,
	telefone TEXT,
	email TEXT,
	inativo INTEGER NOT NULL DEFAULT 0,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bandeira_cartao (
	id TEXT PRIMARY KEY NOT NULL,
	codigo TEXT,
	descricao TEXT NOT NULL,
	inativo INTEGER NOT NULL DEFAULT 0,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meio_pagamento (
	id TEXT PRIMARY KEY NOT NULL,
	descricao TEXT NOT NULL,
	formapagamentonfe TEXT,
	aprazo INTEGER NOT NULL DEFAULT 0,
	inativo INTEGER NOT NULL DEFAULT 0,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS caixa_turno (
	id TEXT PRIMARY KEY NOT NULL,
	idempresa TEXT NOT NULL,
	numeropdv INTEGER NOT NULL DEFAULT 1,
	idusuario TEXT,
	username TEXT,
	abertoem TEXT NOT NULL,
	fechadoem TEXT,
	valorabertura DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorfechamento DOUBLE PRECISION,
	status TEXT NOT NULL DEFAULT 'aberto',
	idremoto TEXT,
	sync_status TEXT NOT NULL DEFAULT 'pendente'
);

CREATE TABLE IF NOT EXISTS sangria_caixa (
	id TEXT PRIMARY KEY NOT NULL,
	idcaixaturno TEXT NOT NULL,
	idempresa TEXT NOT NULL,
	numeropdv INTEGER NOT NULL,
	idusuario TEXT,
	username TEXT,
	valor DOUBLE PRECISION NOT NULL,
	motivo TEXT,
	criadoem TEXT NOT NULL,
	sync_status TEXT NOT NULL DEFAULT 'pendente'
);

CREATE TABLE IF NOT EXISTS mesa (
	numero INTEGER PRIMARY KEY NOT NULL,
	status TEXT NOT NULL DEFAULT 'livre',
	idconta TEXT,
	nomecliente TEXT
);

CREATE TABLE IF NOT EXISTS conta_mesa (
	id TEXT PRIMARY KEY NOT NULL,
	numero_mesa INTEGER NOT NULL,
	idempresa TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'aberta',
	nomecliente TEXT,
	abertoem TEXT NOT NULL,
	fechadoem TEXT,
	valortotal DOUBLE PRECISION NOT NULL DEFAULT 0,
	numeropessoas INTEGER NOT NULL DEFAULT 1,
	valordesconto DOUBLE PRECISION NOT NULL DEFAULT 0,
	valoracrescimo DOUBLE PRECISION NOT NULL DEFAULT 0,
	valortaxaservico DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorcouvert DOUBLE PRECISION NOT NULL DEFAULT 0,
	taxa_ativa INTEGER NOT NULL DEFAULT 0,
	modalidade TEXT NOT NULL DEFAULT 'mesa',
	telefone TEXT,
	endereco TEXT,
	bairro TEXT,
	complemento TEXT,
	referencia TEXT,
	valorentrega DOUBLE PRECISION NOT NULL DEFAULT 0,
	status_entrega TEXT,
	senha_chamada TEXT,
	idcliente TEXT,
	orderidintegracao TEXT,
	obs TEXT,
	idremoto TEXT,
	sync_status TEXT NOT NULL DEFAULT 'pendente'
);

CREATE TABLE IF NOT EXISTS cliente_pdv (
	id TEXT PRIMARY KEY NOT NULL,
	nome TEXT NOT NULL,
	telefone TEXT,
	cnpjcpf TEXT,
	endereco TEXT,
	bairro TEXT,
	complemento TEXT,
	referencia TEXT,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item_conta (
	id TEXT PRIMARY KEY NOT NULL,
	idconta TEXT NOT NULL,
	idproduto TEXT NOT NULL,
	descricao TEXT NOT NULL,
	quantidade DOUBLE PRECISION NOT NULL,
	precounitario DOUBLE PRECISION NOT NULL,
	precototal DOUBLE PRECISION NOT NULL,
	observacao TEXT,
	pago INTEGER NOT NULL DEFAULT 0,
	criadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pedido_fila (
	id TEXT PRIMARY KEY NOT NULL,
	client_order_id TEXT NOT NULL,
	idconta TEXT NOT NULL,
	numero_mesa INTEGER NOT NULL,
	nomecliente TEXT,
	idproduto TEXT NOT NULL,
	descricao TEXT NOT NULL,
	quantidade DOUBLE PRECISION NOT NULL,
	observacao TEXT,
	observacao_pedido TEXT,
	mesa_fisica TEXT,
	localizacao TEXT,
	garcom TEXT,
	status TEXT NOT NULL DEFAULT 'pendente',
	criadoem TEXT NOT NULL,
	entregueem TEXT
);

CREATE TABLE IF NOT EXISTS venda (
	id TEXT PRIMARY KEY NOT NULL,
	idempresa TEXT NOT NULL,
	numeropdv INTEGER NOT NULL DEFAULT 1,
	origem TEXT NOT NULL DEFAULT 'rapida',
	idconta TEXT,
	status TEXT NOT NULL DEFAULT 'fechada',
	meio_pagamento TEXT NOT NULL,
	valortotal DOUBLE PRECISION NOT NULL,
	valordinheiro DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorpix DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorcartao DOUBLE PRECISION NOT NULL DEFAULT 0,
	valortroco DOUBLE PRECISION NOT NULL DEFAULT 0,
	valordesconto DOUBLE PRECISION NOT NULL DEFAULT 0,
	valoracrescimo DOUBLE PRECISION NOT NULL DEFAULT 0,
	valortaxaservico DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorcouvert DOUBLE PRECISION NOT NULL DEFAULT 0,
	valorentrega DOUBLE PRECISION NOT NULL DEFAULT 0,
	criadoem TEXT NOT NULL,
	idremoto TEXT,
	sync_status TEXT NOT NULL DEFAULT 'pendente',
	nfce_status TEXT NOT NULL DEFAULT 'nenhuma',
	idnfce_local TEXT,
	nfce_sync_em TEXT,
	idcliente TEXT,
	nomecliente TEXT,
	cnpjcpf TEXT
);

CREATE TABLE IF NOT EXISTS item_venda (
	id TEXT PRIMARY KEY NOT NULL,
	idvenda TEXT NOT NULL,
	idproduto TEXT NOT NULL,
	descricao TEXT NOT NULL,
	quantidade DOUBLE PRECISION NOT NULL,
	precounitario DOUBLE PRECISION NOT NULL,
	precototal DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS conta_pagamento (
	id TEXT PRIMARY KEY NOT NULL,
	idconta TEXT NOT NULL,
	meio TEXT NOT NULL,
	valor DOUBLE PRECISION NOT NULL,
	nsu TEXT,
	autorizacao TEXT,
	bandeira TEXT,
	status TEXT NOT NULL DEFAULT 'ok',
	criadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pagamento (
	id TEXT PRIMARY KEY NOT NULL,
	idvenda TEXT NOT NULL,
	meio TEXT NOT NULL,
	valor DOUBLE PRECISION NOT NULL,
	nsu TEXT,
	autorizacao TEXT,
	bandeira TEXT,
	status TEXT NOT NULL DEFAULT 'ok',
	descricao TEXT,
	formapagamentonfe TEXT,
	idtipodocumentofinanceiro TEXT,
	aprazo INTEGER NOT NULL DEFAULT 0,
	criadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS nfce_local (
	id TEXT PRIMARY KEY NOT NULL,
	idvenda TEXT NOT NULL,
	serie INTEGER NOT NULL,
	numero INTEGER NOT NULL,
	ambiente INTEGER NOT NULL DEFAULT 2 CHECK (ambiente IN (1, 2)),
	chave TEXT,
	tpemis INTEGER NOT NULL DEFAULT 1,
	status TEXT NOT NULL DEFAULT 'pendente',
	xml TEXT,
	qrcode TEXT,
	protocolo TEXT,
	motivo_contingencia TEXT,
	data_contingencia TEXT,
	xml_sha256 TEXT,
	xml_autorizado TEXT,
	revisao_manual INTEGER NOT NULL DEFAULT 0,
	ultimo_erro TEXT,
	transmitida INTEGER NOT NULL DEFAULT 0,
	criadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS numeracao_nfce (
	id INTEGER PRIMARY KEY CHECK (id IN (1, 2)),
	serie INTEGER NOT NULL DEFAULT 1,
	proximo_numero INTEGER NOT NULL DEFAULT 1,
	csc_id TEXT,
	csc_token TEXT,
	cnpj TEXT,
	uf TEXT,
	ambiente INTEGER NOT NULL CHECK (ambiente IN (1, 2) AND ambiente = id),
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox (
	id TEXT PRIMARY KEY NOT NULL,
	tipo TEXT NOT NULL,
	payload TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pendente',
	tentativas INTEGER NOT NULL DEFAULT 0,
	ultimo_erro TEXT,
	idempotency_key TEXT,
	prioridade INTEGER NOT NULL DEFAULT 100,
	proxima_tentativa TEXT,
	classificacao_erro TEXT,
	bloqueado_ate TEXT,
	worker_id TEXT,
	criadoem TEXT NOT NULL,
	processadoem TEXT
);

CREATE TABLE IF NOT EXISTS sync_meta (
	chave TEXT PRIMARY KEY NOT NULL,
	valor TEXT NOT NULL,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_sessao (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	status TEXT NOT NULL DEFAULT 'desconectado',
	ultimo_qr TEXT,
	ultimo_erro TEXT,
	atualizadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_conversa (
	id TEXT PRIMARY KEY NOT NULL,
	idconta TEXT,
	telefone_e164 TEXT NOT NULL,
	nao_lidas INTEGER NOT NULL DEFAULT 0,
	ultima_mensagem_em TEXT,
	criadoem TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'aberta'
);

CREATE TABLE IF NOT EXISTS whatsapp_mensagem (
	id TEXT PRIMARY KEY NOT NULL,
	idconversa TEXT NOT NULL,
	direcao TEXT NOT NULL,
	corpo TEXT NOT NULL,
	status_envio TEXT,
	wa_message_id TEXT,
	lida INTEGER NOT NULL DEFAULT 0,
	criadoem TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vistoria_conta (
	id TEXT PRIMARY KEY NOT NULL,
	acao TEXT NOT NULL,
	idconta TEXT NOT NULL,
	numero_mesa INTEGER NOT NULL DEFAULT 0,
	nomecliente TEXT,
	usuario TEXT NOT NULL,
	origem TEXT NOT NULL DEFAULT 'pdv',
	iditem TEXT,
	descricao TEXT,
	quantidade DOUBLE PRECISION,
	precounitario DOUBLE PRECISION,
	precototal DOUBLE PRECISION,
	valortotal DOUBLE PRECISION,
	detalhe TEXT,
	criadoem TEXT NOT NULL
);
`;

/**
 * Índices são aplicados separadamente das tabelas porque alguns referenciam
 * colunas adicionadas por migração leve (ver aplicarMigracoesLeves em
 * database.ts) — se um banco local antigo já tiver a tabela sem a coluna
 * nova, a criação do índice precisa rodar só depois da migração.
 */
export const SCHEMA_INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status, criadoem);
CREATE INDEX IF NOT EXISTS idx_outbox_processamento ON outbox(status, proxima_tentativa, prioridade, criadoem);
CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_idempotencia_pendente
	ON outbox(idempotency_key)
	WHERE idempotency_key IS NOT NULL AND status IN ('pendente', 'processando');
CREATE INDEX IF NOT EXISTS idx_venda_criadoem ON venda(criadoem DESC);
CREATE INDEX IF NOT EXISTS idx_produto_descricao ON produto_cache(descricao);
CREATE INDEX IF NOT EXISTS idx_produto_grupo ON produto_cache(idgrupo);
CREATE INDEX IF NOT EXISTS idx_produto_grupo_gourmet ON produto_cache(idgrupogourmet);
CREATE INDEX IF NOT EXISTS idx_produto_ean ON produto_cache(ean);
CREATE INDEX IF NOT EXISTS idx_produto_codigo ON produto_cache(codigo);
CREATE INDEX IF NOT EXISTS idx_conta_status ON conta_mesa(status);
CREATE INDEX IF NOT EXISTS idx_pedido_fila_status ON pedido_fila(status, criadoem);
CREATE INDEX IF NOT EXISTS idx_pedido_fila_client ON pedido_fila(client_order_id);
CREATE INDEX IF NOT EXISTS idx_pagamento_idvenda ON pagamento(idvenda);
CREATE INDEX IF NOT EXISTS idx_conta_pagamento_idconta ON conta_pagamento(idconta);
CREATE INDEX IF NOT EXISTS idx_item_conta_pago ON item_conta(idconta, pago);
CREATE INDEX IF NOT EXISTS idx_cliente_nome ON cliente(nome);
CREATE INDEX IF NOT EXISTS idx_cliente_cnpjcpf ON cliente(cnpjcpf);
CREATE INDEX IF NOT EXISTS idx_bandeira_descricao ON bandeira_cartao(descricao);
CREATE INDEX IF NOT EXISTS idx_meio_pagamento_descricao ON meio_pagamento(descricao);
CREATE INDEX IF NOT EXISTS idx_conta_mesa_modalidade ON conta_mesa(modalidade, status);
CREATE INDEX IF NOT EXISTS idx_vistoria_conta_criadoem ON vistoria_conta(criadoem DESC);
CREATE INDEX IF NOT EXISTS idx_vistoria_conta_acao ON vistoria_conta(acao, criadoem DESC);
CREATE INDEX IF NOT EXISTS idx_vistoria_conta_numero ON vistoria_conta(numero_mesa, criadoem DESC);
CREATE INDEX IF NOT EXISTS idx_cliente_pdv_telefone ON cliente_pdv(telefone);
CREATE INDEX IF NOT EXISTS idx_cliente_pdv_nome ON cliente_pdv(nome);
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversa_telefone ON whatsapp_conversa(telefone_e164);
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversa_idconta ON whatsapp_conversa(idconta);
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_conversa_idconta_unica
	ON whatsapp_conversa(idconta)
	WHERE idconta IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversa_telefone_status
	ON whatsapp_conversa(telefone_e164, status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_mensagem_conversa ON whatsapp_mensagem(idconversa, criadoem);
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_cache_email ON usuario_cache (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_usuario_cache_nome ON usuario_cache (LOWER(nome));
CREATE INDEX IF NOT EXISTS idx_sangria_caixaturno ON sangria_caixa(idcaixaturno);
CREATE INDEX IF NOT EXISTS idx_sangria_criadoem ON sangria_caixa(criadoem DESC);
`;
