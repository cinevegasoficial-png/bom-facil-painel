# BOM FÁCIL · Painel

**Antes de qualquer coisa, leia `CONTEXTO.md`** (contexto completo: como o usuário trabalha, processo de publicar, servidor, arquivos, regras de negócio e pendências).

- Responda ao usuário em português, de forma clara e enxuta (ele se preocupa com o gasto de créditos).
- Nunca publique sem o usuário dizer "pode publicar". Teste localmente antes. Para funções grandes, pergunte antes.
- Repositório público: https://github.com/cinevegasoficial-png/bom-facil-painel (GitHub Pages na branch `main`). Trabalhe na branch `cliente-v2`; publicar o site = `git push origin cliente-v2:main`.
- Servidor em `api/` (Cloudflare Worker `bom-facil-ia`, KV `DB`). Publicar: `cd api; npx wrangler deploy`. Dados separados por cliente (`cli:<id>`); plano de volta em `api/ferramentas/voltar-formato-antigo.mjs`.
- Um hook (`.claude/settings.json` → `.claude/sync.ps1`) faz commit automático depois de cada edição (push só da `main` local, que não muda).
- `index.html` = painel do adm (Clientes com foto de perfil, Financeiro, Atividade, Banco de imagens, Temas). `cliente.html` = área do cliente (encartes, virtual, artes, Minha loja · Temas, mensalidade, chat). Estilo e funções comuns em `app.css` e `comum.js`. Ícones de linha fina, sem emojis.
- Ao mudar um `.js`/`.css`, suba o `?v=` nas tags de `index.html` e `cliente.html`.
- O usuário não quer IA da Cloudflare. Administradores ficam em `ADMINS` (hash SHA-256 de `bf-admin|usuario|senha`) em `api/src/index.js`. Nunca coloque senhas, chaves ou tokens no código.
- Temas novos seguem `TEMAS-PADRAO.md` (formato fixo de `window.TEMA`); modelo oficial: `temas/mercado/index.html`.
