# BOM FÁCIL · Contexto completo do projeto (para um chat novo)

Leia isto antes de mexer em qualquer coisa. Atualizado em 03/12/2026.

## 1. O que é

Painel da **Cinevegas** para clientes atacadistas/varejistas (ex.: CAHU):
- **Painel do adm** (`index.html`): clientes, financeiro (Pix), atividade, banco de imagens, temas.
- **Área do cliente** (`cliente.html`): encartes, encarte virtual, artes de redes sociais, Minha loja (temas), mensalidade, chat.
- **Encarte virtual público** (`e/index.html`, link `/e/<slug>`).
- **Loja do tema pública** (`t/index.html`, link `/t/<slug>`).
- **Servidor**: Cloudflare Worker `bom-facil-ia` (`api/src/index.js`), armazenamento KV `DB`.

## 2. Como o usuário trabalha (MUITO importante)

- Responder **sempre em português**, de forma clara e sem termos técnicos desnecessários.
- **Nunca publicar sem a autorização explícita** ("pode publicar"). Testar localmente antes.
- Para funções grandes, **fazer perguntas antes** (o usuário gosta de escolher).
- Trabalhar **enxuto**: o usuário se preocupa com o gasto de créditos. Evitar capturas de tela e testes repetidos sem necessidade; respostas objetivas.
- Ele quer visual **sofisticado, intuitivo, responsivo**, ícones de **linha fina**, sem emojis como ícones (exceto mensagens de WhatsApp).
- **Não quer IA da Cloudflare**. A única IA usada é a gratuita de tirar fundo que roda no navegador (IMG.LY).
- **Nunca** colocar senhas, chaves ou tokens no código. Admins ficam em `ADMINS` (hash SHA-256 de `bf-admin|usuario|senha`) em `api/src/index.js`.
- Não mexer no login do adm nem do cliente (são rotas diferentes: `/login` e `/cliente/login`).

## 3. Publicar (processo combinado)

Branch de trabalho: **`cliente-v2`**. O site é o GitHub Pages da branch **`main`** (repo público `cinevegasoficial-png/bom-facil-painel`).

1. `git fetch` e conferir que `origin/main` é ancestral do `HEAD`; `cd api; npx wrangler deployments list`.
2. Servidor: `cd api; npx wrangler deploy --message "..."`.
3. Site: `git push origin cliente-v2:main` e `git push origin cliente-v2`; depois `git branch -f main origin/main`.
4. Conferir no ar (curl com `?x=$RANDOM` para fugir do cache).
- Ao mudar um `.js`/`.css`, **subir o `?v=` no `<script>`/`<link>`** de `index.html` e `cliente.html` (cache dos celulares).
- Um hook (`.claude/sync.ps1`) faz commit automático a cada edição e dá push só na `main` local (que fica parada em `origin/main`), então não publica sozinho.
- Commits terminam com: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## 4. Testes

- Servidor: testes em Node com um KV falso na memória (importam o Worker e chamam `W.fetch(new Request(...), env)`). Sessões falsas: chaves `sess:<token>` = `{ r: "adm"|"cli", id, nome }`.
- Telas: servidor local simples (porta 5547) servindo a pasta do projeto; `localStorage bf_api_cli` / `bf_api_e` apontam a API local. Em modo local, `fileUrl` aponta para `127.0.0.1:8787`.
- A porta 8787 pode estar ocupada por outro processo do usuário: não mexer.

## 5. Servidor (api/src/index.js)

**Armazenamento (separado por cliente desde 02/12/2026):**
- `cli:<id>` (um cliente), `clis` (lista de ids), `cfg` (ajustes: pix, planos, perfis, diasBloqueio), `peds` (pedidos).
- `getDB(env)` monta `{ clientes, pedidos, config }`; `getDB(env, idCliente)` carrega só um cliente. `putDB` grava **só o que mudou**.
- Registro antigo `db` ficou congelado como cópia de segurança. **Plano de volta**: `cd api; node ferramentas/voltar-formato-antigo.mjs --gravar --versao 327f1b1e-b5ad-4a40-a996-cf647d539e6a`.
- `pubv:<slug>` = encarte virtual público pronto · `pubt:<slug>` = loja do tema pública pronta.
- `hist:<cliente>:<encarte>` = últimas 10 publicações do virtual · `backup:<AAAA-MM-DD>` = backup diário (cron 06:00 UTC, 30 dias).
- `banco` = banco de imagens (categorias + itens) · `temas` = catálogo de temas · `uso:<dia>:<cliente>` = atividade (metadata; 90 dias) · `file:<id>` = arquivos (`/f/<id>`).

