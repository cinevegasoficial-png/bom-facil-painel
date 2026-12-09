/* BOM FÁCIL · banco de imagens de produtos
   - BFFoto: preparar foto (apara as sobras transparentes, reduz, WebP com transparência) e tirar o fundo (IA gratuita que roda no navegador)
   - BFBanco.abrir(cfg): tela do adm. Só o adm adiciona fotos; separadas por categoria (Mercado, Açaí…); cada cliente vê as categorias liberadas para ele.
     cfg = { api(path, body), subir(file), furl(id), toast(msg), clientes: [{id, nome, cats}], aoFechar() } */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nrm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const carregaImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no({ message: "Não consegui abrir essa imagem" }); i.src = src; });

  /* ===== foto ===== */
  /* apara as sobras transparentes em volta do produto, reduz para no máximo `max` px e devolve WebP (com transparência) */
  async function prep(fonte, o) {
    o = Object.assign({ max: 1400, aparar: true, q: .92 }, o || {});
    const url = typeof fonte == "string" ? fonte : URL.createObjectURL(fonte);
    try {
      const im = await carregaImg(url);
      const k0 = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight));
      const W = Math.max(1, Math.round(im.naturalWidth * k0)), H = Math.max(1, Math.round(im.naturalHeight * k0));
      const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.drawImage(im, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1, transp = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = d[(y * W + x) * 4 + 3]; if (a > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } else transp++; }
      if (!o.aparar || x1 < 0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, o.max / Math.max(cw, ch));
      const out = document.createElement("canvas"); out.width = Math.max(1, Math.round(cw * k)); out.height = Math.max(1, Math.round(ch * k));
      const og = out.getContext("2d"); og.imageSmoothingQuality = "high"; og.drawImage(c, x0, y0, cw, ch, 0, 0, out.width, out.height);
      let blob = await new Promise(ok => out.toBlob(ok, "image/webp", o.q));
      if (!blob || blob.type != "image/webp") blob = await new Promise(ok => out.toBlob(ok, "image/png"));
      return { blob, w: out.width, h: out.height, fundo: transp < W * H * .02, pequena: Math.max(cw, ch) / k0 < 320 };
    } finally { if (typeof fonte != "string") URL.revokeObjectURL(url); }
  }
  /* tirar o fundo: biblioteca gratuita e de código aberto (IMG.LY), roda no próprio aparelho; na 1ª vez baixa o modelo (~40 MB) */
  const RMBG = "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.8/+esm";
  let lib = null;
  async function tirarFundo(blob, prog) {
    if (!lib) { try { lib = await import(RMBG); } catch (x) { throw { message: "Não consegui carregar a ferramenta de tirar fundo. Verifique a internet" }; } }
    const f = lib.removeBackground || (lib.default && lib.default.removeBackground) || lib.default;
    const out = await f(blob, { output: { format: "image/png" }, progress: (k, a, t) => { if (prog && t) prog(/fetch/.test(k) ? "Baixando a ferramenta (só na 1ª vez)…" : "Tirando o fundo…", a / t); } });
    /* máscara firme: onde a ferramenta ficou em dúvida o produto saía meio transparente (desbotado); o que é produto fica sólido e a borda continua suave */
    try {
      const bm = await createImageBitmap(out), c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height;
      const g = c.getContext("2d"); g.drawImage(bm, 0, 0); if (bm.close) bm.close();
      const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
      for (let i = 3; i < d.length; i += 4) { const a = d[i]; d[i] = a <= 50 ? 0 : a >= 160 ? 255 : Math.round((a - 50) / 110 * 255); }
      g.putImageData(id, 0, 0);
      return await new Promise(ok => c.toBlob(ok, "image/png"));
    } catch (x) { return out; }
  }
  /* a foto tem fundo? (quase nenhum ponto transparente) */
  async function temFundo(blob) {
    const bm = await createImageBitmap(blob), k = Math.min(1, 300 / Math.max(bm.width, bm.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k)); const g = c.getContext("2d"); g.drawImage(bm, 0, 0, c.width, c.height); if (bm.close) bm.close();
    const d = g.getImageData(0, 0, c.width, c.height).data; let t = 0; for (let i = 3; i < d.length; i += 4) if (d[i] <= 12) t++;
    return t < (d.length / 4) * .02;
  }
  const nomeDoArquivo = n => String(n || "").replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().toUpperCase();

  /* ajustar: deixa a foto quadrada (1080 × 1080). Já quadrada: só redimensiona. Senão abre a tela para arrastar e aproximar.
     Devolve o arquivo pronto (WebP) ou null se a pessoa cancelar. Foto recortada (sem fundo) continua transparente; com fundo, o que sobrar fica branco. */
  async function ajustar(blob, o) {
    o = Object.assign({ tam: 1080 }, o || {}); const S = o.tam;
    const bm = await createImageBitmap(blob), W = bm.width, H = bm.height, transp = !(await temFundo(blob));
    const k0 = S / Math.max(W, H), zCob = Math.max(W, H) / Math.min(W, H), zMax = zCob * 3;
    let z = transp ? 1 : zCob, px = 0, py = 0;
    const desenha = (g, T) => { const f = T / S, dw = W * k0 * z, dh = H * k0 * z; g.clearRect(0, 0, T, T); if (!transp) { g.fillStyle = "#fff"; g.fillRect(0, 0, T, T); } g.imageSmoothingQuality = "high"; g.drawImage(bm, (S / 2 + px - dw / 2) * f, (S / 2 + py - dh / 2) * f, dw * f, dh * f); };
    const prende = () => { const dw = W * k0 * z, dh = H * k0 * z, lx = Math.abs(dw - S) / 2, ly = Math.abs(dh - S) / 2; px = Math.max(-lx, Math.min(lx, px)); py = Math.max(-ly, Math.min(ly, py)); };
    const gera = async () => { const c = document.createElement("canvas"); c.width = c.height = S; desenha(c.getContext("2d"), S); let b = await new Promise(ok => c.toBlob(ok, "image/webp", .9)); if (!b || b.type != "image/webp") b = await new Promise(ok => c.toBlob(ok, transp ? "image/png" : "image/jpeg", .92)); return b; };
    if (Math.abs(W - H) <= Math.max(2, Math.max(W, H) * .01)) { z = 1; const b = await gera(); if (bm.close) bm.close(); return b; }
    if (!document.getElementById("bfaj-css")) { const st = document.createElement("style"); st.id = "bfaj-css"; st.textContent = `
.bfaj{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(8,8,10,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);font-family:inherit}
.bfaj-c{width:min(420px,100%);max-height:100%;overflow:auto;background:#fff;color:#18181b;border-radius:20px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.bfaj-c h3{font-size:18px;font-weight:800;margin:0}.bfaj-c p{margin:6px 0 14px;font-size:13px;line-height:1.45;color:#5b5b63}
.bfaj-q{position:relative;aspect-ratio:1;border-radius:14px;overflow:hidden;touch-action:none;cursor:grab;background:repeating-conic-gradient(#ececef 0 25%,#fff 0 50%) 0 0/20px 20px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.bfaj-q:active{cursor:grabbing}.bfaj-q canvas{display:block;width:100%;height:100%}
.bfaj-q i{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent calc(33.33% - .5px),rgba(255,255,255,.55) 0 calc(33.33% + .5px),transparent 0 calc(66.66% - .5px),rgba(255,255,255,.55) 0 calc(66.66% + .5px),transparent 0),linear-gradient(transparent calc(33.33% - .5px),rgba(255,255,255,.55) 0 calc(33.33% + .5px),transparent 0 calc(66.66% - .5px),rgba(255,255,255,.55) 0 calc(66.66% + .5px),transparent 0);opacity:0;transition:opacity .2s}
.bfaj-q.mov i{opacity:1}
.bfaj-z{display:flex;align-items:center;gap:10px;margin-top:14px}.bfaj-z svg{width:18px;height:18px;flex:none;color:#71717a}.bfaj-z input{flex:1;accent-color:#18181b}
.bfaj-m{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.bfaj-m button,.bfaj-r button{height:42px;border-radius:12px;border:1px solid #e4e4e7;background:#fff;font:inherit;font-size:13.5px;font-weight:700;color:#18181b;cursor:pointer}
.bfaj-m button.on{border-color:#18181b;background:#f4f4f5}
.bfaj-r{display:flex;gap:8px;margin-top:16px}.bfaj-r button{flex:1}.bfaj-r .ok{background:#18181b;border-color:#18181b;color:#fff}`; document.head.appendChild(st); }
    const lupa = (m) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2${m ? "M8 11h6M11 8v6" : "M8 11h6"}"/></svg>`;
    const el = document.createElement("div"); el.className = "bfaj";
    el.innerHTML = `<div class="bfaj-c" role="dialog" aria-modal="true" aria-label="Ajustar a foto"><h3>Ajustar a foto</h3><p>Arraste para posicionar e use a barra para aproximar. A foto fica quadrada (1080 × 1080), igual em todos os produtos.</p>
      <div class="bfaj-q"><canvas width="720" height="720"></canvas><i></i></div>
      <div class="bfaj-z">${lupa(0)}<input type="range" min="1" max="${zMax}" step="0.01" value="${z}" aria-label="Aproximar">${lupa(1)}</div>
      <div class="bfaj-m"><button data-m="inteira">Foto inteira</button><button data-m="preencher">Preencher</button></div>
      <div class="bfaj-r"><button data-x>Cancelar</button><button class="ok" data-ok>Usar foto</button></div></div>`;
    document.body.appendChild(el);
    const cv = el.querySelector("canvas"), g = cv.getContext("2d"), q = el.querySelector(".bfaj-q"), rg = el.querySelector("input");
    const pinta = () => { prende(); desenha(g, cv.width); rg.value = z; el.querySelectorAll("[data-m]").forEach(b => b.classList.toggle("on", b.dataset.m == "inteira" ? Math.abs(z - 1) < .01 : Math.abs(z - zCob) < .01)); };
    const zoom = (nz) => { const a = z; z = Math.max(1, Math.min(zMax, nz)); px *= z / a; py *= z / a; pinta(); };
    pinta();
    const pts = new Map(); let d0 = 0, z0 = z;
    const escala = () => S / q.getBoundingClientRect().width;
    q.addEventListener("pointerdown", e => { q.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); q.classList.add("mov"); if (pts.size == 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = z; } });
    q.addEventListener("pointermove", e => { const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size == 1) { const k = escala(); px += (e.clientX - p.x) * k; py += (e.clientY - p.y) * k; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinta(); }
      else { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [a, b] = [...pts.values()]; if (d0) zoom(z0 * Math.hypot(a.x - b.x, a.y - b.y) / d0); } });
    const solta = e => { pts.delete(e.pointerId); if (!pts.size) q.classList.remove("mov"); d0 = 0; };
    q.addEventListener("pointerup", solta); q.addEventListener("pointercancel", solta);
    q.addEventListener("wheel", e => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
    rg.addEventListener("input", () => zoom(+rg.value));
    return await new Promise(ok => {
      const fim = async v => { el.remove(); document.removeEventListener("keydown", tecla); const b = v ? await gera() : null; if (bm.close) bm.close(); ok(b); };
      const tecla = e => { if (e.key == "Escape") fim(false); };
      document.addEventListener("keydown", tecla);
      el.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.m) { px = py = 0; z = b.dataset.m == "inteira" ? 1 : zCob; pinta(); } else if ("x" in b.dataset) fim(false); else if ("ok" in b.dataset) fim(true); });
    });
  }
  window.BFFoto = { prep, tirarFundo, temFundo, nomeDoArquivo, ajustar };

  /* ===== tela do adm ===== */
  let B = null;
  const IC = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    cut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7L21.5 17.5l-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  const CSS = `.bfb-cats{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin:2px 0 14px;scrollbar-width:thin}
.bfb-cats button{flex:none;display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:999px;border:1px solid var(--l);background:var(--c);color:var(--t);font-weight:800;font-size:13.5px;cursor:pointer;white-space:nowrap}
.bfb-cats button em{font-style:normal;font-weight:700;font-size:11.5px;color:var(--m);background:var(--c2);border-radius:20px;padding:1px 7px}
.bfb-cats button.on{background:var(--y);border-color:var(--y);color:#111}.bfb-cats button.on em{background:rgba(0,0,0,.12);color:#111}
.bfb-cats .nv{border-style:dashed;color:var(--m)}
.bfb-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px;border:1px solid var(--l);border-radius:18px;background:var(--c);margin-bottom:14px}
.bfb-bar h3{margin:0;font-size:18px}.bfb-bar small{display:block;color:var(--m);font-size:12.5px;margin-top:2px}
.bfb-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.bfb-q{position:relative;flex:1;min-width:200px}.bfb-q svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--m)}.bfb-q .in{margin:0;padding-left:38px}
.bfb-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.bfb-i{position:relative;display:flex;flex-direction:column;border:1px solid var(--l);border-radius:16px;background:var(--c);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:var(--t);transition:transform .15s,border-color .15s}
.bfb-i:hover{transform:translateY(-2px);border-color:rgba(255,198,0,.5)}
.bfb-ph{position:relative;overflow:hidden;aspect-ratio:1;display:block;background:conic-gradient(var(--c2) 25%,transparent 0 50%,var(--c2) 0 75%,transparent 0) 0 0/18px 18px,var(--c)}
.bfb-ph img{position:absolute;inset:12px;width:calc(100% - 24px);height:calc(100% - 24px);object-fit:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
.bfb-i b{display:block;padding:9px 10px 2px;font-size:12.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.bfb-i small{display:block;padding:0 10px 10px;color:var(--m);font-size:11.5px}
.bfb-drop{display:block;width:100%;padding:38px 18px;border:1.5px dashed var(--l);border-radius:18px;background:var(--c);color:var(--t);text-align:center;font-weight:800;cursor:pointer}.bfb-drop small{display:block;color:var(--m);font-weight:600;margin-top:6px}
.bfb-drop.on{border-color:var(--y);background:rgba(255,198,0,.06)}
.bfb-md{position:fixed;inset:0;z-index:960;display:grid;place-items:center;padding:16px;background:rgba(8,8,12,.6);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.bfb-md>div{width:min(520px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border-radius:22px;background:var(--c);border:1px solid var(--l)}
.bfb-md h3{margin:0 0 4px;font-size:18px}.bfb-md .sub{color:var(--m);font-size:13px;margin-bottom:14px}
.bfb-md label{display:block;font-size:12px;color:var(--m);font-weight:700;margin:12px 0 4px}.bfb-md .in{margin:0}
.bfb-md .bfb-ph{border-radius:16px;max-height:280px}
.bfb-cl{display:grid;gap:6px;margin-top:8px}.bfb-cl label{display:flex;align-items:center;gap:10px;margin:0;padding:10px 12px;border:1px solid var(--l);border-radius:12px;color:var(--t);font-size:14px;cursor:pointer}.bfb-cl input{width:20px;height:20px;accent-color:#f58a00}
.bfb-mais{display:block;margin:16px auto 0}`;

  function abrir(cfg) {
    if (window.BFArte && BFArte.estilos) BFArte.estilos();
    if (!$("style[data-bfb]")) { const s = document.createElement("style"); s.dataset.bfb = "1"; s.textContent = CSS; document.head.appendChild(s); }
    fechar(true);
    B = { cfg, d: { cats: [], itens: [] }, cat: "", q: "", n: 60, carregando: true, clientes: cfg.clientes || [] };
    const el = document.createElement("div"); el.className = "bfa"; el.id = "bfb"; document.body.appendChild(el);
    document.documentElement.style.overflow = "hidden";
    el.addEventListener("click", clique); el.addEventListener("input", digita);
    el.addEventListener("dragover", ev => { ev.preventDefault(); const z = el.querySelector(".bfb-drop"); if (z) z.classList.add("on"); });
    el.addEventListener("dragleave", () => { const z = el.querySelector(".bfb-drop"); if (z) z.classList.remove("on"); });
    el.addEventListener("drop", ev => { ev.preventDefault(); const fs = [...(ev.dataTransfer.files || [])].filter(f => /^image\//.test(f.type)); if (fs.length) adicionar(fs); });
    document.addEventListener("keydown", tecla);
    desenha();
    cfg.api("/admin/banco", {}).then(d => { if (!B) return; B.d = d; B.carregando = false; if (!B.cat && d.cats[0]) B.cat = d.cats[0].id; desenha(); }).catch(x => { if (B) { B.carregando = false; toast(x.message || "Não consegui abrir o banco"); desenha(); } });
  }
  function fechar(silencioso) { const el = $("#bfb"); if (!el) return; el.remove(); md(null); document.documentElement.style.overflow = ""; document.removeEventListener("keydown", tecla); const cb = B && B.cfg.aoFechar; B = null; if (cb && !silencioso) cb(); }
  function tecla(ev) { if (ev.key == "Escape") { if ($(".bfb-md")) md(null); else fechar(); } }
  const toast = m => B && B.cfg.toast ? B.cfg.toast(m) : console.log(m);
  function ocupado(t, sub, fr) {
    let o = $(".bfa-busy"); if (t === null) { if (o) o.remove(); return; }
    if (!o) { o = document.createElement("div"); o.className = "bfa-busy"; o.innerHTML = '<div><div class="bfa-spin"></div><b></b><small></small><div class="bfa-bar"><i></i></div></div>'; document.body.appendChild(o); }
    o.querySelector("b").textContent = t || ""; o.querySelector("small").textContent = sub || ""; o.querySelector(".bfa-bar").style.display = fr == null ? "none" : ""; o.querySelector(".bfa-bar i").style.width = Math.round((fr || 0) * 100) + "%";
  }
  const catDe = id => B.d.cats.find(c => c.id == id);
  const acesso = id => B.clientes.filter(c => (c.cats || []).includes(id));
  function lista() {
    const ws = nrm(B.q).split(/\s+/).filter(Boolean);
    return B.d.itens.filter(x => x.cat == B.cat && ws.every(w => nrm(x.nome).includes(w)));
  }
  function desenha() {
    const el = $("#bfb"); if (!el || !B) return;
    const D = B.d, c = catDe(B.cat), L = c ? lista() : [], tot = D.itens.length;
    const head = `<div class="bfa-hd"><button class="bfa-x" data-k="fechar" aria-label="Voltar">${IC.back}</button><div style="min-width:0;flex:1"><h2>Banco de imagens</h2><small>${tot} produto${tot == 1 ? "" : "s"} · ${D.cats.length} categoria${D.cats.length == 1 ? "" : "s"} · só você adiciona</small></div><button class="b" data-k="add"${c ? "" : " disabled"}>${IC.up}Adicionar fotos</button></div>`;
    let corpo = "";
    if (B.carregando) corpo = `<div class="bfa-hero"><div class="bfa-spin"></div><p style="margin:14px 0 0">Abrindo o banco…</p></div>`;
    else {
      corpo += `<div class="bfb-cats">${D.cats.map(k => `<button class="${k.id == B.cat ? "on" : ""}" data-k="cat" data-v="${esc(k.id)}">${esc(k.nome)}<em>${D.itens.filter(x => x.cat == k.id).length}</em></button>`).join("")}<button class="nv" data-k="ncat">${IC.plus}Categoria</button></div>`;
      if (c) {
        const ac = acesso(c.id);
        corpo += `<div class="bfb-bar"><div style="flex:1;min-width:0"><h3>${esc(c.nome)}</h3><small>${ac.length ? `Liberada para: ${esc(ac.map(x => x.nome).join(", "))}` : "Nenhum cliente com acesso ainda"}</small></div>
          ${D.itens.some(x => x.cat == c.id) ? `<button class="b g sm" data-k="todas">${IC.cut}Tirar fundo das que têm</button>` : ""}<button class="b g sm" data-k="acesso">${IC.users}Clientes com acesso (${ac.length})</button><button class="b g sm" data-k="rcat">${IC.edit}Renomear</button><button class="b g sm" data-k="dcat">${IC.del}Apagar</button></div>`;
        const tem = D.itens.some(x => x.cat == c.id);
        corpo += tem ? `<div class="bfb-tools"><label class="bfb-q">${IC.search}<input class="in" data-k="q" value="${esc(B.q)}" placeholder="Buscar em ${esc(c.nome)} (nome, marca, peso)…"></label><small style="color:var(--m)">${L.length} de ${D.itens.filter(x => x.cat == c.id).length}</small></div>
          <div class="bfb-g">${L.slice(0, B.n).map(x => `<button class="bfb-i" data-k="item" data-v="${esc(x.id)}"><span class="bfb-ph"><img loading="lazy" src="${B.cfg.furl(x.foto)}" alt=""></span><b>${esc(x.nome)}</b>${x.emb ? `<small>${esc(x.emb)}</small>` : "<small>&nbsp;</small>"}</button>`).join("") || `<div class="bfa-hint">Nada encontrado com essa busca.</div>`}</div>
          ${L.length > B.n ? `<button class="b g bfb-mais" data-k="mais">Mostrar mais (${L.length - B.n})</button>` : ""}`
          : `<button class="bfb-drop" data-k="add">${IC.img} Adicione as fotos de ${esc(c.nome)}<small>PNG ou JPG em alta resolução. O fundo sai sozinho (as que já são transparentes ficam como estão). Pode escolher várias de uma vez ou arrastar para cá. O nome do arquivo vira o nome do produto (dá para editar depois).</small></button>`;
      } else corpo += `<div class="bfa-hero"><h3>Crie a primeira categoria</h3><p>Ex.: Mercado, Açaí, Pizzaria. Depois adicione as fotos e libere para os clientes.</p><button class="b" data-k="ncat">${IC.plus}Nova categoria</button></div>`;
    }
    const y = el.scrollTop; el.innerHTML = head + `<div class="bfa-w">${corpo}</div>`; el.scrollTop = y;
  }
  async function salvar(body, msg) {
    try { const d = await B.cfg.api("/admin/banco/salvar", body); if (B) { B.d = d; if (!catDe(B.cat)) B.cat = (d.cats[0] || {}).id || ""; desenha(); } if (msg) toast(msg); return d; }
    catch (x) { toast(x.message || "Não salvou"); throw x; }
  }
  const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  async function adicionar(files) {
    if (!B || !catDe(B.cat)) return; const cat = B.cat, add = []; let fundo = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const tit = "Adicionando ao banco…", sub = `${i + 1} de ${files.length}: ${files[i].name}`;
        ocupado(tit, sub, i / files.length);
        try {
          let r = await prep(files[i]);
          /* toda foto entra sem fundo: as que já são transparentes ficam como estão */
          if (r.fundo) { const sem = await tirarFundo(files[i], (m, f) => ocupado(tit, `${sub} · ${m}`, (i + f * .9) / files.length)); r = await prep(sem); fundo++; }
          const up = await B.cfg.subir(new File([r.blob], files[i].name.replace(/\.[^.]+$/, "") + ".webp", { type: r.blob.type }));
          add.push({ id: novoId(), nome: nomeDoArquivo(files[i].name), emb: "", cat, foto: up.id, sf: true });
        } catch (x) { toast(`Não consegui adicionar ${files[i].name}${x && x.message ? ": " + x.message : ""}`); }
        if (add.length >= 40) { await salvar({ add: add.splice(0) }); }
      }
      if (add.length) await salvar({ add });
      toast(`${files.length} foto${files.length == 1 ? "" : "s"} adicionada${files.length == 1 ? "" : "s"} ✓${fundo ? ` · fundo tirado de ${fundo}` : ""}`);
    } catch (x) { }
    ocupado(null);
  }
  /* janelinhas */
  function md(html) { let m = $(".bfb-md"); if (html === null) { if (m) m.remove(); return; } if (!m) { m = document.createElement("div"); m.className = "bfb-md"; m.addEventListener("click", ev => { if (ev.target === m) md(null); else clique(ev); }); document.body.appendChild(m); } m.innerHTML = `<div>${html}</div>`; const f = m.querySelector("input.in"); if (f) setTimeout(() => f.focus(), 30); }
  function janelaItem(x) {
    md(`<h3>Produto do banco</h3><div class="sub">${esc((catDe(x.cat) || {}).nome || "")}</div>
      <div class="bfb-ph"><img src="${B.cfg.furl(x.foto)}" alt=""></div>
      <label>Nome do produto</label><input class="in" id="bfbn" value="${esc(x.nome)}">
      <label>Embalagem / detalhe (opcional)</label><input class="in" id="bfbe" value="${esc(x.emb || "")}" placeholder="Ex.: CX 12 UN">
      <label>Categoria</label><select class="in" id="bfbc">${B.d.cats.map(k => `<option value="${esc(k.id)}"${k.id == x.cat ? " selected" : ""}>${esc(k.nome)}</option>`).join("")}</select>
      <div class="bfa-row" style="margin-top:16px"><button class="b g sm" data-k="ifoto" data-v="${esc(x.id)}">${IC.img}Trocar foto</button><button class="b g sm" data-k="ifundo" data-v="${esc(x.id)}">${IC.cut}Tirar fundo</button><button class="b g sm" data-k="idel" data-v="${esc(x.id)}">${IC.del}Apagar</button></div>
      <div class="bfa-row" style="margin-top:14px"><span class="bfa-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="isalva" data-v="${esc(x.id)}">Salvar</button></div>`);
  }
  let armado = null;
  const confirma = (k, m) => { if (armado == k) { armado = null; return true; } armado = k; toast(m); setTimeout(() => { if (armado == k) armado = null; }, 3000); return false; };
  const escolher = (accept, multi, cb) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = !!multi; i.onchange = () => { if (i.files.length) cb([...i.files]); }; i.click(); };
  async function clique(ev) {
    const t = ev.target.closest("[data-k]"); if (!t || !B) return; const v = t.dataset.v, k = t.dataset.k, it = v && B.d.itens.find(x => x.id == v);
    const A = {
      fechar: () => fechar(), mdx: () => md(null),
      cat: () => { B.cat = v; B.q = ""; B.n = 60; desenha(); },
      mais: () => { B.n += 120; desenha(); },
      add: () => escolher("image/png,image/webp,image/jpeg", true, adicionar),
      ncat: () => md(`<h3>Nova categoria</h3><div class="sub">Ex.: Mercado, Açaí, Pizzaria, Padaria</div><label>Nome</label><input class="in" id="bfbcn" maxlength="40"><div class="bfa-row" style="margin-top:16px"><span class="bfa-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="ncats">Criar</button></div>`),
      ncats: async () => { const n = $("#bfbcn").value.trim(); if (!n) return toast("Escreva o nome"); const id = "k" + novoId(); try { await salvar({ cats: [...B.d.cats, { id, nome: n }] }, "Categoria criada ✓"); B.cat = id; md(null); desenha(); } catch (x) { } },
      rcat: () => { const c = catDe(B.cat); md(`<h3>Renomear categoria</h3><label>Nome</label><input class="in" id="bfbcn" maxlength="40" value="${esc(c.nome)}"><div class="bfa-row" style="margin-top:16px"><span class="bfa-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="rcats">Salvar</button></div>`); },
      rcats: async () => { const n = $("#bfbcn").value.trim(); if (!n) return toast("Escreva o nome"); try { await salvar({ cats: B.d.cats.map(c => c.id == B.cat ? { ...c, nome: n } : c) }, "Categoria renomeada ✓"); md(null); } catch (x) { } },
      dcat: async () => { const c = catDe(B.cat), n = B.d.itens.filter(x => x.cat == c.id).length; if (!confirma("dc" + c.id, `Toque de novo para apagar "${c.nome}"${n ? ` e os ${n} produtos dela` : ""}`)) return; try { await salvar({ cats: B.d.cats.filter(x => x.id != c.id) }, "Categoria apagada"); } catch (x) { } },
      acesso: () => { const c = catDe(B.cat); md(`<h3>Quem pode usar ${esc(c.nome)}</h3><div class="sub">Esses clientes veem as fotos desta categoria ao montar os encartes deles.</div><div class="bfb-cl">${B.clientes.map(x => `<label><input type="checkbox" data-cli="${esc(x.id)}"${(x.cats || []).includes(c.id) ? " checked" : ""}>${esc(x.nome)}</label>`).join("") || `<div class="bfa-hint">Nenhum cliente cadastrado.</div>`}</div><div class="bfa-row" style="margin-top:16px"><span class="bfa-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="acessos">Salvar</button></div>`); },
      acessos: async () => {
        const c = catDe(B.cat), marc = new Set([...document.querySelectorAll(".bfb-md [data-cli]")].filter(i => i.checked).map(i => i.dataset.cli));
        try {
          for (const x of B.clientes) { const tem = (x.cats || []).includes(c.id), quer = marc.has(x.id); if (tem == quer) continue;
            const cats = quer ? [...(x.cats || []), c.id] : (x.cats || []).filter(i => i != c.id); const d = await B.cfg.api("/admin/cliente/cats", { clienteId: x.id, cats }); x.cats = cats; if (d && d.clientes && B.cfg.aoMudarClientes) B.cfg.aoMudarClientes(d); }
          md(null); desenha(); toast("Acesso salvo ✓");
        } catch (x) { toast(x.message || "Não salvou"); }
      },
      item: () => it && janelaItem(it),
      isalva: async () => { if (!it) return; const nome = $("#bfbn").value.trim(); if (!nome) return toast("Escreva o nome"); try { await salvar({ add: [{ ...it, nome, emb: $("#bfbe").value.trim(), cat: $("#bfbc").value }] }, "Produto salvo ✓"); md(null); } catch (x) { } },
      idel: async () => { if (!it || !confirma("di" + it.id, "Toque de novo para apagar do banco")) return; try { await salvar({ del: [it.id], apagar: [it.foto] }, "Apagado do banco"); md(null); } catch (x) { } },
      ifoto: () => escolher("image/png,image/webp,image/jpeg", false, async ([f]) => { try { ocupado("Trocando a foto…"); let r = await prep(f); if (r.fundo) { const sem = await tirarFundo(f, (m, fr) => ocupado("Trocando a foto…", m, fr)); r = await prep(sem); }
        const up = await B.cfg.subir(new File([r.blob], "produto.webp", { type: r.blob.type })), velha = it.foto; it.foto = up.id; it.sf = true; await salvar({ add: [it], apagar: [velha] }, "Foto trocada ✓"); janelaItem(it); } catch (x) { toast(x.message || "Não consegui trocar"); } ocupado(null); }),
      ifundo: async () => { if (!it) return; try { ocupado("Tirando o fundo…", "Preparando", 0); const bl = await (await fetch(B.cfg.furl(it.foto))).blob(); const sem = await tirarFundo(bl, (m, f) => ocupado("Tirando o fundo…", m, f)); const r = await prep(sem); const up = await B.cfg.subir(new File([r.blob], "produto.webp", { type: r.blob.type })), velha = it.foto; it.foto = up.id; it.sf = true; await salvar({ add: [it], apagar: [velha] }, "Fundo removido ✓"); janelaItem(it); } catch (x) { toast(x.message || "Não consegui tirar o fundo"); } ocupado(null); },
      /* fotos que já estavam no banco: acha as que ainda têm fundo e tira de todas */
      todas: async () => {
        const L = B.d.itens.filter(x => x.cat == B.cat && !x.sf); if (!L.length) return toast("Todas as fotos desta categoria já estão sem fundo ✓"); let n = 0, add = [], apagar = [];
        try {
          for (let i = 0; i < L.length; i++) {
            const x = L[i], tit = "Tirando o fundo das fotos…", sub = `${i + 1} de ${L.length}: ${x.nome}`; ocupado(tit, sub, i / L.length);
            try { const bl = await (await fetch(B.cfg.furl(x.foto))).blob(); if (!(await temFundo(bl))) { add.push({ ...x, sf: true }); continue; }
              const sem = await tirarFundo(bl, (m, f) => ocupado(tit, `${sub} · ${m}`, (i + f * .9) / L.length)), r = await prep(sem), up = await B.cfg.subir(new File([r.blob], "produto.webp", { type: r.blob.type }));
              apagar.push(x.foto); add.push({ ...x, foto: up.id, sf: true }); n++; } catch (e) { }
            if (add.length >= 20) await salvar({ add: add.splice(0), apagar: apagar.splice(0) });
          }
          if (add.length) await salvar({ add, apagar });
          toast(n ? `Fundo tirado de ${n} foto${n == 1 ? "" : "s"} ✓` : "Todas as fotos desta categoria já estão sem fundo ✓");
        } catch (e) { }
        ocupado(null);
      },
    };
    if (A[k]) { ev.preventDefault(); A[k](); }
  }
  let tq = null;
  function digita(ev) { const t = ev.target; if (t.dataset.k == "q") { B.q = t.value; B.n = 60; clearTimeout(tq); tq = setTimeout(() => { const pos = t.selectionStart; desenha(); const n = document.querySelector('#bfb [data-k="q"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } }, 220); } }
  window.BFBanco = { abrir, fechar };
})();
