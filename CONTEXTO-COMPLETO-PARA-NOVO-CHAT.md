# BOM FÁCIL · Pacote de contexto para um chat novo (gerado em 07/12/2026)

> **Para o assistente que ler isto:** este arquivo reúne TODO o contexto do projeto BOM FÁCIL (painel da Cinevegas): como o usuário trabalha, regras, processo de publicar, servidor, arquivos, decisões, memórias e tudo o que foi feito até 07/12/2026. Leia inteiro antes de responder. Responda em português, de forma clara e enxuta. Nunca publique sem o usuário dizer "pode publicar".
>
> Repositório (público): https://github.com/cinevegasoficial-png/bom-facil-painel — branch de trabalho `cliente-v2`; o site no ar é o GitHub Pages da `main`. No computador original o projeto fica em `C:\Users\MARKETING\Documents\BOM_FACIL`. Em outro computador: `git clone` do repositório e `git checkout cliente-v2`.

---

# PARTE 1 · Instruções do projeto (CLAUDE.md)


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

---

# PARTE 2 · Contexto completo (CONTEXTO.md, versão de 03/12/2026)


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

---

# PARTE 3 · O que mudou de 03/12 a 07/12/2026 (não está no CONTEXTO.md acima)

Resumo do que foi feito depois (tirado do histórico do git):

- **Temas novos** — Hamburgueria (modelo 1, com adicionais e aceitando categorias de pizza); **modelo 2** (vitrine com busca): Sex shop, Joias e relógios, Moda masculina (tamanho e cor na janela do produto).
- **Temas › categoria Redes sociais** — modelos exclusivos, apresentação, demonstração, "Solicitar o meu"; usar modelo vira encarte editável. Padrão em `REDES-PADRAO.md`.
- **Minha loja** — atualizar preços pela planilha (mesma inteligência do encarte, só preço). "Alterar um encarte" ganhou a opção Site.
- **Produtos novos pela planilha** — aba Novos no cliente; ficam escondidos até o adm pôr foto e publicar (aba Fotos).
- **Layout** — computador: menu lateral, clientes em lista + detalhe; celular: 3 abas no adm, barra de navegação embaixo na área do cliente. Favicon Cinevegas.
- **Landing page Catálogos Vencedores** (`catalogos-vencedores/`) — VSL leve (`vsl.mp4`), Meta Pixel, verificação de domínio do Facebook, rastreio ao vivo.
- **Atividade de vendas ao vivo** — rastreio de landing/checkout (Durable Object), lista "Na página agora", Perfil › Rastreamento (script `r.js`), integração **Cakto** (vendas aprovadas/pendentes + webhook). Aba em segundo plano conta; sai após 10 min em outra aba.
- **Atividade** — visitas do dia por estado (mapa de calor, ranking, hoje/ontem/7 dias).
- **Campanhas (Facebook Ads, API de Marketing v27.0)** — métricas com retorno real pelas vendas da Cakto; **ROI** (no lugar de ROAS) em destaque com régua; funil, filtros, ordem, "atualizar agora"; chave liga/desliga, CPM, orçamento editável, impressões e alcance; regras automáticas (ROI/CPA, 1x por dia) com teste e sugestões; diagnóstico de permissões quando o token falha. (Token fica no servidor, nunca no código.)
- **Personagem de Natal** (`natal/`, `natal.js`, landing `personagem-de-natal/`) — login só por e-mail liberado pelo adm; modelos PNG com rosto vazado (rosto vazado aberto reconhecido, foto sempre por trás nesses); tirar fundo automático ao adicionar personagem no adm; visual em passos, cartões escuros, fundo verde, marca Cinevegas; landing com exemplos reais, +50 moldes e nova headline (último trabalho, 07/12 16:37).

Histórico detalhado (commits, mais novo primeiro):

