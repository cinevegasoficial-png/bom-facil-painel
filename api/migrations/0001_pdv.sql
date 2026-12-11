-- PDV (frente de caixa) · banco D1 (binding PDV)
-- Toda tabela tem "loja" = id do cliente do painel: uma loja nunca enxerga a outra.
-- Dinheiro sempre em centavos (inteiro, sem erro de arredondamento). Datas em milissegundos.

CREATE TABLE config (
  loja TEXT PRIMARY KEY,
  json TEXT NOT NULL DEFAULT '{}'
);

-- vendedores e gerentes; o PIN fica só como código (sha256 com sal próprio)
CREATE TABLE usuarios (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  nome TEXT NOT NULL,
  pap TEXT NOT NULL DEFAULT 'vendedor',        -- vendedor | gerente
  pin_sal TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  com_bp INTEGER NOT NULL DEFAULT 0,          -- comissão em centésimos de % (300 = 3%)
  meta_c INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  erros INTEGER NOT NULL DEFAULT 0,
  bloq_ate INTEGER NOT NULL DEFAULT 0,
  criado INTEGER NOT NULL
);
CREATE INDEX usuarios_loja ON usuarios(loja);

CREATE TABLE produtos (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  nome TEXT NOT NULL,
  cat TEXT NOT NULL DEFAULT '',
  preco_c INTEGER NOT NULL DEFAULT 0,
  ncm TEXT NOT NULL DEFAULT '',
  extra TEXT NOT NULL DEFAULT '{}',           -- garantia, nome discreto, pede série...
  ativo INTEGER NOT NULL DEFAULT 1,
  atualizado INTEGER NOT NULL
);
CREATE INDEX produtos_loja ON produtos(loja);