**Rotas principais:**
- Públicas: `GET /f/<id>`, `GET /pub/<slug>` (virtual), `GET /tl/<slug>` (loja do tema).
- Cliente: `/cliente/me`, `/cliente/pedido` (tipo "banco" = pedido de produto novo), `/cliente/arte`, `/cliente/ev*` (virtual: salvar, publicar, descartar, historico, restaurar), `/cliente/banco`, `/cliente/ping` (atividade), `/cliente/loja`, `/cliente/loja/salvar`.
- Adm: `/admin/db`, `/admin/cliente` (foto de perfil = campo `foto`), `/admin/cliente/cats`, `/admin/arte`, `/admin/ev*`, `/admin/banco(/salvar)`, `/admin/uso`, `/admin/backup/(lista|agora|baixar|restaurar)`, `/admin/temas(/salvar)`.

## 6. Arquivos do site

- `comum.js`: funções comuns (API_URL, fileUrl, ICON, avatarCli, fotoPerfil, evAlerta/evHistHtml…).
- `app.css`: estilo comum (cores do app: `--bg --c --c2 --l --t --m --y`). Cuidado: classes curtas como `.b` (botão), `.md` (modal) e `.ms` já existem; use prefixos próprios.
- `areas.js` (leitura de imagens/OCR), `casar.js` (planilha: `( )` ignora sabores, `[x12]` multiplica, preço da unidade × embalagem automático), `artes.js` (editor das artes de redes sociais, HTML editável com `data-foto`, prévia ao vivo, duplicar até 10 artes, Postar/ZIP), `banco.js` (banco de imagens do adm + BFFoto: preparar e tirar fundo), `atividade.js` + `brasil.js` (aba Atividade com mapa do Brasil do IBGE), `temas.js` (Temas: adm e editor do cliente).
- `e/index.html`: encarte virtual público. Nome/preço trocados são medidos na própria imagem do cartão (função AJUSTE) para ficarem iguais ao original (Montserrat Black).
- `t/index.html`: carrega o tema e injeta `window.TEMA` antes dos scripts do tema.
- `temas/mercado/index.html`: tema oficial e modelo do padrão. `temas/pizzaria/index.html`: tema de nicho (tamanhos, meio a meio com regra e adicional, ilustrações SVG, modelo de exemplo no bloco `bf-exemplo`, nicho em `<meta name="bf-nicho">`). Temas do site entram sozinhos no catálogo (`TEMAS0` + `temasGet`).
- `natal/index.html`: Personagem de Natal (página separada, tema natalino). Login só com e-mail liberado pelo adm (sem senha, sessão `r:"natal"`); cliente escolhe um modelo (PNG com o rosto vazado), pode tirar o fundo da foto se quiser (IMG.LY; aí a cabeça vai por cima do boneco, com ajuste de pescoço); sem tirar, a foto vai por trás do rosto vazado ou num oval. Arrastar, pinça, girar, espelhar. A imagem final sai para imprimir e recortar: contorno branco grosso, linha de corte cinza, fundo branco, ~3000 px. `natal.js` = tela "Natal" no painel do adm (e-mails e modelos). Servidor: chave `natal` = { emails:[{e,nome,em,ult,n,g}], modelos:[{id,nome}] }, rotas `/natal/login`, `/natal/modelos`, `/natal/gerou`, `/admin/natal(/salvar)`. Teste local: servidores `natal-api` (porta 8791) e `natal-site` (5548) no launch.json.
- `TEMAS-PADRAO.md`: prompt para criar temas novos (formato fixo de `window.TEMA`).

## 7. Regras de negócio que já foram decididas

- Planilha: o nome do encarte é igual ao da planilha (exceto sabor/código). Não achou exato = "Não achado" (sugestões só se o usuário tocar). Variação grande = "Conferir".
- Encarte virtual: aviso antes de publicar mudanças grandes; histórico com "Voltar para esta".
- Banco de imagens: só o adm adiciona; fundo tirado automaticamente ao adicionar; separado por categorias; cada cliente vê as categorias liberadas. Foto do cliente (do celular) vale só para aquele encarte.
- Temas: o cliente vê todos; os não liberados aparecem com cadeado e o plano necessário. O adm libera por "todos", por planos ou por clientes específicos.
- Atividade: só no adm; tempo com a área do cliente aberta (ping a cada 5 min), cidade aproximada da Cloudflare, sem guardar IP.
- Postar no Instagram automático foi descartado (precisa de app aprovado pela Meta): só compartilhar/baixar.

## 8. Pendências e ideias combinadas (não feitas)

- Deixar o encarte virtual mais leve (fotos fora do HTML, carregar só a página da tela, comprimir as páginas). O usuário disse "agora não".
- Modelos de layout reutilizáveis por nicho para as artes (ponto 4 das preocupações).
- Dividir os arquivos grandes e criar testes automáticos/ambiente de teste (ponto 5).
- Plano pago da Cloudflare (US$ 5/mês) quando passar de ~10–15 clientes ativos.
