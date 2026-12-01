/* BOM FÁCIL · áreas de preço e nome dentro de cada bloco do encarte virtual
   Lê o texto das páginas com OCR que roda no próprio navegador (Tesseract, gratuito, sem IA paga)
   e grava em cada produto onde fica o preço (ap) e o nome (at), em pixels da página: [x, y, largura, altura].
   Se o HTML já trouxer ap/at, usa direto. Se não achar num bloco, o bloco fica sem área e vale o desenho padrão. */
(function () {
  const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
  const carrega = src => new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("ocr")); document.head.appendChild(s); });
  const nrm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hx = c => "#" + c.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0")).join("");
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const lum = c => .299 * c[0] + .587 * c[1] + .114 * c[2];
  const moda = L => { const m = {}; let best = null, n = 0; L.forEach(c => { const k = c.map(v => v >> 4).join(); (m[k] = m[k] || []).push(c); if (m[k].length > n) { n = m[k].length; best = k; } }); const g = m[best] || [[255, 255, 255]]; return [0, 1, 2].map(i => g.reduce((a, c) => a + c[i], 0) / g.length); };
  const numero = t => { const m = String(t).replace(/[oO]/g, "0").match(/(\d{1,3}(?:\.\d{3})*|\d+)[,.](\d{2})/); return m ? parseFloat(m[1].replace(/\./g, "") + "." + m[2]) : null; };
  const ehUnidade = t => /^(r\$:?|\$|rs:?|cx|un|und|fd|pct|kg|dp|lt|c\/\d+)$/i.test(String(t).replace(/[^\w$/:]/g, ""));
  const tok = s => nrm(s).split(/[^a-z0-9]+/).filter(w => w.length >= 3);

  function px(ctx, W, H) { const d = ctx.getImageData(0, 0, W, H).data; return (x, y) => { x = Math.max(0, Math.min(W - 1, x | 0)); y = Math.max(0, Math.min(H - 1, y | 0)); const o = (y * W + x) * 4; return [d[o], d[o + 1], d[o + 2]]; }; }
  /* cor de fundo em volta de um retângulo e cor do texto dentro dele */
  function cores(P, r, lim) {
    const anel = [], pad = 3;
    for (let x = r[0] - pad; x <= r[0] + r[2] + pad; x += 2) { anel.push(P(x, r[1] - pad)); anel.push(P(x, r[1] + r[3] + pad)); }
    for (let y = r[1] - pad; y <= r[1] + r[3] + pad; y += 2) { anel.push(P(r[0] - pad, y)); anel.push(P(r[0] + r[2] + pad, y)); }
    const bg = moda(anel), dentro = [];
    for (let y = r[1]; y < r[1] + r[3]; y += 2) for (let x = r[0]; x < r[0] + r[2]; x += 2) { const c = P(x, y); if (dist(c, bg) > 140) dentro.push(c); }
    const tx = dentro.length > 6 ? moda(dentro) : (lum(bg) > 150 ? [17, 17, 17] : [255, 255, 255]);
    return { bg, tx };
  }
  /* cresce o retângulo do texto até as bordas da faixa colorida onde ele está (ex.: a barra do preço) */
  function faixa(P, r, bg, lim) {
    let [x0, y0, x1, y1] = [r[0], r[1], r[0] + r[2], r[1] + r[3]];
    /* uma linha/coluna pertence à faixa se pelo menos 30% dela tem a cor do fundo da faixa
       (linhas com texto sempre deixam espaço entre as letras; fora da faixa a cor é outra) */
    const fr = (ax, ay, bx, by) => { let n = 0, s = 0; const passo = Math.max(1, Math.round(Math.max(bx - ax, by - ay) / 40)); for (let x = ax, y = ay; x <= bx && y <= by; ax == bx ? y += passo : x += passo) { n++; if (dist(P(x, y), bg) < 70) s++; } return n ? s / n : 0; };
    for (let volta = 0; volta < 2; volta++) {
      while (y0 > lim[1] && fr(x0, y0 - 1, x1, y0 - 1) > .3) y0--;
      while (y1 < lim[1] + lim[3] - 1 && fr(x0, y1 + 1, x1, y1 + 1) > .3) y1++;
      while (x0 > lim[0] && fr(x0 - 1, y0, x0 - 1, y1) > .3) x0--;
      while (x1 < lim[0] + lim[2] - 1 && fr(x1 + 1, y0, x1 + 1, y1) > .3) x1++;
    }
    const a = [x0, y0, x1 - x0, y1 - y0];
    /* se a "faixa" virou quase o bloco inteiro, o fundo é o do cartão: fica só o texto com folga */
    if (a[2] * a[3] > lim[2] * lim[3] * .55) return [r[0] - 4, r[1] - 3, r[2] + 8, r[3] + 6];
    return a;
  }
  const une = W => { const x0 = Math.min(...W.map(w => w.bbox.x0)), y0 = Math.min(...W.map(w => w.bbox.y0)), x1 = Math.max(...W.map(w => w.bbox.x1)), y1 = Math.max(...W.map(w => w.bbox.y1)); return [x0, y0, x1 - x0, y1 - y0]; };
  const mesmaLinha = (a, b) => Math.min(a.bbox.y1, b.bbox.y1) - Math.max(a.bbox.y0, b.bbox.y0) > Math.min(a.bbox.y1 - a.bbox.y0, b.bbox.y1 - b.bbox.y0) * .4;
  /* linhas de texto (listas de palavras): altura, centro, confiança, topo e base */
  const altL = l => l.reduce((a, w) => a + (w.bbox.y1 - w.bbox.y0), 0) / l.length;
  const cyL = l => l.reduce((a, w) => a + (w.bbox.y0 + w.bbox.y1) / 2, 0) / l.length;
  const confL = l => l.reduce((a, w) => a + (+w.conf || 0), 0) / l.length;
  const topL = l => Math.min(...l.map(w => w.bbox.y0)), botL = l => Math.max(...l.map(w => w.bbox.y1));
  const txtL = l => l.map(w => w.text).join(" ");
  const RXE = /\b(caixa|cx|fardos?|fd|pacote|pct|display|dp|saco)\b\s*(c\/|com|:|-)?\s*\d/;
  /* o nome do produto: a linha boa mais perto do preço e as vizinhas do mesmo tamanho (até 3 linhas).
     Deixa de fora o texto da foto (outro tamanho ou longe), a embalagem ("Caixa: 50"), validade e esgotado. */
  function linhasDoNome(L, ay) {
    const C = L.filter(l => { const t = nrm(txtL(l)); return confL(l) >= 35 && t.replace(/[^a-z]/g, "").length >= 2 && !RXE.test(t) && !/esgotado|validade|oferta|r\$/.test(t) && !l.some(w => numero(w.text) != null); });
    if (!C.length) return [];
    const perto = (a, b) => Math.abs(cyL(a) - ay) - Math.abs(cyL(b) - ay);
    C.sort(perto);
    const seed = C.find(l => confL(l) >= 55 && txtL(l).replace(/[^a-zà-ú]/gi, "").length >= 3) || C[0], h = altL(seed), sel = [seed];
    for (let mudou = true; mudou && sel.length < 3;) {
      mudou = false; const t = Math.min(...sel.map(topL)), b = Math.max(...sel.map(botL));
      for (const l of C) {
        if (sel.includes(l)) continue;
        const gap = topL(l) >= b - h * .3 ? topL(l) - b : t - botL(l);
        if (gap > -h * .3 && gap < h * 1.1 && Math.abs(altL(l) - h) / h < .35 && confL(l) >= 45) { sel.push(l); mudou = true; break; }
      }
    }
    return sel.sort((a, b) => topL(a) - topL(b));
  }
  /* preço a partir do texto lido. Preço de encarte sempre tem centavos: "262,65", "1.262,65", "262 65" (centavos
     menores/levantados) ou "26265" (vírgula sumiu). Tira o "R$" da frente (o OCR às vezes lê "R5", "RS", "R8"). */
  function precoDe(s) {
    let t = String(s || "");
    /* tira "R$" / "R$:" (e "R5", "RS", "R8" colados no número) e a unidade (CX, FD, UN…) */
    t = t.replace(/r\s*\$\s*[:;.]?/gi, " ").replace(/\br\s*[s58]\s*[:;.]?\s*(?=[\dOoIl|])/gi, " ").replace(/\$/g, " ");
    t = t.replace(/\b(cx|fd|un|und|pct|kg|dp|lt)\b/gi, " ");
    /* letras que o OCR confunde com dígitos, só quando grudadas em número */
    const L2D = { O: "0", o: "0", I: "1", l: "1", "|": "1", S: "5", s: "5", B: "8" };
    for (let k = 0; k < 2; k++) t = t.replace(/([\d,.])([OoIl|SsB])|([OoIl|SsB])([\d,.])/g, (a, b, c, d, e) => b ? b + L2D[c] : L2D[d] + e);
    t = t.replace(/[^\d,.\s]/g, " ");
    const out = [];
    /* centavos: os 2 primeiros dígitos depois da vírgula (um 3º dígito é sujeira, ex.: o "CX" lido como "0") */
    const re = /(\d{1,3}(?:\.\d{3})+|\d+)\s?[,.]\s?(\d{2})/g; let m;
    while ((m = re.exec(t))) out.push({ v: parseFloat(m[1].replace(/\./g, "") + "." + m[2]), forte: true });
    if (!out.length) {
      const g = t.match(/\d+/g) || [];
      if (g.length >= 2 && g[g.length - 1].length == 2 && g[g.length - 2].length <= 4) out.push({ v: parseFloat(g[g.length - 2] + "." + g[g.length - 1]), forte: false });
      else { const u = g.filter(x => x.length >= 3 && x.length <= 6).sort((a, b) => b.length - a.length)[0]; if (u) out.push({ v: parseFloat(u.slice(0, -2) + "." + u.slice(-2)), forte: false }); }
    }
    return out.filter(o => o.v > 0 && o.v < 100000);
  }

  /* src: imagem da página (data URL ou endereço); prods: produtos da página com x, y, w, h (pixels da página).
     Preenche p.ap, p.at e as cores p._cb (fundo do preço), p._ct (texto do preço), p._cf (fundo do nome). Devolve quantos achou. */
  async function detectarAreas(src, prods, aviso) {
    const falta = prods.filter(p => !(Array.isArray(p.ap) && p.ap.length == 4)); if (!falta.length) return 0;
    await carrega(TESS);
    const im = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.drawImage(im, 0, 0); const P = px(ctx, W, H);
    /* OCR numa cópia ampliada e em tons de cinza com mais contraste (lê melhor texto pequeno e texto branco sobre cor) */
    const k = Math.min(3, Math.max(1, 3000 / W)), big = document.createElement("canvas"); big.width = Math.round(W * k); big.height = Math.round(H * k);
    const bg2 = big.getContext("2d"); bg2.filter = "grayscale(1) contrast(1.4)"; bg2.drawImage(im, 0, 0, big.width, big.height);
    if (!detectarAreas.w) detectarAreas.w = await Tesseract.createWorker("por");
    const modo = async m => { try { await detectarAreas.w.setParameters({ tessedit_pageseg_mode: m }); } catch (x) { } };
    const ler = async (cnv, sx, ox, oy) => { const { data } = await detectarAreas.w.recognize(cnv); return (data.words || []).filter(w => w.text && w.text.trim()).map(w => ({ text: w.text.trim(), conf: w.confidence, bbox: { x0: w.bbox.x0 / sx + ox, y0: w.bbox.y0 / sx + oy, x1: w.bbox.x1 / sx + ox, y1: w.bbox.y1 / sx + oy } })); };
    await modo("3"); /* página inteira: segmentação automática */
    const words = await ler(big, k, 0, 0);
    /* segunda leitura só dentro do bloco, ampliada e como um bloco de texto (pega o que a leitura da página pulou) */
    const lerBloco = async p => { const s = Math.min(3, Math.max(1.5, 900 / p.w)), b = document.createElement("canvas"); b.width = Math.round(p.w * s); b.height = Math.round(p.h * s); const bc = b.getContext("2d"); bc.filter = "grayscale(1) contrast(1.4)"; bc.drawImage(im, p.x, p.y, p.w, p.h, 0, 0, b.width, b.height); await modo("6"); try { return await ler(b, s, p.x, p.y); } finally { await modo("3"); } };
    let achou = 0;
    for (const p of falta) {
      const lim = [p.x, p.y, p.w, p.h], noBloco = L => L.filter(w => { const cx = (w.bbox.x0 + w.bbox.x1) / 2, cy = (w.bbox.y0 + w.bbox.y1) / 2; return cx > p.x && cx < p.x + p.w && cy > p.y && cy < p.y + p.h; });
      let dentro = noBloco(words);
      const temPreco = L => L.some(w => numero(w.text) != null), temNome = L => { const a = new Set(tok((p.nome || "") + " " + (p.emb || ""))); return L.some(w => { const t = tok(w.text)[0]; return t && [...a].some(x => x.startsWith(t.slice(0, 4)) || t.startsWith(x.slice(0, 4))); }); };
      if (!temPreco(dentro) || !temNome(dentro)) { try { const extra = noBloco(await lerBloco(p)); if (extra.length >= dentro.length || !temPreco(dentro)) dentro = extra; } catch (x) { } }
      if (!dentro.length) continue;
      /* preço: o número que bate com o preço do produto; senão o maior número com centavos do bloco */
      const nums = dentro.filter(w => numero(w.text) != null);
      let pw = nums.find(w => Math.abs(numero(w.text) - (+p.preco || 0)) < .015) || nums.sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0))[0];
      if (pw) {
        const grupo = dentro.filter(w => w === pw || (mesmaLinha(w, pw) && (ehUnidade(w.text) || numero(w.text) != null || /^\d+$/.test(w.text)) && Math.abs((w.bbox.x0 + w.bbox.x1) / 2 - (pw.bbox.x0 + pw.bbox.x1) / 2) < p.w * .6));
        const r = une(grupo), c = cores(P, r, lim), a = prende(faixa(P, r, c.bg, lim), lim);
        /* só aceita se parecer uma faixa de preço: dentro do bloco, não muito alta e com fundo diferente do texto */
        if (a[2] > 8 && a[3] > 6 && a[3] <= p.h * .34 && a[2] >= p.w * .18 && dist(c.bg, c.tx) > 120) { p.ap = a.map(Math.round); p._cb = hx(c.bg); p._ct = hx(c.tx); achou++; }
        /* nome: linhas com palavras do nome ou da embalagem/tamanho; depois cresce até a faixa onde estão */
        const alvo = new Set(tok((p.nome || "") + " " + (p.emb || ""))), linhas = [];
        dentro.filter(w => !grupo.includes(w) && /[a-zà-ú]{2}/i.test(w.text)).forEach(w => { const l = linhas.find(l => mesmaLinha(l[0], w)); l ? l.push(w) : linhas.push([w]); });
        const comNome = linhas.filter(l => l.some(w => { const t = tok(w.text)[0]; return t && [...alvo].some(a => a.startsWith(t.slice(0, 4)) || t.startsWith(a.slice(0, 4))); }));
        /* só as linhas do nome coladas no preço (o texto da embalagem na foto do produto também tem "Leite", "Confiança"…) */
        const boas = linhasDoNome(comNome, (pw.bbox.y0 + pw.bbox.y1) / 2);
        if (boas.length) {
          const rt = une(boas.flat()), ct = cores(P, rt, lim), lh = Math.max(...boas.map(altL)), fx0 = faixa(P, rt, ct.bg, lim);
          /* a faixa do nome não cresce para dentro da foto: no máximo uma linha de folga em cima e embaixo */
          const fy0 = Math.max(fx0[1], rt[1] - lh), fy1 = Math.min(fx0[1] + fx0[3], rt[1] + rt[3] + lh), fx = [fx0[0], fy0, fx0[2], fy1 - fy0];
          /* não deixa o nome invadir a área do preço */
          const cruza = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
          const at = prende(p.ap && cruza(fx, p.ap) ? [rt[0] - 3, rt[1] - 2, rt[2] + 6, rt[3] + 4] : fx, lim);
          if (at[3] <= p.h * .45 && at[2] >= p.w * .25) { p.at = at.map(Math.round); p._cf = hx(ct.bg); }
        }
      }
      if (aviso) aviso();
    }
    /* padrão do layout: se a maioria dos blocos da página tem o preço (ou o nome) no mesmo lugar, usa esse lugar
       nos blocos que o OCR não achou e corrige os que ficaram fora do padrão */
    const padrao = (campo, cor) => {
      const ok = falta.filter(p => p[campo]); if (ok.length < 3) return;
      const rel = p => [(p[campo][0] - p.x) / p.w, (p[campo][1] - p.y) / p.h, p[campo][2] / p.w, p[campo][3] / p.h];
      const R = ok.map(rel), m = [0, 1, 2, 3].map(i => R.map(r => r[i]).sort((a, b) => a - b)[R.length >> 1]);
      const dev = r => Math.max(...r.map((v, i) => Math.abs(v - m[i])));
      if (R.filter(r => dev(r) < .06).length / R.length < .6) return; /* blocos diferentes entre si: não força padrão */
      falta.forEach(p => { if (p[campo] && dev(rel(p)) < .1) return;
        p[campo] = prende([p.x + m[0] * p.w, p.y + m[1] * p.h, m[2] * p.w, m[3] * p.h], [p.x, p.y, p.w, p.h]).map(Math.round); cor(p); });
    };
    padrao("ap", p => { const c = corDentro(P, p.ap); p._cb = hx(c.bg); p._ct = hx(c.tx); });
    padrao("at", p => { p._cf = hx(corDentro(P, p.at).bg); });
    return falta.filter(p => p.ap).length;
  }
  const prende = (a, lim) => { const x0 = Math.max(a[0], lim[0]), y0 = Math.max(a[1], lim[1]), x1 = Math.min(a[0] + a[2], lim[0] + lim[2]), y1 = Math.min(a[1] + a[3], lim[1] + lim[3]); return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)]; };
  function corDentro(P, r) { const L = []; for (let y = r[1]; y < r[1] + r[3]; y += 2) for (let x = r[0]; x < r[0] + r[2]; x += 2) L.push(P(x, y)); const bg = moda(L), far = L.filter(c => dist(c, bg) > 140); return { bg, tx: far.length > 6 ? moda(far) : (lum(bg) > 150 ? [17, 17, 17] : [255, 255, 255]) }; }
  /* coloca ap/at dos produtos no PRODUTOS do HTML do encarte (o resto do arquivo fica igual) */
  function comAreas(h, C, prods) {
    const m = {}; prods.forEach(p => { if (p.ap) m[p.id] = p; });
    const L = C.v.map(p => { const q = m[p.id]; if (!q) return p; const o = { ...p, ap: q.ap }; if (q.at) o.at = q.at; return o; });
    return h.slice(0, C.s) + JSON.stringify(L).replace(/</g, "\\u003c") + h.slice(C.e);
  }
  /* ===== lê de novo os textos de cada bloco (página trocada): nome, preço, unidade e embalagem ===== */
  const UNS = { cx: "CX", caixa: "CX", fd: "FD", fardo: "FD", un: "UN", und: "UN", unid: "UN", pct: "PCT", pacote: "PCT", kg: "KG", dp: "DP", display: "DP", lt: "LT" };
  const EMB = { caixa: "Caixa", cx: "Caixa", fardo: "Fardo", fd: "Fardo", pacote: "Pacote", pct: "Pacote", display: "Display", dp: "Display", saco: "Saco", fardos: "Fardo" };
  const limpaPal = t => String(t).replace(/^[^\wÀ-ú$]+|[^\wÀ-ú%/]+$/g, "");
  /* "ACHOC TODDYNHO 200ML LEITE" -> "Achoc Toddynho 200ml Leite" (medidas em minúsculo, CX30/FD12 em maiúsculo) */
  const titulo = s => s.split(/\s+/).filter(Boolean).map(w => { const l = w.toLowerCase(); if (/^(cx|fd|dp|pct)\d+$/.test(l)) return l.toUpperCase(); if (/\d/.test(l)) return l; if (/^(de|da|do|das|dos|com|e|em|ou|c\/)$/.test(l)) return l; return l.charAt(0).toUpperCase() + l.slice(1); }).join(" ").replace(/^./, c => c.toUpperCase()).replace(/\/([a-zà-ú])/g, (a, c) => "/" + c.toUpperCase());
  /* recorta uma área e deixa o texto preto no fundo branco (lê muito melhor texto claro sobre cor) */
  function recorteBin(fonte, r, alvoH, corte, escMax) {
    corte = corte || 110;
    const s = Math.min(escMax || 6, Math.max(1.5, alvoH / Math.max(1, r[3]))), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(r[2] * s)); c.height = Math.max(1, Math.round(r[3] * s));
    const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(fonte, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data, borda = [];
    for (let x = 0; x < c.width; x += 3) { borda.push([a[x * 4], a[x * 4 + 1], a[x * 4 + 2]]); const o = ((c.height - 1) * c.width + x) * 4; borda.push([a[o], a[o + 1], a[o + 2]]); }
    for (let y = 0; y < c.height; y += 3) { let o = y * c.width * 4; borda.push([a[o], a[o + 1], a[o + 2]]); o += (c.width - 1) * 4; borda.push([a[o], a[o + 1], a[o + 2]]); }
    const bg = moda(borda);
    /* "meio": corta no meio do caminho entre o fundo e a cor do texto (letra pequena não vira borrão) */
    if (corte == "meio") { const L = []; for (let i = 0; i < a.length; i += 16) { const q = [a[i], a[i + 1], a[i + 2]]; if (dist(q, bg) > 110) L.push(q); } corte = L.length > 10 ? dist(moda(L), bg) * .5 : 110; }
    for (let i = 0; i < a.length; i += 4) { const v = dist([a[i], a[i + 1], a[i + 2]], bg) > corte ? 0 : 255; a[i] = a[i + 1] = a[i + 2] = v; }
    g.putImageData(d, 0, 0);
    const m = document.createElement("canvas"); m.width = c.width + 24; m.height = c.height + 24; const mg = m.getContext("2d"); mg.fillStyle = "#fff"; mg.fillRect(0, 0, m.width, m.height); mg.drawImage(c, 12, 12);
    return m;
  }
  /* separa o número do preço pela forma: binariza a área, apaga o que encosta na borda (cantos da faixa),
     acha as figuras (colunas com tinta) e fica com a sequência das mais altas (os dígitos); "R$" e "CX" são menores.
     A vírgula é a figura baixinha entre os dígitos: os dígitos depois dela são os centavos. */
  function numeroPorForma(fonte, r, corte) {
    const s = Math.min(8, Math.max(1, 120 / Math.max(1, r[3]))), W = Math.max(1, Math.round(r[2] * s)), H = Math.max(1, Math.round(r[3] * s));
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(fonte, r[0], r[1], r[2], r[3], 0, 0, W, H);
    const a = g.getImageData(0, 0, W, H).data, borda = [];
    for (let x = 0; x < W; x += 2) { borda.push([a[x * 4], a[x * 4 + 1], a[x * 4 + 2]]); const o = ((H - 1) * W + x) * 4; borda.push([a[o], a[o + 1], a[o + 2]]); }
    for (let y = 0; y < H; y += 2) { let o = y * W * 4; borda.push([a[o], a[o + 1], a[o + 2]]); o += (W - 1) * 4; borda.push([a[o], a[o + 1], a[o + 2]]); }
    const bg = moda(borda), ink = new Uint8Array(W * H), longe = [];
    for (let i = 0; i < a.length; i += 16) { const q = [a[i], a[i + 1], a[i + 2]]; if (dist(q, bg) > 110) longe.push(q); }
    /* corte no meio do caminho entre o fundo e a cor do texto: letras finas, sem grudar uma na outra */
    const tx = longe.length > 10 ? moda(longe) : null, lim = tx ? Math.max(corte * .6, dist(tx, bg) * (corte > 140 ? .62 : .5)) : corte;
    for (let i = 0, j = 0; i < a.length; i += 4, j++) ink[j] = dist([a[i], a[i + 1], a[i + 2]], bg) > lim ? 1 : 0;
    /* apaga a tinta ligada à borda (canto arredondado da faixa, fundo de fora) */
    const pilha = []; for (let x = 0; x < W; x++) { pilha.push(x, (H - 1) * W + x); } for (let y = 0; y < H; y++) { pilha.push(y * W, y * W + W - 1); }
    while (pilha.length) { const k = pilha.pop(); if (!ink[k]) continue; ink[k] = 0; const x = k % W, y = (k / W) | 0; if (x > 0) pilha.push(k - 1); if (x < W - 1) pilha.push(k + 1); if (y > 0) pilha.push(k - W); if (y < H - 1) pilha.push(k + W); }
    /* componentes ligados (cada pedaço de tinta) */
    const lab = new Int32Array(W * H), C = [];
    for (let k0 = 0; k0 < W * H; k0++) {
      if (!ink[k0] || lab[k0]) continue;
      const id = C.length + 1, cc = { x0: W, x1: 0, t: H, b: 0, n: 0 }, st = [k0]; lab[k0] = id;
      while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; cc.n++; if (x < cc.x0) cc.x0 = x; if (x > cc.x1) cc.x1 = x; if (y < cc.t) cc.t = y; if (y > cc.b) cc.b = y;
        for (const v of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (v >= 0 && ink[v] && !lab[v]) { lab[v] = id; st.push(v); } }
      C.push(cc);
    }
    /* pedaços de uma mesma figura (os dois pontos de ":", o "$") viram uma figura só: os que se sobrepõem na horizontal */
    const comps = C.filter(c => c.n >= 6).sort((p, q) => p.x0 - q.x0), fig = [];
    comps.forEach(c => { const f = fig[fig.length - 1], w = Math.min(c.x1 - c.x0, f ? f.x1 - f.x0 : 0) + 1;
      if (f && Math.min(c.x1, f.x1) - Math.max(c.x0, f.x0) + 1 > w * .5) { f.x0 = Math.min(f.x0, c.x0); f.x1 = Math.max(f.x1, c.x1); f.t = Math.min(f.t, c.t); f.b = Math.max(f.b, c.b); f.k++; }
      else fig.push({ x0: c.x0, x1: c.x1, t: c.t, b: c.b, k: 1 }); });
    if (!fig.length) return null;
    fig.forEach(f => f.h = f.b - f.t + 1);
    /* altura dos dígitos: a mediana das figuras grandes (o "$" passa um pouco da linha e não pode ser a régua) */
    const mx = Math.max(...fig.map(f => f.h)), gr = fig.filter(f => f.h >= mx * .7).map(f => f.h).sort((p, q) => p - q), Hm = gr[gr.length >> 1], alta = f => f.h >= Hm * .82 && f.h <= Hm * 1.25;
    /* melhor sequência de figuras altas, aceitando entre elas só figuras baixas na parte de baixo (vírgula/ponto) */
    /* largura típica de um dígito (figuras de um pedaço só); figura bem mais larga = dígitos grudados */
    const ws = fig.filter(f => alta(f) && f.k == 1).map(f => f.x1 - f.x0 + 1).sort((p, q) => p - q), medW = ws.length ? ws[ws.length >> 1] : Hm * .8;
    const qtd = f => Math.max(1, Math.round((f.x1 - f.x0 + 1) / medW));
    let best = null;
    for (let i = 0; i < fig.length; i++) {
      if (!alta(fig[i]) || fig[i].k > 1) continue; const seq = [fig[i]]; /* número nunca começa com figura de vários pedaços ("$:") */
      for (let j = i + 1; j < fig.length; j++) {
        const f = fig[j], ult = seq[seq.length - 1], gap = f.x0 - ult.x1;
        if (f.h < Hm * .2) continue; /* sujeira */
        if (gap > Hm * .55) break;
        if (alta(f)) seq.push(f);
        else if (f.k == 1 && f.h < Hm * .66 && f.t > fig[i].t + Hm * .5 && f.b > fig[i].t + Hm * .85) seq.push(f); /* vírgula ou ponto */
        else break;
      }
      while (seq.length && !alta(seq[seq.length - 1])) seq.pop();
      const n = seq.filter(alta).reduce((s, f) => s + qtd(f), 0); if (!best || n > best.n) { best = seq; best.n = n; }
    }
    if (!best) return null;
    const dig = best.filter(alta), sep = best.map((f, i) => !alta(f) ? i : -1).filter(i => i >= 0);
    const nDig = dig.reduce((s, f) => s + qtd(f), 0), cents = sep.length ? best.slice(sep[sep.length - 1] + 1).filter(alta).reduce((s, f) => s + qtd(f), 0) : 0;
    /* imagem só do número, preto no branco, com margem */
    const x0 = Math.max(0, best[0].x0 - 4), x1 = Math.min(W - 1, best[best.length - 1].x1 + 4), t0 = Math.max(0, Math.min(...best.map(f => f.t)) - 4), b0 = Math.min(H - 1, Math.max(...best.map(f => f.b)) + 4);
    const m = document.createElement("canvas"), M = 24; m.width = x1 - x0 + 1 + M * 2; m.height = b0 - t0 + 1 + M * 2;
    const mg = m.getContext("2d"), im = mg.createImageData(m.width, m.height), d = im.data; d.fill(255);
    for (let y = t0; y <= b0; y++) for (let x = x0; x <= x1; x++) if (ink[y * W + x]) { const o = ((y - t0 + M) * m.width + (x - x0 + M)) * 4; d[o] = d[o + 1] = d[o + 2] = 0; }
    mg.putImageData(im, 0, 0);
    return { img: m, nDig, cents };
  }
  /* lê o número separado: os dígitos lidos têm que bater com as figuras; a vírgula vem da forma */
  async function lerNumeroForma(w, modo, fonte, area, corte) {
    const f = numeroPorForma(fonte, area, corte); if (!f || f.nDig < 2) return null;
    const out = [];
    for (const so of [true, false]) {
      try {
        await modo("7"); if (so) await w.setParameters({ tessedit_char_whitelist: "0123456789,." });
        const { data: d } = await w.recognize(f.img);
        let t = String(d.text || "").replace(/[oO]/g, "0").replace(/[lI|!\]\[]/g, "1").replace(/[sS]/g, "5").replace(/[bB]/g, "8");
        const dg = t.replace(/\D/g, "");
        if (dg.length == f.nDig && f.cents == 2) out.push({ v: parseFloat(dg.slice(0, -2) + "." + dg.slice(-2)), forte: true, forma: true, conf: +d.confidence || 0 });
        else { const p = precoDe(t)[0]; if (p) out.push({ ...p, conf: +d.confidence || 0 }); }
      } catch (x) { } finally { if (so) { try { await w.setParameters({ tessedit_char_whitelist: "" }); } catch (x) { } } }
    }
    return out;
  }
  /* lê de novo só o que mudou em cada bloco (página trocada): prods trazem { precisa: { preco, nome, emb } } */
  /* linhas de texto logo acima da faixa do preço, achadas pelos pixels: sobe linha a linha, pula o resto da faixa do preço,
     e para quando o fundo muda (outra faixa, a foto) ou quando aparece um vão grande / texto de outro tamanho. Até 3 linhas. */
  function linhasGeo(fonte, p, ap) {
    const x0 = Math.round(p.x + p.w * .03), x1 = Math.round(p.x + p.w * .97), W = x1 - x0, top = Math.round(Math.max(p.y, ap[1] - p.h * .5)), bot = Math.round(ap[1]);
    if (W < 10 || bot - top < 6) return [];
    const d = fonte.getContext("2d", { willReadFrequently: true }).getImageData(x0, top, W, bot - top).data, Hh = bot - top;
    const row = y => { const L = []; for (let x = 0; x < W; x += 2) { const o = (y * W + x) * 4; L.push([d[o], d[o + 1], d[o + 2]]); } return L; };
    let y = Hh - 1, zona = null; const tinta = new Array(Hh).fill(0);
    /* pula linhas que ainda são da faixa do preço (mesma cor do fundo da faixa) */
    const corFaixa = (() => { const yy = Math.round(ap[1] + ap[3] / 2), dd = fonte.getContext("2d").getImageData(x0, yy, W, 1).data, L = []; for (let x = 0; x < W; x += 2) L.push([dd[x * 4], dd[x * 4 + 1], dd[x * 4 + 2]]); return moda(L); })();
    const daFaixa = L => L.filter(c => dist(c, corFaixa) < 120).length / L.length > .5;
    while (y > 0 && daFaixa(row(y)) && Hh - y < p.h * .2) y--;
    y = Math.max(0, y - 1); /* pula a linha de transição (borda suavizada da faixa) */
    zona = moda(row(Math.max(0, y - 1))); let fim = y;
    for (; y >= 0; y--) {
      const L = row(y), fundo = L.filter(c => dist(c, zona) < 60).length / L.length;
      if (fundo < .15) break; /* quase nada da cor do fundo: outra faixa ou a foto, acabou a área do nome */
      tinta[y] = L.filter(c => dist(c, zona) > 120).length / L.length;
    }
    const ini = y + 1, linhas = []; let cur = null;
    for (let k = fim; k >= ini; k--) { if (tinta[k] > .015) { if (!cur) { cur = { b: k, t: k }; linhas.push(cur); } else cur.t = k; } else cur = null; }
    const boas = linhas.filter(l => l.b - l.t + 1 >= 3);
    if (!boas.length) return [];
    const sel = [boas[0]], h0 = boas[0].b - boas[0].t + 1;
    for (let i = 1; i < boas.length && sel.length < 3; i++) {
      const l = boas[i], h = l.b - l.t + 1, gap = sel[sel.length - 1].t - l.b - 1;
      if (gap > Math.max(2, h0 * 1.6) || h / h0 > 1.7 || h / h0 < .55) break;
      sel.push(l);
    }
    /* começo e fim do texto na horizontal */
    return sel.reverse().map(l => {
      let a = W, b = 0; for (let yy = l.t; yy <= l.b; yy++) for (let x = 0; x < W; x++) { const o = (yy * W + x) * 4; if (dist([d[o], d[o + 1], d[o + 2]], zona) > 120) { if (x < a) a = x; if (x > b) b = x; } }
      const h = l.b - l.t + 1, pad = Math.max(2, Math.round(h * .45));
      return prende([x0 + a - pad, top + l.t - pad, b - a + 1 + pad * 2, h + pad * 2], [p.x, p.y, p.w, p.h]);
    }).filter(r => r[2] > 6 && r[3] > 4);
  }
  /* corrige palavras lidas com o vocabulário do próprio encarte (marcas e nomes se repetem: "Caroto" -> "Garoto") */
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; let mn = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)); mn = Math.min(mn, q[j]); } if (mn > max) return max + 1; p = q; }
    return p[b.length];
  }
  const FORMA = new Map(); /* palavra sem acento -> como se escreve ("guarana" -> "guaraná") */
  function vocabDe(nomes) {
    const V = new Map(); (nomes || []).forEach(n => String(n || "").split(/[\s/]+/).forEach(w => { const k = nrm(w).replace(/[^a-z0-9]/g, ""); if (k.length >= 3 && /[a-z]/.test(k)) { V.set(k, (V.get(k) || 0) + 1); if (!FORMA.has(k)) FORMA.set(k, w.replace(/[^A-Za-zÀ-ú0-9]/g, "")); } }));
    return V;
  }
  /* palavras comuns de encarte (o vocabulário do próprio encarte entra junto) */
  const BASE = "gotas sabor flocos crocante achocolatado biscoito bisc recheado recheio salgadinho salgadinhos refrigerante refri chocolate morango baunilha laranja guaraná limão uva abacaxi maracujá cola original integral leite sachê caixa fardo pacote bombons garoto nestlé lacta cream cracker coco sabores sortidos tradicional café açúcar arroz feijão macarrão óleo farinha tempero detergente sabao amaciante desinfetante papel higiênico fralda shampoo condicionador sabonete creme dental margarina manteiga queijo presunto mortadela salsicha frango carne iogurte suco agua mineral cerveja energetico panettone wafer pipoca amendoim castanha bala chiclete pirulito goma gelatina pudim mistura bolo torrada rosquinha amanteigado maisena maizena milho ervilha extrato molho tomate atum sardinha maionese ketchup mostarda vinagre azeite".split(" ");
  /* medidas e códigos que o OCR erra sempre igual: 400c/4006 -> 400g, cxi2 -> CX12, cx3o -> CX30 */
  const medida = w => w.replace(/€/g, "").replace(/^(\d{2,4})[cC]$/, "$1g").replace(/^(\d{1,3}0)6$/, "$1g").replace(/^(\d+)(rnl|mi|m1)$/i, "$1ml").replace(/^(cx|fd|dp)([\dioIlO]+)$/i, (a, b, c) => b + c.replace(/[iIl]/g, "1").replace(/[oO]/g, "0"));
  function corrige(t, V) {
    if (!V) V = new Map(); if (!V.__base) { BASE.forEach(b => { const k = nrm(b); if (!V.has(k)) V.set(k, 1); if (!FORMA.has(k)) FORMA.set(k, b); }); V.__base = 1; }
    const um = w => {
      const m = w.match(/^([^A-Za-zÀ-ú0-9]*)(.*?)([^A-Za-zÀ-ú0-9]*)$/), k = nrm(m[2]).replace(/[^a-z0-9]/g, "");
      if (k.length < 5 || /^\d/.test(k) || V.has(k)) return w;
      const max = 1; let best = null, bd = max + 1;
      for (const [v, n] of V) { if (Math.abs(v.length - k.length) > max) continue; const d = lev(k, v, max) - (v[0] == k[0] ? .3 : 0) - Math.min(.2, n * .05); if (d < bd) { bd = d; best = v; } }
      return best && bd <= max ? m[1] + (FORMA.get(best) || best) + m[3] : w;
    };
    return t.split(" ").map(medida).map(w => w.split("/").map(um).join("/")).join(" ");
  }
  async function lerTextos(fonte, prods, aviso, nomes) {
    const vocab = nomes && nomes.length ? vocabDe(nomes) : null;
    await carrega(TESS); if (!detectarAreas.w) detectarAreas.w = await Tesseract.createWorker("por");
    const w = detectarAreas.w, modo = async m => { try { await w.setParameters({ tessedit_pageseg_mode: m }); } catch (x) { } };
    const out = []; let n = 0;
    for (const p of prods) {
      const r = { id: p.id }, q = p.precisa || { preco: true, nome: true, emb: true };
      try {
        /* bloco inteiro (embalagem e, sem áreas, também preço e nome) */
        const s = Math.min(3.2, Math.max(1.6, 900 / p.w)), b = document.createElement("canvas"); b.width = Math.round(p.w * s); b.height = Math.round(p.h * s);
        const g = b.getContext("2d"); g.filter = "grayscale(1) contrast(1.45)"; g.drawImage(fonte, p.x, p.y, p.w, p.h, 0, 0, b.width, b.height);
        await modo("6"); const { data } = await w.recognize(b);
        const W = (data.words || []).filter(x => x.text && x.text.trim()).map(x => ({ text: x.text.trim(), conf: x.confidence, bbox: { x0: x.bbox.x0 / s + p.x, y0: x.bbox.y0 / s + p.y, x1: x.bbox.x1 / s + p.x, y1: x.bbox.y1 / s + p.y } }));
        const linhas = []; W.forEach(x => { const l = linhas.find(l => mesmaLinha(l[0], x)); l ? l.push(x) : linhas.push([x]); }); linhas.forEach(l => l.sort((a, b) => a.bbox.x0 - b.bbox.x0));
        if (q.emb) {
          /* embalagem: lê o bloco também em cores (texto branco sobre cor some no cinza) e aceita letra grudada ("OCAIXA:27") */
          const b2 = document.createElement("canvas"); b2.width = b.width; b2.height = b.height; b2.getContext("2d").drawImage(fonte, p.x, p.y, p.w, p.h, 0, 0, b2.width, b2.height);
          const { data: d2 } = await w.recognize(b2);
          const txts = linhas.map(l => l.map(x => x.text).join(" ")).concat(String(d2.text || "").split(/\n+/)).map(nrm);
          const RX = /(caixa|cx|fardos?|fd|pacote|pct|display|dp|saco)\s*(c\/|com|:|-)?\s*(\d{1,4})\b/;
          const achados = txts.map(t => t.match(RX)).filter(Boolean).sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0));
          const m = achados[0]; if (m) { r.emb = (EMB[m[1]] || "Caixa") + " c/ " + m[3]; r.unEmb = UNS[m[1].replace(/s$/, "")]; }
        }
        /* preço: só a área do preço, em uma linha */
        if (q.preco) {
          /* área do preço: se o bloco não tem, usa a linha do maior número com centavos do bloco */
          let area = p.ap;
          if (!area) { const nums = W.filter(x => numero(x.text) != null).sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0)); if (nums[0]) { const lw = W.filter(x => mesmaLinha(x, nums[0])), u = une(lw); area = prende([u[0] - 6, u[1] - 4, u[2] + 12, u[3] + 8], [p.x, p.y, p.w, p.h]); } }
          if (area) {
            /* lê a mesma área de 5 jeitos (cortes de cor diferentes, linha única e bloco, só números) e vota.
               Uma leitura errada isolada ("R$" virando "5", vírgula sumindo) perde para as que concordam. */
            const votos = [], txts = [];
            const tenta = async (corte, m, so) => {
              try {
                await modo(m); if (so) await w.setParameters({ tessedit_char_whitelist: "0123456789,.R$:CXFDUNKGPTLcxfdunkgptl " });
                const { data: d } = await w.recognize(recorteBin(fonte, area, m == "6" ? 70 : 90, corte));
                const t = d.text || ""; txts.push(t);
                const lin = t.split(/\n+/).map(precoDe).filter(x => x.length);
                const c = lin.flat(); if (c.length) { const f = c.filter(x => x.forte); votos.push({ v: (f[0] || c[0]).v, forte: !!f.length, conf: +d.confidence || 0 }); }
              } catch (x) { } finally { if (so) { try { await w.setParameters({ tessedit_char_whitelist: "" }); } catch (x) { } } }
            };
            /* número separado pela forma (o voto que mais vale quando a contagem de dígitos bate) */
            for (const corte of [110, 170]) { const L = await lerNumeroForma(w, modo, fonte, area, corte); if (L) L.forEach(o => votos.push({ ...o, peso: o.forma ? 3 : 1 })); }
            await tenta(110, "7"); await tenta(70, "7", true); await tenta(160, "7", true);
            if (votos.length) {
              const ant = +p.ant || 0, cont = {};
              votos.forEach(o => { const k = o.v.toFixed(2), pe = o.peso || 1; cont[k] = cont[k] || { v: o.v, n: 0, f: 0, c: 0, forma: 0 }; cont[k].n += pe; if (o.forte) cont[k].f += pe; if (o.forma) cont[k].forma++; cont[k].c += o.conf; });
              /* "R$" lido como dígito na frente (ex.: 5262,65): também concorre sem o primeiro dígito */
              Object.values(cont).forEach(o => { if (o.v >= 100) { const s = o.v.toFixed(2), v2 = parseFloat(s.slice(1)); if (v2 > 0) { const k = v2.toFixed(2); cont[k] = cont[k] || { v: v2, n: 0, f: 0, c: 0, fraco: 1 }; } } });
              const perto = v => ant > 0 && v >= ant / 2.5 && v <= ant * 2.5;
              const nota = o => o.n * 2 + o.f + o.forma * 2 + o.c / 400 + (perto(o.v) ? 2 : 0) + (o.fraco && perto(o.v) && !Object.values(cont).some(x => x.n >= 4 && !perto(x.v)) ? .8 : 0);
              const best = Object.values(cont).sort((a, b) => nota(b) - nota(a))[0];
              if (best && (best.n || perto(best.v))) {
                r.preco = best.v;
                /* confira: poucas leituras concordaram, ou o valor ficou muito longe do preço anterior */
                if (!(best.forma >= 2 || (best.forma >= 1 && best.n >= 5) || best.n >= 6) || (ant > 0 && !perto(best.v))) r.duv = { ...(r.duv || {}), preco: true };
              }
            }
            const tu = nrm(txts[0] || "");
            const u = (tu.match(/\b(cx|fd|un|und|pct|kg|dp|lt)\b/) || tu.match(/\d(cx|fd|un|pct|kg|dp)\b/) || [])[1]; if (u) r.un = UNS[u];
          }
          if (r.preco == null) r.duv = { ...(r.duv || {}), preco: true };
        }
        if (!r.un && r.unEmb) r.un = r.unEmb; delete r.unEmb;
        /* nome: só a área do nome */
        if (q.nome) {
          /* 1. acha as linhas do nome: as que estão dentro da área do nome (se houver), coladas no preço */
          const ay = p.ap ? p.ap[1] + p.ap[3] / 2 : (() => { const n = W.filter(x => numero(x.text) != null).sort((a, b) => (b.bbox.y1 - b.bbox.y0) - (a.bbox.y1 - a.bbox.y0))[0]; return n ? (n.bbox.y0 + n.bbox.y1) / 2 : p.y + p.h; })();
          const naArea = l => { if (!p.at) return true; const cx = l.reduce((a, x) => a + (x.bbox.x0 + x.bbox.x1) / 2, 0) / l.length, cy = cyL(l); return cx > p.at[0] && cx < p.at[0] + p.at[2] && cy > p.at[1] && cy < p.at[1] + p.at[3]; };
          const foraPreco = l => !p.ap || !(cyL(l) > p.ap[1] && cyL(l) < p.ap[1] + p.ap[3]);
          let sel = linhasDoNome(linhas.filter(l => naArea(l) && foraPreco(l)), ay);
          if (!sel.length && p.at) {
            /* nada no cinza (ex.: texto claro sobre cor): lê a área do nome em preto no branco e escolhe as linhas dali */
            try {
              const s = Math.min(6, Math.max(1.5, 110 / Math.max(1, p.at[3]))); await modo("6"); const { data: d } = await w.recognize(recorteBin(fonte, p.at, 110));
              const W2 = (d.words || []).filter(x => x.text && x.text.trim()).map(x => ({ text: x.text.trim(), conf: x.confidence, bbox: { x0: (x.bbox.x0 - 12) / s + p.at[0], y0: (x.bbox.y0 - 12) / s + p.at[1], x1: (x.bbox.x1 - 12) / s + p.at[0], y1: (x.bbox.y1 - 12) / s + p.at[1] } }));
              const L2 = []; W2.forEach(x => { const l = L2.find(l => mesmaLinha(l[0], x)); l ? l.push(x) : L2.push([x]); }); L2.forEach(l => l.sort((a, b) => a.bbox.x0 - b.bbox.x0));
              sel = linhasDoNome(L2, ay);
            } catch (x) { }
          }
          if (!sel.length) sel = linhasDoNome(linhas.filter(foraPreco), ay);
          let t = "", cf = 0;
          /* 0. linhas achadas pela imagem, subindo a partir do preço (não depende do OCR enxergar a letra miúda) */
          const geo = p.ap ? linhasGeo(fonte, p, p.ap) : [];
          if (geo.length) {
            const rel = []; let rc = 0;
            for (const g of geo) {
              let melhor = null; await modo(g[3] > p.w * .075 ? "6" : "7"); /* caixa alta demais = duas linhas coladas */
              for (const [ct, em] of [[110, 6], ["meio", 12]]) { try { const { data: d } = await w.recognize(recorteBin(fonte, g, ct == "meio" ? 80 : 64, ct, em)); const s = (d.text || "").replace(/\s+/g, " ").trim(), c = +d.confidence || 0; if (s.replace(/[^a-zà-ú]/gi, "").length >= 2 && (!melhor || c > melhor.c)) melhor = { s, c }; } catch (x) { } }
              if (melhor && !RXE.test(nrm(melhor.s)) && !/esgotado|validade/.test(nrm(melhor.s))) { rel.push(melhor.s); rc += melhor.c; }
            }
            if (rel.length) { const tg = rel.join(" "); if (tg.replace(/[^a-zà-ú]/gi, "").length >= 3) { t = tg; cf = rc / rel.length; sel = [];
              /* área do nome = as linhas achadas, na largura útil do bloco (para redesenhar o nome no lugar certo) */
              const ax0 = Math.min(...geo.map(g => g[0]), p.x + p.w * .04), ax1 = Math.max(...geo.map(g => g[0] + g[2]), p.x + p.w * .96), ay0 = Math.min(...geo.map(g => g[1])), ay1 = Math.max(...geo.map(g => g[1] + g[3]));
              r.at = prende([ax0, ay0, ax1 - ax0, ay1 - ay0], [p.x, p.y, p.w, p.h]).map(Math.round); } }
          }
          if (sel.length) {
            t = sel.map(txtL).join(" "); cf = sel.reduce((a, l) => a + confL(l), 0) / sel.length;
            /* 2. relê só essas linhas, ampliadas e em preto no branco, uma por vez (pega letra pequena e "200G") */
            const x0 = p.at ? p.at[0] : p.x + p.w * .03, x1 = p.at ? p.at[0] + p.at[2] : p.x + p.w * .97, rel = []; let rc = 0;
            for (const l of sel) {
              const h = altL(l), rr = prende([x0, topL(l) - h * .28, x1 - x0, botL(l) - topL(l) + h * .56], [p.x, p.y, p.w, p.h]);
              /* duas versões da linha (corte normal e corte fino bem ampliado): fica a mais confiável */
              let melhor = null; await modo("7");
              for (const [ct, em] of [[110, 6], ["meio", 12]]) { try { const { data: d } = await w.recognize(recorteBin(fonte, rr, ct == "meio" ? 80 : 64, ct, em)); const s = (d.text || "").replace(/\s+/g, " ").trim(), c = +d.confidence || 0; if (s.replace(/[^a-zà-ú]/gi, "").length >= 2 && (!melhor || c > melhor.c)) melhor = { s, c }; } catch (x) { } }
              rel.push(melhor ? melhor.s : ""); rc += melhor ? melhor.c : 0;
            }
            rc /= sel.length; const t2 = rel.join(" ");
            /* fica com a leitura mais confiável; se as duas forem fracas, marca para conferir */
            if (t2.replace(/[^a-zà-ú]/gi, "").length >= 3 && (rc >= cf - 5 || t.replace(/[^a-zà-ú]/gi, "").length < 3)) { t = t2; cf = rc; }
          }
          t = t.split(" ").map(limpaPal).filter(x => x && /[a-z0-9à-ú]/i.test(x) && !/^[^aeiouà-ú\d]{4,}$/i.test(x)).join(" ");
          t = corrige(t, vocab);
          if (t.replace(/[^a-zà-ú]/gi, "").length >= 3) { r.nome = titulo(t); if (cf < 70) r.duv = { ...(r.duv || {}), nome: true }; }
          else r.duv = { ...(r.duv || {}), nome: true };
        }
      } catch (x) { }
      out.push(r); if (aviso) aviso(++n, prods.length);
    }
    await modo("3");
    return out;
  }
  /* compara a página antiga com a nova dentro de um retângulo: fração de pixels que mudaram */
  function diferenca(ctxA, ctxB, r) {
    let n = 0, m = 0; const passo = Math.max(1, Math.round(Math.sqrt(r[2] * r[3] / 2500)));
    const A = ctxA.getImageData(r[0], r[1], r[2], r[3]).data, B = ctxB.getImageData(r[0], r[1], r[2], r[3]).data;
    for (let y = 0; y < r[3]; y += passo) for (let x = 0; x < r[2]; x += passo) { const o = (y * r[2] + x) * 4; n++; if (Math.abs(A[o] - B[o]) + Math.abs(A[o + 1] - B[o + 1]) + Math.abs(A[o + 2] - B[o + 2]) > 90) m++; }
    return n ? m / n : 0;
  }
  /* página trocada com o mesmo layout: relê as cores dentro das áreas já conhecidas (sem OCR) */
  async function coresNasAreas(src, prods) {
    const alvo = prods.filter(p => Array.isArray(p.ap) && p.ap.length == 4); if (!alvo.length) return;
    const im = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.drawImage(im, 0, 0); const P = px(ctx, W, H);
    const dentro = r => { const L = []; for (let y = r[1]; y < r[1] + r[3]; y += 2) for (let x = r[0]; x < r[0] + r[2]; x += 2) L.push(P(x, y)); const bg = moda(L), far = L.filter(c => dist(c, bg) > 140); return { bg, tx: far.length > 6 ? moda(far) : (lum(bg) > 150 ? [17, 17, 17] : [255, 255, 255]) }; };
    alvo.forEach(p => { const c = dentro(p.ap); p._cb = hx(c.bg); p._ct = hx(c.tx); if (Array.isArray(p.at) && p.at.length == 4) p._cf = hx(dentro(p.at).bg); });
  }
  /* ===== artes de redes sociais (sem lista de produtos): acha os blocos pela imagem =====
     1. lê a arte inteira e acha os preços (números com centavos); 2. cresce cada preço até a faixa colorida dele (ap);
     3. pelos preços monta a grade: largura do bloco = distância entre preços vizinhos na linha, altura = distância entre linhas.
     Devolve [{ id, x, y, w, h, ap }] em pixels da imagem. */
  async function detectarBlocos(src, aviso) {
    await carrega(TESS);
    const im = await new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.drawImage(im, 0, 0); const P = px(ctx, W, H);
    if (!detectarAreas.w) detectarAreas.w = await Tesseract.createWorker("por");
    const w = detectarAreas.w, modo = async m => { try { await w.setParameters({ tessedit_pageseg_mode: m }); } catch (x) { } };
    const k = Math.min(3, Math.max(1, 3000 / Math.max(W, H * .6)));
    const ler = async (filtro, m) => { const b = document.createElement("canvas"); b.width = Math.round(W * k); b.height = Math.round(H * k); const g = b.getContext("2d"); g.filter = filtro; g.drawImage(im, 0, 0, b.width, b.height); await modo(m); const { data } = await w.recognize(b); return (data.words || []).filter(x => x.text && x.text.trim()).map(x => ({ text: x.text.trim(), conf: x.confidence, bbox: { x0: x.bbox.x0 / k, y0: x.bbox.y0 / k, x1: x.bbox.x1 / k, y1: x.bbox.y1 / k } })); };
    if (aviso) aviso("Procurando os preços na arte…");
    /* faixas coloridas: regiões da mesma cor, retangulares e mais largas que altas (numa cópia reduzida) */
    const f = Math.min(1, 700 / W), w2 = Math.max(1, Math.round(W * f)), h2 = Math.max(1, Math.round(H * f)), sc = document.createElement("canvas"); sc.width = w2; sc.height = h2;
    const sg = sc.getContext("2d", { willReadFrequently: true }); sg.drawImage(im, 0, 0, w2, h2); const sd = sg.getImageData(0, 0, w2, h2).data;
    const seen = new Uint8Array(w2 * h2), cand = [], minA = w2 * h2 * .0006, maxA = w2 * h2 * .06;
    const corDe = q => [sd[q * 4], sd[q * 4 + 1], sd[q * 4 + 2]];
    for (let q0 = 0; q0 < w2 * h2; q0 += 3) {
      if (seen[q0]) continue; const c0 = corDe(q0); if (Math.min(...c0) > 225 || Math.max(...c0) < 35) { seen[q0] = 1; continue; } /* fundo branco/preto não é faixa */
      const st = [q0]; seen[q0] = 1; let n = 0, x0 = w2, x1 = 0, y0 = h2, y1 = 0;
      while (st.length) { const q = st.pop(), x = q % w2, y = (q / w2) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const v of [x > 0 ? q - 1 : -1, x < w2 - 1 ? q + 1 : -1, y > 0 ? q - w2 : -1, y < h2 - 1 ? q + w2 : -1]) if (v >= 0 && !seen[v] && dist(corDe(v), c0) < 70) { seen[v] = 1; st.push(v); } }
      const bw0 = x1 - x0 + 1, bh0 = y1 - y0 + 1, ar = bw0 / bh0;
      if (n >= minA && n <= maxA && ar >= 1.8 && ar <= 14 && bh0 >= 6 && n / (bw0 * bh0) >= .5) cand.push({ ap: [x0 / f, y0 / f, bw0 / f, bh0 / f].map(Math.round), c: c0 });
    }
    /* lê o texto de cada faixa: as que têm número com centavos são as do preço */
    let A = [];
    for (let i = 0; i < cand.length; i++) {
      const a = cand[i].ap; if (aviso && i % 6 == 0) aviso(`Lendo as faixas da arte (${i + 1} de ${cand.length})…`);
      try { await modo("7"); const { data: d } = await w.recognize(recorteBin(cv, a, 90)); const t = String(d.text || ""), pr = precoDe(t);
        const dg = (t.match(/\d/g) || []).length;
        if (pr.length && (/\d\s?[,.]\s?\d{2}/.test(t.replace(/[oO]/g, "0")) || dg >= 3) && !/caixa|fardo|pacote|display|validade/i.test(nrm(t))) A.push({ ap: a, v: pr[0].v, hh: a[3] });
      } catch (x) { }
    }
    /* completa a grade: faixa da mesma cor e tamanho das de preço, alinhada com uma linha de preços, também é preço
       (a leitura rápida pode falhar numa ou outra; a leitura detalhada vem depois) */
    if (A.length >= 2) {
      const md = L => { const s = L.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
      const cP = cand.filter(c => A.some(a => a.ap === c.ap)), mw0 = md(A.map(a => a.ap[2])), mh0 = md(A.map(a => a.ap[3])), cor0 = cP.length ? cP[0].c : null;
      cand.forEach(c => {
        if (A.some(a => a.ap === c.ap)) return; const a = c.ap;
        const tam = Math.abs(a[2] - mw0) < mw0 * .15 && Math.abs(a[3] - mh0) < mh0 * .2, cor = !cor0 || cP.some(x => dist(x.c, c.c) < 70);
        const linha = A.some(b => Math.abs((b.ap[1] + b.ap[3] / 2) - (a[1] + a[3] / 2)) < mh0 * .5);
        if (tam && cor && linha) A.push({ ap: a, v: 0, hh: a[3] });
      });
    }
    /* tira repetidos (a mesma faixa achada nas duas leituras) */
    const iou = (a, b) => { const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]), x1 = Math.min(a[0] + a[2], b[0] + b[2]), y1 = Math.min(a[1] + a[3], b[1] + b[3]); const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0); return i / Math.min(a[2] * a[3], b[2] * b[3]); };
    A.sort((a, b) => b.ap[2] * b.ap[3] - a.ap[2] * a.ap[3]);
    const U = []; A.forEach(a => { if (!U.some(b => iou(a.ap, b.ap) > .35)) U.push(a); });
    if (!U.length) return [];
    /* faixas de tamanho fora do comum (texto solto, rodapé) saem */
    const med = L => { const s = L.slice().sort((a, b) => a - b); return s[s.length >> 1]; };
    const mh = med(U.map(a => a.ap[3])), mw = med(U.map(a => a.ap[2]));
    const B = U.filter(a => a.ap[3] < mh * 2.2 && a.ap[3] > mh * .45 && a.ap[2] > mw * .4);
    /* linhas da grade */
    const cx = a => a.ap[0] + a.ap[2] / 2, cy = a => a.ap[1] + a.ap[3] / 2, rows = [];
    B.sort((a, b) => cy(a) - cy(b)).forEach(a => { const r = rows.find(r => Math.abs(cy(r[0]) - cy(a)) < mh * .7); r ? r.push(a) : rows.push([a]); });
    rows.forEach(r => r.sort((a, b) => cx(a) - cx(b)));
    const dx = [], dy = []; rows.forEach(r => { for (let i = 1; i < r.length; i++) dx.push(cx(r[i]) - cx(r[i - 1])); });
    for (let i = 1; i < rows.length; i++) dy.push(cy(rows[i][0]) - cy(rows[i - 1][0]));
    const bw = dx.length ? med(dx) : mw * 1.15, bh = dy.filter(v => v > mh * 2).length ? med(dy.filter(v => v > mh * 2)) : bw * 1.1;
    const out = [];
    rows.forEach((r, ri) => r.forEach(a => {
      const larg = Math.max(a.ap[2], bw * .97), x = cx(a) - larg / 2, base = a.ap[1] + a.ap[3] + Math.min(mh * .35, bh * .05), alt = bh * .97;
      const bl = prende([x, base - alt, larg, alt], [0, 0, W, H]).map(Math.round);
      out.push({ id: "b" + (out.length + 1), x: bl[0], y: bl[1], w: bl[2], h: bl[3], ap: a.ap, preco: a.v });
    }));
    return out;
  }
  async function fimOCR() { if (detectarAreas.w) { try { await detectarAreas.w.terminate(); } catch (x) { } detectarAreas.w = null; } }
  window.BFAreas = { detectarAreas, detectarBlocos, comAreas, coresNasAreas, lerTextos, diferenca, fimOCR };
})();
