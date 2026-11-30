# BOM FÁCIL · Painel do administrador

Painel para gerenciar os clientes e seus encartes: recebe os pedidos de alteração de preço (planilha + observação), os comprovantes de Pix das mensalidades e bloqueia quem passa de 15 dias de atraso. Não usa IA: as alterações com IA são feitas no painel do claude.ai.

## Onde usar

- **Painel do administrador:** https://cinevegasoficial-png.github.io/bom-facil-painel/
- **Painel com IA (claude.ai):** veja `ARTIFACT_URL.txt`.

## Arquivos

- `index.html`: painel do administrador.
- `app.css`, `comum.js`: estilo e funções comuns (login, envio de arquivos, Pix copia e cola).
- `api/`: servidor (Cloudflare Worker `bom-facil-ia`) que guarda clientes, pedidos, arquivos e mensalidades no KV `DB`.
