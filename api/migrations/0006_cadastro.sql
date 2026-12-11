-- Cadastro do cliente pela loja online (e no PDV): CPF ou CNPJ não se repete na mesma loja.
ALTER TABLE clientes ADD COLUMN doc TEXT;                       -- só números (11 = CPF, 14 = CNPJ)
ALTER TABLE clientes ADD COLUMN nasc TEXT NOT NULL DEFAULT '';  -- AAAA-MM-DD
ALTER TABLE clientes ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE clientes ADD COLUMN ender TEXT NOT NULL DEFAULT '';
ALTER TABLE clientes ADD COLUMN site INTEGER NOT NULL DEFAULT 0; -- 1 = se cadastrou pela loja online
CREATE UNIQUE INDEX clientes_doc ON clientes(loja, doc) WHERE doc IS NOT NULL;
