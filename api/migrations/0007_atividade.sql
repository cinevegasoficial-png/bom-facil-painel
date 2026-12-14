-- Atividade da loja online (catálogo): contadores por loja e por dia, sem dado pessoal.
-- k: v (visitas) | dev:m / dev:d | h:0..23 | uf:PE | cid:Recife|PE | p:<produto> (vistos) | o (pedidos; v = valor) | i:<produto> (qtd pedida; v = valor)
CREATE TABLE ativ (
  loja TEXT NOT NULL,
  dia TEXT NOT NULL,
  k TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  v INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (loja, dia, k)
) WITHOUT ROWID;
