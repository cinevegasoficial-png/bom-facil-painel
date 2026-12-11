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

## Pedido salvo no PDV (lojas com PDV)
Ao enviar o pedido, antes de abrir o WhatsApp, o tema chama (sem esperar resposta):
`if (window.TEMA_PEDIDO) TEMA_PEDIDO({ itens: [{ id, tam, cor, n }], nome, end });`
`id` é o id do produto em `TEMA.categorias[].produtos[]`; `tam`/`cor` são os escolhidos (ou vazio). O servidor injeta `TEMA_PEDIDO`; em loja sem PDV nada acontece.
O estoque já chega aplicado em `TEMA`: `esg` liga sozinho e `tams`/`cores` só trazem o que tem estoque (`disp` lista as combinações exatas, "P · Preta").

## Link do vendedor
`catalogos.cinevegas.com.br/<loja>?v=<código>` (código = nome do vendedor sem acento, ex.: `ana-souza`; nomes iguais ganham `-2`).
No `zapVend`, logo depois de montar `V`: `const fx = window.TEMA_VLINK && TEMA_VLINK(); if (fx) return abreZap(fx.tel, msg);`
Quando o cliente escolhe o vendedor: `if (window.TEMA_ESCOLHA) TEMA_ESCOLHA(tel);` antes de `abreZap` (o pedido salvo conta para quem foi escolhido).
