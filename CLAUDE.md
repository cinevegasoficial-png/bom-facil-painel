# BOM FÁCIL · Painel

- O painel inteiro está em `index.html`. Responda ao usuário em português.
- Repositório público: https://github.com/cinevegasoficial-png/bom-facil-painel (GitHub Pages ativado na branch `main`).
- Um hook (`.claude/settings.json` → `.claude/sync.ps1`) faz commit e push sozinho depois de cada edição. Não é preciso rodar git à mão.
- Depois de alterar `index.html`, publique de novo o Artifact no mesmo link (veja `ARTIFACT_URL.txt`) para a versão com IA ficar igual.
- IA e downloads passam por `getAI()` e `getDL()` em `index.html`: no Artifact usam `claude.use("sample")` / `claude.use("downloads")`; no site público usam a API própria (`API_URL`) e o download normal do navegador.
- A API fica em `api/` (Cloudflare Worker `bom-facil-ia`, https://bom-facil-ia.bom-facil-ia.workers.dev) e usa a IA gratuita da Cloudflare (Workers AI, modelo Llama 4 Scout, cota diária grátis). Publicar: `cd api; npx wrangler deploy`. O usuário não quer pagar API: não trocar por serviço pago sem pedir.
- Códigos de acesso de clientes são opcionais (segredo `ACCESS_CODES` na Cloudflare). Sem ele, a API atende qualquer visitante do site autorizado em `ALLOWED_ORIGINS`.
- Nunca coloque chaves, tokens ou senhas no código.
