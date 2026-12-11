-- Produto que veio da Minha loja (catálogo online): guarda o id do produto lá.
-- Nome, preço, categoria e opções desses produtos são editados na Minha loja; o PDV cuida do estoque.
ALTER TABLE produtos ADD COLUMN origem TEXT;
CREATE INDEX produtos_origem ON produtos(loja, origem);
