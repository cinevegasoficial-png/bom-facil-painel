-- Pedidos do catálogo na área do cliente
-- etp: 0 novo | 1 conferência | 2 separação | 3 pronto
-- vtel: últimos 8 dígitos do WhatsApp do vendedor que recebeu o pedido (o vendedor vê só os dele)
ALTER TABLE pedidos ADD COLUMN etp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pedidos ADD COLUMN vtel TEXT NOT NULL DEFAULT '';
