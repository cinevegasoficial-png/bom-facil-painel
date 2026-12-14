/* BOM FÁCIL · Temas
   BFTemas.adm(cfg)     → painel do adm: catálogo de temas, categorias, quem pode usar (todos / planos / clientes)
   BFTemas.cliente(cfg) → área do cliente: galeria (bloqueados com cadeado) + editor simples da loja com prévia ao vivo
   cfg = { api(path, body), subir(file), furl(id), toast(msg), planos:[{id,nome}], clientes:[{id,nome}], banco(), aoFechar() }
   Todo tema segue o mesmo formato de dados (window.TEMA): ver TEMAS-PADRAO.md */
(function () {
  const $ = s => document.querySelector(s);
  const nrm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const rid = () => Math.random().toString(36).slice(2, 9);
  const brl = v => "R$ " + (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const leP = v => { let s = String(v || "").replace(/[^\d,.]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = parseFloat(s); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };
  const fmP = v => v ? (+v).toFixed(2).replace(".", ",") : "";
  const IC = {
    busca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/></svg>',
    burger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 10.6a7.8 6.4 0 0 1 15.6 0Z"/><path d="M3.6 14c1.4 0 1.4-1 2.8-1s1.4 1 2.8 1 1.4-1 2.8-1 1.4 1 2.8 1 1.4-1 2.8-1 1.4 1 2.8 1"/><path d="M4.6 17h14.8v.4a2.6 2.6 0 0 1-2.6 2.6H7.2a2.6 2.6 0 0 1-2.6-2.6Z"/></svg>',
    pizza: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5 3.4 6.6a14.5 14.5 0 0 1 17.2 0Z"/><path d="M5.2 9.6a11 11 0 0 1 13.6 0"/><circle cx="10.4" cy="12" r="1.1"/><circle cx="13.8" cy="14.9" r="1.1"/></svg>',
    meio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><circle cx="15.2" cy="9.4" r="1.1"/><circle cx="16" cy="14" r="1.1"/><circle cx="13.6" cy="16.6" r=".9"/></svg>',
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
  const ESTILO = `.bft{position:fixed;inset:0;z-index:900;background:var(--bg);color:var(--t);overflow:auto;-webkit-overflow-scrolling:touch;animation:bftIn .22s ease-out}@keyframes bftIn{from{opacity:0;transform:translateY(8px)}}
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
.bft-cp{--cap:#ffc600;position:relative;display:block;aspect-ratio:9/12;background:radial-gradient(90% 60% at 50% 34%,color-mix(in srgb,var(--cap) 42%,transparent) 0,color-mix(in srgb,var(--cap) 12%,transparent) 45%,transparent 75%),linear-gradient(170deg,#1d1d22,#0c0c0f);overflow:hidden}
.bft-cp::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 18% 12%,rgba(255,255,255,.07),transparent 30%),radial-gradient(circle at 85% 80%,color-mix(in srgb,var(--cap) 18%,transparent),transparent 40%)}
.bft-cp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:22%;background:linear-gradient(transparent,var(--c));pointer-events:none}
.bft-cp>img{width:100%;height:100%;object-fit:cover;object-position:top}
/* capa automática: a loja de exemplo dentro de um celular, no tamanho real de tela (390 px) reduzido */
.bft-cel{position:absolute;left:50%;top:10%;width:62%;aspect-ratio:390/800;transform:translateX(-50%);padding:5px;border-radius:26px;background:#0a0a0c;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 26px 50px rgba(0,0,0,.55),0 0 60px color-mix(in srgb,var(--cap) 25%,transparent);transition:transform .35s cubic-bezier(.2,.9,.3,1)}
.bft-card:hover .bft-cel{transform:translateX(-50%) translateY(-6px)}
.bft-cel::before{content:"";position:absolute;top:9px;left:50%;width:26%;height:5px;border-radius:3px;background:#0a0a0c;transform:translateX(-50%);z-index:2}
.bft-cel .tela{position:relative;display:block;width:100%;height:100%;border-radius:21px;overflow:hidden;background:#fff}
.bft-cel iframe{position:absolute;left:0;top:0;width:390px;height:800px;border:0;transform-origin:0 0;transform:scale(var(--s,.4));pointer-events:none}
.bft-vp{position:absolute;left:50%;bottom:12px;z-index:3;transform:translate(-50%,6px);display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:999px;background:rgba(15,15,18,.78);border:1px solid rgba(255,255,255,.18);color:#fff;font-size:12.5px;font-weight:800;white-space:nowrap;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:.92;transition:opacity .2s,transform .2s,background .2s}
.bft-vp svg{width:16px;height:16px}.bft-card:hover .bft-vp{opacity:1;transform:translate(-50%,0)}.bft-vp:hover{background:var(--y);color:#111;border-color:var(--y)}
.bft-pvm{display:flex;flex-direction:column;align-items:center;gap:12px}
.bft-pvm .tx{text-align:center}.bft-pvm .tx b{font-size:17px}.bft-pvm .tx small{display:block;color:var(--m);font-size:12.5px;margin-top:2px}
.bft-ph2{width:min(375px,100%);height:min(68dvh,740px);padding:6px;border-radius:32px;background:#0a0a0c;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 20px 50px rgba(0,0,0,.5)}
.bft-ph2 iframe{width:100%;height:100%;border:0;border-radius:27px;background:#fff;display:block}
.bft-md>div:has(.bft-pvm){width:min(440px,100%)}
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
.bft-imgs>.bft-bnw{aspect-ratio:auto;border:0;background:none;display:grid;gap:6px}
.bft-bnw>div{position:relative;aspect-ratio:2.35/1;border-radius:12px;background:#000 center/cover no-repeat;border:1px solid var(--l)}
.bft-bnw>div.pc{aspect-ratio:3.6/1}
.bft-bnw em{position:absolute;left:6px;bottom:6px;padding:2px 7px;border-radius:6px;background:rgba(0,0,0,.65);color:#fff;font-style:normal;font-size:10px;font-weight:800}
.bft-bnd{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:8px;border-radius:12px;border:1px dashed var(--l);background:none;color:var(--t);font-size:11.5px;font-weight:800;cursor:pointer}
.bft-bnd svg{width:14px;height:14px}.bft-bnd small{width:100%;text-align:center;font-weight:600;color:var(--m);font-size:10.5px}
.bft-imgs>div{position:relative;aspect-ratio:2.35/1;border-radius:12px;background:#000 center/cover no-repeat;border:1px solid var(--l)}
.bft-imgs .tb{position:absolute;right:6px;top:6px;display:flex;gap:4px}.bft-imgs .tb button{width:28px;height:28px;border-radius:8px;border:0;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center;cursor:pointer}.bft-imgs .tb svg{width:14px;height:14px}
.bft-add{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:12px;border:1.5px dashed var(--l);background:none;color:var(--m);font-weight:800;cursor:pointer;margin-top:10px}.bft-add:hover{border-color:var(--y);color:var(--y)}
.bft-cat{border:1px solid var(--l);border-radius:14px;margin-top:10px;overflow:hidden}
.bft-cat .ch{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 12px;background:var(--c2)}.bft-cat .ch input{flex:1;min-width:0;border:0;background:none;color:var(--t);font:800 14px inherit;text-transform:uppercase;outline:none}
.bft-ib{width:32px;height:32px;border-radius:9px;border:1px solid var(--l);background:var(--c);color:var(--t);display:grid;place-items:center;cursor:pointer;flex:none}.bft-ib svg{width:15px;height:15px}.bft-ib:disabled{opacity:.35}
.bft-pr{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 12px;border-top:1px solid var(--l);cursor:pointer}.bft-pr:hover{background:color-mix(in srgb,var(--c2) 60%,transparent)}
.bft-pr .th{width:44px;height:44px;border-radius:10px;background:#000 center/contain no-repeat;display:grid;place-items:center;color:#777}.bft-pr .th svg{width:18px;height:18px}
.bft-pr b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bft-pr small{color:var(--m);font-size:12px}.bft-pr .vl{font-weight:900;font-size:13px;text-align:right}.bft-pr .es{font-size:10px;font-weight:800;color:#f87171}
.bft-esg{display:block;margin:5px 0 0 auto;padding:3px 9px;border-radius:999px;border:1px solid rgba(74,222,128,.35);background:rgba(74,222,128,.1);color:#4ade80;font:inherit;font-size:10.5px;font-weight:800;cursor:pointer;white-space:nowrap}.bft-esg.on{border-color:rgba(248,113,113,.4);background:rgba(248,113,113,.12);color:#f87171}
.bft-eq{color:var(--y);font-weight:800}
.bft-ptb{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.bft-ptb .b{flex:1;justify-content:center;min-width:140px}
.bft-pch{display:flex;gap:6px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:none}.bft-pch::-webkit-scrollbar{display:none}.bft-pch button{flex:none;display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid var(--l);background:var(--c2);color:var(--t);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.bft-pch button em{font-style:normal;font-size:11px;color:var(--m)}.bft-pch button.on{background:var(--y);border-color:var(--y);color:#111}.bft-pch button.on em{color:#111;opacity:.7}
.bft-irp{margin:10px 0}.bft-irp>svg:last-child{margin-left:auto;width:18px;height:18px;opacity:.6}
.bft-pvw{position:sticky;top:76px}
.bft-phone{width:100%;max-width:390px;margin:0 auto;aspect-ratio:9/18.5;border-radius:40px;padding:12px;background:#0a0a0c;border:1px solid #2a2a30;box-shadow:0 30px 60px rgba(0,0,0,.4)}
.bft-phone iframe{width:100%;height:100%;border:0;border-radius:30px;background:#fff}
.bft-pvw small{display:block;text-align:center;color:var(--m);font-size:12px;margin-top:10px}
.bft-ft{position:fixed;left:0;right:0;bottom:0;z-index:6;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--bg) 94%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-top:1px solid var(--l)}
.bft-ft>div{max-width:1180px;margin:0 auto;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bft-ft small{color:var(--m);font-size:13px}
.bft-tg{display:none;gap:6px}@media(max-width:980px){.bft-tg{display:flex}}.bft-tg button{padding:8px 12px;border-radius:10px;border:1px solid var(--l);background:var(--c);color:var(--t);font-weight:800;font-size:13px;cursor:pointer}.bft-tg button.on{background:var(--y);color:#111;border-color:var(--y)}
.bft-vdl{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#e4e4e7)}.bft-vdl span{flex:1;min-width:0}.bft-vdl b{display:block;font-size:13px}.bft-vdl small{display:block;font-size:12px;opacity:.7;word-break:break-all}.bft-vd{margin:2px 0 16px;padding:14px;border-radius:14px;border:1px solid var(--line,#e4e4e7)}.bft-vdh b{display:block;font-size:14px}.bft-vdh small{display:block;margin:3px 0 10px;font-size:12.5px;line-height:1.4;opacity:.7}.bft-dpl{max-height:280px;overflow:auto;border:1px solid var(--line,#e4e4e7);border-radius:12px;padding:4px}.bft-dpi{display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;cursor:pointer}.bft-dpi[hidden]{display:none}.bft-dpi:hover{background:rgba(127,127,127,.08)}.bft-dpi input{width:18px;height:18px;flex:none;accent-color:#25d366}.bft-dpi .th{width:38px;height:38px;flex:none;border-radius:8px;background:#f4f4f5 center/cover no-repeat;display:grid;place-items:center}.bft-dpi .th svg{width:16px;height:16px;opacity:.5}.bft-dpi b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bft-dpi small{display:block;font-size:11.5px;opacity:.65}#bftdpn{font-style:normal;font-weight:700;color:#16a34a;margin-left:6px}.bft-vderr{border-color:#e5484d!important;box-shadow:0 0 0 3px rgba(229,72,77,.18)}.bft-vdw{margin:-2px 0 8px;font-size:12px;font-weight:700;color:#e5484d}.bft-vdi{display:grid;grid-template-columns:40px 1fr 1fr 34px;gap:8px;align-items:center;margin-bottom:8px}.bft-vdi .in{min-width:0}.bft-vda{width:40px;height:40px;border-radius:50%;border:0;background:#25d366 center/cover no-repeat;color:#fff;font-weight:800;font-size:13px;cursor:pointer}.bft-vdx{width:34px;height:34px;border-radius:10px;border:0;background:transparent;display:grid;place-items:center;cursor:pointer;color:inherit;opacity:.6}.bft-vdx svg{width:16px;height:16px}@media(max-width:520px){.bft-vdi{grid-template-columns:40px 1fr 34px}.bft-vdi .in[data-vk="tel"]{grid-column:2/3}}.bft-sw{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:700;font-size:14px}.bft-sw input{width:44px;height:26px;appearance:none;-webkit-appearance:none;border-radius:13px;background:var(--c2);border:1px solid var(--l);position:relative;cursor:pointer;transition:background .2s}.bft-sw input::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}.bft-sw input:checked{background:#34d399;border-color:#34d399}.bft-sw input:checked::after{transform:translateX(18px)}
.bft-md{position:fixed;inset:0;z-index:960;display:grid;place-items:center;padding:16px;background:rgba(8,8,12,.6);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.bft-md>div{width:min(540px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:20px;border-radius:22px;background:var(--c);border:1px solid var(--l);color:var(--t)}
.bft-rph{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--m);background:linear-gradient(160deg,rgba(255,198,0,.14),transparent 70%)}.bft-rph svg{width:34px;height:34px;color:var(--y)}.bft-rph small{font-size:12px;font-weight:700}
.bft-rd .bft-cp img{object-fit:cover;object-position:top}
.bft-md>div:has(.bft-rv){width:min(560px,100%)}
.bft-rvc{position:relative;border-radius:16px;overflow:hidden;background:var(--bg);border:1px solid var(--l);aspect-ratio:4/5;max-height:340px;margin:0 auto 14px;width:min(100%,272px)}.bft-rvc img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.bft-rvx{position:absolute;top:10px;left:10px;display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:20px;background:rgba(0,0,0,.72);color:#ffc600;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}.bft-rvx svg{width:13px;height:13px}
.bft-rv h3{margin:0;font-size:20px;text-align:center}.bft-rv .sub{text-align:center;margin-bottom:14px}
.bft-rv .bft-lb{display:block;margin:16px 0 8px}
.bft-rvs{display:flex;flex-direction:column;gap:8px}
.bft-rvp{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--bg);border:1px solid var(--l)}.bft-rvp>span{width:26px;height:26px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,#ffc600,#f58a00);color:#111;font-weight:900;font-size:13px}.bft-rvp b{display:block;font-size:14px}.bft-rvp small{color:var(--m);font-size:12.5px}
.bft-dm{display:grid;grid-template-columns:150px 1fr;gap:14px;align-items:start}@media(max-width:440px){.bft-dm{grid-template-columns:1fr}.bft-dma{width:170px;margin:0 auto}}
.bft-dma{aspect-ratio:4/5;border-radius:14px;overflow:hidden;background:linear-gradient(170deg,#ffc600 0 34%,#fff 34%);color:#111;display:flex;flex-direction:column;align-items:center;padding:10px 8px;text-align:center;font-family:Montserrat,"Arial Black",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.bft-dma .tt{font-weight:900;font-size:12px;line-height:1.1;letter-spacing:.02em;text-transform:uppercase;min-height:28px;display:grid;place-items:center;overflow-wrap:anywhere}
.bft-dma .ft{flex:1;width:72%;margin:6px 0;border-radius:10px;background:#f4f4f6;display:grid;place-items:center;color:#c9c9d1;min-height:50px}.bft-dma .ft svg{width:30px;height:30px}
.bft-dma .nm{font-weight:800;font-size:11px;line-height:1.15;min-height:26px;overflow-wrap:anywhere}
.bft-dma .pr{display:flex;align-items:flex-start;gap:1px;color:#e11d48;font-weight:900;line-height:1;margin-top:2px}.bft-dma .pr small{font-size:10px;margin-top:4px}.bft-dma .pr b{font-size:30px}.bft-dma .pr sup{font-size:13px;margin-top:3px}
.bft-dma.pisca{animation:bftPs .35s ease-out}@keyframes bftPs{0%{transform:scale(.97);box-shadow:0 0 0 3px rgba(255,198,0,.6)}100%{transform:none}}
.bft-dmf .bft-f{margin-bottom:8px}
.bft-rvb{width:100%;justify-content:center;margin-top:18px}
.bft-plb{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:0 0 14px;padding:12px 14px;border-radius:14px;border:1px dashed rgba(255,198,0,.55);background:rgba(255,198,0,.06);color:var(--t)}
.bft-plb:hover{border-style:solid}.bft-plb svg{width:26px;height:26px;color:var(--y);flex:none}.bft-plb b{display:block;font-size:14px}.bft-plb small{display:block;color:var(--m);font-size:12px;margin-top:2px}
.bft-md>div:has(.bft-plh){width:min(620px,100%)}
.bft-plh{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.bft-imb{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:4px 0 2px}.bft-ims{padding:12px;border-radius:14px;border:1px solid var(--l);background:var(--c2)}.bft-ims b{display:block;font-size:22px;font-weight:900;line-height:1}.bft-ims small{display:block;margin-top:4px;font-size:11.5px;color:var(--m)}.bft-ims.er b{color:#ff6b6b}
.bft-plm{display:inline-flex;align-items:center;gap:6px;margin:8px 0 0;padding:0;border:0;background:none;color:var(--m);font:inherit;font-size:12.5px;font-weight:700;text-decoration:underline;cursor:pointer}.bft-plm svg{width:15px;height:15px}.bft-plh .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(255,198,0,.12);color:var(--y);flex:none}.bft-plh .ic svg{width:22px;height:22px}.bft-plh h3{margin:0;font-size:18px}.bft-plh small{color:var(--m);font-size:12px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bft-plf{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px}.bft-plf button{flex:none;border:1px solid var(--l);background:none;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:700;color:var(--m);display:flex;gap:6px;align-items:center}.bft-plf button.on{border-color:var(--y);color:var(--y)}.bft-plf em{font-style:normal;opacity:.8}
.bft-sg{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-2px 0 4px 42px}
.bft-sg em{font-style:normal;font-size:11px;font-weight:800;color:var(--m);text-transform:uppercase;letter-spacing:.04em}
.bft-sg button{max-width:100%;border:1px dashed rgba(255,198,0,.55);background:rgba(255,198,0,.06);color:var(--t);border-radius:10px;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;text-align:left;white-space:normal}
.bft-sg button b{color:var(--y);margin-left:4px;white-space:nowrap}
.bft-sg button:hover{border-style:solid;background:rgba(255,198,0,.14)}
.bft-pqw{position:relative;margin:0 0 12px}
.bft-pqw svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--m);pointer-events:none}
.bft-pqw .in{padding-left:36px}
.bft-avc{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}
.bft-avc label{display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--l);border-radius:12px;font-size:12.5px;font-weight:700}
.bft-avc input[type=color]{width:34px;height:34px;border:0;border-radius:8px;padding:0;background:none;flex:none;cursor:pointer}
.bft-avc small{display:block;font-weight:600;color:var(--m);font-size:11px}
.bft-avc small button{border:0;background:none;color:var(--y);font:inherit;padding:0;cursor:pointer;text-decoration:underline}
.bft-avb{padding:12px 14px;border:1px solid var(--l);border-radius:14px;margin-bottom:14px}
.bft-chs{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.bft-chs>button{padding:7px 12px;border-radius:999px;border:1px solid var(--l);background:var(--bg);color:var(--t);font-size:12.5px;font-weight:700;cursor:pointer}
.bft-chs>button.on{background:var(--y);border-color:var(--y);color:#111}
.bft-chn{display:flex;gap:6px;align-items:center;flex:1;min-width:220px}
.bft-chn .in{flex:1;min-width:0;padding:7px 10px}
.bft-pgn{display:flex;align-items:center;justify-content:center;gap:12px;padding:10px;border-top:1px solid var(--l);font-size:12.5px;color:var(--m)}
.bft-pgn b{color:var(--t)}
.bft-pgn .bft-ib:disabled{opacity:.35;cursor:default}
.bft-pll{display:flex;flex-direction:column;gap:6px;max-height:min(52vh,460px);overflow:auto}
.bft-plr{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--l);background:var(--bg);color:var(--t)}
.bft-plr:disabled{cursor:default;opacity:.7}.bft-plr.on{border-color:rgba(255,198,0,.6);background:rgba(255,198,0,.06)}
.bft-plr .ck{width:20px;height:20px;border-radius:6px;border:1.5px solid var(--l);flex:none;display:grid;place-items:center;color:#111}.bft-plr.on .ck{background:var(--y);border-color:var(--y)}.bft-plr .ck svg{width:14px;height:14px}.bft-plr:disabled .ck{border-color:transparent}
.bft-pend{font-style:normal;color:var(--y);font-weight:600}.bft-nvh{display:flex;gap:8px;align-items:flex-end;margin:0 0 8px;flex-wrap:wrap}.bft-nvh>input{flex:1;min-width:150px}.bft-nvh label{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--m)}.bft-nv .pr select{margin-top:3px;max-width:140px;font-size:11.5px;padding:3px 6px;border-radius:8px;border:1px solid var(--l);background:var(--bg);color:var(--t)}.bft-nv .ck{background:none;cursor:pointer}
.bft-plr .nm{flex:1;min-width:0}.bft-plr .nm b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bft-plr .nm small{display:block;color:var(--m);font-size:11.5px}
.bft-plr .pr{display:flex;flex-direction:column;align-items:flex-end;flex:none;font-size:13px}.bft-plr .pr s{color:var(--m);font-size:11.5px}.bft-plr.alt .pr b{color:var(--g)}.bft-plr.dup .pr b{color:var(--y)}.bft-plr .pr em{font-style:normal;color:var(--r);font-size:12px;font-weight:700}
.bft-plft{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:14px}
.bft-md h3{margin:0 0 4px;font-size:18px}.bft-md .sub{color:var(--m);font-size:13px;margin-bottom:12px;line-height:1.5}
.bft-chk{display:grid;gap:6px;margin-top:6px;max-height:220px;overflow:auto}.bft-chk label{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--l);border-radius:12px;font-size:14px;cursor:pointer;color:var(--t)}.bft-chk input{width:18px;height:18px;accent-color:#f58a00}
.bft-bg{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin-top:10px;max-height:46dvh;overflow:auto}.bft-bg button{display:flex;flex-direction:column;border:1px solid var(--l);border-radius:12px;background:var(--c2);color:var(--t);padding:0;overflow:hidden;cursor:pointer;text-align:left}.bft-bg .ph{position:relative;aspect-ratio:1;background:#fff}.bft-bg img{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);object-fit:contain}.bft-bg b{font-size:11px;padding:6px 7px 8px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bft-fp{display:flex;gap:12px;align-items:center;margin-top:10px}.bft-fp .th{width:84px;height:84px;border-radius:14px;background:#000 center/contain no-repeat;display:grid;place-items:center;color:#777;flex:none}.bft-fp .th svg{width:26px;height:26px}
.bft-vz{padding:30px 10px;text-align:center;color:var(--m)}
.bft-hint{color:var(--m);font-size:12.5px;line-height:1.45;margin-top:8px}
.bft-toast{position:fixed;left:50%;top:16px;transform:translate(-50%,-12px);z-index:1200;max-width:min(520px,calc(100% - 24px));padding:12px 18px;border-radius:16px;background:#fff;color:#111;font-weight:700;font-size:14px;line-height:1.4;text-align:center;box-shadow:0 12px 36px rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}.bft-toast.on{opacity:1;transform:translate(-50%,0)}
.bft-ft small.erro{color:#f87171;font-weight:800}
.bft-tams{display:grid;gap:8px;margin-top:10px}.bft-tam{display:grid;grid-template-columns:minmax(0,1fr) 92px 38px;gap:8px;align-items:center}.bft-tam .bft-ib{width:38px;height:38px}
.bft-tamh span{font-size:11.5px;font-weight:700;color:var(--m);margin-bottom:-4px}
.bft-pv1{display:flex;align-items:flex-start;gap:2px;font-weight:900;color:#ff6b3d;font-size:12px;margin-bottom:6px}.bft-pv1 b{font-size:28px;line-height:.8}.bft-pv1 sup{font-size:13px;font-weight:900}
.bft-pv2{display:block;font-weight:800;color:#ff6b3d;font-size:16px;margin-bottom:6px}
.bft-pv3{display:block;width:46px;height:46px;border-radius:12px;background:linear-gradient(135deg,#f0a35e,#c4462a);margin-bottom:6px}
.bft-sep{height:1px;background:var(--l);margin:18px 0 14px}
.bft-sw svg{width:20px;height:20px;color:var(--y);flex:none}
.bft-rgr{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.bft-rgr button{display:flex;flex-direction:column;gap:4px;padding:12px;border-radius:14px;border:1.5px solid var(--l);background:var(--c2);color:var(--t);text-align:left;cursor:pointer}.bft-rgr button b{font-size:13.5px}.bft-rgr button small{font-size:12px;color:var(--m)}.bft-rgr button.on{border-color:var(--y);box-shadow:0 0 0 3px rgba(255,198,0,.16)}
@media(max-width:420px){.bft-rgr{grid-template-columns:1fr}}
.bft-ctp{display:flex;align-items:center;gap:10px;padding:10px 12px;border-top:1px solid var(--l);cursor:pointer}.bft-ctp input{width:18px;height:18px;accent-color:#ffc600;flex:none}.bft-ctp svg{width:20px;height:20px;color:var(--y);flex:none}.bft-ctp b{display:block;font-size:13px}.bft-ctp small{display:block;font-size:11.5px;color:var(--m)}
.bft-pts{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.bft-mod{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:rgba(255,198,0,.1);border:1px solid rgba(255,198,0,.35);font-size:13px;line-height:1.45;margin-bottom:6px}.bft-mod svg{width:20px;height:20px;color:var(--y);flex:none;margin-top:1px}
.bft-ests{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px;margin-top:8px}
.bft-est{display:flex;flex-direction:column;gap:6px;padding:6px 6px 8px;border-radius:14px;border:1.5px solid var(--l);background:var(--c2);color:var(--t);cursor:pointer;font-weight:800;font-size:12px;text-align:center}
.bft-est.on{border-color:var(--y);box-shadow:0 0 0 3px rgba(255,198,0,.18)}
.bft-est .mk{display:block;border-radius:9px;overflow:hidden;height:74px;border:1px solid rgba(127,127,127,.25);text-align:left}
.bft-est .tp{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:5px;height:20px}.bft-est .tp i{width:10px;height:10px;border-radius:3px}.bft-est .tp u{width:26px;height:6px;border-radius:2px;background:rgba(255,255,255,.85)}
.bft-est>span:last-child{display:block;font-size:14px}.bft-est small{display:block;font-size:11.5px;font-weight:600;color:var(--m);margin-top:2px}
.bft-ests{grid-template-columns:repeat(2,minmax(0,1fr))}.bft-est .mk{height:96px}
.bft-sug{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.bft-sug button{width:30px;height:30px;border-radius:50%;border:2px solid var(--c);box-shadow:0 0 0 1px var(--l);cursor:pointer;padding:0}.bft-sug button:hover{transform:scale(1.1)}
.bft-fino{margin-top:20px;border-top:1px solid var(--l);padding-top:14px}.bft-fino>summary{cursor:pointer;font-size:13px;font-weight:800;color:var(--t);list-style:none}.bft-fino>summary::before{content:"+ ";color:var(--y)}.bft-fino[open]>summary::before{content:"− "}
.bft-est .ln{display:block;height:3px}.bft-est .cd{display:block;margin:6px 6px 4px;height:18px;border-radius:5px}.bft-est .pr{display:block;padding:0 6px;font-weight:900;font-size:11px}
.bft-grp{margin-top:16px}.bft-grp>h4{margin:0 0 6px;font-size:12px;font-weight:800;color:var(--m);text-transform:uppercase;letter-spacing:.06em}
.bft-cr{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--l);border-radius:14px;background:var(--c2);cursor:pointer;margin-top:6px;transition:border-color .2s}.bft-cr:hover{border-color:var(--y)}
.bft-cr .sw{position:relative;width:38px;height:38px;border-radius:11px;flex:none;border:1px solid rgba(127,127,127,.4);overflow:hidden}.bft-cr .sw input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0}
.bft-cr .tx{flex:1;min-width:0}.bft-cr b{display:block;font-size:14px}.bft-cr small{display:block;color:var(--m);font-size:12px;line-height:1.35;margin-top:1px}.bft-cr em{font-style:normal;font-size:12px;font-weight:700;color:var(--m);font-family:ui-monospace,monospace}
.bft-rg{display:flex;align-items:center;gap:12px;margin-top:6px}.bft-rg input{flex:1;accent-color:#ffc600}.bft-rg b{min-width:48px;text-align:right;font-size:14px}
.bft-ft .b.pend{animation:bftPend 1.6s ease-in-out infinite}@keyframes bftPend{50%{box-shadow:0 0 0 6px rgba(255,198,0,.25)}}
.bft-ft small.pend{color:var(--y);font-weight:800}`;
  let css = false;
  function estilo() { if (window.BFArte && BFArte.estilos) BFArte.estilos(); if (css) return; css = true; const s = document.createElement("style"); s.textContent = ESTILO; document.head.appendChild(s); }
  let ST = null;
  /* aviso próprio, por cima da tela de temas (o aviso do painel fica atrás dela) */
  let tt0 = null;
  const toast = m => { let e = $(".bft-toast"); if (!e) { e = document.createElement("div"); e.className = "bft-toast"; document.body.appendChild(e); } e.textContent = m; e.classList.add("on"); clearTimeout(tt0); tt0 = setTimeout(() => e.classList.remove("on"), 4200); };
  function ocupado(t, sub, frac) { let o = $(".bfa-busy"); if (t === null) { if (o) o.remove(); return; } if (!o) { o = document.createElement("div"); o.className = "bfa-busy"; o.innerHTML = '<div><div class="bfa-spin"></div><b></b><small></small><div class="bfa-bar" style="display:none"><i></i></div></div>'; document.body.appendChild(o); } o.querySelector("b").textContent = t || ""; o.querySelector("small").textContent = sub || ""; const br = o.querySelector(".bfa-bar"); if (br) { br.style.display = frac == null ? "none" : ""; if (frac != null) br.querySelector("i").style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%"; } }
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
  async function subirImg(f, max) { const r = window.BFFoto ? await BFFoto.prep(f, { max: max || 1400, aparar: false, q: .86 }) : { blob: f }; const up = await ST.cfg.subir(new File([r.blob], "img.webp", { type: r.blob.type || f.type })); return up.id; }
  /* código-fonte do tema (do site ou enviado pelo adm) */
  const FONTES = {};
  async function fonte(t) { const k = t.arquivo || t.caminho; if (FONTES[k]) return FONTES[k]; const url = t.arquivo ? ST.cfg.furl(t.arquivo) : t.caminho; const h = await (await fetch(url)).text(); FONTES[k] = h; return h; }
  const comDados = (h, dados) => { const sc = "<script>window.TEMA=" + JSON.stringify(dados).replace(/</g, "\\u003c") + ";<\/script>"; return /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + sc) : sc + h; };
  const capaHtml = t => (t.capa ? `<img src="${ST.cfg.furl(t.capa)}" alt="" loading="lazy">` : `<span class="bft-cel"><span class="tela"><iframe data-capa="${esc(t.id)}" tabindex="-1" aria-hidden="true" loading="lazy"></iframe></span></span>`) + `<span class="bft-vp" data-k="tprev" data-v="${esc(t.id)}">${IC.olho}Ver prévia</span>`;
  /* o celular da capa mostra a tela em 390 px, reduzida para caber no cartão */
  function escalaCapas() { document.querySelectorAll(".bft-cel .tela").forEach(el => { const f = el.querySelector("iframe"); if (f && el.clientWidth) f.style.setProperty("--s", el.clientWidth / 390); }); }
  addEventListener("resize", () => requestAnimationFrame(escalaCapas));
  const corTema = h => { const m = h.match(/<meta[^>]+name=["']bf-capa-cor["'][^>]+content=["'](#[0-9a-f]{6})["']/i) || h.match(/--pri:\s*(#[0-9a-f]{6})/i); return m ? m[1] : ""; };
  async function previa(id) {
    const L = ST.modo == "cli" ? ST.D.temas : ST.T.itens, t = L.find(x => x.id == id); if (!t) return;
    const cli = ST.modo == "cli";
    md(`<div class="bft-pvm"><div class="tx"><b>Tema ${esc(t.nome)}</b><small>Modelo de exemplo · navegue e toque nos produtos</small></div><div class="bft-ph2"><iframe id="bftpvx" title="Prévia do tema"></iframe></div>
      <div class="bft-row" style="width:100%"><button class="b g" data-k="mdx">Fechar</button><span class="bft-sp"></span>${cli ? (t.liberado ? `<button class="b" data-k="ced" data-v="${esc(t.id)}">${IC.edit}Usar este tema</button>` : `<button class="b g" data-k="clock" data-v="${esc(t.id)}">${IC.lock}Ver como liberar</button>`) : ""}</div></div>`);
    try { const f = $("#bftpvx"); if (f) f.srcdoc = await fonte(t); } catch (e) { toast("Não consegui abrir a prévia"); }
  }
  async function pintaCapas(L) { escalaCapas(); for (const t of L) { const f = document.querySelector(`iframe[data-capa="${CSS.escape(t.id)}"]`), cp = f ? f.closest(".bft-cp") : document.querySelector(`.bft-vp[data-v="${CSS.escape(t.id)}"]`); try { const h = await fonte(t), c = corTema(h); if (cp && c) (cp.closest ? cp.closest(".bft-cp") || cp : cp).style.setProperty("--cap", c); if (f && !f.srcdoc) f.srcdoc = h; } catch (e) { } } escalaCapas(); }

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
  function janelaTema(t, manter) {
    const T = ST.T, novo = !t || !t.id || !T.itens.some(x => x.id == t.id); t = t ? (manter ? t : clone(t)) : { id: "", nome: "", cat: ST.cat || (T.cats[0] || {}).id, caminho: "", arquivo: "", capa: "", desc: "", todos: false, planos: [], clientes: [] }; ST.tt = t;
    md(`<h3>${novo ? "Adicionar tema" : "Editar tema"}</h3><div class="sub">O arquivo do tema segue o padrão (TEMAS-PADRAO.md). Os clientes veem todos os temas; os que não forem liberados aparecem com cadeado.</div>
      <div class="bft-f"><label>Nome</label><input class="in" data-tt="nome" value="${esc(t.nome)}" placeholder="Ex.: Mercado, Açaí Roxo"></div>
      <div class="bft-f"><label>Categoria</label><select class="in" data-tt="cat">${T.cats.map(k => `<option value="${esc(k.id)}"${k.id == t.cat ? " selected" : ""}>${esc(k.nome)}</option>`).join("")}</select></div>
      <div class="bft-f"><label>Formato (para modelos de Redes sociais)</label><select class="in" data-tt="formato">${[["instagram", "Instagram (feed)"], ["stories", "Stories"], ["whatsapp", "WhatsApp"]].map(([k, n]) => `<option value="${k}"${(t.formato || "instagram") == k ? " selected" : ""}>${n}</option>`).join("")}</select><div class="bft-hint">Redes sociais: envie o HTML editável da arte (padrão em REDES-PADRAO.md) e uma capa. Libere para os clientes de quem é o modelo.</div></div>
      <div class="bft-f"><label>Descrição curta</label><input class="in" data-tt="desc" value="${esc(t.desc)}" placeholder="O que esse tema tem de especial"></div>
      <div class="bft-f"><label>Arquivo do tema</label><div class="bft-row">${t.caminho ? `<span class="bft-hint" style="margin:0">Tema do site: ${esc(t.caminho)}</span>` : `<button class="b g sm" data-k="tarq">${IC.up}${t.arquivo ? "Trocar o HTML" : "Enviar o HTML do tema"}</button>${t.arquivo ? `<span class="bft-hint" style="margin:0">HTML enviado ✓</span>` : ""}`}</div></div>
      <div class="bft-f"><label>Capa (opcional)</label><div class="bft-row"><button class="b g sm" data-k="tcapa">${IC.img}${t.capa ? "Trocar capa" : "Enviar uma imagem"}</button>${t.capa ? `<button class="b g sm" data-k="tcapax">Usar a prévia do tema</button>` : `<span class="bft-hint" style="margin:0">Sem capa: aparece a prévia do próprio tema</span>`}</div></div>
      <div class="bft-f" style="margin-top:16px"><label>Quem pode usar</label><label class="bft-sw" style="margin-top:6px"><input type="checkbox" data-tt="todos"${t.todos ? " checked" : ""}>Liberado para todos os clientes</label></div>
      <div class="bft-f"><label>Liberado a partir dos planos</label><div class="bft-chk">${(ST.cfg.planos || []).map(p => `<label><input type="checkbox" data-ttp="${esc(p.id)}"${t.planos.includes(p.id) ? " checked" : ""}>${esc(p.nome)}</label>`).join("") || `<span class="bft-hint">Cadastre planos em Planos.</span>`}</div></div>
      <div class="bft-f"><label>Liberado também para estes clientes</label><div class="bft-chk">${(ST.cfg.clientes || []).map(c => `<label><input type="checkbox" data-ttc="${esc(c.id)}"${t.clientes.includes(c.id) ? " checked" : ""}>${esc(c.nome)}</label>`).join("")}</div></div>
      <div class="bft-row" style="margin-top:16px">${!novo && t.cat != "redes" ? `<button class="b g sm" data-k="tver">${IC.olho}Ver o tema</button>${!t.caminho ? `<button class="b g sm" data-k="tdel">${IC.del}Apagar</button>` : ""}` : ""}<span class="bft-sp"></span><button class="b g" data-k="mdx">Cancelar</button><button class="b" data-k="tsalva">Salvar</button></div>`);
  }

  /* ================= CLIENTE ================= */
  const DADOS0 = () => ({ loja: { nome: "", logo: "", logoTam: 100, whatsapp: "", endereco: "", instagram: "" }, cores: { pri: "#ff6b00", preco: "#ff6b00", topo: "#0b0b0c", fundo: "#141416", texto: "#f4f4f5", menuFundo: "#222225", menuIcone: "#ff6b00", carroFundo: "#222225", carroIcone: "#ff6b00", logoFundo: "#0b0b0c", logoFundoComImagem: false }, banners: [], destaques: [], categorias: [{ nome: "Ofertas", produtos: [] }] });
  /* cores agrupadas por parte da loja (a mesma cor pode valer para mais de um campo: ex. os dois botões do topo) */
  const GRUPOS = [
    ["Topo e rodapé", [["topo", "Fundo do topo", "Barra de cima e rodapé"], ["menuFundo,carroFundo", "Botões do topo", "Fundo dos botões de menu e carrinho"], ["menuIcone,carroIcone", "Ícones dos botões", "O desenho dentro dos botões"], ["logoFundo", "Fundo do logo", "Quadro atrás do logo"]]],
    ["Destaques e preços", [["pri", "Cor principal", "Faixa do topo, categorias, cartão de promoção e botões"], ["preco", "Preço", "Valor dos produtos e etiqueta (CX / -9%)"], ["zap", "Botão do WhatsApp", "Enviar pedido e escolha do vendedor"]]],
    ["Página", [["fundo", "Fundo da página", "Atrás da lista de produtos"], ["texto", "Texto", "Nome e descrição dos produtos"]]],
    ["Cartões dos produtos", [["cartaoFundo", "Fundo do cartão", "Caixa de cada produto"], ["cartaoTexto", "Texto do cartão", "Nome e detalhes dentro do cartão"]], "m2"],
    ["Selos", [["seloFundo", "Fundo dos selos", "Embalagem discreta, compra sigilosa…"], ["seloTexto", "Texto dos selos", "Escrita dos selos"]], "m2"],
  ];
  /* onde cada cor aparece na prévia (para piscar ao escolher) */
  const M2 = ["sexshop", "joias", "roupas"];
const ONDE = { zap: ".cta.zap", cartaoFundo: ".cd", cartaoTexto: ".cd h3,.cd h4", seloFundo: ".selos div", seloTexto: ".selos b", topo: ".topo,.rod", menuFundo: ".bt-q", menuIcone: ".bt-q svg", logoFundo: ".topo .logo", pri: ".dc,.chips button.on,.cat>h2", preco: ".pd .preco", fundo: ".app", texto: ".pd h4" };
  /* dois estilos-base (claro e escuro); a cor da marca do cliente entra por cima (botões, destaques, preço) */
  const ESTILOS = [
    { n: "Claro", s: "Fundo branco, limpo e elegante", c: m => ({ pri: m, preco: m, topo: "#ffffff", fundo: "#ffffff", texto: "#17171a", menuFundo: "#f2f2f4", menuIcone: "#17171a", carroFundo: "#f2f2f4", carroIcone: "#17171a", logoFundo: "#ffffff" }) },
    { n: "Escuro", s: "Fundo preto, sofisticado e marcante", c: m => ({ pri: m, preco: m, topo: "#0b0b0c", fundo: "#141416", texto: "#f4f4f5", menuFundo: "#222225", menuIcone: m, carroFundo: "#222225", carroIcone: m, logoFundo: "#0b0b0c" }) },
  ];
  const luz = h => { const n = parseInt(String(h || "#000").slice(1), 16) || 0; return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  const estAtivo = c => luz(c.fundo || "#ffffff") < .5 ? 1 : 0;
  const SUGEST = ["#ff6b00", "#e11d48", "#ffc600", "#16a34a", "#2563eb", "#7c3aed", "#0f766e", "#c2410c"];
  function cliente(cfg) {
    abreTela(cfg, desenhaCli); ST.modo = "cli"; ST.D = null; ST.cat = ""; desenhaCli();
    cfg.api("/cliente/loja", {}).then(D => { if (!ST) return; ST.D = D; if ((cfg.editar || cfg.produtos) && D.loja && D.loja.tema && D.temas.some(t => t.id == D.loja.tema)) abreEditor(D.loja.tema); else { if (cfg.produtos) toast("Escolha primeiro o tema da sua loja. Depois, os produtos ficam aqui"); desenhaCli(); } }).catch(x => toast(x.message || "Não consegui abrir os temas"));
  }
  const LOCALH = /^(127\.0\.0\.1|localhost)$/;
  const urlLoja = slug => LOCALH.test(location.hostname) ? location.origin + location.pathname.replace(/[^/]*$/, "") + "t/" + slug : "https://catalogos.cinevegas.com.br/" + slug;
  function desenhaCli() {
    if (ST.ed) return desenhaEditor();
    const D = ST.D, el = ST.el;
    const head = `<div class="bft-hd"><button class="bft-x" data-k="fechar" aria-label="Voltar">${IC.back}</button><div style="flex:1;min-width:0"><h2>Temas</h2><small>${ST.cfg.equipe ? `<b class="bft-eq">Loja de ${esc(ST.cfg.equipe)}</b> · escolha o tema` : "Escolha o visual da sua loja e edite tudo por aqui"}</small></div></div>`;
    if (!D) { el.innerHTML = head + `<div class="bft-w"><div class="bft-vz"><div class="bfa-spin" style="margin:0 auto"></div></div></div>`; return; }
    const L = D.temas.filter(t => !ST.cat || t.cat == ST.cat), lj = D.loja, ta = lj && D.temas.find(t => t.id == lj.tema);
    el.innerHTML = head + `<div class="bft-w">
      ${lj && ta ? `<div class="bft-sua"><span class="ic">${IC.loja}</span><div style="flex:1;min-width:200px"><b>Sua loja · tema ${esc(ta.nome)}</b><small>${lj.ativo && lj.slug ? `No ar em <a href="${esc(urlLoja(lj.slug))}" target="_blank" rel="noopener">${esc(urlLoja(lj.slug))}</a>` : "Fora do ar · ligue em Publicar quando quiser"}</small></div><button class="b" data-k="ced" data-v="${esc(ta.id)}">${IC.edit}Editar minha loja</button></div>` : ""}
      <div class="bft-cats"><button class="${ST.cat ? "" : "on"}" data-k="tcat" data-v="">Todos</button>${D.cats.map(k => `<button class="${k.id == ST.cat ? "on" : ""}" data-k="tcat" data-v="${esc(k.id)}">${esc(k.nome)}</button>`).join("")}</div>
      <div class="bft-g">${L.map(t => `<button class="bft-card${t.cat == "redes" ? " bft-rd" : ""}" data-k="${t.cat == "redes" ? "rver" : t.liberado ? "ced" : "clock"}" data-v="${esc(t.id)}"><span class="bft-cp">${t.cat == "redes" ? capaRedes(t) : capaHtml(t)}${(t.cat == "redes" ? t.usando : lj && lj.tema == t.id) ? `<span class="bft-uso">Em uso</span>` : ""}${t.liberado ? "" : `<span class="bft-lk"><div><span>${IC.lock}</span><em>${t.cat == "redes" ? "Exclusivo" : t.planos.length ? "Plano " + esc(t.planos.join(" / ")) : "Bloqueado"}</em></div></span>`}</span><span class="bd"><b>${esc(t.nome)}</b><small>${esc(t.desc || "")}</small></span></button>`).join("") || `<div class="bft-vz">Nenhum tema nesta categoria.</div>`}</div></div>`;
    pintaCapas(L.filter(t => t.cat != "redes"));
  }
  /* ===== Redes sociais: modelos de arte exclusivos (o cliente vê todos; usa só os liberados para ele) ===== */
  const FMT = { instagram: "Instagram (feed)", stories: "Stories", whatsapp: "WhatsApp" };
  const capaRedes = t => t.capa ? `<img src="${ST.cfg.furl(t.capa)}" alt="" loading="lazy">` : `<span class="bft-rph">${t.liberado ? `${IC.img}<small>Modelo de redes sociais</small>` : ""}</span>`;
  function redesVer(t) {
    const p = (n, a, b) => `<div class="bft-rvp"><span>${n}</span><div><b>${a}</b><small>${b}</small></div></div>`;
    md(`<div class="bft-rv"><div class="bft-rvc">${capaRedes(t)}${t.liberado ? "" : `<span class="bft-rvx">${IC.lock}Exclusivo</span>`}</div>
      <h3>${esc(t.nome)}</h3><div class="sub">Modelo para ${FMT[t.formato] || "redes sociais"}${t.desc ? " · " + esc(t.desc) : ""}</div>
      <label class="bft-lb">Como funciona</label>
      <div class="bft-rvs">${p(1, "Troque o que quiser", "Título, nome do produto, preço e foto: toque e altere.")}${p(2, "Ou envie a planilha", "Os preços mudam sozinhos, com a mesma conferência do encarte.")}${p(3, "Gere a imagem e poste", "A arte sai pronta, no tamanho certo, para baixar ou compartilhar.")}</div>
      <label class="bft-lb">Experimente aqui</label>
      <div class="bft-dm"><div class="bft-dma" id="bftdm"><div class="tt" data-dm="t">OFERTA DE ATACADO</div><div class="ft">${IC.img}</div><div class="nm" data-dm="n">Arroz Tipo 1 5kg</div><div class="pr"><small>R$</small><b data-dm="p">24</b><sup data-dm="c">,90</sup></div></div>
        <div class="bft-dmf"><div class="bft-f"><label>Título</label><input class="in" data-dmi="t" value="OFERTA DE ATACADO" maxlength="28"></div><div class="bft-f"><label>Produto</label><input class="in" data-dmi="n" value="Arroz Tipo 1 5kg" maxlength="34"></div><div class="bft-f"><label>Preço</label><input class="in" data-dmi="p" value="24,90" inputmode="decimal" maxlength="9"></div><div class="bft-hint" style="margin:0">É assim no modelo de verdade: você troca e a arte muda na hora.</div></div></div>
      ${t.liberado ? `<button class="b bft-rvb" data-k="rusar" data-v="${esc(t.id)}">${IC.edit}${t.usando ? "Abrir o meu modelo" : "Usar este modelo"}</button>`
        : `<button class="b bft-rvb" data-k="rsol" data-v="${esc(t.id)}">Solicitar o meu</button><div class="bft-hint" style="text-align:center;margin-top:8px">Modelo exclusivo: a nossa equipe cria um como este para a sua loja e libera aqui para você.</div>`}
      <button class="b g bft-rvb" data-k="mdx" style="margin-top:8px">Fechar</button></div>`);
    const m = $(".bft-md"); if (!m) return;
    m.querySelectorAll("[data-dmi]").forEach(i => i.oninput = () => { const k = i.dataset.dmi, v = i.value;
      if (k == "p") { const [r, c] = v.replace(/[^\d,]/g, "").split(","); m.querySelector('[data-dm="p"]').textContent = r || "0"; m.querySelector('[data-dm="c"]').textContent = "," + String(c || "00").padEnd(2, "0").slice(0, 2); }
      else m.querySelector(`[data-dm="${k}"]`).textContent = v || " ";
      const a = $("#bftdm"); if (a) { a.classList.remove("pisca"); void a.offsetWidth; a.classList.add("pisca"); } });
  }
  function abreEditor(tid) {
    const D = ST.D, t = D.temas.find(x => x.id == tid); if (!t) return;
    const lj = D.loja || {}, dados = lj.dados ? clone(lj.dados) : DADOS0();
    if (!lj.dados) dados.loja.nome = (ST.cfg.nomeLoja || "");
    ST.ed = { modo: ST.cfg.produtos ? "prod" : "tema", t, dados, slug: lj.slug || "", ativo: lj.dados ? !!lj.ativo : false, sec: "loja", ver: false, nicho: "", exemplo: null }; ST.sujo = !lj.dados || lj.tema != tid;
    desenhaEditor(); prever(true);
    /* tema de nicho (ex.: pizzaria): lê o nicho e o modelo de exemplo do próprio HTML do tema */
    fonte(t).then(h => {
      const E = ST && ST.ed; if (!E || E.t !== t) return;
      const m = h.match(/<meta[^>]+name=["']bf-nicho["'][^>]+content=["']([a-z0-9-]+)["']/i); E.nicho = m ? m[1] : "";
      const x = h.match(/<script[^>]+id=["']bf-exemplo["'][^>]*>([\s\S]*?)<\/script>/i); try { E.exemplo = x ? JSON.parse(x[1]) : null; } catch (e) { E.exemplo = null; }
      if (E.nicho == "pizzaria" && E.exemplo) {
        if (!lj.dados) { usaModelo(); E.modelo = true; }
        else if (!E.dados.pizza) E.dados.pizza = clone(E.exemplo.pizza || PIZZA0());
        E.sec = lj.dados ? E.sec : "pizza";
      }
      if (E.nicho == "hamburgueria" && E.exemplo) {
        if (!lj.dados) { usaModelo(); E.modelo = true; }
        else if (!E.dados.extras) E.dados.extras = clone(E.exemplo.extras || EXTRAS0());
        E.sec = lj.dados ? E.sec : "extras";
      }
      if (E.nicho && !NICHO_FIXO.includes(E.nicho) && E.exemplo && !lj.dados) { usaModelo(); E.modelo = true; E.sec = "cat"; }
      desenhaEditor();
    }).catch(() => { });
  }
  const PIZZA0 = () => ({ tamanhos: [{ id: "p", nome: "Pequena", fatias: 4 }, { id: "m", nome: "Média", fatias: 6 }, { id: "g", nome: "Grande", fatias: 8 }], meio: true, regra: "media", adicional: 0 });
  const NICHO_FIXO = ["pizzaria", "hamburgueria"];
  const EXTRAS0 = () => ({ titulo: "Turbine seu lanche", max: 0, itens: [] });
  /* modelo de exemplo do tema: troca cardápio, destaques e regras; mantém logo, nome, WhatsApp e endereço */
  function usaModelo() { const E = ST.ed, x = clone(E.exemplo), d = E.dados; d.categorias = x.categorias || []; d.destaques = x.destaques || []; if (x.pizza) d.pizza = x.pizza; if (x.extras) d.extras = x.extras; if (x.cores && !d.loja.logo && !(ST.D.loja && ST.D.loja.dados)) d.cores = { ...d.cores, ...x.cores }; if (!d.loja.validade && x.loja && x.loja.validade) d.loja.validade = x.loja.validade; }
  const ehPizza = c => c && c.tipo == "pizza";
  const ehExtras = c => c && c.tipo == "extras";
  /* textos de exemplo da capa, por nicho */
  const FOTO_CAPA = ["roupas"], VARIACOES = ["roupas", "sexshop"], SUBCAT = ["sexshop"];
  const CAPA = { pizzaria: ["Feita na hora,", "direto do forno.", "Escolha o tamanho, monte meio a meio e peça pelo WhatsApp."], hamburgueria: ["Smash na chapa,", "do seu jeito.", "Escolha seu lanche, turbine com adicionais e peça pelo WhatsApp."], sexshop: ["Prazer sem", "pressa.", "Embalagem sem identificação e pedido direto pelo WhatsApp."], joias: ["Brilho que", "fica para sempre.", "Joias e relógios com garantia, embalagem para presente e pedido pelo WhatsApp."], roupas: ["Estilo que", "fala por você.", "Roupas, relógios e acessórios masculinos com troca fácil e pedido pelo WhatsApp."] };
  const aPartirP = (p, d) => { const v = Object.values(p.precos || {}).filter(n => n > 0); return v.length ? Math.min(...v) : p.preco; };
  function voltaGaleria() { if (ST.ed && ST.ed.modo == "prod" && ST.cfg.produtos) return fecha(); if (ST.sujo && !confirm("Sair do editor sem salvar?")) return; ST.ed = null; ST.sujo = false; desenhaCli(); }
  const sec = (k, ic, t, s, ct) => `<div class="bft-sec${ST.ed.sec == k ? " on" : ""}"><button data-k="csec" data-v="${k}"><span class="ic">${ic}</span><span class="sp"><b>${t}</b><small>${s}</small></span><span class="sta">${IC.seta}</span></button><div class="ct">${ct}</div></div>`;
  const thumb = id => id ? `style="background-image:url(${ST.cfg.furl(id)})"` : "";
  /* ===== tela Produtos: categorias e produtos (separada da aparência da loja) ===== */
  function prodHtml(d, cats, pzOn, exOn) {
    const E = ST.ed, pc = ST.pcat, nP = d.categorias.reduce((a, c) => a + c.produtos.length, 0), fixo = NICHO_FIXO.includes(E.nicho);
    const chips = d.categorias.length > 1 ? `<div class="bft-pch">${[["", "Todas", nP, pc == null]].concat(d.categorias.map((c, ci) => [ci, c.nome || "Sem nome", c.produtos.length, pc === ci])).map(([v, t, n, on]) => `<button class="${on ? "on" : ""}" data-k="pcat" data-v="${v}">${esc(t)}<em>${n}</em></button>`).join("")}</div>` : "";
    return `${ST.cfg.produtos ? "" : `<button class="bft-plm" data-k="cmodo" data-v="tema" style="margin:0 0 12px">${IC.back}Voltar para a aparência da loja</button>`}
      <div class="bft-ptb"><button class="b" data-k="pnovo" style="flex-basis:100%">${IC.plus}${E.nicho == "pizzaria" ? "Novo sabor" : E.nicho == "hamburgueria" ? "Novo lanche" : "Novo produto"}</button><button class="b g" data-k="ccadd">${IC.plus}Nova categoria</button><button class="b g" data-k="cplan">${IC.sheet}Planilha</button></div>
      ${chips}
      ${E.nicho == "pizzaria" || d.categorias.some(ehPizza) ? sec("pizza", IC.pizza, "Pizzas", pzResumo(d), pizzaHtml(d)) : ""}
      ${E.nicho == "hamburgueria" ? sec("extras", IC.burger, "Adicionais", exResumo(d), extrasHtml(d)) : ""}
      ${cats}
      ${!fixo ? `<div class="bft-hint" style="margin-top:12px">Toque em <b>Disponível</b> / <b>Esgotado</b> para mudar na hora. Depois, toque em <b>Salvar</b> para a loja receber as mudanças.</div>` : ""}
      <div class="bft-hint" style="margin-top:10px"><b>Planilha:</b> atualiza preços e adiciona produtos novos (se tiver o link da imagem, as fotos já entram). <button class="bft-plm" data-k="cmodelo" style="margin:0">Baixar modelo</button></div>`;
  }
  function desenhaEditor() {
    const E = ST.ed, d = E.dados, el = ST.el, y = el.scrollTop;
    const nP = d.categorias.reduce((a, c) => a + c.produtos.length, 0);
    const loja = `<div class="bft-fp"><span class="th" ${thumb(d.loja.logo)}>${d.loja.logo ? "" : IC.img}</span><div><button class="b g sm" data-k="clogo">${IC.up}${d.loja.logo ? "Trocar o logo" : "Enviar o logo"}</button>${d.loja.logo ? `<button class="b g sm" data-k="clogox" style="margin-left:6px">Tirar</button>` : ""}<div class="bft-hint">PNG com fundo transparente fica melhor. Sem logo, aparece o nome.</div></div></div>
      <div class="bft-f"><label>Tamanho do logo</label><div class="bft-rg"><input type="range" min="60" max="200" step="5" data-tam="1" value="${+d.loja.logoTam || 100}"><b id="bfttam">${+d.loja.logoTam || 100}%</b></div><div class="bft-hint" style="margin-top:2px">Ajusta sozinho em celular e computador.</div></div>
      <div class="bft-f"><button class="b g sm" data-k="cleve">${IC.img}Deixar imagens leves</button><div class="bft-hint">Reduz o peso do logo, dos banners e das fotos dos produtos para a loja abrir mais rápido no celular. A aparência continua a mesma.</div></div>
      <div class="bft-f"><label>Nome da loja</label><input class="in" data-d="loja.nome" value="${esc(d.loja.nome)}" maxlength="60"></div>
      <div class="bft-2"><div class="bft-f"><label>WhatsApp (recebe os pedidos)</label><input class="in" data-d="loja.whatsapp" value="${esc(d.loja.whatsapp)}" inputmode="tel" placeholder="DDD + número"></div><div class="bft-f"><label>Instagram</label><input class="in" data-d="loja.instagram" value="${esc(d.loja.instagram)}" placeholder="seuperfil"></div></div>
      ${vendHtml(d)}
      <div class="bft-f"><label>${E.nicho ? "Horário de funcionamento" : "Validade das ofertas / horário"}</label><input class="in" data-d="loja.validade" value="${esc(d.loja.validade || "")}" maxlength="120" placeholder="${E.nicho ? "Ex.: Todos os dias, das 18h às 23h30" : "Ex.: Ofertas válidas até 07/12"}"></div>
      <div class="bft-f"><label>Pedido mínimo (opcional)</label><input class="in" data-min="1" value="${+d.loja.minimo ? fmP(d.loja.minimo) : ""}" inputmode="decimal" placeholder="Ex.: 150,00 · vazio = sem mínimo" autocomplete="off"><div class="bft-hint">Abaixo desse valor, o carrinho mostra quanto falta e não deixa enviar o pedido.</div></div>
      <div class="bft-f"><label>Endereço</label><input class="in" data-d="loja.endereco" value="${esc(d.loja.endereco)}" maxlength="160"></div>`;
    const ea = estAtivo(d.cores), cv = k => { const c = d.cores, k0 = k.split(",")[0], mx = (a, b, p) => { const A = parseInt(String(a).slice(1), 16) || 0, B = parseInt(String(b).slice(1), 16) || 0; return "#" + [16, 8, 0].map(s => Math.round(((A >> s) & 255) * p + ((B >> s) & 255) * (1 - p)).toString(16).padStart(2, "0")).join(""); }, F = { cartaoFundo: () => mx(c.fundo || "#ffffff", "#ffffff", .55), seloFundo: () => mx(c.fundo || "#ffffff", "#ffffff", .55), cartaoTexto: () => c.texto, seloTexto: () => c.texto, zap: () => "#25d366" }; return esc(c[k0] || (F[k0] && F[k0]()) || "#000000"); }, m = d.cores.pri || "#ff6b00";
    const cores = `<label class="bft-lb">1. Estilo da loja</label><div class="bft-ests">${ESTILOS.map((e, i) => { const c = e.c(m); return `<button class="bft-est${i == ea ? " on" : ""}" data-k="cest" data-v="${i}"><span class="mk" style="background:${c.fundo}"><span class="tp" style="background:${c.topo}"><i style="background:${c.menuFundo}"></i><u style="background:${luz(c.topo) < .5 ? "#fff" : "#17171a"};opacity:.85"></u><i style="background:${c.carroFundo}"></i></span><span class="ln" style="background:${c.pri}"></span><span class="cd" style="background:${c.pri}"></span><span class="pr" style="color:${c.preco}">R$ 9,99</span></span><span>${e.n}<small>${e.s}</small></span></button>`; }).join("")}</div>
      <label class="bft-lb" style="display:block;margin-top:18px">2. Cor da sua marca</label>
      <label class="bft-cr bft-marca" data-onde="pri"><span class="sw" style="background:${esc(m)}"><input type="color" data-marca="1" value="${esc(m)}" aria-label="Cor da marca"></span><span class="tx"><b>Cor principal</b><small>Botões, categorias, cartão de promoção e preço</small></span><em>${esc(m).toUpperCase()}</em></label>
      <div id="bftlogocores"></div>
      <div class="bft-sug">${SUGEST.map(c => `<button data-k="cmarca" data-v="${c}" style="background:${c}" aria-label="Usar ${c}"></button>`).join("")}</div>
      <details class="bft-fino"${ST.ed.fino ? " open" : ""}><summary data-k="cfino">3. Ajuste fino (opcional) · cada parte separada</summary>
      <div class="bft-hint">Toque numa cor e veja na prévia onde ela aparece.</div>
      ${GRUPOS.filter(x => !x[2] || M2.includes(ST.ed.nicho)).map(([g, L]) => `<div class="bft-grp"><h4>${g}</h4>${L.map(([k, n, s]) => `<label class="bft-cr" data-onde="${k.split(",")[0]}"><span class="sw" style="background:${cv(k)}"><input type="color" data-cor="${k}" value="${cv(k)}" aria-label="${n}"></span><span class="tx"><b>${n}</b><small>${s}</small></span><em>${cv(k).toUpperCase()}</em></label>`).join("")}</div>`).join("")}
      <label class="bft-sw" style="margin-top:14px;font-size:13px"><input type="checkbox" data-d="cores.logoFundoComImagem"${d.cores.logoFundoComImagem ? " checked" : ""}>Mostrar o fundo do logo também quando o logo for imagem</label></details>`;
    const av = d.loja.aviso || {};
    const bans = `<div class="bft-avb"><label class="bft-sw"><input type="checkbox" data-av="on"${av.on ? " checked" : ""}><b>Barra de aviso no topo</b></label><div class="bft-hint" style="margin-top:2px">Faixa fina em cima do cabeçalho, nas cores do seu tema.</div>${av.on ? `<div class="bft-f"><label>Texto da barra</label><input class="in" data-av="txt" value="${esc(av.txt || "")}" maxlength="90" placeholder="${av.natal ? "Ofertas de Natal" : "Ex.: Frete grátis acima de R$ 99"}"></div><div class="bft-f"><label>Cronômetro até (opcional)</label><input class="in" type="datetime-local" data-av="fim" value="${esc(av.fim || "")}"><div class="bft-hint">Mostra a contagem regressiva. Quando acabar, a barra some sozinha.</div></div>${avCores(av)}<label class="bft-sw" style="margin-top:12px"><input type="checkbox" data-av="natal"${av.natal ? " checked" : ""}>Modo Natal: Papai Noel passando a cada 10 segundos e neve caindo</label>` : ""}</div>
<div class="bft-imgs">${d.banners.map((b, i) => `<div class="bft-bnw"><div style="background-image:url(${ST.cfg.furl(b.img)})"><span class="tb"><button data-k="cbmv" data-v="${i}" aria-label="Mover">${IC.cima}</button><button data-k="cbdel" data-v="${i}" aria-label="Apagar">${IC.del}</button></span><em>Celular</em></div>${b.imgD ? `<div class="pc" style="background-image:url(${ST.cfg.furl(b.imgD)})"><span class="tb"><button data-k="cbdx" data-v="${i}" aria-label="Tirar a versão do computador">${IC.del}</button></span><em>Computador</em></div>` : `<button class="bft-bnd" data-k="cbd" data-v="${i}">${IC.up}Versão computador<small>1920 × 530 px</small></button>`}</div>`).join("")}</div>
      <button class="bft-add" data-k="cbadd">${IC.plus}Adicionar banner</button><div class="bft-hint">Arte pronta do seu designer, formato largo (2,35 × 1). Ex.: 1600 × 680 px. No computador, envie também a versão larga (1920 × 530 px); sem ela, o banner do celular aparece inteiro, sem cortar. Passam sozinhos se tiver mais de um.${ST.ed.nicho ? " Com banner, ele aparece no lugar da capa." : ""}</div>`;
    const dest = `${d.destaques.map((x, i) => `<div class="bft-pr" data-k="cdest" data-v="${i}"><span class="th" ${thumb(x.img)}>${x.img ? "" : IC.estrela}</span><span style="min-width:0"><b>${esc(x.titulo || "Promoção")} · ${esc(x.nome || "")}</b><small>${x.de > x.preco ? "de " + brl(x.de) + " por " : ""}${brl(x.preco)}</small></span><span class="vl">${IC.edit}</span></div>`).join("") || `<div class="bft-hint">Nenhum destaque. O destaque aparece em cima, no cartão colorido.</div>`}
      <button class="bft-add" data-k="cdadd">${IC.plus}Adicionar destaque</button>`;
    const pzOn = E.nicho == "pizzaria" || E.nicho == "hamburgueria" || d.categorias.some(ehPizza), exOn = E.nicho == "hamburgueria" || d.categorias.some(ehExtras), icN = E.nicho == "hamburgueria" ? IC.burger : E.nicho == "pizzaria" ? IC.pizza : IC.cat;
    const cats = `${E.modo == "prod" ? "" : `<button class="bft-plb" data-k="cplan">${IC.sheet}<span><b>Planilha: preços e produtos novos</b><small>Atualiza os preços e adiciona os produtos que ainda não estão na loja. Se a planilha tiver uma coluna com o link da imagem, as fotos dos produtos novos já entram.</small></span></button><button class="bft-plm" data-k="cmodelo">${IC.down || IC.sheet}Baixar modelo de planilha</button>`}${E.modelo ? `<div class="bft-mod">${icN}<span><b>Este é um ${NICHO_FIXO.includes(E.nicho) ? "cardápio" : "catálogo"} de exemplo.</b> Troque pelos seus ${E.nicho == "hamburgueria" ? "lanches" : E.nicho == "pizzaria" ? "sabores" : "produtos"}, preços e fotos. É só tocar em cada item.</span></div>` : ""}<div class="bft-pqw">${IC.busca || ""}<input class="in" data-pq="1" value="${esc(ST.pq || "")}" placeholder="Pesquisar produto em todas as categorias" autocomplete="off"></div><div id="bftpqr">${buscaProdHtml()}</div><div id="bftcats"${(ST.pq || "").trim() ? " hidden" : ""}>${d.categorias.map((c, ci) => `<div class="bft-cat"${E.modo == "prod" && ST.pcat != null && ST.pcat !== ci ? " hidden" : ""}><div class="ch"><input data-cn="${ci}" value="${esc(c.nome)}" placeholder="Nome da categoria" maxlength="40"><button class="bft-ib" data-k="ccmv" data-v="${ci}" ${ci == 0 ? "disabled" : ""} aria-label="Subir">${IC.cima}</button><button class="bft-ib" data-k="ccdel" data-v="${ci}" aria-label="Apagar categoria">${IC.del}</button></div>
        ${pzOn ? `<label class="bft-ctp"><input type="checkbox" data-ct="${ci}"${ehPizza(c) ? " checked" : ""}>${IC.pizza}<span><b>Categoria de pizzas</b><small>${ehPizza(c) ? "Preço por tamanho e meio a meio" : "Ligue para ter tamanhos e meio a meio (deixe desligado em bebidas)"}</small></span></label>` : ""}
        ${exOn ? `<label class="bft-ctp"><input type="checkbox" data-cx="${ci}"${ehExtras(c) ? " checked" : ""}>${IC.burger}<span><b>Lanches com adicionais</b><small>${ehExtras(c) ? "Os produtos desta categoria mostram os adicionais" : "Ligue para mostrar os adicionais (deixe desligado em bebidas)"}</small></span></label>` : ""}
        ${pagina(ci, c.produtos.map((p, pi) => `<div class="bft-pr" data-k="cprod" data-v="${ci}:${pi}"><span class="th" ${thumb(p.img)}>${p.img ? "" : ehPizza(c) ? IC.pizza : ehExtras(c) ? IC.burger : IC.img}</span><span style="min-width:0"><b>${esc(p.nome)}</b><small>${p.pend ? `<em class="bft-pend">${p.img ? "Aguardando a equipe publicar" : "Aguardando foto da equipe"}</em>` : esc(p.desc || "")}</small></span><span class="vl">${ehPizza(c) && p.precos && Object.keys(p.precos).length ? `<small style="display:block;font-weight:700;color:var(--m);font-size:10.5px">a partir de</small>${brl(aPartirP(p))}` : brl(p.preco)}${ST.ed.modo == "prod" ? `<button class="bft-esg${p.esg ? " on" : ""}" data-k="cesg" data-v="${ci}:${pi}" title="Tocar para mudar">${p.esg ? "Esgotado" : "Disponível"}</button>` : p.esg ? `<div class="es">ESGOTADO</div>` : ""}</span></div>`))}
        <button class="bft-add" style="margin:0;border:0;border-top:1px solid var(--l);border-radius:0" data-k="cpadd" data-v="${ci}">${IC.plus}${ehPizza(c) ? "Adicionar sabor" : ehExtras(c) ? "Adicionar lanche" : "Adicionar produto"}</button></div>`).join("")}</div>
      <button class="bft-add" data-k="ccadd">${IC.plus}Nova categoria</button>
      ${E.exemplo && E.nicho && !NICHO_FIXO.includes(E.nicho) ? `<button class="b g sm" data-k="zmodelo" style="margin-top:12px">${IC.cat}Começar com os produtos de exemplo</button><div class="bft-hint">Troca as categorias e produtos pelos do exemplo do tema, para você só trocar nomes, preços e fotos.</div>` : ""}`;
    const pub = `<div class="bft-f"><label>Link da sua loja</label><div class="bft-row" style="gap:6px"><span class="bft-hint" style="margin:0">${esc(urlLoja(""))}</span><input class="in" data-e="slug" value="${esc(E.slug)}" placeholder="nome-da-loja" style="flex:1;min-width:140px"></div></div>
      <label class="bft-sw" style="margin-top:14px"><input type="checkbox" data-e="ativo"${E.ativo ? " checked" : ""}>Loja no ar (o link funciona para os clientes)</label>
      ${E.slug && ST.D.loja && ST.D.loja.ativo ? `<div class="bft-row" style="margin-top:12px"><a class="b g sm" href="${esc(urlLoja(ST.D.loja.slug))}" target="_blank" rel="noopener">${IC.link}Abrir a loja</a><button class="b g sm" data-k="ccopia">Copiar o link</button></div>` : ""}`;
    el.innerHTML = `<div class="bft-hd"><button class="bft-x" data-k="cvolta" aria-label="Voltar">${IC.back}</button><div style="flex:1;min-width:0"><h2>${E.modo == "prod" ? (NICHO_FIXO.includes(E.nicho) ? "Cardápio" : "Produtos") : "Minha loja"}</h2><small>${ST.cfg.equipe ? `<b class="bft-eq">Loja de ${esc(ST.cfg.equipe)}</b> · ` : ""}${E.modo == "prod" ? `${d.categorias.length} categoria${d.categorias.length == 1 ? "" : "s"} · ${nP} produto${nP == 1 ? "" : "s"}` : `Tema ${esc(E.t.nome)} · ${nP} produto${nP == 1 ? "" : "s"}`}</small></div><div class="bft-tg"><button class="${E.ver ? "" : "on"}" data-k="cver" data-v="0">Editar</button><button class="${E.ver ? "on" : ""}" data-k="cver" data-v="1">Prévia</button></div></div>
      <div class="bft-w"><div class="bft-ed${E.ver ? " prev" : ""}"><div class="bft-form">
        ${E.modo == "prod" ? prodHtml(d, cats, pzOn, exOn) : `${sec("loja", IC.loja, "Loja", "Logo, nome, WhatsApp e endereço", loja)}
        ${sec("cores", IC.pal, "Cores", "Estilo " + ESTILOS[ea].n + " · cor da sua marca", cores)}
        ${sec("ban", IC.img, "Banners", `${d.banners.length} banner${d.banners.length == 1 ? "" : "s"}`, bans)}
        ${sec("dest", IC.estrela, "Destaques", `${d.destaques.length} em destaque`, dest)}
        ${CAPA[E.nicho] ? sec("lay", IC.edit, "Textos e layout", "Capa, estilo do preço e das fotos", layHtml(d)) : ""}
        <button class="bft-plb bft-irp" data-k="cmodo" data-v="prod">${IC.cat}<span><b>${NICHO_FIXO.includes(E.nicho) ? "Cardápio" : "Produtos e categorias"}</b><small>${d.categorias.length} categoria${d.categorias.length == 1 ? "" : "s"} · ${nP} produto${nP == 1 ? "" : "s"}</small></span>${IC.seta}</button>
        ${sec("pub", IC.link, "Publicar", E.ativo && E.slug ? "No ar" : "Fora do ar", pub)}`}
      </div><div class="bft-pvw"><div class="bft-phone"><iframe id="bftpv" title="Prévia da loja"></iframe></div><small>Prévia ao vivo · é assim que seus clientes veem</small></div></div></div>
      <div class="bft-ft"><div><small id="bftst"${ST.sujo ? ' class="pend"' : ""}>${stTxt()}</small><span class="bft-sp"></span><button class="b${ST.sujo ? " pend" : ""}" id="bftsv" data-k="csalva">Salvar${E.ativo ? " e publicar" : ""}</button></div></div>`;
    el.scrollTop = y; prever(true); coresLogo();
  }
  /* prévia: o próprio tema com os dados de agora (imagens já em endereço) */
  /* ===== Textos e layout (temas que têm capa): textos da capa, estilo do preço e formato da foto ===== */
  function layHtml(d) {
    const ph = CAPA[ST.ed.nicho] || CAPA.pizzaria, L = d.layout || {}, op = (k, v, t, s, prev) => `<button class="${(L[k] || (k == "preco" ? "grande" : "quadrada")) == v ? "on" : ""}" data-k="cly" data-v="${k}:${v}">${prev}<b>${t}</b><small>${s}</small></button>`;
    return `<label class="bft-lb">Capa (aparece quando não há banner)</label>
      <div class="bft-2"><div class="bft-f"><label>Título</label><input class="in" data-ly="heroTit" value="${esc(L.heroTit || "")}" placeholder="${esc(ph[0])}" maxlength="40"></div><div class="bft-f"><label>Título em destaque (na cor da marca)</label><input class="in" data-ly="heroDest" value="${esc(L.heroDest || "")}" placeholder="${esc(ph[1])}" maxlength="40"></div></div>
      <div class="bft-f"><label>Texto</label><input class="in" data-ly="heroSub" value="${esc(L.heroSub || "")}" placeholder="${esc(ph[2])}" maxlength="140"></div>
      <div class="bft-f"><label>Botão</label><input class="in" data-ly="heroBtn" value="${esc(L.heroBtn || "")}" placeholder="Ver cardápio" maxlength="24" style="max-width:240px"></div>
      ${FOTO_CAPA.includes(ST.ed.nicho) ? `<div class="bft-f"><label>Foto da capa (opcional)</label><div class="bft-fp"><span class="th" ${thumb(L.heroImg)}>${L.heroImg ? "" : IC.img}</span><div><button class="b g sm" data-k="lyfoto">${IC.up}${L.heroImg ? "Trocar a foto" : "Enviar a foto"}</button>${L.heroImg ? `<button class="b g sm" data-k="lyfotox" style="margin-left:6px">Tirar</button>` : ""}<div class="bft-hint">Aparece no lado direito da capa e vai sumindo atrás do texto. Foto em pé ou quadrada fica melhor. Sem foto, aparece o desenho.</div></div></div></div>` : ""}
      <div class="bft-hint">Deixe vazio para usar o texto de exemplo (em cinza).</div>
      <label class="bft-lb" style="display:block;margin-top:18px">Estilo do preço</label>
      <div class="bft-rgr">${op("preco", "grande", "Grande", "Chama atenção, estilo encarte", `<span class="bft-pv1">R$:<b>32</b><sup>,00</sup></span>`)}${op("preco", "simples", "Simples", "Discreto, estilo app de delivery", `<span class="bft-pv2">R$ 32,00</span>`)}</div>
      <label class="bft-lb" style="display:block;margin-top:18px">Fotos dos produtos</label>
      <div class="bft-rgr">${op("foto", "quadrada", "Quadrada", "Cantos arredondados, como no iFood", `<span class="bft-pv3"></span>`)}${op("foto", "redonda", "Redonda", ST.ed.nicho == "pizzaria" ? "Ótima para foto de pizza vista de cima" : "Fica bonita com foto recortada (sem fundo)", `<span class="bft-pv3" style="border-radius:50%"></span>`)}</div>
      <div class="bft-hint">Use fotos quadradas (ex.: 800 × 800 px). Sem foto, aparece um desenho do produto.</div>`;
  }
  /* ===== Pizzas: tamanhos, meio a meio (regra + adicional) ===== */
  function pzResumo(d) { const z = d.pizza || {}; return `${(z.tamanhos || []).length} tamanho${(z.tamanhos || []).length == 1 ? "" : "s"} · ${z.meio === false ? "sem meio a meio" : "meio a meio " + (z.adicional ? "+ " + brl(z.adicional) : "sem adicional")}`; }
  function pizzaHtml(d) {
    const z = d.pizza || (d.pizza = PIZZA0()), T = z.tamanhos || (z.tamanhos = []), g = T[T.length - 1];
    const ex = (a, b, r) => brl(Math.round(((r == "maior" ? Math.max(a, b) : (a + b) / 2) + (+z.adicional || 0)) * 100) / 100);
    return `<label class="bft-lb">Tamanhos</label><div class="bft-hint" style="margin-top:2px">O preço de cada tamanho você coloca em cada sabor, no Cardápio.</div>
      <div class="bft-tams">${T.length ? `<div class="bft-tam bft-tamh"><span>Nome</span><span>Fatias</span><span></span></div>` : ""}${T.map((t, i) => `<div class="bft-tam"><input class="in" data-tz="${i}" data-tk="nome" value="${esc(t.nome)}" placeholder="Ex.: Grande" maxlength="20"><input class="in" data-tz="${i}" data-tk="fatias" value="${t.fatias || ""}" inputmode="numeric" placeholder="Fatias" maxlength="2"><button class="bft-ib" data-k="ztdel" data-v="${i}" aria-label="Apagar tamanho">${IC.del}</button></div>`).join("")}</div>
      ${T.length < 6 ? `<button class="bft-add" data-k="ztadd">${IC.plus}Adicionar tamanho</button>` : ""}
      <div class="bft-sep"></div>
      <label class="bft-sw"><input type="checkbox" data-zm="1"${z.meio !== false ? " checked" : ""}>${IC.meio}Aceitar meio a meio (dois sabores)</label>
      ${z.meio !== false ? `<label class="bft-lb" style="display:block;margin-top:16px">Como cobrar o meio a meio?</label>
      <div class="bft-rgr"><button class="${z.regra != "maior" ? "on" : ""}" data-k="zregra" data-v="media"><b>Metade de cada sabor</b><small>Ex.: R$ 52 e R$ 56 → ${ex(52, 56, "media")}${z.adicional ? " (com adicional)" : ""}</small></button><button class="${z.regra == "maior" ? "on" : ""}" data-k="zregra" data-v="maior"><b>Pelo sabor mais caro</b><small>Ex.: R$ 52 e R$ 56 → ${ex(52, 56, "maior")}${z.adicional ? " (com adicional)" : ""}</small></button></div>
      <div class="bft-f" style="margin-top:14px"><label>Adicional no meio a meio (R$)</label><input class="in" data-za="1" value="${fmP(z.adicional)}" inputmode="decimal" placeholder="0,00 = sem adicional" style="max-width:220px"></div>
      <div class="bft-hint">Valor extra somado quando o cliente escolhe dois sabores. Ele vê essa regra na hora de montar a pizza.</div>` : ""}
      ${ST.ed.exemplo && ST.ed.nicho == "pizzaria" ? `<div class="bft-sep"></div><button class="b g sm" data-k="zmodelo">${IC.pizza}Começar com o cardápio de exemplo</button><div class="bft-hint">Coloca sabores salgados, doces e bebidas de exemplo para você só trocar nomes e preços.</div>` : ""}`;
  }
  /* ===== Adicionais (hamburgueria): lista única, aparece nos lanches das categorias marcadas ===== */
  function exResumo(d) { const x = d.extras || {}, n = (x.itens || []).length; return n ? `${n} adiciona${n == 1 ? "l" : "is"}${+x.max ? " · até " + x.max + " por lanche" : ""}` : "Nenhum adicional"; }
  function extrasHtml(d) {
    const x = d.extras || (d.extras = EXTRAS0()), L = x.itens || (x.itens = []);
    return `<div class="bft-f"><label>Título da lista</label><input class="in" data-xt="titulo" value="${esc(x.titulo || "")}" placeholder="Turbine seu lanche" maxlength="40"></div>
      <label class="bft-lb" style="display:block;margin-top:14px">Adicionais</label><div class="bft-hint" style="margin-top:2px">Aparecem nos lanches das categorias marcadas como "Lanches com adicionais", no Cardápio.</div>
      <div class="bft-tams">${L.length ? `<div class="bft-tam bft-tamh"><span>Nome</span><span>Preço (R$)</span><span></span></div>` : ""}${L.map((a, i) => `<div class="bft-tam"><input class="in" data-xi="${i}" data-xk="nome" value="${esc(a.nome)}" placeholder="Ex.: Bacon" maxlength="60"><input class="in" data-xi="${i}" data-xk="preco" value="${fmP(a.preco)}" inputmode="decimal" placeholder="0,00"><button class="bft-ib" data-k="xdel" data-v="${i}" aria-label="Apagar adicional">${IC.del}</button></div>`).join("")}</div>
      ${L.length < 40 ? `<button class="bft-add" data-k="xadd">${IC.plus}Adicionar item</button>` : ""}
      <div class="bft-hint">Dica: "Vira combo (batata + refri)" também pode ser um adicional. Preço vazio = grátis.</div>
      <div class="bft-f" style="margin-top:14px"><label>Máximo de adicionais por lanche</label><input class="in" data-xt="max" value="${+x.max || ""}" inputmode="numeric" placeholder="Vazio = sem limite" maxlength="2" style="max-width:220px"></div>
      ${ST.ed.exemplo ? `<div class="bft-sep"></div><button class="b g sm" data-k="zmodelo">${IC.burger}Começar com o cardápio de exemplo</button><div class="bft-hint">Coloca lanches, acompanhamentos, bebidas e adicionais de exemplo para você só trocar nomes e preços.</div>` : ""}`;
  }
  function codVend(L) { const vi = {}; return L.map(v => { let c = String(v.nome || "vendedor").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "vendedor"; vi[c] = (vi[c] || 0) + 1; return vi[c] > 1 ? c + "-" + vi[c] : c; }); }
  function vendLinks(d) {
    const slug = ST.D && ST.D.loja && ST.D.loja.slug, L = (d.loja.vend || []).filter(v => String(v.tel || "").replace(/\D/g, "").length >= 10);
    if (!slug || !L.length || ST.sujo) return slug && L.length ? `<div class="bft-hint">Salve a loja para ver o link de cada vendedor.</div>` : "";
    const C = codVend(L);
    return `<div class="bft-hint" style="margin-top:10px"><b>Link de cada vendedor</b> · quem compra pelo link fala direto com o vendedor, e no PDV o pedido conta para ele.</div>${L.map((v, i) => { const u = urlLoja(slug) + "?v=" + C[i]; return `<div class="bft-vdl"><span><b>${esc(v.nome || "Vendedor")}</b><small>${esc(u)}</small></span><button class="b g sm" data-k="vdlink" data-v="${esc(u)}">Copiar</button></div>`; }).join("")}`;
  }
  function vendHtml(d) {
  const L = d.loja.vend || [], n = L.filter(v => String(v.tel || "").replace(/\D/g, "").length >= 10).length, ini = x => String(x || "").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase() || "?";
  return `<div class="bft-vd"><div class="bft-vdh"><b>Vendedores no WhatsApp</b><small>${n >= 2 ? "O cliente escolhe por quem quer ser atendido ao enviar o pedido." : n == 1 ? "Os pedidos vão para este número. Adicione mais um para o cliente poder escolher." : "Opcional. Com 2 ou mais, o cliente escolhe por quem quer ser atendido."}</small></div>
    ${L.map((v, i) => `<div class="bft-vdi"><button class="bft-vda" data-k="vdfoto" data-v="${i}" aria-label="Foto" style="${v.foto ? `background-image:url(${ST.cfg.furl(v.foto)})` : ""}">${v.foto ? "" : esc(ini(v.nome))}</button><input class="in" data-vd="${i}" data-vk="nome" value="${esc(v.nome || "")}" placeholder="Nome (ex.: Ana)" maxlength="40"><input class="in${v.tel && String(v.tel).replace(/\D/g, "").length < 10 ? " bft-vderr" : ""}" data-vd="${i}" data-vk="tel" value="${esc(v.tel || "")}" placeholder="DDD + número (ex.: 81 98888-8888)" inputmode="tel"><button class="bft-vdx" data-k="vdrm" data-v="${i}" aria-label="Remover">${IC.x}</button></div>`).join("")}
    ${L.some(v => v.tel && String(v.tel).replace(/\D/g, "").length < 10) ? `<div class="bft-vdw">Número incompleto: use DDD + número com 9 dígitos (ex.: 81 98888-8888). Números incompletos não são salvos.</div>` : ""}${L.length < 12 ? `<button class="b g sm" data-k="vdadd" style="margin-top:8px">${IC.plus || "+"}Adicionar vendedor</button>` : ""}${vendLinks(d)}</div>`;
}
function dadosComUrl(d) { const u = id => id ? ST.cfg.furl(id) : "", p = x => ({ ...x, img: u(x.img) }); return { ...d, loja: { ...d.loja, logo: u(d.loja.logo), ...(d.loja.vend ? { vend: d.loja.vend.map(v => ({ ...v, foto: u(v.foto) })) } : {}) }, banners: d.banners.map(b => ({ ...b, img: u(b.img), ...(b.imgD ? { imgD: u(b.imgD) } : {}) })), destaques: d.destaques.map(p), categorias: d.categorias.map(c => ({ nome: c.nome, ...(c.tipo ? { tipo: c.tipo } : {}), produtos: c.produtos.filter(x => !x.pend).map(p) })), ...(d.layout && d.layout.heroImg ? { layout: { ...d.layout, heroImg: u(d.layout.heroImg) } } : {}) }; }
  let tp = null;
  function prever(ja) { clearTimeout(tp); tp = setTimeout(async () => { const f = $("#bftpv"); if (!f || !ST || !ST.ed) return; try { const h = await fonte(ST.ed.t); const dd = dadosComUrl(ST.ed.dados); const y = f.contentWindow && f.contentWindow.scrollY; f.srcdoc = comDados(h, dd); f.onload = () => { try { if (y) f.contentWindow.scrollTo(0, y); } catch (e) { } }; } catch (x) { } }, ja ? 30 : 450); }
  const stTxt = () => !ST.sujo ? "Tudo salvo" : (ST.D.loja && ST.D.loja.tema == ST.ed.t.id ? "Alterações não salvas · toque em Salvar" : "Este tema ainda não foi salvo · toque em Salvar");
  function marcaSujo() { ST.sujo = true; const s = $("#bftst"), b = $("#bftsv"); if (s) { s.textContent = stTxt(); s.classList.add("pend"); } if (b) b.classList.add("pend"); }
  /* ===== planilha: atualiza só os preços (mesma inteligência do encarte: casar.js); produtos com preço por tamanho ficam de fora ===== */
  function planProds(d) {
    const L = [];
    d.destaques.forEach(p => { if (p.nome) L.push({ nome: p.nome, preco: +p.preco || 0, ref: p, onde: "Destaque" }); });
    d.categorias.forEach(c => c.produtos.forEach(p => { if (p.nome && !(p.precos && Object.keys(p.precos).length)) L.push({ nome: p.nome, preco: +p.preco || 0, ref: p, onde: c.nome }); }));
    return L;
  }
  /* ===== importação completa: planilha com colunas (nome, preço, categoria, subcategoria, foto por link…) ===== */
  const COLS = [["img", /^(imagem|imagens|foto|fotos|url|link|image|picture|url da imagem|link da imagem|url da foto|link da foto|foto url|imagem url|url imagem|link imagem)$/], ["de", /^(preco de|de|preco original|preco antigo|preco cheio|valor original|valor antigo|antes|preco normal)$/],
    ["preco", /^(preco|valor|preco de venda|preco venda|venda|por|preco por|preco final|valor de venda|valor venda|preco promocional)$/], ["nome", /^(nome|produto|nome do produto|titulo|item|descricao do produto|nome produto)$/],
    ["cat", /^(categoria|categorias|departamento|secao|grupo)$/], ["sub", /^(subcategoria|sub categoria|subcategorias|subgrupo|sub grupo|tipo)$/], ["desc", /^(descricao|detalhes|observacao|observacoes|info|informacoes|descricao curta)$/],
    ["tams", /^(tamanho|tamanhos|grade|numeracao)$/], ["cores", /^(cor|cores)$/], ["un", /^(unidade|un|und|medida)$/]];
  const COLS2 = [["img", /imag|foto|url|link/], ["sub", /sub ?cat|subgrupo/], ["cat", /categ|depart/], ["de", /preco de|original|antigo/], ["preco", /preco|valor/], ["nome", /produto|nome/], ["desc", /descri/]];
  const hNorm = h => nrm(h).replace(/\(.*?\)/g, " ").replace(/r\$/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  function mapaCols(cab) {
    const M = {}, H = cab.map(hNorm);
    H.forEach((h, i) => { const k = (COLS.find(([k, re]) => !(k in M) && re.test(h)) || [])[0]; if (k) M[k] = i; });
    H.forEach((h, i) => { if (Object.values(M).includes(i) || !h) return; const k = (COLS2.find(([k, re]) => !(k in M) && re.test(h)) || [])[0]; if (k) M[k] = i; });
    if (!("nome" in M) && "desc" in M) { M.nome = M.desc; delete M.desc; }
    return M;
  }
  const chaveNome = s => nrm(s).replace(/[^a-z0-9]+/g, "");
  const valNum = v => typeof v == "number" ? Math.round(v * 100) / 100 : BFPlanilha.numBR ? Math.round(BFPlanilha.numBR(String(v || "")) * 100) / 100 : 0;
  /* planilha com colunas (CSV/Excel): lê nome, preço e o link da foto de cada linha; sem colunas reconhecidas, usa o leitor antigo */
  async function planLinhas(f) {
    if (BFPlanilha.tabela) { try { const T = await BFPlanilha.tabela(f); if (T) { const M = mapaCols(T.cab); if ("nome" in M && "preco" in M) {
      const cel = (r, k) => k in M ? String(r[M[k]] == null ? "" : r[M[k]]).trim() : "";
      return T.linhas.map(r => ({ nome: cel(r, "nome"), preco: valNum(r[M.preco]), img: cel(r, "img").split(/[\s,;|]+/).find(u => /^https?:\/\//i.test(u)) || "" })).filter(l => l.nome && /[a-zà-ú]{3}/i.test(l.nome) && l.preco > 0 && l.preco < 1e5);
    } } } catch (x) { } }
    return BFPlanilha.ler(f);
  }
  const b64Blob = (b64, tipo) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: tipo }); };
  /* baixa as fotos pelos links da planilha (o servidor busca, o aparelho deixa leve e envia) */
  async function baixaFotos(fila) {
    const cache = {}; let feitas = 0, prox = 0, falhas = 0;
    const uma = async ([p, url]) => {
      try {
        if (!cache[url]) cache[url] = (async () => { const r = await ST.cfg.api("/img-link", { url }); const bl = b64Blob(r.data, r.tipo); const pr = window.BFFoto ? await BFFoto.prep(bl, { max: 1000, aparar: false, q: .85 }) : { blob: bl }; const up = await ST.cfg.subir(new File([pr.blob], "produto.webp", { type: pr.blob.type })); return up.id; })();
        p.img = await cache[url]; delete p.pend;
      } catch (x) { delete cache[url]; falhas++; }
      feitas++; ocupado("Baixando as fotos…", `${feitas} de ${fila.length}`, feitas / fila.length);
    };
    ocupado("Baixando as fotos…", `0 de ${fila.length}`, 0);
    await Promise.all([0, 1, 2].map(async () => { while (prox < fila.length) await uma(fila[prox++]); }));
    ocupado(null); return falhas;
  }
  function impModelo() {
    const L = [["Nome", "Preço", "Imagem"], ["Gel excitante morango 15g", "29,90", "https://exemplo.com/fotos/gel-morango.jpg"], ["Conjunto de renda", "89,90", "https://drive.google.com/file/d/SEU_ID/view"]];
    const csv = "\uFEFF" + L.map(r => r.map(v => /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "modelo-planilha-loja.csv"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function planLer(f, d) {
    try {
      ocupado("Lendo a planilha…");
      const linhas = await planLinhas(f), P = planProds(d);
      if (!linhas.length) throw { message: "Não achei produtos com preço nessa planilha" };
      const R = P.length ? BFCasar.casar(P, linhas) : [], usadas = new Set(); R.forEach(r => (r.cand || []).forEach(j => usadas.add(j)));
      const vistos = new Set(), N = linhas.filter((l, j) => { const k = nrm(l.nome).replace(/[^a-z0-9]/g, ""); if (usadas.has(j) || vistos.has(k)) return false; vistos.add(k); return true; })
        .map(l => ({ nome: titulo(BFCasar.mostra ? BFCasar.mostra(l.nome) : l.nome), preco: Math.round(l.preco * (BFCasar.fator ? BFCasar.fator(l.nome) || 1 : 1) * 100) / 100, sel: false, cat: "", foto: "", link: l.img || "" }));
      N.forEach(n => n.sel = N.length <= 150);
      if (N.length && ST.cfg.banco) { try { ocupado("Procurando as fotos no banco de imagens…"); const B = await ST.cfg.banco(), it = (B.itens || []).filter(x => x.foto); if (it.length) BFCasar.casar(N.map(n => ({ nome: n.nome, preco: 0 })), it.map(x => ({ nome: [x.nome, x.emb].filter(Boolean).join(" "), preco: 0 }))).forEach((r, i) => { if (r.st != "nao" && r.ri >= 0 && it[r.ri]) N[i].foto = it[r.ri].foto; }); } catch (x) { console.warn(x); } }
      N.forEach(n => { if (n.link) n.foto = ""; }); /* com link na planilha, vale a foto do link */
      const cat0 = (d.categorias.find(c => !c.tipo) || {}).nome || "Novos produtos"; N.forEach(n => n.cat = cat0);
      ST.pl = { arq: f.name, P, R, N, L: linhas, q: "", f: R.some(r => r.st == "alt") ? "alt" : N.length ? "novos" : "all" };
      ocupado(null); md(planHtml()); novosBind();
    } catch (x) { ocupado(null); toast(x.message || "Não consegui ler a planilha"); }
  }
  /* "Não achado": até 3 linhas parecidas da planilha para escolher (nada é aplicado sozinho) */
  function planSugs(r, ix) {
    const P = ST.pl; if (r.st != "nao" || !P.L || !window.BFCasar || !BFCasar.sugerir) return "";
    const nome = P.P[r.i].nome; if (!r.sugs) r.sugs = BFCasar.sugerir(nome, P.L, 3); if (!r.sugs.length) return "";
    const k = BFCasar.fator(nome) || 1;
    return `<div class="bft-sg"><em>Talvez seja:</em>${r.sugs.map(j => `<button data-k="psug" data-v="${ix}:${j}">${esc(P.L[j].nome)} <b>R$ ${fmP(Math.round(P.L[j].preco * k * 100) / 100)}</b></button>`).join("")}</div>`;
  }
  function planHtml() {
    const P = ST.pl, R = P.R, c = k => R.filter(r => r.st == k).length, L = P.f == "all" ? R : R.filter(r => r.st == P.f), nSel = R.filter(r => r.sel).length, nNov = P.N.filter(n => n.sel).length;
    const st = { alt: ["Alterar", "alt"], dup: ["Conferir", "dup"], igual: ["Sem mudança", "igual"], nao: ["Não achado", "nao"] };
    return `<div class="bft-plh"><span class="ic">${IC.sheet}</span><div style="min-width:0;flex:1"><h3>Planilha</h3><small>${esc(P.arq)} · ${R.length} produto${R.length == 1 ? "" : "s"} da loja${P.N.length ? ` · ${P.N.length} novo${P.N.length == 1 ? "" : "s"}` : ""}</small></div></div>
    <div class="bft-plf">${[["alt", "Alterar"], ["dup", "Conferir"], ["novos", "Novos"], ["igual", "Sem mudança"], ["nao", "Não achados"], ["all", "Todos"]].filter(([k]) => k != "novos" || P.N.length).map(([k, t]) => `<button class="${P.f == k ? "on" : ""}" data-k="pflt" data-v="${k}">${t}<em>${k == "all" ? R.length : k == "novos" ? P.N.length : c(k)}</em></button>`).join("")}</div>
    ${P.f == "novos" ? novosHtml() : `<div class="bft-pll">${L.map(r => { const p = P.P[r.i], pode = r.st == "alt" || r.st == "dup"; return `<button class="bft-plr ${r.st}${r.sel ? " on" : ""}" data-k="ptg" data-v="${R.indexOf(r)}"${pode ? "" : " disabled"}><span class="ck">${pode ? (r.sel ? IC.ok : "") : ""}</span><span class="nm"><b>${esc(p.nome)}</b><small>${esc(p.onde)}${r.aviso ? " · " + esc(r.aviso) : ""}</small></span><span class="pr">${r.st == "nao" ? `<em>${st.nao[0]}</em>` : r.st == "igual" ? `<b>R$ ${fmP(p.preco)}</b>` : `<s>R$ ${fmP(p.preco) || "0,00"}</s><b>R$ ${fmP(r.novo)}</b>`}</span></button>${planSugs(r, R.indexOf(r))}`; }).join("") || `<div class="bft-hint" style="padding:16px;text-align:center">Nada aqui.</div>`}</div>`}
    <div class="bft-hint" style="margin:10px 0 0">${P.f == "novos" ? "Escolha a categoria de cada um. Os produtos novos entram escondidos e aparecem na loja quando a nossa equipe colocar as fotos." : "Só os preços mudam. Nome, foto e descrição ficam como estão. Produtos fora da planilha não mudam."}</div>
    <div class="bft-plft">${c("alt") + c("dup") ? `<button class="b g sm" data-k="ptodos">Marcar/desmarcar</button>` : ""}<span style="flex:1"></span><button class="b g" data-k="pcanc">Cancelar</button><button class="b" data-k="papl"${nSel + nNov ? "" : " disabled"}>${[nSel ? `${nSel} preço${nSel == 1 ? "" : "s"}` : "", nNov ? `${nNov} novo${nNov == 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ") || "Aplicar"}</button></div>`;
  }
  const titulo = s => String(s || "").trim().split(/\s+/).map(w => { const l = w.toLowerCase(); if (/^(cx|fd|dp|pct)\d+$/.test(l)) return l.toUpperCase(); if (/\d/.test(l)) return l; if (/^(de|da|do|das|dos|com|e|em|ou|c\/)$/.test(l)) return l; return l.charAt(0).toUpperCase() + l.slice(1); }).join(" ");
  function novosHtml() {
    const P = ST.pl, d = ST.ed.dados, cats = [...new Set(d.categorias.filter(c => !c.tipo).map(c => c.nome).concat(P.N.map(n => n.cat)))], q = nrm(P.q), op = v => cats.map(c => `<option${c == v ? " selected" : ""}>${esc(c)}</option>`).join("") + `<option value="__nova">+ Nova categoria…</option>`;
    return `<div class="bft-nvh"><input class="in" data-nq="1" placeholder="Buscar na lista" value="${esc(P.q)}"><label>Categoria dos marcados<select class="in" data-ncall="1"><option value="">Escolher…</option>${op("")}</select></label></div>
    <div class="bft-pll" id="bftnv">${novosLista(op, q)}</div>`;
  }
  function novosLista(op, q) {
    const P = ST.pl; op = op || (v => { const d = ST.ed.dados, cats = [...new Set(d.categorias.filter(c => !c.tipo).map(c => c.nome).concat(P.N.map(n => n.cat)))]; return cats.map(c => `<option${c == v ? " selected" : ""}>${esc(c)}</option>`).join("") + `<option value="__nova">+ Nova categoria…</option>`; });
    const L = P.N.map((n, i) => [n, i]).filter(([n]) => !q || nrm(n.nome).includes(q));
    return L.map(([n, i]) => `<div class="bft-plr bft-nv${n.sel ? " on" : ""}"><button class="ck" data-k="ptn" data-v="${i}" aria-label="Marcar">${n.sel ? IC.ok : ""}</button><span class="nm"><b>${esc(n.nome)}</b><small>${n.foto ? "Foto achada no banco de imagens" : n.link ? "Foto vem do link da planilha" : "A equipe coloca a foto"}</small></span><span class="pr"><b>R$ ${fmP(n.preco)}</b><select data-nc="${i}">${op(n.cat)}</select></span></div>`).join("") || `<div class="bft-hint" style="padding:16px;text-align:center">Nada aqui.</div>`;
  }
  function novaCat() { const n = (prompt("Nome da nova categoria") || "").trim().slice(0, 40); return n; }
  function novosBind() {
    const m = $(".bft-md"); if (!m || !ST.pl) return; const P = ST.pl;
    const q = m.querySelector("[data-nq]"); if (q) q.oninput = () => { P.q = q.value; const l = $("#bftnv"); if (l) l.innerHTML = novosLista(null, nrm(P.q)); };
    m.onchange = ev => { const t = ev.target;
      if (t.dataset.nc != null) { let v = t.value; if (v == "__nova") { v = novaCat(); if (!v) { t.value = P.N[+t.dataset.nc].cat; return; } } P.N[+t.dataset.nc].cat = v; md(planHtml()); novosBind(); }
      else if (t.dataset.ncall) { let v = t.value; if (!v) return; if (v == "__nova") { v = novaCat(); if (!v) { t.value = ""; return; } } P.N.forEach(n => { if (n.sel) n.cat = v; }); md(planHtml()); novosBind(); } };
  }
  function mudou(semPrevia) { marcaSujo(); if (!semPrevia) prever(); }
  /* prévia ao vivo sem recarregar: troca as variáveis de cor/tamanho direto na página do tema */
  function aoVivo(vars) { try { const r = $("#bftpv").contentDocument.documentElement; Object.entries(vars).forEach(([k, v]) => r.style.setProperty("--" + k, v)); if (vars.zap) r.style.setProperty("--sobreZap", luz(vars.zap) > .62 ? "#141414" : "#ffffff"); } catch (e) { } }
  function marca(nv) { const c = ST.ed.dados.cores, ant = String(c.pri || "").toLowerCase(), vars = { pri: nv }; c.pri = nv; ["preco", "menuIcone", "carroIcone"].forEach(k => { if (String(c[k] || "").toLowerCase() == ant || (k == "preco" && !c[k])) { c[k] = nv; vars[k] = nv; } }); return vars; }
  /* cores do logo: as mais fortes viram sugestão de cor da marca */
  async function coresLogo() {
    const box = $("#bftlogocores"), id = ST && ST.ed && ST.ed.dados.loja.logo; if (!box) return; if (!id) { box.innerHTML = ""; return; }
    try {
      if (!ST.lc || ST.lc.id != id) { const img = new Image(); img.crossOrigin = "anonymous"; img.src = ST.cfg.furl(id); await img.decode(); const cv = document.createElement("canvas"); cv.width = cv.height = 48; const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 48, 48); const px = x.getImageData(0, 0, 48, 48).data, B = {};
        for (let i = 0; i < px.length; i += 4) { const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]]; if (a < 200) continue; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 40 || mx < 50) continue; const k = (r >> 5) + "," + (g >> 5) + "," + (b >> 5); const o = B[k] || (B[k] = { n: 0, r: 0, g: 0, b: 0 }); o.n++; o.r += r; o.g += g; o.b += b; }
        const hx = v => Math.round(v).toString(16).padStart(2, "0"); ST.lc = { id, L: Object.values(B).sort((a, b) => b.n - a.n).slice(0, 4).map(o => "#" + hx(o.r / o.n) + hx(o.g / o.n) + hx(o.b / o.n)) }; }
      box.innerHTML = ST.lc.L.length ? `<div class="bft-hint" style="margin-top:10px">Cores do seu logo:</div><div class="bft-sug">${ST.lc.L.map(c => `<button data-k="cmarca" data-v="${c}" style="background:${c}" aria-label="Usar ${c}"></button>`).join("")}</div><div class="bft-hint" style="margin-top:10px">Outras sugestões:</div>` : "";
    } catch (e) { box.innerHTML = ""; }
  }
  let th = null;
  function pisca(k) { try { const doc = $("#bftpv").contentDocument, sel = ONDE[k]; if (!doc || !sel) return; if (!doc.getElementById("bfhl")) { const s = doc.createElement("style"); s.id = "bfhl"; s.textContent = ".bf-hl{outline:3px solid #ffc600!important;outline-offset:-3px;animation:bfhl .5s ease-in-out 3 alternate}@keyframes bfhl{to{outline-color:rgba(255,198,0,.15)}}"; doc.head.appendChild(s); } doc.querySelectorAll(".bf-hl").forEach(e => e.classList.remove("bf-hl")); const L = [...doc.querySelectorAll(sel)]; L.forEach(e => e.classList.add("bf-hl")); const e0 = L[0]; if (e0) { const r = e0.getBoundingClientRect(); if (r.top < 0 || r.top > doc.defaultView.innerHeight - 40) e0.scrollIntoView({ block: "center", behavior: "smooth" }); } clearTimeout(th); th = setTimeout(() => L.forEach(e => e.classList.remove("bf-hl")), 1800); } catch (e) { } }
  /* destaque: produtos da loja que ele mostra (1 = abre o produto; 2 ou mais = página Destaques) */
  function destProdsHtml(p) {
    const sel = new Set((p.prods || []).map(String)), L = ST.ed.dados.categorias.flatMap(c => (c.produtos || []).filter(x => x.nome).map(x => ({ x, c: c.nome })));
    if (!L.length) return "";
    return `<div class="bft-dp"><label class="bft-lb" style="display:block;margin-top:14px">Produtos do destaque <em id="bftdpn">${sel.size ? sel.size + " escolhido" + (sel.size > 1 ? "s" : "") : ""}</em></label>
      <div class="bft-hint" style="margin:2px 0 8px">Ao tocar no cartão: 1 produto abre o produto; 2 ou mais abrem a página “Destaques” com todos eles. Sem nenhum, abre este destaque.</div>
      <input class="in" data-dps="1" placeholder="Buscar produto…" style="margin-bottom:8px">
      <div class="bft-dpl">${L.map(({ x, c }) => { if (!x.id) x.id = rid(); return `<label class="bft-dpi" data-nm="${esc((x.nome + " " + c).toLowerCase())}"><input type="checkbox" data-dp="${esc(x.id)}"${sel.has(String(x.id)) ? " checked" : ""}><span class="th" ${thumb(x.img)}>${x.img ? "" : IC.img}</span><span style="min-width:0"><b>${esc(x.nome)}</b><small>${esc(c)} · ${brl(x.preco || 0)}</small></span></label>`; }).join("")}</div></div>`;
  }
  /* lista de produtos da categoria: 20 por página (com 200 produtos não carrega tudo de uma vez) */
  const POR_PAG = 20;
  function pagina(ci, L) {
    const n = L.length, tot = Math.ceil(n / POR_PAG); ST.pg = ST.pg || {}; const pg = Math.min(ST.pg[ci] || 0, Math.max(0, tot - 1)); ST.pg[ci] = pg;
    if (tot <= 1) return L.join("");
    return L.slice(pg * POR_PAG, pg * POR_PAG + POR_PAG).join("") + `<div class="bft-pgn"><button class="bft-ib" data-k="cpg" data-v="${ci}:${pg - 1}"${pg ? "" : " disabled"} aria-label="Página anterior">${IC.back}</button><span>Página <b>${pg + 1}</b> de ${tot} · ${n} produtos</span><button class="bft-ib" data-k="cpg" data-v="${ci}:${pg + 1}"${pg < tot - 1 ? "" : " disabled"} aria-label="Próxima página" style="transform:scaleX(-1)">${IC.back}</button></div>`;
  }
  /* pesquisa de produto (nome, descrição ou subcategoria) em todas as categorias; 20 por página */
  function buscaProdHtml() {
    const q = nrm(ST.pq || "").trim(); if (!q) return "";
    const ws = q.split(/\s+/), d = ST.ed.dados, L = [];
    d.categorias.forEach((c, ci) => (c.produtos || []).forEach((p, pi) => { const h = nrm([p.nome, p.desc, p.sub].filter(Boolean).join(" ")); if (ws.every(w => h.includes(w))) L.push(`<div class="bft-pr" data-k="cprod" data-v="${ci}:${pi}"><span class="th" ${thumb(p.img)}>${p.img ? "" : IC.img}</span><span style="min-width:0"><b>${esc(p.nome)}</b><small>${esc(c.nome)}${p.sub ? " · " + esc(p.sub) : ""}</small></span><span class="vl">${brl(p.preco)}${ST.ed.modo == "prod" ? `<button class="bft-esg${p.esg ? " on" : ""}" data-k="cesg" data-v="${ci}:${pi}" title="Tocar para mudar">${p.esg ? "Esgotado" : "Disponível"}</button>` : p.esg ? `<div class="es">ESGOTADO</div>` : ""}</span></div>`); }));
    return `<div class="bft-cat"><div class="ch" style="padding:12px 14px"><b style="flex:1">${L.length ? L.length + " produto" + (L.length > 1 ? "s" : "") + " achado" + (L.length > 1 ? "s" : "") : "Nenhum produto achado"}</b></div>${pagina("q", L)}</div>`;
  }
  /* cores da barra de aviso (vazio = cores do tema) */
  function avCores(av) {
    const c = ST.ed.dados.cores || {}, pri = /^#[0-9a-f]{6}$/i.test(c.pri || "") ? c.pri : "#d81b60", sob = luz(pri) > .6 ? "#111111" : "#ffffff";
    const L = [["cf", "Fundo da barra", pri], ["ct", "Cor do texto", sob], ["cb", "Fundo do cronômetro", ""], ["cbt", "Números do cronômetro", ""]];
    return `<label class="bft-lb" style="display:block;margin-top:12px">Cores da barra</label><div class="bft-avc">${L.map(([k, t, pad]) => `<label><input type="color" data-av="${k}" value="${av[k] || pad || (k == "cb" ? "#000000" : sob)}"><span>${t}<small>${av[k] ? `<button type="button" data-k="avpad" data-v="${k}">usar a do tema</button>` : "do tema"}</small></span></label>`).join("")}</div>`;
  }
  /* categoria e subcategoria do produto: marcar em vez de escrever */
  function subsDe(ci) { const c = ST.ed.dados.categorias[ci]; return [...new Set([...((c && c.subs) || []), ...((c && c.produtos) || []).map(x => String(x.sub || "").trim())].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")); }
  function catSubHtml() {
    const pp = ST.pp, d = ST.ed.dados, ci = pp.nci, cur = String(pp.p.sub || ""), subOn = SUBCAT.includes(ST.ed.nicho);
    const L = subsDe(ci); if (cur && !L.includes(cur)) L.push(cur);
    return `<div class="bft-f"><label>Categoria</label><div class="bft-chs">${d.categorias.map((c, i) => `<button type="button" class="${i == ci ? "on" : ""}" data-k="ppcat" data-v="${i}">${esc(c.nome || "Sem nome")}</button>`).join("")}</div></div>
      ${subOn ? `<div class="bft-f"><label>Subcategoria (opcional)</label><div class="bft-chs">${L.map(s => `<button type="button" class="${s == cur ? "on" : ""}" data-k="ppsub" data-v="${esc(s)}">${esc(s)}</button>`).join("")}<span class="bft-chn"><input class="in" id="bftnsub" placeholder="Nova subcategoria" maxlength="40" autocomplete="off"><button type="button" class="b g sm" data-k="ppsubn">${IC.plus}Criar</button></span></div><input type="hidden" data-pp="sub" value="${esc(cur)}"><div class="bft-hint">Toque para marcar (toque de novo para tirar). Na página da categoria, o cliente filtra por ela.</div></div>` : ""}`;
  }
  function janelaProd(ci, pi, dest) {
    const d = ST.ed.dados, p = dest != null ? (d.destaques[dest] || { titulo: "Promoção", nome: "", desc: "", preco: 0, de: 0, un: "CX", img: "" }) : (pi != null ? d.categorias[ci].produtos[pi] : { id: rid(), nome: "", desc: "", preco: 0, de: 0, un: "CX", img: "", esg: false });
    ST.pp = { ci, pi, dest, nci: ci, p: clone(p) };
    const pzCat = dest == null && ehPizza(d.categorias[ci]) && d.pizza && (d.pizza.tamanhos || []).length, pzT = pzCat ? d.pizza.tamanhos : [];
    md(`<h3>${dest != null ? "Destaque" : pi != null ? (pzCat ? "Editar sabor" : "Editar produto") : (pzCat ? "Novo sabor" : "Novo produto")}</h3>
      <div class="bft-fp"><span class="th" id="bftpth" ${thumb(p.img)}>${p.img ? "" : IC.img}</span><div class="bft-row" style="gap:6px">${ST.cfg.banco ? `<button class="b g sm" data-k="pbanco">${IC.img}Do banco de imagens</button>` : ""}<button class="b g sm" data-k="pfoto">${IC.up}Do celular</button><div class="bft-hint" style="width:100%;margin-top:2px">Foto quadrada fica melhor (como no iFood).</div></div></div>
      ${dest != null ? `<div class="bft-f"><label>Título do cartão</label><input class="in" data-pp="titulo" value="${esc(p.titulo || "")}" placeholder="Promoção" maxlength="30"></div>` : ""}
      <div class="bft-f"><label>Nome do produto</label><input class="in" data-pp="nome" value="${esc(p.nome)}" maxlength="160"></div>
      <div class="bft-f"><label>Descrição (opcional)</label><input class="in" data-pp="desc" value="${esc(p.desc || "")}" placeholder="Ex.: Caixa com 12 unidades" maxlength="160"></div>
      ${dest == null && !pzCat ? `<div id="bftcs">${catSubHtml()}</div>` : ""}
      ${dest == null && VARIACOES.includes(ST.ed.nicho) ? `<div class="bft-f"><label>Tamanhos (opcional)</label><input class="in" data-pp="tams" value="${esc(p.tams || "")}" placeholder="Ex.: P, M, G, GG ou 38, 40, 42" maxlength="80"></div><div class="bft-f"><label>Cores (opcional)</label><input class="in" data-pp="cores" value="${esc(p.cores || "")}" placeholder="Ex.: Preto, Branco, Azul-marinho" maxlength="120"></div><div class="bft-hint">Separe por vírgula. O cliente escolhe o tamanho e a cor antes de pôr no pedido.</div>` : ""}
      ${pzCat ? `<label class="bft-lb" style="display:block;margin-top:12px">Preço por tamanho</label><div class="bft-pts">${pzT.map(t => `<div class="bft-f" style="margin-top:4px"><label>${esc(t.nome)}${t.fatias ? ` · ${t.fatias} fatias` : ""}</label><input class="in" data-pt="${esc(t.id)}" value="${fmP((p.precos || {})[t.id])}" inputmode="decimal" placeholder="0,00"></div>`).join("")}</div><div class="bft-hint">Deixe vazio o tamanho que este sabor não tem.</div>` : `<div class="bft-3"><div class="bft-f"><label>Preço</label><input class="in" data-pp="preco" value="${fmP(p.preco)}" inputmode="decimal" placeholder="0,00"></div><div class="bft-f"><label>Preço antigo</label><input class="in" data-pp="de" value="${fmP(p.de)}" inputmode="decimal" placeholder="opcional"></div><div class="bft-f"><label>Unid.</label><input class="in" data-pp="un" value="${esc(p.un || "")}" maxlength="6" placeholder="CX"></div></div>
      <div class="bft-hint">Com preço antigo maior, aparece o desconto (ex.: -9%) no lugar da unidade.</div>`}
      ${dest != null ? destProdsHtml(p) : ""}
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
    const on = ev.target.closest("[data-onde]"); if (on && ST && ST.ed) pisca(on.dataset.onde);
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
      tarq: () => escolher(".html,.htm,text/html", async f => { try { ocupado("Enviando o tema…"); const h = await f.text(); lerTema(); if (ST.tt.cat == "redes") { if (!/contenteditable|data-modelo/i.test(h)) toast("Atenção: esse HTML não tem áreas editáveis (veja REDES-PADRAO.md)"); } else if (!/window\.TEMA/.test(h)) toast("Atenção: esse HTML não lê window.TEMA (veja TEMAS-PADRAO.md)"); const up = await ST.cfg.subir(new File([h], f.name || "tema.html", { type: "text/html" })); lerTema(); ST.tt.arquivo = up.id; janelaTema(ST.tt, true); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      tcapa: () => escolher("image/*", async f => { try { ocupado("Enviando a capa…"); lerTema(); ST.tt.capa = await subirImg(f, 900); janelaTema(ST.tt, true); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      tcapax: () => { lerTema(); ST.tt.capa = ""; janelaTema(ST.tt, true); },
      tver: async () => { const t2 = ST.tt; try { const w = window.open("", "_blank"); const h = await fonte(t2); w.document.open(); w.document.write(h); w.document.close(); } catch (x) { toast("Não consegui abrir"); } },
      tdel: async () => { if (!confirma("td" + ST.tt.id, "Toque de novo para apagar o tema")) return; try { await salvaT({ del: [ST.tt.id] }, "Tema apagado"); md(null); } catch (x) { } },
      tsalva: async () => { const t2 = ST.tt; lerTema(); if (!t2.nome.trim()) return toast("Escreva o nome do tema"); if (!t2.caminho && !t2.arquivo) return toast("Envie o HTML do tema"); try { await salvaT({ add: [t2] }, "Tema salvo ✓"); md(null); } catch (x) { } },
      /* cliente: galeria */
      clock: () => { const t2 = ST.D.temas.find(x => x.id == v); md(`<div style="text-align:center"><div style="width:62px;height:62px;border-radius:50%;margin:4px auto 12px;display:grid;place-items:center;background:rgba(255,198,0,.14);border:1px solid rgba(255,198,0,.5);color:var(--y)">${IC.lock}</div><h3>Tema ${esc(t2.nome)}</h3><div class="sub">${t2.planos.length ? `Este tema é liberado a partir do plano <b>${esc(t2.planos.join(" ou "))}</b>.` : "Este tema ainda não está liberado para você."}${ST.D.plano ? ` Seu plano atual: <b>${esc(ST.D.plano)}</b>.` : ""}<br>Fale com a equipe para liberar.</div><button class="b g" data-k="mdx">Entendi</button></div>`); },
      ced: () => { md(null); abreEditor(v); },
      tprev: () => previa(v),
      /* cliente: editor */
      cvolta: () => voltaGaleria(),
      cmodo: () => { E.modo = v == "prod" ? "prod" : "tema"; ST.pcat = null; ST.pq = ""; desenhaEditor(); ST.el.scrollTop = 0; },
      pcat: () => { ST.pcat = v === "" ? null : +v; desenhaEditor(); },
      pnovo: () => { let ci = ST.pcat != null && d.categorias[ST.pcat] ? ST.pcat : d.categorias.findIndex(c => !c.tipo); if (ci < 0) ci = 0; if (!d.categorias.length) { d.categorias.push({ nome: "Produtos", produtos: [] }); ci = 0; } janelaProd(ci, null); },
      cesg: () => { const [ci, pi] = v.split(":").map(Number), p = d.categorias[ci] && d.categorias[ci].produtos[pi]; if (!p) return; p.esg = !p.esg; mudou(); desenhaEditor(); toast(p.esg ? "Marcado como esgotado" : "Disponível de novo"); },
      cver: () => { E.ver = v == "1"; desenhaEditor(); },
      csec: () => { E.sec = E.sec == v ? "" : v; desenhaEditor(); },
      rver: () => { const t2 = ST.D.temas.find(x => x.id == v); if (t2) redesVer(t2); },
      rusar: async () => { try { ocupado("Preparando o modelo…"); const r = await ST.cfg.api("/cliente/modelo/usar", { tema: v }); ocupado(null); md(null); if (ST.cfg.usarModelo) ST.cfg.usarModelo(r); } catch (x) { ocupado(null); toast(x.message || "Não consegui abrir o modelo"); } },
      rsol: async () => { try { ocupado("Enviando…"); await ST.cfg.api("/cliente/modelo/solicitar", { tema: v }); ocupado(null); md(null); toast("Pedido enviado ✓ A nossa equipe vai falar com você"); } catch (x) { ocupado(null); toast(x.message || "Não consegui enviar"); } },
      cmodelo: () => impModelo(),
      cplan: () => { if (!window.BFPlanilha || !window.BFCasar) return toast("Carregando… tente de novo em instantes"); escolher(".xlsx,.xls,.xlsm,.ods,.csv,.txt,.pdf", f => planLer(f, d)); },
      pflt: () => { ST.pl.f = v; md(planHtml()); novosBind(); },
      ptn: () => { const n = ST.pl.N[+v]; if (n) { n.sel = !n.sel; md(planHtml()); novosBind(); } },
      psug: () => { const P = ST.pl, [a, j] = String(v).split(":").map(Number), r = P.R[a], l = P.L[j]; if (!r || !l) return; const k = BFCasar.fator(P.P[r.i].nome) || 1; Object.assign(r, { ri: j, novo: Math.round(l.preco * k * 100) / 100, st: "alt", sel: true, aviso: "Escolhido por você" + (k != 1 ? ` · R$ ${fmP(l.preco)} × ${k}` : "") }); md(planHtml()); },
      ptg: () => { const r = ST.pl.R[+v]; if (r && (r.st == "alt" || r.st == "dup")) { r.sel = !r.sel; md(planHtml()); } },
      ptodos: () => { const P = ST.pl; if (P.f == "novos") { const q = nrm(P.q), L = P.N.filter(n => !q || nrm(n.nome).includes(q)), on = !L.every(n => n.sel); L.forEach(n => n.sel = on); md(planHtml()); novosBind(); return; } const L = P.R.filter(r => r.st == "alt" || r.st == "dup"), on = !L.every(r => r.sel); L.forEach(r => r.sel = on); md(planHtml()); },
      pcanc: () => { ST.pl = null; md(null); },
      papl: async () => { const P = ST.pl, fila = []; let n = 0, k = 0; P.R.forEach(r => { if (r.sel && r.novo > 0) { P.P[r.i].ref.preco = r.novo; n++; } });
        P.N.forEach(x => { if (!x.sel) return; let c = d.categorias.find(c => !c.tipo && c.nome == x.cat); if (!c) { c = { nome: x.cat || "Novos produtos", produtos: [] }; d.categorias.push(c); } const np = { id: "n" + rid(), nome: x.nome, desc: "", preco: x.preco, de: 0, un: "", img: x.foto || "", pend: 1 }; if (np.img) delete np.pend; c.produtos.push(np); if (!np.img && x.link) fila.push([np, x.link]); k++; });
        ST.pl = null; md(null); if (!n && !k) return; mudou(); desenhaEditor();
        const falhas = fila.length ? await baixaFotos(fila) : 0; if (fila.length) { mudou(); desenhaEditor(); }
        const semFoto = falhas + P.N.filter(x => x.sel && !x.foto && !x.link).length;
        toast([n ? `${n} preço${n == 1 ? "" : "s"} atualizado${n == 1 ? "" : "s"}` : "", k ? `${k} produto${k == 1 ? "" : "s"} novo${k == 1 ? "" : "s"}` : ""].filter(Boolean).join(" e ") + (fila.length ? `, ${fila.length - falhas} foto${fila.length - falhas == 1 ? "" : "s"} baixada${fila.length - falhas == 1 ? "" : "s"}` : "") + (semFoto ? ` (${semFoto} aguardando foto)` : "") + ". Toque em Salvar para enviar"); },
      clogo: () => escolher("image/*", async f => { try { ocupado("Enviando o logo…"); d.loja.logo = await subirImg(f, 500); mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      clogox: () => { d.loja.logo = ""; mudou(); desenhaEditor(); },
      cleve: async () => { const R = [], ad = (o, k, mx) => { if (o && typeof o[k] == "string" && o[k] && !/^(https?:|data:)/.test(o[k])) R.push([o, k, mx]); };
        ad(d.loja, "logo", 500); ad(d.layout, "heroImg", 1200); (d.banners || []).forEach(b => { ad(b, "img", 1600); ad(b, "imgD", 2000); }); (d.categorias || []).forEach(c => (c.produtos || []).forEach(p => ad(p, "img", 900)));
        if (!R.length || !window.BFFoto) return toast("Não há imagens para ajustar");
        const feito = {}; let n = 0, antes = 0, depois = 0;
        try { for (let i = 0; i < R.length; i++) { const [o, k, mx] = R[i], id = o[k]; ocupado("Deixando as imagens leves…", `${i + 1} de ${R.length}`, i / R.length);
            if (feito[id] !== undefined) { if (feito[id]) o[k] = feito[id]; continue; }
            feito[id] = ""; const bl = await (await fetch(ST.cfg.furl(id))).blob(); if (bl.type == "image/webp" && bl.size < 80e3) continue;
            const r = await BFFoto.prep(bl, { max: mx, aparar: false, q: .85 }); if (!r.blob || r.blob.size > bl.size * .85) continue;
            const up = await ST.cfg.subir(new File([r.blob], "img.webp", { type: r.blob.type })); feito[id] = o[k] = up.id; n++; antes += bl.size; depois += r.blob.size; }
        } catch (x) { toast(x.message || "Não consegui ajustar todas"); }
        ocupado(null); if (!n) return toast("As imagens já estão leves");
        mudou(); desenhaEditor(); toast(`${n} imagem${n == 1 ? "" : "s"} mais leve${n == 1 ? "" : "s"}: ${Math.round(antes / 1024)} KB → ${Math.round(depois / 1024)} KB. Toque em Salvar para enviar`); },
      cest: () => { ["cartaoFundo", "cartaoTexto", "seloFundo", "seloTexto"].forEach(k => delete d.cores[k]); Object.assign(d.cores, ESTILOS[+v].c(d.cores.pri || "#ff6b00")); mudou(); desenhaEditor(); },
      cmarca: () => { marca(v); mudou(); desenhaEditor(); },
      ztadd: () => { d.pizza.tamanhos.push({ id: "t" + rid().slice(0, 4), nome: "", fatias: 0 }); mudou(); desenhaEditor(); const L = ST.el.querySelectorAll('[data-tk="nome"]'); if (L.length) L[L.length - 1].focus(); },
      ztdel: () => { const t = d.pizza.tamanhos[+v]; if (!confirma("zt" + v, `Toque de novo para apagar o tamanho "${t.nome || "sem nome"}"`)) return; d.pizza.tamanhos.splice(+v, 1); mudou(); desenhaEditor(); },
      vdlink: async () => { try { await navigator.clipboard.writeText(v); toast("Link copiado"); } catch (x) { toast(v); } },
      vdadd: () => { d.loja.vend = [...(d.loja.vend || []), { nome: "", tel: "", foto: "" }]; marcaSujo(); desenhaEditor(); },
      vdrm: () => { d.loja.vend = (d.loja.vend || []).filter((x, i) => i != +v); if (!d.loja.vend.length) delete d.loja.vend; mudou(); desenhaEditor(); },
      vdfoto: () => escolher("image/*", async f => { try { const bl = window.BFFoto && BFFoto.ajustar ? await BFFoto.ajustar(f, { tam: 320 }) : f; if (!bl) return; ocupado("Enviando a foto…"); const up = await ST.cfg.subir(new File([bl], "vendedor.webp", { type: bl.type || "image/webp" })); d.loja.vend[+v].foto = up.id; mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      lyfoto: () => escolher("image/*", async f => { try { ocupado("Enviando a foto…"); d.layout = { ...(d.layout || {}), heroImg: await subirImg(f, 1200) }; mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      lyfotox: () => { d.layout = { ...(d.layout || {}), heroImg: "" }; mudou(); desenhaEditor(); },
      cly: () => { const [a, b] = v.split(":"); d.layout = { ...(d.layout || {}), [a]: b }; mudou(); desenhaEditor(); },
      xadd: () => { d.extras.itens.push({ id: "a" + rid().slice(0, 5), nome: "", preco: 0 }); mudou(); desenhaEditor(); const L = ST.el.querySelectorAll('[data-xk="nome"]'); if (L.length) L[L.length - 1].focus(); },
      xdel: () => { const a = d.extras.itens[+v]; if (a.nome && !confirma("xd" + v, `Toque de novo para apagar "${a.nome}"`)) return; d.extras.itens.splice(+v, 1); mudou(); desenhaEditor(); },
      zregra: () => { d.pizza.regra = v; mudou(); desenhaEditor(); },
      zmodelo: () => { if (!confirma("zmod", "Toque de novo: o cardápio atual será trocado pelo de exemplo")) return; usaModelo(); E.modelo = true; E.sec = "cat"; mudou(); desenhaEditor(); },
      cfino: () => { E.fino = !E.fino; t.parentElement.open = E.fino; },
      cbadd: () => escolher("image/*", async fs => { try { for (let i = 0; i < fs.length; i++) { ocupado("Enviando banner…", `${i + 1} de ${fs.length}`); d.banners.push({ img: await subirImg(fs[i], 1800), link: "" }); } mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }, true),
      cbd: () => escolher("image/*", async fs => { try { ocupado("Enviando o banner do computador…"); d.banners[+v].imgD = await subirImg(fs[0], 2400); mudou(); desenhaEditor(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }),
      cbdx: () => { delete d.banners[+v].imgD; mudou(); desenhaEditor(); },
      cbdel: () => { d.banners.splice(+v, 1); mudou(); desenhaEditor(); },
      cbmv: () => { const i = +v; if (i > 0) { [d.banners[i - 1], d.banners[i]] = [d.banners[i], d.banners[i - 1]]; mudou(); desenhaEditor(); } },
      cdadd: () => janelaProd(null, null, d.destaques.length),
      cdest: () => janelaProd(null, null, +v),
      ccadd: () => { d.categorias.push({ nome: "Nova categoria", produtos: [] }); mudou(); desenhaEditor(); const ins = ST.el.querySelectorAll("[data-cn]"); const l = ins[ins.length - 1]; if (l) { l.focus(); l.select(); } },
      ccmv: () => { const i = +v; if (i > 0) { [d.categorias[i - 1], d.categorias[i]] = [d.categorias[i], d.categorias[i - 1]]; mudou(); desenhaEditor(); } },
      ccdel: () => { const c = d.categorias[+v]; if (c.produtos.length && !confirma("cc" + v, `Toque de novo para apagar "${c.nome}" e os ${c.produtos.length} produtos`)) return; d.categorias.splice(+v, 1); mudou(); desenhaEditor(); },
      cpadd: () => janelaProd(+v, null),
      avpad: () => { const a = d.loja.aviso || {}; delete a[v]; mudou(); desenhaEditor(); },
      cpg: () => { const [ci, pg] = v.split(":"); ST.pg = ST.pg || {}; ST.pg[ci] = Math.max(0, +pg); if (ci == "q") { const r = $("#bftpqr"); if (r) { r.innerHTML = buscaProdHtml(); r.scrollIntoView({ block: "start" }); } return; } desenhaEditor(); const c = document.querySelectorAll("#bftcats .bft-cat")[+ci]; if (c) c.scrollIntoView({ block: "start" }); },
      ppcat: () => { lerProd(); const pp = ST.pp; pp.nci = +v; if (pp.p.sub && !subsDe(pp.nci).includes(pp.p.sub)) { const nc = d.categorias[pp.nci]; nc.subs = [...new Set([...(nc.subs || []), pp.p.sub])]; } const w = $("#bftcs"); if (w) w.innerHTML = catSubHtml(); },
      ppsub: () => { const pp = ST.pp; pp.p.sub = pp.p.sub == v ? "" : v; if (!pp.p.sub) delete pp.p.sub; const w = $("#bftcs"); if (w) w.innerHTML = catSubHtml(); },
      ppsubn: () => { const i = $("#bftnsub"), n = String(i && i.value || "").trim().replace(/\s+/g, " ").slice(0, 40); if (!n) return toast("Escreva o nome da subcategoria"); const pp = ST.pp, c = d.categorias[pp.nci]; c.subs = [...new Set([...(c.subs || []), n])]; pp.p.sub = n; mudou(); const w = $("#bftcs"); if (w) w.innerHTML = catSubHtml(); },
      cprod: () => { const [ci, pi] = v.split(":").map(Number); janelaProd(ci, pi); },
      ccopia: async () => { try { await navigator.clipboard.writeText(urlLoja(ST.D.loja.slug)); toast("Link copiado ✓"); } catch (x) { toast(urlLoja(ST.D.loja.slug)); } },
      csalva: async () => {
        E.slug = (E.slug || "").replace(/-+/g, "-").replace(/^-|-$/g, "");
        if (E.ativo && !E.slug) { E.sec = "pub"; desenhaEditor(); return toast("Escolha o link da loja para colocar no ar"); }
        if (E.slug && E.slug.length < 3) { E.sec = "pub"; desenhaEditor(); return toast("O link da loja precisa de pelo menos 3 letras ou números"); }
        if ((d.loja.vend || []).some(v => v.tel && String(v.tel).replace(/\D/g, "").length < 10)) { desenhaEditor(); return toast("Algum número de vendedor está incompleto. Use DDD + número (ex.: 81 98888-8888)"); }
        try { ocupado("Salvando a loja…"); const r = await ST.cfg.api("/cliente/loja/salvar", { loja: { tema: E.t.id, slug: E.slug, ativo: E.ativo, dados: d } }); ST.D.loja = r.loja; E.slug = r.loja.slug; E.ativo = r.loja.ativo; ST.sujo = false; desenhaEditor(); toast(ST.cfg.equipe ? "Salvo. O cliente recebeu o aviso ✓" : r.loja.ativo ? "Loja salva e no ar ✓" : "Loja salva ✓"); } catch (x) { const msg = "Não salvou: " + (x.message || "erro inesperado"); toast(msg); const s = $("#bftst"); if (s) { s.textContent = msg; s.className = "erro"; } }
        ocupado(null);
      },
      /* produto */
      pfoto: () => { lerProd(); escolher("image/*", async f => { try { ocupado("Preparando a foto…"); let r = await BFFoto.prep(f, { max: 2000 }); ocupado(null); const bl = BFFoto.ajustar ? await BFFoto.ajustar(r.blob) : r.blob; if (!bl) return; ocupado("Enviando a foto…"); const up = await ST.cfg.subir(new File([bl], "produto.webp", { type: bl.type })); ST.pp.p.img = up.id; reabreProd(); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); }); },
      pbanco: () => { lerProd(); ST.bq = ""; janelaBanco(); },
      pusa: () => { const it = ST.banco.itens.find(x => x.id == v); if (!it) return; ST.pp.p.img = it.foto; if (!ST.pp.p.nome) ST.pp.p.nome = it.nome; reabreProd(); },
      pvolta: () => reabreProd(),
      pok: () => { lerProd(); const pp = ST.pp, p = pp.p; if (!p.nome.trim()) return toast("Escreva o nome do produto"); if (p.precos && !Object.keys(p.precos).length && $(".bft-md [data-pt]")) return toast("Coloque o preço de pelo menos um tamanho"); if (pp.dest != null) d.destaques[pp.dest] = p; else { const nc = pp.nci != null && d.categorias[pp.nci] ? pp.nci : pp.ci; if (pp.pi != null && nc == pp.ci) d.categorias[pp.ci].produtos[pp.pi] = p; else { if (pp.pi != null) d.categorias[pp.ci].produtos.splice(pp.pi, 1); d.categorias[nc].produtos.push(p); if (nc != pp.ci) toast("Produto movido para " + (d.categorias[nc].nome || "a categoria")); } } md(null); mudou(); desenhaEditor(); },
      pdel: () => { const pp = ST.pp; if (pp.dest != null) d.destaques.splice(pp.dest, 1); else d.categorias[pp.ci].produtos.splice(pp.pi, 1); md(null); mudou(); desenhaEditor(); },
    };
    if (A[k]) { ev.preventDefault(); A[k](); }
  }
  function lerTema() { const t = ST.tt, m = $(".bft-md"); if (!m || !t) return; m.querySelectorAll("[data-tt]").forEach(i => { t[i.dataset.tt] = i.type == "checkbox" ? i.checked : i.value; }); t.planos = [...m.querySelectorAll("[data-ttp]")].filter(i => i.checked).map(i => i.dataset.ttp); t.clientes = [...m.querySelectorAll("[data-ttc]")].filter(i => i.checked).map(i => i.dataset.ttc); }
  function lerProd() { const m = $(".bft-md"), p = ST.pp && ST.pp.p; if (!m || !p) return; m.querySelectorAll("[data-pp]").forEach(i => { const k = i.dataset.pp; p[k] = i.type == "checkbox" ? i.checked : (k == "preco" || k == "de") ? leP(i.value) : i.value; }); if ("sub" in p) { p.sub = String(p.sub || "").trim().replace(/\s+/g, " "); if (!p.sub) delete p.sub; }
    const pts = m.querySelectorAll("[data-pt]"); if (pts.length) { p.precos = {}; pts.forEach(i => { const v = leP(i.value); if (v) p.precos[i.dataset.pt] = v; }); const v = Object.values(p.precos); p.preco = v.length ? Math.min(...v) : 0; p.de = 0; } }
  function reabreProd() { const pp = ST.pp, keep = clone(pp.p); janelaProd(pp.ci, pp.pi, pp.dest); ST.pp.p = keep; const m = $(".bft-md"); if (m) { m.querySelectorAll("[data-dp]").forEach(i => { i.checked = (keep.prods || []).map(String).includes(i.dataset.dp); }); { const n = (keep.prods || []).length, e = m.querySelector("#bftdpn"); if (e) e.textContent = n ? n + " escolhido" + (n > 1 ? "s" : "") : ""; } m.querySelectorAll("[data-pp]").forEach(i => { const k = i.dataset.pp; if (i.type == "checkbox") i.checked = !!keep[k]; else i.value = (k == "preco" || k == "de") ? fmP(keep[k]) : (keep[k] || ""); }); m.querySelectorAll("[data-pt]").forEach(i => { i.value = fmP((keep.precos || {})[i.dataset.pt]); }); } atualizaThumb(); }
  function atualizaThumb() { const th = $("#bftpth"), p = ST.pp && ST.pp.p; if (th && p) { th.style.backgroundImage = p.img ? `url(${ST.cfg.furl(p.img)})` : ""; th.innerHTML = p.img ? "" : IC.img; } }
  let tq = null;
  function digita(ev) {
    const t = ev.target; if (!ST) return; const E = ST.ed, d = E && E.dados;
    if (t.dataset.bq != null) { ST.bq = t.value; clearTimeout(tq); tq = setTimeout(() => { const pos = t.selectionStart; janelaBanco().then(() => { const n = document.querySelector("[data-bq]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } }); }, 220); return; }
    if (!E) return;
    if (t.dataset.pq != null) { ST.pq = t.value; ST.pg = ST.pg || {}; ST.pg.q = 0; const r = $("#bftpqr"), c = $("#bftcats"); if (r) r.innerHTML = buscaProdHtml(); if (c) c.hidden = !!ST.pq.trim(); return; }
    if (t.dataset.dp !== undefined && ST.pp) { const P = ST.pp.p, id = t.dataset.dp; P.prods = (P.prods || []).filter(x => String(x) != id); if (t.checked) P.prods.push(id); if (!P.prods.length) delete P.prods; const n = (P.prods || []).length, e = $("#bftdpn"); if (e) e.textContent = n ? n + " escolhido" + (n > 1 ? "s" : "") : ""; return; }
    if (t.dataset.dps !== undefined) { const q = t.value.trim().toLowerCase(); document.querySelectorAll(".bft-dpi").forEach(r => { r.hidden = !!q && !r.dataset.nm.includes(q); }); return; }
    if (t.dataset.vd !== undefined) { const x = (d.loja.vend || [])[+t.dataset.vd]; if (x) { x[t.dataset.vk] = t.value; if (t.dataset.vk == "tel") t.classList.toggle("bft-vderr", !!t.value && t.value.replace(/\D/g, "").length < 10); marcaSujo(); clearTimeout(tq); tq = setTimeout(() => prever(), 500); } return; }
    if (t.dataset.min) { const v = leP(t.value); if (v > 0) d.loja.minimo = v; else delete d.loja.minimo; mudou(); return; }
    if (t.dataset.av) { const a = d.loja.aviso = d.loja.aviso || {}, k = t.dataset.av; a[k] = t.type == "checkbox" ? t.checked : t.value; if (!a[k]) delete a[k]; if (!Object.keys(a).length) delete d.loja.aviso; mudou(); if ((t.type == "checkbox" || t.type == "color") && ev.type == "change") desenhaEditor(); return; }
    if (t.dataset.d) { const [a, b] = t.dataset.d.split("."); d[a][b] = t.type == "checkbox" ? t.checked : t.value; mudou(); }
    else if (t.dataset.cor) {
      const ks = t.dataset.cor.split(","), v = t.value, vars = {}; ks.forEach(k => { d.cores[k] = v; vars[k] = v; }); aoVivo(vars);
      const row = t.closest(".bft-cr"); if (row) { row.querySelector(".sw").style.background = v; row.querySelector("em").textContent = v.toUpperCase(); }
      if (ev.type == "change") { mudou(); const s = ST.el.querySelector(".bft-sec.on>button small"); const ea = estAtivo(d.cores); if (s) s.textContent = "Estilo " + ESTILOS[ea].n + " · cor da sua marca"; ST.el.querySelectorAll(".bft-est").forEach((b, i) => b.classList.toggle("on", i == ea)); } else marcaSujo();
    }
    else if (t.dataset.marca) { const vars = marca(t.value); aoVivo(vars); const row = t.closest(".bft-cr"); row.querySelector(".sw").style.background = t.value; row.querySelector("em").textContent = t.value.toUpperCase(); if (ev.type == "change") { mudou(); desenhaEditor(); } else marcaSujo(); }
    else if (t.dataset.tz != null) { const z = d.pizza.tamanhos[+t.dataset.tz]; if (t.dataset.tk == "fatias") z.fatias = Math.min(32, parseInt(t.value.replace(/\D/g, "")) || 0); else z.nome = t.value; mudou(); }
    else if (t.dataset.ly) { d.layout = { ...(d.layout || {}), [t.dataset.ly]: t.value }; mudou(); }
    else if (t.dataset.zm) { d.pizza.meio = t.checked; mudou(); desenhaEditor(); }
    else if (t.dataset.za) { d.pizza.adicional = leP(t.value); mudou(); if (ev.type == "change") desenhaEditor(); }
    else if (t.dataset.xi != null) { const a = d.extras.itens[+t.dataset.xi]; if (t.dataset.xk == "preco") { a.preco = leP(t.value); if (ev.type == "change") t.value = fmP(a.preco); } else a.nome = t.value; mudou(); }
    else if (t.dataset.xt) { if (t.dataset.xt == "max") d.extras.max = Math.min(20, parseInt(t.value.replace(/\D/g, "")) || 0); else d.extras.titulo = t.value; mudou(); }
    else if (t.dataset.cx != null) { const c = d.categorias[+t.dataset.cx]; if (t.checked) { c.tipo = "extras"; if (!d.extras) d.extras = EXTRAS0(); } else delete c.tipo; mudou(); desenhaEditor(); }
    else if (t.dataset.ct != null) { const c = d.categorias[+t.dataset.ct]; if (t.checked) { c.tipo = "pizza"; if (!d.pizza) d.pizza = PIZZA0(); } else delete c.tipo; mudou(); desenhaEditor(); }
    else if (t.dataset.tam) { d.loja.logoTam = +t.value; const b = $("#bfttam"); if (b) b.textContent = t.value + "%"; aoVivo({ logoTam: t.value / 100 }); if (ev.type == "change") mudou(); else marcaSujo(); }
    else if (t.dataset.cn != null && ev.type == "input") { d.categorias[+t.dataset.cn].nome = t.value; mudou(); }
    else if (t.dataset.e) { if (t.dataset.e == "slug") E.slug = t.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, ""); else E.ativo = t.checked; marcaSujo(); if (t.dataset.e == "ativo") desenhaEditor(); }
  }
  window.BFTemas = { adm, cliente, fecha };
})();
