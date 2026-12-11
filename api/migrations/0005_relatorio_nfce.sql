-- CPF/CNPJ na nota (opcional) e índice para os relatórios por período
ALTER TABLE vendas ADD COLUMN doc TEXT NOT NULL DEFAULT '';
CREATE INDEX vendas_st_t ON vendas(loja, st, t);
