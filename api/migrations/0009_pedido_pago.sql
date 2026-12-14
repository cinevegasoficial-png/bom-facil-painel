-- Pedido do catálogo marcado como pago na área do cliente (quando foi marcado; 0 = não pago). Pagos ficam sempre na lista "Pagos".
ALTER TABLE pedidos ADD COLUMN pago INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS pedidos_loja_pago ON pedidos (loja, pago);
