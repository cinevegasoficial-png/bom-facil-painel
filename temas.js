/* BOM FÁCIL · Temas
   BFTemas.adm(cfg)     → painel do adm: catálogo de temas, categorias, quem pode usar (todos / planos / clientes)
   BFTemas.cliente(cfg) → área do cliente: galeria (bloqueados com cadeado) + editor simples da loja com prévia ao vivo
   cfg = { api(path, body), subir(file), furl(id), toast(msg), planos:[{id,nome}], clientes:[{id,nome}], banco(), aoFechar() }
   Todo tema segue o mesmo formato de dados (window.TEMA): ver TEMAS-PADRAO.md */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const rid = () => Math.random().toString(36).slice(2, 9);
  const brl = v => "R$ " + (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const leP = v => { let s = String(v || "").replace(/[^\d,.]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = parseFloat(s); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
  const fmP = v => v ? (+v).toFixed(2).replace(".", ",") : "";
  const IC = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    seta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    cima: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    olho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
    pal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.2-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>',
    loja: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/></svg>',
    cat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
    estrela: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  };
  /* ===== estilos ===== */
  const CSS = `.bft{position:fixed;inset:0;z-index:900;background:var(--bg);color:var(--t);overflow:auto;-webkit-overflow-scrolling:touch;animation:bftIn .22s ease-out}@keyframes bftIn{from{opacity:0;transform:translateY(8px)}}
.bft *{box-sizing:border-box}.bft svg{width:18px;height:18px;flex:none}
.bft-hd{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;padding:12px 18px;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-bottom:1px solid var(--l)}
.bft-hd h2{margin:0;font-size:17px;font-weight:800}.bft-hd small{display:block;color:var(--m);font-size:12px;font-weight:600}
.bft-x{width:38px;height:38px;border-radius:12px;border:1px solid var(--l);background:var(--c2);color:var(--t);display:grid;place-items:center;cursor:pointer;flex:none}
.bft-w{max-width:1180px;margin:0 auto;padding:18px 18px 110px}
.bft-cats{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin:0 0 16px;scrollbar-width:none}.bft-cats::-webkit-scrollbar{display:none}
.bft-cats button{flex:none;display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:999px;border:1px solid var(--l);background:var(--c);color:var(--t);font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap}.bft-cats button.on{background:var(--y);border-color:var(--y);color:#111}.bft-cats .nv{border-style:dashed;color:var(--m)}
.bft-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
.bft-card{position:relative;display:flex;flex-direction:column;border:1px solid var(--l);border-radius:20px;background:var(--c);overflow:hidden;cursor:pointer;text-align:left;padding:0;color:var(--t);transition:transform .2s,border-color .2s,box-shadow .2s}
.bft-card:hover{transform:translateY(-3px);border-color:rgba(255,198,0,.5);box-shadow:0 14px 34px rgba(0,0,0,.2)}
.bft-cp{position:relative;aspect-ratio:9/12;background:linear-gradient(160deg,#1c1c22,#0d0d10);overflow:hidden}
.bft-cp img{width:100%;height:100%;object-fit:cover;object-position:top}
.bft-cp iframe{position:absolute;left:0;top:0;width:400%;height:400%;transform:scale(.25);transform-origin:0 0;border:0;pointer-events:none}
.bft-card .bd{padding:12px 14px 14px}.bft-card b{display:block;font-size:15px}.bft-card small{display:block;color:var(--m);font-size:12px;margin-top:3px;line-height:1.4}
.bft-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}.bft-tags span{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--c2);color:var(--m)}.bft-tags .ok{background:rgba(52,211,153,.14);color:#34d399}
.bft-lk{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(180deg,rgba(10,10,12,.25),rgba(10,10,12,.78));color:#fff;text-align:center}
.bft-lk span{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:rgba(255,198,0,.16);border:1px solid rgba(255,198,0,.5);color:var(--y);margin:0 auto 8px;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}.bft-lk span svg{width:24px;height:24px}
.bft-lk em{font-style:normal;font-size:12px;font-weight:800;color:var(--y)}
.bft-uso{position:absolute;top:10px;left:10px;padding:4px 10px;border-radius:999px;background:var(--y);color:#111;font-size:11px;font-weight:900}
.bft-sua{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:18px;margin-bottom:18px;border-radius:20px;border:1px solid rgba(255,198,0,.4);background:radial-gradient(circle at 0 0,rgba(255,198,0,.12),transparent 55%),var(--c)}
.bft-sua .ic{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:var(--y);color:#111}.bft-sua .ic svg{width:22px;height:22px}
.bft-sua b{display:block;font-size:16px}.bft-sua small{color:var(--m);font-size:12.5px}.bft-sua a{color:var(--y);font-weight:700;text-decoration:none;word-break:break-all}
/* editor */
.bft-ed{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:22px;align-items:start}
@media(max-width:980px){.bft-ed{grid-template-columns:1fr}.bft-pvw{display:none}.bft-ed.prev .bft-form{display:none}.bft-ed.prev .bft-pvw{display:block}}
.bft-form{display:grid;gap:12px;min-width:0}
.bft-sec{border:1px solid var(--l);border-radius:18px;background:var(--c);overflow:hidden}
.bft-sec>button{width:100%;display:flex;align-items:center;gap:12px;padding:15px 16px;background:none;border:0;color:var(--t);cursor:pointer;text-align:left}
.bft-sec>button .ic{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--c2);color:var(--y)}
.bft-sec>button b{display:block;font-size:15px}.bft-sec>button small{display:block;color:var(--m);font-size:12px;margin-top:2px}.bft-sec>button .sp{flex:1}
.bft-sec .ct{padding:4px 16px 18px;display:none}.bft-sec.on .ct{display:block}.bft-sec.on>button .sta{transform:rotate(180deg)}
.bft-f{display:grid;gap:4px;margin-top:10px}.bft-f label,.bft-lb{font-size:12px;color:var(--m);font-weight:700}
.bft .in{width:100%;margin:0;padding:11px 12px;font-size:15px}
.bft-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bft-3{display:grid;grid-template-columns:1.2fr .9fr .6fr;gap:8px}
.bft-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bft-sp{flex:1}
.bft-cores{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:12px}
.bft-cor{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;border:1px solid var(--l);background:var(--c2);cursor:pointer;font-size:12.5px;font-weight:700}
.bft-cor input{width:30px;height:30px;padding:0;border:0;border-radius:8px;background:none;cursor:pointer;flex:none}.bft-cor input::-webkit-color-swatch-wrapper{padding:0}.bft-cor input::-webkit-color-swatch{border:1px solid rgba(0,0,0,.25);border-radius:8px}
.bft-pals{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.bft-pals button{display:flex;gap:0;padding:4px;border-radius:12px;border:1px solid var(--l);background:var(--c2);cursor:pointer}.bft-pals button i{width:18px;height:28px}.bft-pals button i:first-child{border-radius:8px 0 0 8px}.bft-pals button i:last-child{border-radius:0 8px 8px 0}
.bft-imgs{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-top:10px}
.bft-imgs>div{position:relative;aspect-ratio:2.35/1;border-radius:12px;background:#000 center/cover no-repeat;border:1px solid var(--l)}
.bft-imgs .tb{position:absolute;right:6px;top:6px;display:flex;gap:4px}.bft-imgs .tb button{width:28px;height:28px;border-radius:8px;border:0;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center;cursor:pointer}.bft-imgs .tb svg{width:14px;height:14px}
.bft-add{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:12px;border:1.5px dashed var(--l);background:none;color:var(--m);font-weight:800;cursor:pointer;margin-top:10px}.bft-add:hover{border-color:var(--y);color:var(--y)}
.bft-cat{border:1px solid var(--l);border-radius:14px;margin-top:10px;overflow:hidden}
.bft-cat .ch{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 12px;background:var(--c2)}.bft-cat .ch input{flex:1;min-width:0;border:0;background:none;color:var(--t);font:800 14px inherit;text-transform:uppercase;outline:none}
.bft-ib{width:32px;height:32px;border-radius:9px;border:1px solid var(--l);background:var(--c);color:var(--t);display:grid;place-items:center;cursor:pointer;flex:none}.bft-ib svg{width:15px;height:15px}.bft-ib:disabled{opacity:.35}
.bft-pr{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 12px;border-top:1px solid var(--l);cursor:pointer}.bft-pr:hover{background:color-mix(in srgb,var(--c2) 60%,transparent)}
.bft-pr .th{width:44px;height:44px;border-radius:10px;background:#000 center/contain no-repeat;display:grid;place-items:center;color:#777}.bft-pr .th svg{width:18px;height:18px}
.bft-pr b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bft-pr small{color:var(--m);font-size:12px}.bft-pr .vl{font-weight:900;font-size:13px;text-align:right}.bft-pr .es{font-size:10px;font-weight:800;color:#f87171}
.bft-pvw{position:sticky;top:76px}
.bft-phone{width:100%;max-width:390px;margin:0 auto;aspect-ratio:9/18.5;border-radius:40px;padding:12px;background:#0a0a0c;border:1px solid #2a2a30;box-shadow:0 30px 60px rgba(0,0,0,.4)}
.bft-phone iframe{width:100%;height:100%;border:0;border-radius:30px;background:#fff}
.bft-pvw small{display:block;text-align:center;color:var(--m);font-size:12px;margin-top:10px}
.bft-ft{position:fixed;left:0;right:0;bottom:0;z-index:6;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--bg) 94%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-top:1px solid var(--l)}
.bft-ft>div{max-width:1180px;margin:0 auto;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bft-ft small{color:var(--m);font-size:13px}
.bft-tg{display:none;gap:6px}@media(max-width:980px){.bft-tg{display:flex}}.bft-tg button{padding:8px 12px;border-radius:10px;border:1px solid var(--l);background:var(--c);color:var(--t);font-weight:800;font-size:13px;cursor:pointer}.bft-tg button.on{background:var(--y);color:#111;border-color:var(--y)}
.bft-sw{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:700;font-size:14px}.bft-sw input{width:44px;height:26px;appearance:none;-webkit-appearance:none;border-radius:13px;background:var(--c2);border:1px solid var(--l);position:relative;cursor:pointer;transition:background .2s}.bft-sw input::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}.bft-sw input:checked{background:#34d399;border-color:#34d399}.bft-sw input:checked::after{transform:translateX(18px)}
.bft-md{position:fixed;inset:0;z-index:960;display:grid;place-items:center;padding:16px;background:rgba(8,8,12,.6);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.bft-md>div{width:min(540px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border-radius:22px;background:var(--c);border:1px solid var(--l);color:var(--t)}
.bft-md h3{margin:0 0 4px;font-size:18px}.bft-md .sub{color:var(--m);font-size:13px;margin-bottom:12px;line-height:1.5}
.bft-chk{display:grid;gap:6px;margin-top:6px;max-height:220px;overflow:auto}.bft-chk label{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--l);border-radius:12px;font-size:14px;cursor:pointer;color:var(--t)}.bft-chk input{width:18px;height:18px;accent-color:#f58a00}
.bft-bg{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin-top:10px;max-height:46dvh;overflow:auto}.bft-bg button{display:flex;flex-direction:column;border:1px solid var(--l);border-radius:12px;background:var(--c2);color:var(--t);padding:0;overflow:hidden;cursor:pointer;text-align:left}.bft-bg .ph{position:relative;aspect-ratio:1;background:#fff}.bft-bg img{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);object-fit:contain}.bft-bg b{font-size:11px;padding:6px 7px 8px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bft-fp{display:flex;gap:12px;align-items:center;margin-top:10px}.bft-fp .th{width:84px;height:84px;border-radius:14px;background:#000 center/contain no-repeat;display:grid;place-items:center;color:#777;flex:none}.bft-fp .th svg{width:26px;height:26px}
.bft-vz{padding:30px 10px;text-align:center;color:var(--m)}
.bft-hint{color:var(--m);font-size:12.5px;line-height:1.45;margin-top:8px}`;
  let css = false;
  function estilo() { if (window.BFArte && BFArte.estilos) BFArte.estilos(); if (css) return; css = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); }
  let ST = null;
  const toast = m => ST && ST.cfg.toast ? ST.cfg.toast(m) : console.log(m);
  function ocupado(t, sub) { let o = $(".bfa-busy"); if (t === null) { if (o) o.remove(); return; } if (!o) { o = document.createElement("div"); o.className = "bfa-busy"; o.innerHTML = '<div><div class="bfa-spin"></div><b></b><small></small><div class="bfa-bar" style="display:none"><i></i></div></div>'; document.body.appendChild(o); } o.querySelector("b").textContent = t || ""; o.querySelector("small").textContent = sub || ""; }
  function abreTela(cfg, desenha) {
    estilo(); fecha(true);
    const el = document.createElement("div"); el.className = "bft"; el.id = "bft"; document.body.appendChild(el);
    document.documentElement.style.overflow = "hidden";
    ST = { cfg, desenha, el }; el.addEventListener("click", clique); el.addEventListener("input", digita); el.addEventListener("change", digita);
    document.addEventListener("keydown", tecla);
  }
  function fecha(silencioso) { const el = $("#bft"); if (!el) return; if (!silencioso && ST && ST.sujo && !confirm("Sair sem salvar as alterações?")) return; el.remove(); md(null); document.documentElement.style.overflow = ""; document.removeEventListener("keydown", tecla); const cb = ST && ST.cfg.aoFechar; ST = null; if (cb && !silencioso) cb(); }
  function tecla(ev) { if (ev.key == "Escape") { if ($(".bft-md")) md(null); else if (ST && ST.ed) { voltaGaleria(); } else fecha(); } }
  function md(html) { let m = $(".bft-md"); if (html === null) { if (m) m.remove(); return; } if (!m) { m = document.createElement("div"); m.className = "bft-md"; m.addEventListener("click", ev => { if (ev.target === m) md(null); else clique(ev); }); m.addEventListener("input", digita); m.addEventListener("change", digita); document.body.appendChild(m); } m.innerHTML = `<div>${html}</div>`; }
  const escolher = (accept, cb, multi) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = !!multi; i.onchange = () => { if (i.files.length) cb(multi ? [...i.files] : i.files[0]); }; i.click(); };
  let armado = null; const confirma = (k, m) => { if (armado == k) { armado = null; return true; } armado = k; toast(m); setTimeout(() => { if (armado == k) armado = null; }, 3000); return false; };
  async function subirImg(f, max) { const r = window.BFFoto ? await BFFoto.prep(f, { max: max || 1400, aparar: false }) : { blob: f }; const up = await ST.cfg.subir(new File([r.blob], "img.webp", { type: r.blob.type || f.type })); return up.id; }
  /* código-fonte do tema (do site ou enviado pelo adm) */
  const FONTES = {};
  async function fonte(t) { const k = t.arquivo || t.caminho; if (FONTES[k]) return FONTES[k]; const url = t.arquivo ? ST.cfg.furl(t.arquivo) : t.caminho; const h = await (await fetch(url)).text(); FONTES[k] = h; return h; }
  const comDados = (h, dados) => { const sc = "<script>window.TEMA=" + JSON.stringify(dados).replace(/</g, "\\u003c") + ";<\/script>"; return /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + sc) : sc + h; };
  const capaHtml = t => t.capa ? `<img src="${ST.cfg.furl(t.capa)}" alt="" loading="lazy">` : `<iframe data-capa="${esc(t.id)}" tabindex="-1" aria-hidden="true"></iframe>`;
  async function pintaCapas(L) { for (const t of L) { if (t.capa) continue; const f = document.querySelector(`iframe[data-capa="${CSS.escape(t.id)}"]`); if (!f || f.srcdoc) continue; try { f.srcdoc = await fonte(t); } catch (e) { } } }

  /* ================= ADM ================= */
  function adm(cfg) {
    abreTela(cfg, desenhaAdm); ST.modo = "adm"; ST.T = null; ST.cat = ""; desenhaAdm();
    cfg.api("/admin/temas", {}).then(T => { if (!ST) return; ST.T = T; ST.cat = (T.cats[0] || {}).id || ""; desenhaAdm(); }).catch(x => toast(x.message || "Não consegui abrir os temas"));
  }
  const nomesPl = ids => (ST.cfg.planos || []).filter(p => ids.includes(p.id)).map(p => p.nome);
  function desenhaAdm() {
    const T = ST.T, el = ST.el;
    const head = `<div class="bft-hd"><button class="bft-x" data-k="fechar" aria-label="Voltar">${IC.back}</button><div style="flex:1;min-width:0"><h2>Temas</h2><small>${T ? `${T.itens.length} tema${T.itens.length == 1 ? "" : "s"} · você define quem pode usar cada um` : "Carregando…"}</small></div><button class="b" data-k="tnovo"${T ? "" : " disabled"}>${IC.plus}Adicionar tema</button></div>`;
    if (!T) { el.innerHTML = head + `<div class="bft-w"><div class="bft-vz"><div class="bfa-spin" style="margin:0 auto"></div></div></div>`; return; }
    const L = T.itens.filter(t => !ST.cat || t.cat == ST.cat), c = T.cats.find(x => x.id == ST.cat);
    el.innerHTML = head + `<div class="bft-w"><div class="bft-cats"><button class="${ST.cat ? "" : "on"}" data-k="tcat" data-v="">Todos · ${T.itens.length}</button>${T.cats.map(k => `<button class="${k.id == ST.cat ? "on" : ""}" data-k="tcat" data-v="${esc(k.id)}">${esc(k.nome)} · ${T.itens.filter(t => t.cat == k.id).length}</button>`).join("")}<button class="nv" data-k="tcnova">${IC.plus}Categoria</button>${c ? `<button class="nv" data-k="tcren">${IC.edit}Renomear</button><button class="nv" data-k="tcdel">${IC.del}Apagar</button>` : ""}</div>
      <div class="bft-g">${L.map(t => `<button class="bft-card" data-k="tedit" data-v="${esc(t.id)}"><span class="bft-cp">${capaHtml(t)}</span><span class="bd"><b>${esc(t.nome)}</b><small>${esc((T.cats.find(k => k.id == t.cat) || {}).nome || "")}${t.caminho ? " · tema do site" : " · HTML enviado"}</small><span class="bft-tags">${t.todos ? `<span class="ok">Todos os clientes</span>` : ""}${nomesPl(t.planos || []).map(n => `<span>${esc(n)}</span>`).join("")}${(t.clientes || []).length ? `<span>+${t.clientes.length} cliente(s)</span>` : ""}${!t.todos && !(t.planos || []).length && !(t.clientes || []).length ? `<span>Ninguém ainda</span>` : ""}</span></span></button>`).join("") || `<div class="bft-vz">Nenhum tema nesta categoria.</div>`}</div></div>`;
    pintaCapas(L);
  }
  async function salvaT(body, msg) { try { const T = await ST.cfg.api("/admin/temas/salvar", body); ST.T = T; if (!T.cats.some(c => c.id == ST.cat)) ST.cat = ""; desenhaAdm(); if (msg) toast(msg); return T; } catch (x) { toast(x.message || "Não salvou"); throw x; } }
  function janelaTema(t) {
    const T = ST.T, novo = !t; t = t ? clone(t) : { id: "", nome: "", cat: ST.cat || (T.cats[0] || {}).id, caminho: "", arquivo: "", capa: "", desc: "", todos: false, planos: [], clientes: [] }; ST.tt = t;
    md(`<h3>${novo ? "Adicionar tema" : "Editar tema"}</h3><div class="sub">O arquivo do tema segue o padrão (TEMAS-PADRAO.md). Os clientes veem todos os temas; os que não forem liberados aparecem com cadeado.</div>
      <div class="bft-f"><label>Nome</label><input class="in" data-tt="nome" value="${esc(t.nome)}" placeholder="Ex.: Mercado, Açaí Roxo"></div>
      <div class="bft-f"><label>Categoria</label><select class="in" data-tt="cat">${T.cats.map(k => `<option value="${esc(k.id)}"${k.id == t.cat ? " selected" : ""}>${esc(k.nome)}</option>`).join("")}</select></div>
      <div class="bft-f"><label>Descrição curta</label><input class="in" data-tt="desc" value="${esc(t.desc)}" placeholder="O que esse tema tem de especial"></div>
      <div class="bft-f"><label>Arquivo do tema</label><div class="bft-row">${t.caminho ? `<span class="bft-hint" style="margin:0">Tema do site: ${esc(t.caminho)}</span>` : `<button class="b g sm" data-k="tarq">${IC.up}${t.arquivo ? "Trocar o HTML" : "Enviar o HTML do tema"}</button>${t.arquivo ? `<span class="bft-hint" style="margin:0">HTML enviado ✓</span>` : ""}`}</div></div>
      <div class="bft-f"><label>Capa (opcional)</label><div class="bft-row"><button class="b g sm" data-k="tcapa">${IC.img}${t.capa ? "Trocar capa" : "Enviar uma imagem"}</button>${t.capa ? `<button class="b g sm" data-k="tcapax">Usar a prévia do tema</button>` : `<span class="bft-hint" style="margin:0">Sem capa: aparece a prévia do próprio tema</span>`}</div></div>
      <div class="bft-f" style="margin-top:16px"><label>Quem pode usar</label><label class="bft-sw" style="margin-top:6px"><input type="checkbox" data-tt="todos"${t.todos ? " checked" : ""}>Liberado para todos os clientes</label></div>
      <div class="bft-f"><label>Liberado a partir dos planos</label><div class="bft-chk">${(ST.cfg.planos || []).map(p => `<label><input type="checkbox" data-ttp="${esc(p.id)}"${t.planos.includes(p.id) ? " checked" : ""}>${esc(p.nome)}</label>`).join("") || `<span class="bft-hint">Cadastre planos em Planos.</span>`}</div></div>
      <div class="bft-f"><label>Liberado também para estes clientes</label><div class="bft-chk">${(ST.cfg.clientes || []).map(c => `<label><input type="checkbox" data-ttc="${esc(c.id)}"${t.clientes.includes(c.id) ? " checked" : ""}>${esc(c.nome)}</label>`).join("")}</div></div>
      <div class="bft-row" style="margin-top:16px">${!novo ? `<button class="b g sm" data-k="tver">${IC.olho}Ver o tema</button>${!t.caminho ? `<button class="b g sm" data-k="tdel">${IC.del}Apagar</button>` : ""}` : ""}<span class="bft-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="tsalva">Salvar</button></div>`);
  }

  /* ================= CLIENTE ================= */
  const DADOS0 = () => ({ loja: { nome: "", logo: "", whatsapp: "", endereco: "", instagram: "" }, cores: { pri: "#ff9800", topo: "#000000", fundo: "#ffffff", texto: "#141414", preco: "#ff8a00", menuFundo: "#ffffff", menuIcone: "#111111", carroFundo: "#ffffff", carroIcone: "#111111", logoFundo: "#ffffff", logoFundoComImagem: false }, banners: [], destaques: [], categorias: [{ nome: "Ofertas", produtos: [] }] });
  const CORES = [["pri", "Principal"], ["topo", "Topo e rodapé"], ["fundo", "Fundo"], ["texto", "Texto"], ["preco", "Preço"], ["menuFundo", "Menu · fundo"], ["menuIcone", "Menu · ícone"], ["carroFundo", "Carrinho · fundo"], ["carroIcone", "Carrinho · ícone"], ["logoFundo", "Fundo do logo"]];
  const PALETAS = [["#ff9800", "#000000", "#ff8a00"], ["#e11d48", "#111111", "#e11d48"], ["#16a34a", "#0b1f14", "#16a34a"], ["#2563eb", "#0b1230", "#2563eb"], ["#7c3aed", "#1a1033", "#7c3aed"], ["#ffc600", "#1a1a1a", "#f59e0b"]];
  function cliente(cfg) {
    abreTela(cfg, desenhaCli); ST.modo = "cli"; ST.D = null; ST.cat = ""; desenhaCli();
    cfg.api("/cliente/loja", {}).then(D => { if (!ST) return; ST.D = D; desenhaCli(); }).catch(x => toast(x.message || "Não consegui abrir os temas"));
  }
  const urlLoja = slug => location.origin + location.pathname.replace(/[^/]*$/, "") + "t/" + slug;
  function desenhaCli() {
    if (ST.ed) return desenhaEditor();
    const D = ST.D, el = ST.el;
    const head = `<div class="bft-hd"><button class="bft-x" data-k="fechar" aria-label="Voltar">${IC.back}</button><div style="flex:1;min-width:0"><h2>Temas</h2><small>Escolha o visual da sua loja e edite tudo por aqui</small></div></div>`;
    if (!D) { el.innerHTML = head + `<div class="bft-w"><div class="bft-vz"><div class="bfa-spin" style="margin:0 auto"></div></div></div>`; return; }
    const L = D.temas.filter(t => !ST.cat || t.cat == ST.cat), lj = D.loja, ta = lj && D.temas.find(t => t.id == lj.tema);
    el.innerHTML = head + `<div class="bft-w">
      ${lj && ta ? `<div class="bft-sua"><span class="ic">${IC.loja}</span><div style="flex:1;min-width:200px"><b>Sua loja · tema ${esc(ta.nome)}</b><small>${lj.ativo && lj.slug ? `No ar em <a href="${esc(urlLoja(lj.slug))}" target="_blank" rel="noopener">${esc(urlLoja(lj.slug))}</a>` : "Fora do ar · ligue em Publicar quando quiser"}</small></div><button class="b" data-k="ced" data-v="${esc(ta.id)}">${IC.edit}Editar minha loja</button></div>` : ""}
      <div class="bft-cats"><button class="${ST.cat ? "" : "on"}" data-k="tcat" data-v="">Todos</button>${D.cats.map(k => `<button class="${k.id == ST.cat ? "on" : ""}" data-k="tcat" data-v="${esc(k.id)}">${esc(k.nome)}</button>`).join("")}</div>
      <div class="bft-g">${L.map(t => `<button class="bft-card" data-k="${t.liberado ? "ced" : "clock"}" data-v="${esc(t.id)}"><span class="bft-cp">${capaHtml(t)}${lj && lj.tema == t.id ? `<span class="bft-uso">Em uso</span>` : ""}${t.liberado ? "" : `<span class="bft-lk"><div><span>${IC.lock}</span><em>${t.planos.length ? "Plano " + esc(t.planos.join(" / ")) : "Bloqueado"}</em></div></span>`}</span><span class="bd"><b>${esc(t.nome)}</b><small>${esc(t.desc || "")}</small></span></button>`).join("") || `<div class="bft-vz">Nenhum tema nesta categoria.</div>`}</div></div>`;
    pintaCapas(L);
  }
  function abreEditor(tid) {
    const D = ST.D, t = D.temas.find(x => x.id == tid); if (!t) return;
    const lj = D.loja || {}, dados = lj.dados ? clone(lj.dados) : DADOS0();
    if (!lj.dados) dados.loja.nome = (ST.cfg.nomeLoja || "");
    ST.ed = { t, dados, slug: lj.slug || "", ativo: lj.dados ? !!lj.ativo : false, sec: "loja", ver: false }; ST.sujo = lj.tema && lj.tema != tid;
    desenhaEditor(); prever(true);
  }
  function voltaGaleria() { if (ST.sujo && !confirm("Sair do editor sem salvar?")) return; ST.ed = null; ST.sujo = false; desenhaCli(); }
  const sec = (k, ic, t, s, ct) => `<div class="bft-sec${ST.ed.sec == k ? " on" : ""}"><button data-k="csec" data-v="${k}"><span class="ic">${ic}</span><span class="sp"><b>${t}</b><small>${s}</small></span><span class="sta">${IC.seta}</span></button><div class="ct">${ct}</div></div>`;
  const thumb = id => id ? `style="background-image:url(${ST.cfg.furl(id)})"` : "";
  function desenhaEditor() {
    const E = ST.ed, d = E.dados, el = ST.el, y = el.scrollTop;
    const nP = d.categorias.reduce((a, c) => a + c.produtos.length, 0);
    const loja = `<div class="bft-fp"><span class="th" ${thumb(d.loja.logo)}>${d.loja.logo ? "" : IC.img}</span><div><button class="b g sm" data-k="clogo">${IC.up}${d.loja.logo ? "Trocar o logo" : "Enviar o logo"}</button>${d.loja.logo ? `<button class="b g sm" data-k="clogox" style="margin-left:6px">Tirar</button>` : ""}<div class="bft-hint">PNG com fundo transparente fica melhor. Sem logo, aparece o nome.</div></div></div>
      <div class="bft-f"><label>Nome da loja</label><input class="in" data-d="loja.nome" value="${esc(d.loja.nome)}" maxlength="60"></div>
      <div class="bft-2"><div class="bft-f"><label>WhatsApp (recebe os pedidos)</label><input class="in" data-d="loja.whatsapp" value="${esc(d.loja.whatsapp)}" inputmode="tel" placeholder="DDD + número"></div><div class="bft-f"><label>Instagram</label><input class="in" data-d="loja.instagram" value="${esc(d.loja.instagram)}" placeholder="seuperfil"></div></div>
      <div class="bft-f"><label>Endereço</label><input class="in" data-d="loja.endereco" value="${esc(d.loja.endereco)}" maxlength="160"></div>`;
    const cores = `<label class="bft-lb">Combinações prontas</label><div class="bft-pals">${PALETAS.map((p, i) => `<button data-k="cpal" data-v="${i}" aria-label="Combinação ${i + 1}">${p.map(c => `<i style="background:${c}"></i>`).join("")}</button>`).join("")}</div>
      <div class="bft-cores">${CORES.map(([k, n]) => `<label class="bft-cor"><input type="color" data-cor="${k}" value="${esc(d.cores[k] || "#000000")}">${n}</label>`).join("")}</div>
      <label class="bft-sw" style="margin-top:12px;font-size:13px"><input type="checkbox" data-d="cores.logoFundoComImagem"${d.cores.logoFundoComImagem ? " checked" : ""}>Usar o fundo do logo mesmo com logo em imagem</label>`;
    const bans = `<div class="bft-imgs">${d.banners.map((b, i) => `<div style="background-image:url(${ST.cfg.furl(b.img)})"><span class="tb"><button data-k="cbmv" data-v="${i}" aria-label="Mover">${IC.cima}</button><button data-k="cbdel" data-v="${i}" aria-label="Apagar">${IC.del}</button></span></div>`).join("")}</div>
      <button class="bft-add" data-k="cbadd">${IC.plus}Adicionar banner</button><div class="bft-hint">Formato largo (2,35 × 1). Ex.: 1600 × 680 px. Passam sozinhos se tiver mais de um.</div>`;
    const dest = `${d.destaques.map((x, i) => `<div class="bft-pr" data-k="cdest" data-v="${i}"><span class="th" ${thumb(x.img)}>${x.img ? "" : IC.estrela}</span><span style="min-width:0"><b>${esc(x.titulo || "Promoção")} · ${esc(x.nome || "")}</b><small>${x.de > x.preco ? "de " + brl(x.de) + " por " : ""}${brl(x.preco)}</small></span><span class="vl">${IC.edit}</span></div>`).join("") || `<div class="bft-hint">Nenhum destaque. O destaque aparece em cima, no cartão colorido.</div>`}
      <button class="bft-add" data-k="cdadd">${IC.plus}Adicionar destaque</button>`;
    const cats = `${d.categorias.map((c, ci) => `<div class="bft-cat"><div class="ch"><input data-cn="${ci}" value="${esc(c.nome)}" placeholder="Nome da categoria" maxlength="40"><button class="bft-ib" data-k="ccmv" data-v="${ci}" ${ci == 0 ? "disabled" : ""} aria-label="Subir">${IC.cima}</button><button class="bft-ib" data-k="ccdel" data-v="${ci}" aria-label="Apagar categoria">${IC.del}</button></div>
        ${c.produtos.map((p, pi) => `<div class="bft-pr" data-k="cprod" data-v="${ci}:${pi}"><span class="th" ${thumb(p.img)}>${p.img ? "" : IC.img}</span><span style="min-width:0"><b>${esc(p.nome)}</b><small>${esc(p.desc || "")}</small></span><span class="vl">${brl(p.preco)}${p.esg ? `<div class="es">ESGOTADO</div>` : ""}</span></div>`).join("")}
        <button class="bft-add" style="margin:0;border:0;border-top:1px solid var(--l);border-radius:0" data-k="cpadd" data-v="${ci}">${IC.plus}Adicionar produto</button></div>`).join("")}
      <button class="bft-add" data-k="ccadd">${IC.plus}Nova categoria</button>`;
    const pub = `<div class="bft-f"><label>Link da sua loja</label><div class="bft-row" style="gap:6px"><span class="bft-hint" style="margin:0">${esc(urlLoja(""))}</span><input class="in" data-e="slug" value="${esc(E.slug)}" placeholder="nome-da-loja" style="flex:1;min-width:140px"></div></div>
      <label class="bft-sw" style="margin-top:14px"><input type="checkbox" data-e="ativo"${E.ativo ? " checked" : ""}>Loja no ar (o link funciona para os clientes)</label>
      ${E.slug && ST.D.loja && ST.D.loja.ativo ? `<div class="bft-row" style="margin-top:12px"><a class="b g sm" href="${esc(urlLoja(ST.D.loja.slug))}" target="_blank" rel="noopener">${IC.link}Abrir a loja</a><button class="b g sm" data-k="ccopia">Copiar o link</button></div>` : ""}`;
    el.innerHTML = `<div class="bft-hd"><button class="bft-x" data-k="cvolta" aria-label="Voltar">${IC.back}</button><div style="flex:1;min-width:0"><h2>Minha loja</h2><small>Tema ${esc(E.t.nome)} · ${nP} produto${nP == 1 ? "" : "s"}</small></div><div class="bft-tg"><button class="${E.ver ? "" : "on"}" data-k="cver" data-v="0">Editar</button><button class="${E.ver ? "on" : ""}" data-k="cver" data-v="1">Prévia</button></div></div>
      <div class="bft-w"><div class="bft-ed${E.ver ? " prev" : ""}"><div class="bft-form">
        ${sec("loja", IC.loja, "Loja", "Logo, nome, WhatsApp e endereço", loja)}
        ${sec("cores", IC.pal, "Cores", "Combinações prontas ou cada cor do seu jeito", cores)}
        ${sec("ban", IC.img, "Banners", `${d.banners.length} banner${d.banners.length == 1 ? "" : "s"}`, bans)}
        ${sec("dest", IC.estrela, "Destaques", `${d.destaques.length} em destaque`, dest)}
        ${sec("cat", IC.cat, "Categorias e produtos", `${d.categorias.length} categoria${d.categorias.length == 1 ? "" : "s"} · ${nP} produto${nP == 1 ? "" : "s"}`, cats)}
        ${sec("pub", IC.link, "Publicar", E.ativo && E.slug ? "No ar" : "Fora do ar", pub)}
      </div><div class="bft-pvw"><div class="bft-phone"><iframe id="bftpv" title="Prévia da loja"></iframe></div><small>Prévia ao vivo · é assim que seus clientes veem</small></div></div></div>
      <div class="bft-ft"><div><small id="bftst">${ST.sujo ? "Alterações não salvas" : "Tudo salvo"}</small><span class="bft-sp"></span><button class="b" data-k="csalva">Salvar${E.ativo ? " e publicar" : ""}</button></div></div>`;
    el.scrollTop = y; prever(true);
  }
  /* prévia: o próprio tema com os dados de agora (imagens já em endereço) */
  function dadosComUrl(d) { const u = id => id ? ST.cfg.furl(id) : "", p = x => ({ ...x, img: u(x.img) }); return { ...d, loja: { ...d.loja, logo: u(d.loja.logo) }, banners: d.banners.map(b => ({ ...b, img: u(b.img) })), destaques: d.destaques.map(p), categorias: d.categorias.map(c => ({ nome: c.nome, produtos: c.produtos.map(p) })) }; }
  let tp = null;
  function prever(ja) { clearTimeout(tp); tp = setTimeout(async () => { const f = $("#bftpv"); if (!f || !ST || !ST.ed) return; try { const h = await fonte(ST.ed.t); const dd = dadosComUrl(ST.ed.dados); const y = f.contentWindow && f.contentWindow.scrollY; f.srcdoc = comDados(h, dd); f.onload = () => { try { if (y) f.contentWindow.scrollTo(0, y); } catch (e) { } }; } catch (x) { } }, ja ? 30 : 450); }
  function mudou() { ST.sujo = true; const s = $("#bftst"); if (s) s.textContent = "Alterações não salvas"; prever(); }
  function janelaProd(ci, pi, dest) {
    const d = ST.ed.dados, p = dest != null ? (d.destaques[dest] || { titulo: "Promoção", nome: "", desc: "", preco: 0, de: 0, un: "CX", img: "" }) : (pi != null ? d.categorias[ci].produtos[pi] : { id: rid(), nome: "", desc: "", preco: 0, de: 0, un: "CX", img: "", esg: false });
    ST.pp = { ci, pi, dest, p: clone(p) };
    md(`<h3>${dest != null ? "Destaque" : pi != null ? "Editar produto" : "Novo produto"}</h3>
      <div class="bft-fp"><span class="th" id="bftpth" ${thumb(p.img)}>${p.img ? "" : IC.img}</span><div class="bft-row" style="gap:6px">${ST.cfg.banco ? `<button class="b g sm" data-k="pbanco">${IC.img}Do banco de imagens</button>` : ""}<button class="b g sm" data-k="pfoto">${IC.up}Do celular</button></div></div>
      ${dest != null ? `<div class="bft-f"><label>Título do cartão</label><input class="in" data-pp="titulo" value="${esc(p.titulo || "")}" placeholder="Promoção" maxlength="30"></div>` : ""}
      <div class="bft-f"><label>Nome do produto</label><input class="in" data-pp="nome" value="${esc(p.nome)}" maxlength="160"></div>
      <div class="bft-f"><label>Descrição (opcional)</label><input class="in" data-pp="desc" value="${esc(p.desc || "")}" placeholder="Ex.: Caixa com 12 unidades" maxlength="160"></div>
      <div class="bft-3"><div class="bft-f"><label>Preço</label><input class="in" data-pp="preco" value="${fmP(p.preco)}" inputmode="decimal" placeholder="0,00"></div><div class="bft-f"><label>Preço antigo</label><input class="in" data-pp="de" value="${fmP(p.de)}" inputmode="decimal" placeholder="opcional"></div><div class="bft-f"><label>Unid.</label><input class="in" data-pp="un" value="${esc(p.un || "")}" maxlength="6" placeholder="CX"></div></div>
      <div class="bft-hint">Com preço antigo maior, aparece o desconto (ex.: -9%) no lugar da unidade.</div>
      ${dest == null ? `<label class="bft-sw" style="margin-top:12px"><input type="checkbox" data-pp="esg"${p.esg ? " checked" : ""}>Esgotado</label>` : ""}
      <div class="bft-row" style="margin-top:16px">${pi != null || (dest != null && d.destaques[dest]) ? `<button class="b g sm" data-k="pdel">${IC.del}Apagar</button>` : ""}<span class="bft-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="pok">Pronto</button></div>`);
  }
  async function janelaBanco() {
    let B = ST.banco; if (!B) { try { B = ST.banco = await ST.cfg.banco(); } catch (x) { return toast(x.message || "Não consegui abrir o banco"); } }
    const L = (B.itens || []).filter(x => !ST.bq || x.nome.toLowerCase().includes(ST.bq.toLowerCase())).slice(0, 120);
    md(`<h3>Banco de imagens</h3><div class="sub">Toque na foto do produto. O nome entra junto se estiver vazio.</div><input class="in" data-bq="1" value="${esc(ST.bq || "")}" placeholder="Buscar (nome, marca, peso)…" autocomplete="off">
      <div class="bft-bg">${L.map(x => `<button data-k="pusa" data-v="${esc(x.id)}"><span class="ph"><img loading="lazy" src="${ST.cfg.furl(x.foto)}" alt=""></span><b>${esc(x.nome)}</b></button>`).join("") || `<div class="bft-hint">Nenhuma foto liberada${ST.bq ? " com essa busca" : ""}.</div>`}</div>
      <div class="bft-row" style="margin-top:14px"><span class="bft-sp"></span><button class="b g" data-k="pvolta">Voltar</button></div>`);
  }

  /* ================= eventos ================= */
  async function clique(ev) {
    const t = ev.target.closest("[data-k]"); if (!t || !ST) return; const k = t.dataset.k, v = t.dataset.v;
    const E = ST.ed, d = E && E.dados, T = ST.T;
    const A = {
      fechar: () => fecha(), mdx: () => md(null),
      tcat: () => { ST.cat = v; ST.desenha(); },
      /* adm */
      tnovo: () => janelaTema(null),
      tedit: () => janelaTema(T.itens.find(x => x.id == v)),
      tcnova: () => md(`<h3>Nova categoria de temas</h3><div class="bft-f"><label>Nome</label><input class="in" id="bftcn" maxlength="40" placeholder="Ex.: Açaí, Pizzaria"></div><div class="bft-row" style="margin-top:16px"><span class="bft-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="tcok">Criar</button></div>`),
      tcok: async () => { const n = ($("#bftcn").value || "").trim(); if (!n) return toast("Escreva o nome"); const id = "c" + rid(); try { await salvaT({ cats: [...T.cats, { id, nome: n }] }, "Categoria criada ✓"); ST.cat = id; md(null); desenhaAdm(); } catch (x) { } },
      tcren: () => { const c = T.cats.find(x => x.id == ST.cat); md(`<h3>Renomear categoria</h3><div class="bft-f"><label>Nome</label><input class="in" id="bftcn" maxlength="40" value="${esc(c.nome)}"></div><div class="bft-row" style="margin-top:16px"><span class="bft-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="tcrok">Salvar</button></div>`); },
      tcrok: async () => { const n = ($("#bftcn").value || "").trim(); if (!n) return; try { await salvaT({ cats: T.cats.map(c => c.id == ST.cat ? { ...c, nome: n } : c) }, "Categoria renomeada ✓"); md(null); } catch (x) { } },
      tcdel: async () => { const c = T.cats.find(x => x.id == ST.cat); if (!confirma("tcd" + c.id, `Toque de novo para apagar "${c.nome}" (os temas dela vão para outra categoria)`)) return; try { await salvaT({ cats: T.cats.filter(x => x.id != c.id) }, "Categoria apagada"); } catch (x) { } },
      tarq: () => escolher(".html,.htm,text/html", async f => { try { ocupado("Enviando o tema…"); const h = await f.text(); if (!/window\.TEMA/.test(h)) toast("Atenção: esse HTML não lê window.TEMA (veja TEMAS-PADRAO.md)"); const up = await ST.cfg.subir(new File([h], f.name || "tema.html", { type: "text/html" })); ST.tt.arquivo = up.id; janelaTema(ST.tt); md(null); janelaTemaDe(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      tcapa: () => escolher("image/*", async f => { try { ocupado("Enviando a capa…"); ST.tt.capa = await subirImg(f, 900); janelaTemaDe(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      tcapax: () => { ST.tt.capa = ""; janelaTemaDe(); },
      tver: async () => { const t2 = ST.tt; try { const w = window.open("", "_blank"); const h = await fonte(t2); w.document.open(); w.document.write(h); w.document.close(); } catch (x) { toast("Não consegui abrir"); } },
      tdel: async () => { if (!confirma("td" + ST.tt.id, "Toque de novo para apagar o tema")) return; try { await salvaT({ del: [ST.tt.id] }, "Tema apagado"); md(null); } catch (x) { } },
      tsalva: async () => { const t2 = ST.tt; lerTema(); if (!t2.nome.trim()) return toast("Escreva o nome do tema"); if (!t2.caminho && !t2.arquivo) return toast("Envie o HTML do tema"); try { await salvaT({ add: [t2] }, "Tema salvo ✓"); md(null); } catch (x) { } },
      /* cliente: galeria */
      clock: () => { const t2 = ST.D.temas.find(x => x.id == v); md(`<div style="text-align:center"><div style="width:62px;height:62px;border-radius:50%;margin:4px auto 12px;display:grid;place-items:center;background:rgba(255,198,0,.14);border:1px solid rgba(255,198,0,.5);color:var(--y)">${IC.lock}</div><h3>Tema ${esc(t2.nome)}</h3><div class="sub">${t2.planos.length ? `Este tema é liberado a partir do plano <b>${esc(t2.planos.join(" ou "))}</b>.` : "Este tema ainda não está liberado para você."}${ST.D.plano ? ` Seu plano atual: <b>${esc(ST.D.plano)}</b>.` : ""}<br>Fale com a equipe para liberar.</div><button class="b g" data-k="mdx">Entendi</button></div>`); },
      ced: () => abreEditor(v),
      /* cliente: editor */
      cvolta: () => voltaGaleria(),
      cver: () => { E.ver = v == "1"; desenhaEditor(); },
      csec: () => { E.sec = E.sec == v ? "" : v; desenhaEditor(); },
      clogo: () => escolher("image/*", async f => { try { ocupado("Enviando o logo…"); d.loja.logo = await subirImg(f, 800); mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      clogox: () => { d.loja.logo = ""; mudou(); desenhaEditor(); },
      cpal: () => { const p = PALETAS[+v]; Object.assign(d.cores, { pri: p[0], topo: p[1], preco: p[2] }); mudou(); desenhaEditor(); },
      cbadd: () => escolher("image/*", async fs => { try { for (let i = 0; i < fs.length; i++) { ocupado("Enviando banner…", `${i + 1} de ${fs.length}`); d.banners.push({ img: await subirImg(fs[i], 1800), link: "" }); } mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }, true),
      cbdel: () => { d.banners.splice(+v, 1); mudou(); desenhaEditor(); },
      cbmv: () => { const i = +v; if (i > 0) { [d.banners[i - 1], d.banners[i]] = [d.banners[i], d.banners[i - 1]]; mudou(); desenhaEditor(); } },
      cdadd: () => janelaProd(null, null, d.destaques.length),
      cdest: () => janelaProd(null, null, +v),
      ccadd: () => { d.categorias.push({ nome: "Nova categoria", produtos: [] }); mudou(); desenhaEditor(); const ins = ST.el.querySelectorAll("[data-cn]"); const l = ins[ins.length - 1]; if (l) { l.focus(); l.select(); } },
      ccmv: () => { const i = +v; if (i > 0) { [d.categorias[i - 1], d.categorias[i]] = [d.categorias[i], d.categorias[i - 1]]; mudou(); desenhaEditor(); } },
      ccdel: () => { const c = d.categorias[+v]; if (c.produtos.length && !confirma("cc" + v, `Toque de novo para apagar "${c.nome}" e os ${c.produtos.length} produtos`)) return; d.categorias.splice(+v, 1); mudou(); desenhaEditor(); },
      cpadd: () => janelaProd(+v, null),
      cprod: () => { const [ci, pi] = v.split(":").map(Number); janelaProd(ci, pi); },
      ccopia: async () => { try { await navigator.clipboard.writeText(urlLoja(ST.D.loja.slug)); toast("Link copiado ✓"); } catch (x) { toast(urlLoja(ST.D.loja.slug)); } },
      csalva: async () => {
        if (E.ativo && !E.slug) { E.sec = "pub"; desenhaEditor(); return toast("Escolha o link da loja para colocar no ar"); }
        try { ocupado("Salvando a loja…"); const r = await ST.cfg.api("/cliente/loja/salvar", { loja: { tema: E.t.id, slug: E.slug, ativo: E.ativo, dados: d } }); ST.D.loja = r.loja; E.slug = r.loja.slug; E.ativo = r.loja.ativo; ST.sujo = false; desenhaEditor(); toast(r.loja.ativo ? "Loja salva e no ar ✓" : "Loja salva ✓"); } catch (x) { toast(x.message || "Não salvou"); }
        ocupado(null);
      },
      /* produto */
      pfoto: () => escolher("image/*", async f => { try { ocupado("Enviando a foto…"); let r = await BFFoto.prep(f, { max: 1000 }); if (r.fundo && confirm("Essa foto tem fundo. Tirar o fundo agora? (grátis, no seu aparelho)")) { const sem = await BFFoto.tirarFundo(f, (m) => ocupado("Tirando o fundo…", m)); r = await BFFoto.prep(sem, { max: 1000 }); } const up = await ST.cfg.subir(new File([r.blob], "produto.webp", { type: r.blob.type })); ST.pp.p.img = up.id; lerProd(); janelaProd(ST.pp.ci, ST.pp.pi, ST.pp.dest); ST.pp.p.img = up.id; atualizaThumb(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      pbanco: () => { lerProd(); ST.bq = ""; janelaBanco(); },
      pusa: () => { const it = ST.banco.itens.find(x => x.id == v); if (!it) return; ST.pp.p.img = it.foto; if (!ST.pp.p.nome) ST.pp.p.nome = it.nome; const pp = ST.pp; janelaProd(pp.ci, pp.pi, pp.dest); Object.assign(ST.pp, { p: pp.p }); reabreProd(); },
      pvolta: () => reabreProd(),
      pok: () => { lerProd(); const pp = ST.pp, p = pp.p; if (!p.nome.trim()) return toast("Escreva o nome do produto"); if (pp.dest != null) d.destaques[pp.dest] = p; else if (pp.pi != null) d.categorias[pp.ci].produtos[pp.pi] = p; else d.categorias[pp.ci].produtos.push(p); md(null); mudou(); desenhaEditor(); },
      pdel: () => { const pp = ST.pp; if (pp.dest != null) d.destaques.splice(pp.dest, 1); else d.categorias[pp.ci].produtos.splice(pp.pi, 1); md(null); mudou(); desenhaEditor(); },
    };
    if (A[k]) { ev.preventDefault(); A[k](); }
  }
  function lerTema() { const t = ST.tt, m = $(".bft-md"); if (!m || !t) return; m.querySelectorAll("[data-tt]").forEach(i => { t[i.dataset.tt] = i.type == "checkbox" ? i.checked : i.value; }); t.planos = [...m.querySelectorAll("[data-ttp]")].filter(i => i.checked).map(i => i.dataset.ttp); t.clientes = [...m.querySelectorAll("[data-ttc]")].filter(i => i.checked).map(i => i.dataset.ttc); }
  function janelaTemaDe() { lerTemaSeguro(); janelaTemaReabre(); }
  function lerTemaSeguro() { try { lerTema(); } catch (e) { } }
  function janelaTemaReabre() { const t = ST.tt; const novo = !ST.T.itens.some(x => x.id == t.id && t.id); janelaTema(novo ? null : t); Object.assign(ST.tt, t); if (novo) { ST.tt = t; janelaTema(t); } }
  function lerProd() { const m = $(".bft-md"), p = ST.pp && ST.pp.p; if (!m || !p) return; m.querySelectorAll("[data-pp]").forEach(i => { const k = i.dataset.pp; p[k] = i.type == "checkbox" ? i.checked : (k == "preco" || k == "de") ? leP(i.value) : i.value; }); }
  function reabreProd() { const pp = ST.pp, keep = clone(pp.p); janelaProd(pp.ci, pp.pi, pp.dest); ST.pp.p = keep; const m = $(".bft-md"); if (m) { m.querySelectorAll("[data-pp]").forEach(i => { const k = i.dataset.pp; if (i.type == "checkbox") i.checked = !!keep[k]; else i.value = (k == "preco" || k == "de") ? fmP(keep[k]) : (keep[k] || ""); }); } atualizaThumb(); }
  function atualizaThumb() { const th = $("#bftpth"), p = ST.pp && ST.pp.p; if (th && p) { th.style.backgroundImage = p.img ? `url(${ST.cfg.furl(p.img)})` : ""; th.innerHTML = p.img ? "" : IC.img; } }
  let tq = null;
  function digita(ev) {
    const t = ev.target; if (!ST) return; const E = ST.ed, d = E && E.dados;
    if (t.dataset.bq != null) { ST.bq = t.value; clearTimeout(tq); tq = setTimeout(() => { const pos = t.selectionStart; janelaBanco().then(() => { const n = document.querySelector("[data-bq]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } }); }, 220); return; }
    if (!E) return;
    if (t.dataset.d) { const [a, b] = t.dataset.d.split("."); d[a][b] = t.type == "checkbox" ? t.checked : t.value; mudou(); }
    else if (t.dataset.cor) { d.cores[t.dataset.cor] = t.value; mudou(); }
    else if (t.dataset.cn != null && ev.type == "input") { d.categorias[+t.dataset.cn].nome = t.value; mudou(); }
    else if (t.dataset.e) { if (t.dataset.e == "slug") E.slug = t.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, ""); else E.ativo = t.checked; ST.sujo = true; const s = $("#bftst"); if (s) s.textContent = "Alterações não salvas"; if (t.dataset.e == "ativo") desenhaEditor(); }
  }
  window.BFTemas = { adm, cliente, fecha };
})();