```
07/12 16:37  Landing page Personagem de Natal: exemplos reais, +50 moldes, nova headline
07/12 14:58  Natal: visual mais intuitivo (passos, cartoes escuros, marca Cinevegas viva, fundo verde)
07/12 14:31  Natal: rosto vazado aberto reconhecido, foto sempre por tras nesses modelos
07/12 14:03  Natal: tirar fundo automatico ao adicionar personagem no adm
07/12 13:42  Natal: personagem de Natal (login por e-mail liberado, tirar fundo opcional, contorno de adesivo para imprimir)
07/12 12:36  Campanhas: impressoes e alcance por campanha
07/12 12:33  Atividade: visitas do dia por estado (mapa de calor, ranking, hoje/ontem/7 dias)
07/12 11:59  Campanhas: redesenho (ROI em destaque com regua, funil, filtros e ordem, atualizar agora)
07/12 11:50  Campanhas: chave liga/desliga, CPM, orcamento editavel na coluna, cartoes por largura
07/12 11:02  Facebook: diagnostico de permissoes e contas quando o token falha
07/12 10:27  Facebook: chama a API na versao v27.0
07/12 09:54  Campanhas: ROI no lugar de ROAS
07/12 09:33  Campanhas: regras automaticas (ROAS/CPA, 1x por dia), testar regras, sugestoes e controles de pausar/orcamento
07/12 09:13  Campanhas: metricas do Facebook Ads (API de Marketing) com retorno real pelas vendas da Cakto; layout com tabela enxuta e cartoes no celular
07/12 09:06  Rastreio: aba em segundo plano conta; sai apos 10 min em outra aba; etiqueta Em outra aba; resposta X-Cvr
07/12 08:29  Merge remote-tracking branch 'origin/main' into cliente-v2
07/12 08:28  Atividade de vendas ao vivo: rastreio landing/checkout (Durable Object), lista Na pagina agora, Perfil > Rastreamento, Cakto (vendas aprovadas/pendentes + webhook), script na Catalogos Vencedores
06/12 23:49  Catalogos Vencedores: aviso de som correto quando o video inicia depois
06/12 23:48  Catalogos Vencedores: remove video antigo de 20 MB (substituido por vsl.mp4)
06/12 23:45  Catalogos Vencedores: preload da capa da VSL e da logo
06/12 23:44  Catalogos Vencedores: corrige layout do aviso de som da VSL
06/12 23:42  Catalogos Vencedores: usa vsl.mp4 leve, capa e logo.webp (HTML 182KB -> 56KB)
06/12 23:41  Catalogos Vencedores: VSL comprimida (6 MB), capa e logo em arquivo
06/12 23:39  Catalogos Vencedores: VSL autoplay sem controles + otimizacoes de velocidade
06/12 23:27  Update index.htmlCatalogos Vencedores: liga o video da VSL no player
06/12 23:25  Catalogos Vencedores: adiciona video da VSL
06/12 23:21  Update index.htmlCatalogos Vencedores: adiciona Meta Pixel (1157507880595099)
05/12 17:43  Update index.htmlAdd Facebook domain verification meta tag
04/12 15:47  Favicon em alta resolucao (512) e apple-touch-icon 180
04/12 15:43  Favicon Cinevegas (simbolo quadrado)
04/12 14:56  Produtos novos pela planilha: aba Novos no cliente, ficam escondidos ate o adm colocar foto e publicar (aba Fotos)
04/12 14:39  Alterar um encarte: opção Site (abre direto o editor da Minha loja)
04/12 14:33  Temas: categoria Redes sociais (modelos exclusivos, apresentação, demonstração, Solicitar o meu, usar modelo vira encarte editável); REDES-PADRAO.md
04/12 14:23  Minha loja: atualizar preços pela planilha (mesma inteligência do encarte, só preço)
04/12 13:45  Celular: 3 abas no adm (Banco/Temas no perfil), lista compacta de clientes, abas fixas; barra de navegação embaixo, início e cartões compactos na área do cliente
04/12 13:30  Layout para computador: menu lateral, clientes em lista + detalhe, coluna da direita na área do cliente; remove protótipo
04/12 13:12  Tema Moda masculina (modelo 2): tamanho e cor na janela do produto, foto da capa no editor, catálogo
04/12 12:49  Tema Joias e relógios (modelo 2): banner com pingente, categorias com ícones, catálogo e editor
04/12 12:33  Sex shop: tarja OFERTA sem desconto, R$ sem dois pontos, selo PIX e sacola nova
04/12 11:10  Modelo 2: tema Sex shop (vitrine com busca, faixas de produtos, desconto no Pix)
04/12 10:09  Hamburgueria aceita categorias de pizza (tamanhos, meio a meio) no estilo do modelo 1
04/12 09:59  Tema Hamburgueria (modelo 1) com adicionais: tema, editor e servidor
```