-- opção vendável do produto (P · Preta, 128 GB...). Produto sem opções tem uma opção de nome ''.
-- estoque NULL = sem controle de estoque
CREATE TABLE opcoes (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  prod TEXT NOT NULL,
  nome TEXT NOT NULL DEFAULT '',
  cod TEXT NOT NULL DEFAULT '',                -- código de barras
  estoque INTEGER,
  reservado INTEGER NOT NULL DEFAULT 0,        -- pedidos do catálogo ainda não concluídos (fase 4)
  conferir INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX opcoes_prod ON opcoes(loja, prod);
CREATE INDEX opcoes_cod ON opcoes(loja, cod);

CREATE TABLE est_movs (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  opcao TEXT NOT NULL,
  tipo TEXT NOT NULL,                          -- venda | entrada | correcao | cancelamento
  qtd INTEGER NOT NULL,                        -- quanto mudou (+ ou -)
  ref TEXT NOT NULL DEFAULT '',
  obs TEXT NOT NULL DEFAULT '',
  usuario TEXT NOT NULL DEFAULT '',
  t INTEGER NOT NULL
);
CREATE INDEX est_movs_op ON est_movs(loja, opcao, t);

CREATE TABLE clientes (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  nome TEXT NOT NULL,
  tel TEXT NOT NULL DEFAULT '',
  vend TEXT,                                   -- vendedor vinculado
  lim_c INTEGER NOT NULL DEFAULT 0,            -- limite do fiado (0 = sem fiado)
  obs TEXT NOT NULL DEFAULT '',
  criado INTEGER NOT NULL
);
CREATE INDEX clientes_loja ON clientes(loja);

CREATE TABLE caixas (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  aberto_t INTEGER NOT NULL,
  fechado_t INTEGER,
  op_abre TEXT NOT NULL,
  op_fecha TEXT,
  inicial_c INTEGER NOT NULL DEFAULT 0,
  contado_c INTEGER
);
CREATE INDEX caixas_loja ON caixas(loja, aberto_t);
-- só um caixa aberto por loja
CREATE UNIQUE INDEX caixas_um_aberto ON caixas(loja) WHERE fechado_t IS NULL;

CREATE TABLE caixa_movs (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  caixa TEXT NOT NULL,
  tipo TEXT NOT NULL,                          -- sangria | reforco | receb (fiado recebido)
  forma TEXT NOT NULL DEFAULT 'dinheiro',
  valor_c INTEGER NOT NULL,
  obs TEXT NOT NULL DEFAULT '',
  usuario TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX caixa_movs_cx ON caixa_movs(loja, caixa);

CREATE TABLE vendas (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  num INTEGER NOT NULL,
  t INTEGER NOT NULL,
  cli TEXT,
  vend TEXT NOT NULL,                          -- para quem a venda conta
  op TEXT NOT NULL,                            -- quem estava no caixa
  canal TEXT NOT NULL DEFAULT 'balcao',        -- balcao | catalogo
  caixa TEXT,
  sub_c INTEGER NOT NULL,
  desc_c INTEGER NOT NULL DEFAULT 0,
  tot_c INTEGER NOT NULL,
  st TEXT NOT NULL DEFAULT 'ok',               -- ok | cancelada
  aut TEXT NOT NULL DEFAULT '',                -- gerente que liberou desconto
  orc TEXT,
  cancel_t INTEGER,
  cancel_por TEXT,
  cancel_motivo TEXT
);
CREATE INDEX vendas_t ON vendas(loja, t);
CREATE INDEX vendas_cli ON vendas(loja, cli);
CREATE INDEX vendas_caixa ON vendas(loja, caixa);
CREATE UNIQUE INDEX vendas_num ON vendas(loja, num);

CREATE TABLE venda_itens (
  venda TEXT NOT NULL,
  loja TEXT NOT NULL,
  opcao TEXT NOT NULL,
  prod TEXT NOT NULL,
  nome TEXT NOT NULL,
  qtd INTEGER NOT NULL,
  preco_c INTEGER NOT NULL,
  serie TEXT NOT NULL DEFAULT ''
);
CREATE INDEX venda_itens_v ON venda_itens(venda);
CREATE INDEX venda_itens_prod ON venda_itens(loja, prod);

CREATE TABLE pagamentos (
  venda TEXT NOT NULL,
  loja TEXT NOT NULL,
  forma TEXT NOT NULL,
  valor_c INTEGER NOT NULL,
  parc INTEGER NOT NULL DEFAULT 1,
  rec_c INTEGER NOT NULL DEFAULT 0             -- dinheiro recebido (troco = rec_c - valor_c)
);
CREATE INDEX pagamentos_v ON pagamentos(venda);

-- fiado: compra (+) e pagamento/estorno (-)
CREATE TABLE fiado_movs (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  cli TEXT NOT NULL,
  tipo TEXT NOT NULL,                          -- compra | pag | estorno
  valor_c INTEGER NOT NULL,
  venda TEXT,
  venc INTEGER,
  usuario TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX fiado_cli ON fiado_movs(loja, cli, t);

CREATE TABLE contas (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  descr TEXT NOT NULL,
  fo TEXT NOT NULL DEFAULT '',                 -- para quem (fornecedor, imobiliária...)
  cat TEXT NOT NULL DEFAULT '',
  valor_c INTEGER NOT NULL,
  venc TEXT NOT NULL,                          -- AAAA-MM-DD
  pago_t INTEGER,
  rep INTEGER NOT NULL DEFAULT 0,              -- repete todo mês
  criado INTEGER NOT NULL
);
CREATE INDEX contas_venc ON contas(loja, venc);

CREATE TABLE orcamentos (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  num INTEGER NOT NULL,
  t INTEGER NOT NULL,
  cli TEXT,
  vend TEXT NOT NULL,
  por TEXT NOT NULL,
  itens TEXT NOT NULL,                         -- JSON (foto dos itens e preços na hora)
  sub_c INTEGER NOT NULL,
  desc_c INTEGER NOT NULL DEFAULT 0,
  tot_c INTEGER NOT NULL,
  val_dias INTEGER NOT NULL DEFAULT 7,
  st TEXT NOT NULL DEFAULT 'aberto',           -- aberto | convertido | cancelado
  venda TEXT
);
CREATE INDEX orcamentos_cli ON orcamentos(loja, cli);
CREATE UNIQUE INDEX orcamentos_num ON orcamentos(loja, num);

-- pedidos do catálogo (fase 4)
CREATE TABLE pedidos (
  id TEXT PRIMARY KEY,
  loja TEXT NOT NULL,
  num INTEGER NOT NULL,
  t INTEGER NOT NULL,
  nome TEXT NOT NULL DEFAULT '',
  tel TEXT NOT NULL DEFAULT '',
  cli TEXT,
  vend TEXT,
  itens TEXT NOT NULL,
  tot_c INTEGER NOT NULL,
  entrega TEXT NOT NULL DEFAULT '{}',
  st TEXT NOT NULL DEFAULT 'novo',             -- novo | separando | ok | recusado
  venda TEXT
);
CREATE INDEX pedidos_st ON pedidos(loja, st, t);
