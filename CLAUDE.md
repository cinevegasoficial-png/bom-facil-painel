# BOM FÁCIL · Painel

- O painel inteiro está em `index.html`. Responda ao usuário em português.
- Repositório público: https://github.com/cinevegasoficial-png/bom-facil-painel (GitHub Pages ativado na branch `main`).
- Um hook (`.claude/settings.json` → `.claude/sync.ps1`) faz commit e push sozinho depois de cada edição. Não é preciso rodar git à mão.
- Depois de alterar `index.html`, publique de novo o Artifact no mesmo link (veja `ARTIFACT_URL.txt`) para a versão com IA ficar igual.
- A IA usa `claude.use("sample")` e os downloads usam `claude.use("downloads")`, que só existem no Artifact. Não troque por chamadas de API com chave: o repositório é público.
- Nunca coloque chaves, tokens ou senhas no código.