---

# PARTE 4 · Memórias do assistente (preferências e decisões do usuário)

## apelidos-temas


Apelidos que o usuário usa para os temas (definido em 04/12/2026):
- **Modelo 1** = tema Pizzaria (`temas/pizzaria/index.html`).
- **Modelo 2** = vitrine estilo loja: topo com busca, banner, categorias em faixas de cartões que correm para o lado, "% OFF no Pix" e botão Adicionar. Primeiro tema nesse modelo: Sex shop (`temas/sexshop/index.html`). Também: Joias e relógios (`temas/joias/index.html`) — o usuário prefere visual elegante mas fácil de ler (não minimalista demais), capa em formato de banner, sem efeitos de brilho/glow.

**Why:** o usuário vai criar vários temas/layouts a partir de imagens e prefere chamá-los por número.
**How to apply:** quando ele disser "modelo N", entenda como o tema correspondente; acrescente aqui os novos apelidos.

## temas-de-nicho-base-modelo1


Quando o usuário pedir um tema para um nicho (ex.: "cria um para hamburgueria"), use como base a estrutura e o estilo do [[apelidos-temas]] modelo 1 (Pizzaria, `temas/pizzaria/index.html`), mas otimize para o nicho: troque os ícones/ilustrações SVG, as fontes, o carrinho/fluxo de pedido e os campos (ex.: adicionais no hambúrguer), seguindo `TEMAS-PADRAO.md`.

Carrinho: só muda quando o nicho realmente precisa de opções (como a janela da pizza: tamanho, um/dois sabores). Muitos nichos usam o carrinho padrão (tocar no produto → quantidade + observação → WhatsApp), sem escolhas extras. Decida pelo nicho; na dúvida, carrinho padrão.

**Why:** o usuário gostou do modelo 1 e quer uma linha de temas consistente, mas com a cara de cada nicho.
**How to apply:** não peça imagem se ele só disser o nicho; parta do modelo 1. Se o nicho precisar de campos novos (servidor/painel), avise e pergunte antes de mexer, como manda o TEMAS-PADRAO.md.

## mostrar-antes-de-publicar


Ao terminar um tema ou mudança visual, sempre abra a página no navegador embutido (preview "site-local", porta 5547, tamanho Mobile) e mostre o painel ao usuário, antes de perguntar se pode publicar.

**Why:** o usuário disse "quero sempre ver após terminar" (04/12/2026); ele avalia o visual antes de aprovar.
**How to apply:** depois de testar, deixe a página aberta com show_pane "preview" e avise que está ali; só então pergunte "Pode publicar?". Relacionado: [[apelidos-temas]].

## landing-pages-rastreio


Toda landing page nova que eu criar para o usuário deve sair com o rastreio ao vivo já instalado, antes do `</head>`:
`<script src="https://bom-facil-ia.bom-facil-ia.workers.dev/r.js" data-t="site" async></script>`
(`data-t="site"` só vale para páginas servidas pelos endereços de ALLOWED_ORIGINS; páginas em outro domínio usam o código de Perfil → Rastreamento.)

