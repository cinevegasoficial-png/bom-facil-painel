/* BOM FÁCIL · liga cada produto do encarte à linha certa da planilha, com EXATIDÃO
   Regras (o nome do encarte é o mesmo da planilha; a planilha só pode ter a mais fragrância, sabor, código…):
   1. todas as palavras do nome do encarte têm que estar na linha da planilha (marca e produto iguais);
   2. medidas exatas: 180g ≠ 80g, 1L ≠ 2L; caixa/fardo (CX24, FD12) igual quando os dois têm;
   3. palavras a mais na planilha são aceitas (variações: fragrância, sabor, código);
   4. várias linhas servem (variações) com o mesmo preço → aplica; com preços diferentes → "Conferir";
   5. não achou exatamente → "Não achado" (nunca troca por um parecido). */
(function () {
  const nrm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const PARADAS = new Set(["de", "da", "do", "das", "dos", "com", "c", "e", "em", "para", "p", "sem", "cx", "caixa", "fd", "fardo", "un", "und", "unid", "unidade", "pct", "pacote", "dp", "display", "emb", "embalagem", "sc", "saco", "kit", "cod", "codigo", "ref"]);
  const UN = { gr: "g", grs: "g", gramas: "g", grama: "g", kgs: "kg", kilo: "kg", quilo: "kg", lt: "l", lts: "l", litro: "l", litros: "l", mls: "ml", und: "un", unid: "un", mt: "m", mts: "m", metros: "m", metro: "m" };
  /* palavras do nome: medidas juntam número + unidade ("1,5 L" -> "1.5l"), "CX 24"/"C/24" -> "cx24" */
  function palavras(s) {
    let t = nrm(s).replace(/(\d)\s*,\s*(\d)/g, "$1.$2");
    t = t.replace(/\b(cx|caixa|fd|fardo|dp|display|pct|pacote|c)\s*[\/:.-]?\s*(?:com\s*)?(\d{1,4})\b(?!\s*(?:kg|g|gr|ml|l|lt|m)\b)/g, (m, a, n) => " pk" + (+n) + " ");
    t = t.replace(/(\d+(?:\.\d+)?)\s*(kgs|kg|kilo|quilo|gramas|grama|grs|gr|g|mls|ml|litros|litro|lts|lt|l|und|unid|un|mts|mt|metros|metro|m|cm|mm|w|v)\b/g, (m, n, u) => " " + (+n) + (UN[u] || u) + " ");
    t = t.replace(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/g, " $1x$2 ");
    /* sabores/fragrâncias separados por barra ("GUARANA/LARANJA") = opções: basta a planilha ter uma delas */
    const alt = [];
    t = t.replace(/[a-z][a-z0-9]*(?:\s*\/\s*[a-z][a-z0-9]*)+/g, m => { const g = m.split(/\s*\/\s*/).filter(w => w.length >= 2 && !PARADAS.has(w)); if (g.length >= 2) { alt.push(g); return " "; } return m.replace(/\//g, " "); });
    const out = { med: [], pk: [], txt: [], num: [], alt };
    t.split(/[^a-z0-9.x]+/).map(w => w.replace(/^\.+|\.+$/g, "")).filter(Boolean).forEach(w => {
      if (/^pk\d+$/.test(w)) out.pk.push(w);
      else if (/^\d+(\.\d+)?(kg|g|ml|l|un|m|cm|mm|w|v)$/.test(w) || /^\d+(\.\d+)?x\d+(\.\d+)?$/.test(w)) out.med.push(w);
      else if (/^\d+(\.\d+)?$/.test(w)) out.num.push(w);
      else if (w.length >= 2 && !PARADAS.has(w)) out.txt.push(w);
    });
    return out;
  }
  /* ( ) = sabores/fragrâncias: a busca é pelo nome sem eles (se a planilha tiver esses sabores escritos, só eles contam)
     [x12] = multiplicador do preço · no nome mostrado os ( ) aparecem e o [x12] some */
  const sabores = s => { const out = []; String(s || "").replace(/\(([^)]*)\)/g, (m, g) => { nrm(g).split(/[\/,;|]+|\s+e\s+|\s+ou\s+/).map(w => w.trim().replace(/[^a-z0-9 ]/g, "")).filter(w => w.length >= 2).forEach(w => out.push(w)); return ""; }); return out; };
  const limpo = s => String(s || "").replace(/\s*\([^)]*\)/g, " ").replace(/\s*\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
  const fator = s => { const m = String(s || "").match(/\[\s*[x×*]?\s*(\d+(?:[.,]\d+)?)\s*\]/i); const n = m ? parseFloat(m[1].replace(",", ".")) : 1; return n > 0 && n < 10000 ? n : 1; };
  /* nome mostrado no encarte/arte: os ( ) aparecem; só o [x12] some */
  const mostra = s => String(s || "").replace(/\s*\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  function lev1(a, b) { /* diferença de no máximo 1 letra (leitura/digitação) */
    if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) { if (a[i] == b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return d + (a.length - i) + (b.length - j) <= 1;
  }
  /* a palavra do encarte aparece na planilha? (igual, abreviação com 4+ letras, ou 1 letra de diferença em palavra longa) */
  const bate = (a, b) => a == b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) || (a.length >= 6 && b.length >= 6 && lev1(a, b));
  /* p (encarte) cabe inteiro dentro de l (planilha)? devolve quantas palavras a planilha tem a mais, ou -1 */
  function cabe(P, L) {
    for (const m of P.med) if (!L.med.includes(m)) return -1;          /* medida do encarte tem que estar igual */
    if (L.med.length && P.med.length && L.med.some(m => !P.med.includes(m) && P.med.some(x => x.replace(/[\d.]+/, "") == m.replace(/[\d.]+/, "")))) return -1; /* 80g x 180g */
    if (P.pk.length && L.pk.length && !P.pk.some(k => L.pk.includes(k))) return -1;
    for (const n of P.num) if (!L.num.includes(n) && !L.med.some(m => m.startsWith(n))) return -1;
    const usado = new Set(); let aprox = 0;
    /* procura primeiro a palavra igual; abreviação/1 letra de diferença só se não houver igual (conta como aproximada) */
    const acha = w => { let j = L.txt.findIndex((x, k) => !usado.has(k) && x == w); if (j < 0) { j = L.txt.findIndex((x, k) => !usado.has(k) && bate(w, x)); if (j >= 0) aprox++; } return j; };
    for (const w of P.txt) { const j = acha(w); if (j < 0) return -1; usado.add(j); }
    /* cada grupo de opções (sabores) precisa de pelo menos uma na planilha */
    for (const g of P.alt) { let ok = false; g.forEach(w => { const j = acha(w); if (j >= 0) { usado.add(j); ok = true; } }); if (!ok) return -1; }
    if (P.txt.length < 1) return -1;
    return aprox * 1000 + (L.txt.length - usado.size); /* linhas com palavras exatas sempre na frente das aproximadas */
  }
  /* produtos: [{ nome, preco, ali? }] · linhas: [{ nome, preco }]
     devolve por produto: { i, ri, novo, st: alt|igual|dup|nao, sel, aviso, memo, cand } */
  /* quantidade da embalagem: "Caixa c/ 12", "Fardo c/ 24", ou no nome "CX12", "CX/18" */
  function qtdDe(p) {
    const m = String(p.emb || "").match(/(\d{1,3})/) || String(p.nome || "").match(/\b(?:cx|fd|dp|pct|c)\s*\/?\s*(\d{1,3})\b/i);
    const q = m ? +m[1] : 0; return q > 1 && q <= 500 ? q : 0;
  }
  function casar(prods, linhas) {
    /* na planilha a barra é só separador: "LARANJA/GUARANA" vira as duas palavras */
    const L = linhas.map(l => { const x = palavras(l.nome); x.alt.forEach(g => x.txt.push(...g)); x.alt = []; return x; }), chave = s => nrm(s).replace(/[^a-z0-9]/g, "");
    const porChave = {}; linhas.forEach((l, j) => { (porChave[chave(l.nome)] = porChave[chave(l.nome)] || []).push(j); });
    return prods.map((p, i) => {
      const ant = +p.preco || 0, mult = fator(p.nome), base = limpo(p.nome); let cand = [], memo = false;
      /* 1. ligação já aprovada antes (memória das artes) */
      for (const a of p.ali || []) if (porChave[a]) { cand = porChave[a].slice(); memo = true; break; }
      /* 2. nome igual */
      if (!cand.length && porChave[chave(base)]) cand = porChave[chave(base)].slice();
      /* 3. todas as palavras do encarte dentro da linha da planilha */
      if (!cand.length) {
        const P = palavras(base); let melhor = 1e9;
        L.forEach((x, j) => { const e = cabe(P, x); if (e < 0) return; if (e < melhor) { melhor = e; cand = [j]; } else if (e == melhor) cand.push(j); });
        /* linhas com mais palavras a mais também contam como variações (fragrância/sabor), se tiverem a mesma base */
        if (cand.length) { const q = Math.floor(melhor / 1000); L.forEach((x, j) => { const e = cabe(P, x); if (!cand.includes(j) && e >= 0 && Math.floor(e / 1000) == q) cand.push(j); }); }
      }
      if (!cand.length) return { i, ri: -1, novo: 0, st: "nao", sel: false, aviso: "", memo: false, cand: [] };
      /* sabores entre ( ): se a planilha tem linhas com esses sabores, ficam só elas (ex.: GUARANA/LARANJA não mistura com LIMAO) */
      const sab = sabores(p.nome);
      if (sab.length && cand.length > 1) { const so = cand.filter(j => { const t = nrm(linhas[j].nome); return sab.some(w => new RegExp("\\b" + w.replace(/\s+/g, "\\s+") + "\\b").test(t)); }); if (so.length) cand = so; }
      /* planilha com preço da unidade e encarte com preço da caixa: unidade × quantidade da caixa ("Caixa c/ 12") bate com o preço atual → usa a conta */
      let k = mult, auto = 0;
      if (mult == 1 && ant > 0) { const Q = qtdDe(p), pr = +linhas[cand[0]].preco; if (Q > 1 && pr > 0 && (pr > ant * 1.5 || pr < ant / 1.5) && Math.abs(pr * Q - ant) <= ant * .25) { k = Q; auto = Q; } }
      /* [x12]: o preço da planilha vezes 12 (ex.: 1,98 x 12 = 23,76) */
      const vale = j => Math.round(+linhas[j].preco * k * 100) / 100, brl = v => "R$ " + v.toFixed(2).replace(".", ",");
      const precos = [...new Set(cand.map(j => vale(j).toFixed(2)))];
      const ri = cand[0], novo = vale(ri), igual = Math.abs(novo - ant) < .005;
      const conta = auto ? `Planilha com preço da unidade: ${brl(+linhas[ri].preco)} × ${auto} (embalagem c/ ${auto}) = ${brl(novo)}` : mult != 1 ? `Planilha ${brl(+linhas[ri].preco)} × ${String(mult).replace(".", ",")} = ${brl(novo)}` : "";
      if (precos.length > 1) return { i, ri, novo, st: "dup", sel: false, memo, cand, aviso: `Variações com preços diferentes na planilha: ${precos.map(v => "R$ " + v.replace(".", ",")).join(" · ")}. Confira qual vale` };
      if (igual) return { i, ri, novo, st: "igual", sel: false, aviso: conta, memo, cand };
      /* variação grande = longe do preço atual E (com [x12]) longe do preço atual × 12 (quem estava com o preço unitário) */
      const longe = v => novo > v * 1.5 || novo < v / 1.5;
      if (ant > 0 && longe(ant) && (k == 1 || longe(ant * k))) return { i, ri, novo, st: "dup", sel: false, memo, cand, aviso: (conta ? conta + ". " : "") + `Variação grande: ${novo > ant ? "+" : "−"}${Math.round(Math.abs(novo - ant) / ant * 100)}%. Confira se o preço está certo` };
      return { i, ri, novo, st: "alt", sel: true, aviso: [conta, cand.length > 1 ? `${cand.length} variações na planilha, todas com o mesmo preço` : ""].filter(Boolean).join(" · "), memo, cand };
    });
  }
  /* sugestões para um "Não achado": as linhas mais parecidas (só para você escolher; nunca aplica sozinho) */
  function sugerir(nome, linhas, n) {
    const P = palavras(limpo(nome)); P.alt.forEach(g => P.txt.push(...g)); if (!P.txt.length) return [];
    return linhas.map((l, j) => {
      const L = palavras(l.nome); L.alt.forEach(g => L.txt.push(...g));
      const usado = new Set(); let hit = 0;
      P.txt.forEach(w => { const k = L.txt.findIndex((x, i) => !usado.has(i) && (x == w || bate(w, x) || (w.length >= 4 && x.length >= 4 && lev1(w.slice(0, 8), x.slice(0, 8))))); if (k >= 0) { usado.add(k); hit++; } });
      /* medida: igual soma; mesmo número com unidade digitada errada ("230M" x "230ML") ainda serve; número diferente (21g x 19g) não */
      const num = m => parseFloat(m), med = P.med.filter(m => L.med.includes(m)).length, mesmoNum = P.med.some(m => L.med.some(x => num(x) == num(m)));
      const medRuim = P.med.length && L.med.length && !med && !mesmoNum;
      const s = hit / Math.max(P.txt.length, 1) + med * .25 - (medRuim ? .15 : 0);
      return { j, s, hit, medRuim };
    }).filter(o => !o.medRuim && o.hit >= Math.min(2, P.txt.length) && o.s >= .5).sort((a, b) => b.s - a.s).slice(0, n || 3).map(o => o.j);
  }
  window.BFCasar = { casar, palavras, limpo, fator, mostra, sugerir };
})();
