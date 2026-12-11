-- WhatsApp do usuário: o mesmo número do vendedor na Minha loja = a mesma pessoa
-- (pedido pelo link dele ou escolhido no site conta para ele).
ALTER TABLE usuarios ADD COLUMN tel TEXT NOT NULL DEFAULT '';