**Why:** o usuário anuncia e acompanha em tempo real, na aba Atividade, quem está na landing page (com ponto piscando, no mapa) e quem está no checkout. Ele pediu: "a partir das novas que eu fizer você já coloca". A primeira foi catalogos-vencedores/.

**How to apply:** ao criar qualquer página de vendas ou landing page nova no projeto, inclua o script. Não coloque nos painéis (index.html, cliente.html) nem nas lojas dos clientes.

## plano-de-volta-separacao


Em 02/12/2026 o servidor passou a guardar cada cliente em `cli:<id>` (+ `clis`, `cfg`, `peds`, `pubv:<link>`), com migração automática a partir do registro antigo `db` (que fica guardado).

O usuário pediu explicitamente para sempre ter como voltar à versão anterior caso dê erro.

**Why:** voltar só o código não basta: depois da migração, as mudanças vão para os registros novos e a versão antiga leria o `db` congelado.

**How to apply:** rodar em `api/`: `node ferramentas/voltar-formato-antigo.mjs` (só mostra) e depois `node ferramentas/voltar-formato-antigo.mjs --gravar --versao 327f1b1e-b5ad-4a40-a996-cf647d539e6a` (junta tudo no `db`, apaga `clis` e faz `wrangler rollback` para a versão de antes da separação). Testado no armazenamento local com `BF_LOCAL=1`. Relacionado: [[backup-diario]].

---

# PARTE 5 · Padrão para criar temas (TEMAS-PADRAO.md)

# Prompt padrão — criar um novo tema para o painel BOM FÁCIL

Cole tudo abaixo num chat novo, junto com a imagem do layout que você quer. Só o **visual** muda: o formato dos dados é sempre este, para o tema funcionar no painel sem nenhuma mudança no servidor.

---

Crie **um único arquivo HTML** (tudo dentro: CSS e JavaScript inline) com o visual da imagem que estou enviando. Ele é um **tema de loja/encarte** do meu painel e precisa seguir **exatamente** este contrato.

## 1. De onde vêm os dados

- O tema **não busca nada** no servidor e não tem formulário de edição. Os dados chegam prontos numa variável global, colocada pelo painel **antes** dos scripts do tema:
  ```js
  window.TEMA = window.TEMA || { /* dados de exemplo para eu ver o tema sozinho */ };
  ```
- Use **sempre** `window.TEMA`. Deixe um exemplo completo no `|| {...}` (com 2 ou 3 categorias e alguns produtos), para o arquivo funcionar aberto direto no navegador.
- Todas as imagens chegam como **endereço completo** (`https://...`) ou **vazias** (`""`). Quando vier vazia, mostre um espaço reservado bonito (ícone de câmera de linha fina sobre fundo escuro).

## 2. Formato dos dados (não mude nenhum nome)

```js
window.TEMA = {
  loja: { nome: "", logo: "", logoTam: 100, whatsapp: "5581999999999", endereco: "", instagram: "" },
  cores: {
    pri: "#ff9800",        // cor principal (botões, faixa, categorias, cartão de destaque)
    topo: "#000000",       // fundo do topo e do rodapé
    fundo: "#ffffff",      // fundo da página
    texto: "#141414",      // texto dos produtos
    preco: "#ff8a00",      // cor do preço e da etiqueta (-9% / CX)
    menuFundo: "#ffffff", menuIcone: "#111111",     // botão do menu
    carroFundo: "#ffffff", carroIcone: "#111111",   // botão do carrinho
    logoFundo: "#ffffff",  // fundo do quadro do logo quando NÃO há imagem
    logoFundoComImagem: false // true = usa logoFundo atrás do logo em imagem; false = transparente
  },
  banners: [{ img: "", link: "" }],
  destaques: [{ titulo: "Promoção", nome: "", desc: "", preco: 29.9, de: 32.9, un: "CX", img: "" }],
  categorias: [
    { nome: "Mercado", produtos: [
      { id: "p1", nome: "", desc: "", preco: 29.9, de: 0, un: "CX", img: "", esg: false }
    ] }
  ]
};
```

