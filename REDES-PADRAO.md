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
