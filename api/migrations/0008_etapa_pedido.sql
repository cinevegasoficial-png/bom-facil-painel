-- Etapa do pedido do catálogo na área do cliente: 0 novo | 1 conferência | 2 separação | 3 pronto
ALTER TABLE pedidos ADD COLUMN etp INTEGER NOT NULL DEFAULT 0;