Regras dos campos:
- `preco` e `de` são números (ex.: `29.9`). `de` é o preço antigo: se `de > preco`, mostre o **desconto** (`-9%`); senão mostre a **unidade** (`un`, ex.: `CX`).
- `esg: true` = produto **esgotado** (cinza, com selo "ESGOTADO", sem botão de adicionar).
- `logo` vazio = mostra o **nome da loja** no lugar do logo.
- `logoTam` = tamanho do logo em % (60 a 200, padrão 100). Aplique como variável CSS `--logoTam` (100 → `1`) e multiplique a altura/largura do logo por ela. O logo precisa ser **responsivo** (altura com `clamp()`, nunca maior que o espaço do topo). Se algo grudar embaixo do topo, calcule a altura do topo pelo JavaScript (o topo muda de altura com o logo).
- Qualquer lista pode vir vazia: o tema não pode quebrar (sem banners, esconda a área de banners; sem destaques, esconda o cartão de destaque).

## 3. Cores

Leia `TEMA.cores` e aplique como variáveis CSS no `:root`, **com estes mesmos nomes**:
`--pri --topo --fundo --texto --preco --menuFundo --menuIcone --carroFundo --carroIcone --logoFundo`.
O painel oferece dois estilos-base, **Claro** e **Escuro**, com a cor da marca do cliente em `pri`/`preco`: o tema precisa ficar bonito nos dois. Nunca fixe a cor do texto sobre `--pri`, `--topo` ou `--logoFundo`: calcule pelo JavaScript se a cor é clara ou escura e use texto `#141414` ou `#ffffff` (variáveis `--sobrePri`, `--sobreTopo`, `--sobreLogo`, como no tema Mercado). Linhas e textos suaves saem de `color-mix()` entre `--texto` e `--fundo`.
Todo o CSS do tema deve usar essas variáveis (nada de cor fixa nas partes que o cliente pode mudar). Só aplique valores no formato `#rrggbb`.

## 4. Preço (padrão de todos os temas)

`R$:` + **inteiro grande** + **centavos pequenos em cima**, e **embaixo dos centavos** uma etiqueta com o desconto (`-9%`) ou a unidade (`CX`). Fonte: **Montserrat** (Google Fonts), pesos 800/900 para nome e preço.

## 5. O que o tema precisa ter

- Topo com botão de **menu** (abre a lista de categorias), **logo** e botão de **carrinho** com contador.
- **Categorias flutuantes** (botões que ficam presos no topo ao rolar e marcam a categoria que está na tela).
- **Carrinho**: tocar no produto abre a quantidade; barra com o total; o pedido é enviado pelo **WhatsApp** da loja (`https://wa.me/<whatsapp>?text=...`) com a lista organizada (quantidade, nome, unidade, total). Guarde o carrinho no `localStorage`.
- Rodapé com logo, endereço, WhatsApp e Instagram.
- **Responsivo**: pensado para celular (até 560 px de largura, centralizado no computador), sem rolagem lateral.
- Visual **sofisticado e leve**: bom espaçamento, ícones de **linha** com traço médio (2 a 2,2; nem fino demais, nem grosso), nada grosseiro.

## 5b. Temas de nicho (pizzaria, hamburgueria…) e modelo de exemplo

- Ponha no `<head>`: `<meta name="bf-nicho" content="pizzaria">` (o nome do nicho, minúsculo).
- Deixe o **modelo de exemplo** num bloco JSON e use-o quando não vier `window.TEMA`:
  ```html
  <script type="application/json" id="bf-exemplo">{ ...dados completos de exemplo... }</script>
  <script>window.TEMA = window.TEMA || JSON.parse(document.getElementById("bf-exemplo").textContent);</script>
  ```
  O painel lê esse bloco: loja nova começa com esse cardápio, e o cliente pode usar "Começar com o cardápio de exemplo". Ele também vira a **capa** do tema na galeria, então capriche.
