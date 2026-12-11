-- PDV sem internet: cada operação da fila vem com uma chave; se chegar de novo, devolve a mesma resposta (não duplica).
CREATE TABLE feitos (
  loja TEXT NOT NULL,
  chave TEXT NOT NULL,
  t INTEGER NOT NULL,
  resp TEXT NOT NULL,
  PRIMARY KEY (loja, chave)
);
