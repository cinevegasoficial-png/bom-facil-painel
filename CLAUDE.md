# BOM FÁCIL · Painel

- Responda ao usuário em português.
- Repositório público: https://github.com/cinevegasoficial-png/bom-facil-painel (GitHub Pages na branch `main`).
- Um hook (`.claude/settings.json` → `.claude/sync.ps1`) faz commit e push sozinho depois de cada edição.
- `index.html` é o **painel do administrador**, sem IA. Abas: Clientes (banner por cliente, perfil do cliente com abas) e Financeiro (gráfico e previsão). Planos e Ajustes ficam no menu do perfil. O sininho do topo abre o painel de notificações (pedidos e comprovantes). Ícones de linha em `ICON` (comum.js), sem emojis. Perfil do administrador com foto e tema claro/escuro salvos no servidor. Clientes têm encartes por formato (Instagram, Stories, WhatsApp, virtual), pedidos de alteração vindos dos clientes, comprovantes de Pix, bloqueio após `diasBloqueio` (15) dias de atraso. Estilo e funções comuns em `app.css` e `comum.js`.
- A área do cliente (`cliente.html`) ainda não existe: o usuário vai pedir depois. O servidor já tem as rotas `/cliente/*` para ela.
- O painel com IA fica só no Artifact do claude.ai (veja `ARTIFACT_URL.txt`). O usuário não quer IA da Cloudflare.
- Servidor em `api/` (Cloudflare Worker `bom-facil-ia`, KV `DB`). Publicar: `cd api; npx wrangler deploy`.
- Pix: o código copia e cola é gerado no navegador com a chave salva em Ajustes. Não há reconhecimento automático do pagamento (exigiria um serviço de pagamento); o cliente envia comprovante e o administrador confirma.
- Administradores ficam em `ADMINS` (hash SHA-256 de `bf-admin|usuario|senha`) em `api/src/index.js`. Nunca coloque senhas em texto.
- Encarte virtual: em cada encarte do tipo "virtual" o ADM sobe o HTML gerado no painel com IA (formato IMG/PAGINAS/PRODUTOS, carrossel #trk com blocos .hs). O painel lê os produtos, lê as cores de cada bloco na própria imagem, separa as páginas em arquivos e guarda rascunho (ev.rascunho) e versão publicada (ev.pub). Sem layout predefinido: cada cliente tem o seu modelo.
- Página pública leve: e/index.html (link bonito /e/<slug> via 404.html). Busca /pub/<slug> no servidor, aplica os dados no PRODUTOS do modelo e só desenha por cima o que mudou (preço, título, imagem, esgotado), com as cores do encarte. Atualiza a cada 30 s. Liga/desliga em ev.ativo.