- Sem fotos no exemplo: desenhe **ilustrações em SVG** (ex.: pizza com as coberturas pelo nome do sabor, garrafa/lata para bebidas). Elas também aparecem quando o cliente ainda não colocou foto.
- Use também `loja.validade` (horário de funcionamento / validade das ofertas).
- **Textos e layout** (opcional, o cliente escolhe no painel): `layout: { heroTit, heroDest, heroSub, heroBtn, preco: "grande"|"simples", foto: "quadrada"|"redonda" }`. Textos da capa com padrão quando vazios; com banner, o banner entra no lugar da capa. Foto do cliente quadrada com cantos arredondados (estilo app de delivery) por padrão.
- **Pizzaria** (já existe no painel, em `temas/pizzaria/index.html`):
  ```js
  pizza: { tamanhos: [{ id: "p", nome: "Pequena", fatias: 4 }], meio: true, regra: "media" /* ou "maior" */, adicional: 3 },
  categorias: [{ nome: "Pizzas salgadas", tipo: "pizza", produtos: [{ id, nome, desc, precos: { p: 32, g: 52 }, preco: 32, img }] }]
  ```
  Categoria com `tipo: "pizza"` = preço por tamanho (`precos`) e meio a meio. Meio a meio: `media` = metade de cada sabor, `maior` = sabor mais caro; sempre `+ adicional`.
- Um nicho novo que precise de outros campos (ex.: adicionais de hambúrguer) precisa de ajuste no servidor e no painel antes: fale comigo antes de criar.

## 6. O que NÃO fazer

- Não buscar dados no servidor, não pedir login, não usar `fetch` para dados.
- Não mudar os nomes dos campos nem das variáveis de cor.
- Não carregar bibliotecas pesadas. Só Google Fonts é permitido de fora.
- Não usar emojis como ícones (use SVG de linha).

Entregue o arquivo HTML completo. Depois eu subo no painel do adm em **Temas → Adicionar tema → Enviar o HTML do tema**.

---

### Referência

O tema **Mercado** (`temas/mercado/index.html`) é o modelo oficial deste padrão: use-o como exemplo de estrutura e de código. Para temas de nicho, veja também o **Pizzaria** (`temas/pizzaria/index.html`).


---

# PARTE 6 · Padrão para modelos de Redes sociais (REDES-PADRAO.md)

# Padrão dos modelos de REDES SOCIAIS (HTML editável)

Use este texto como guia (ou prompt) para criar um modelo de arte para Instagram, Stories ou WhatsApp.
O modelo entra em **Temas → categoria "Redes sociais"** no painel do adm e é liberado só para o cliente dono dele.
O cliente troca título, produtos, preços e fotos no editor de artes; pela planilha **só os preços** mudam; no fim ele gera as imagens.

## Regras do arquivo

1. **Um arquivo `.html` só**, completo (`<!DOCTYPE html>` … `</html>`). Sem JavaScript: o editor coloca o dele.
2. **Cada arte é uma caixa com `data-modelo="Nome da arte"`** e tamanho fixo em pixels:
   - Feed (Instagram): `width:1080px;height:1350px` (4:5)
   - Stories / WhatsApp: `width:1080px;height:1920px` (9:16)
   - Pode ter várias artes no mesmo arquivo (uma embaixo da outra). O nome vira o nome da imagem baixada.
