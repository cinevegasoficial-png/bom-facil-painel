# BOM FÁCIL · Painel

Painel para montar encartes de ofertas: lê as páginas com IA, identifica produtos e preços, gera as imagens e permite publicar preços ao vivo.

## Onde usar

- **Site público (clientes):** https://cinevegasoficial-png.github.io/bom-facil-painel/ — tudo funciona, inclusive a IA, que passa pela API em `api/` (Cloudflare Workers AI, cota gratuita diária).
- **Artifact no claude.ai (dono):** a mesma página; ali a IA é a do Claude, pela conta de quem abre.

## Segurança

Nenhuma chave fica no código. A chave do serviço de dados (publicação ao vivo) é digitada no painel e fica salva só no navegador de quem usa.

## Arquivos

- `index.html`: o painel completo (um único arquivo).