3. **Tudo que o cliente pode trocar leva `contenteditable`** (o resto fica fixo):
   - **Título** da arte (ex.: "OFERTA DE ATACADO") e outros textos: `<div contenteditable>…</div>`.
   - **Nome do produto**: um elemento editável **logo acima do preço**, na mesma coluna, com pelo menos 4 letras.
   - **Preço**, de um destes jeitos:
     - inteiro e centavos separados, centavos **logo à direita** do inteiro:
       `<span contenteditable>29</span><span contenteditable>,90</span>`
     - ou inteiro de uma vez: `<span contenteditable>R$ 29,90</span>`
   - **Unidade do preço** (CX, FD, UN, PCT, KG, DP, LT): texto curto à direita/abaixo dos centavos (pode ser fixo).
   - **Quantidade** (ex.: "12 UN", "6 LATAS"): editável na altura do preço, na mesma coluna do produto.
4. **Foto do produto**: a caixa da foto leva `data-foto` (com um `<img>` dentro, ou o próprio `<img data-foto>`).
   Cada foto fica com o produto cuja área mais cruza com ela. O cliente troca a foto pelo banco de imagens ou pelo celular.
5. **Um produto = nome + preço (+ foto, + quantidade) na mesma coluna.** Não coloque dois preços colados um no outro.
6. **Imagens fixas** (fundo, logo, selos): dentro do próprio arquivo (data URI) ou em endereço `https://` público.
7. **Fontes**: Google Fonts por `<link>` (ex.: Montserrat 800/900). Nada de fonte instalada só no computador.
8. Textos com `contenteditable` não podem ficar um dentro do outro.

## Esqueleto

```html
<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@700;900&display=swap" rel="stylesheet">
<style>
  body{margin:0;background:#ddd;font-family:Montserrat,sans-serif}
  .arte{position:relative;width:1080px;height:1350px;background:#ffc600;overflow:hidden}
  .titulo{position:absolute;top:40px;left:0;right:0;text-align:center;font:900 72px Montserrat}
  .prod{position:absolute;width:480px;height:520px;background:#fff;border-radius:28px}
  .prod .foto{position:absolute;top:20px;left:90px;width:300px;height:260px}
  .prod .foto img{width:100%;height:100%;object-fit:contain}
  .prod .nome{position:absolute;top:290px;left:20px;right:20px;text-align:center;font:700 34px Montserrat}
  .prod .preco{position:absolute;top:380px;left:0;right:0;display:flex;justify-content:center;color:#e11d48;font-weight:900}
  .prod .int{font-size:110px;line-height:1}.prod .cent{font-size:48px}
</style></head><body>
<div class="arte" data-modelo="Oferta 1">
  <div class="titulo" contenteditable>OFERTA DE ATACADO</div>
  <div class="prod" style="top:260px;left:40px">
    <div class="foto" data-foto><img src="https://…/arroz.png" alt=""></div>
    <div class="nome" contenteditable>Arroz Tipo 1 5kg</div>
    <div class="preco"><span class="int" contenteditable>24</span><span class="cent" contenteditable>,90</span></div>
  </div>
  <!-- outros produtos no mesmo formato -->
</div>
</body></html>
```

## Como subir e liberar

1. Adm → **Temas** → Adicionar tema → categoria **Redes sociais**.
2. Envie o HTML, uma **capa** (imagem da arte pronta) e escolha o **formato**.
3. Em "Liberado também para estes clientes", marque **só o cliente dono** do modelo.
4. Os outros clientes veem o modelo com cadeado ("Exclusivo"), a apresentação e o botão **Solicitar o meu** (chega como pedido no painel).


---

# Como continuar no outro computador

1. Instalar Git e Node.js; `git clone https://github.com/cinevegasoficial-png/bom-facil-painel` e `git checkout cliente-v2`.
2. Para publicar o servidor é preciso `npx wrangler login` na conta Cloudflare do usuário (o usuário faz o login).
3. Senhas, tokens (Facebook, Cakto etc.) e chaves NÃO estão no código nem neste arquivo: ficam como segredos no Cloudflare Worker.
4. Ao começar o chat novo, peça: "Leia este arquivo e continue o projeto BOM FÁCIL comigo".
