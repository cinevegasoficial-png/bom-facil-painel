/* BOM FÁCIL · artes de redes sociais (WhatsApp, Stories, Feed)
   Igual ao encarte web, mas o resultado são imagens para baixar:
   1. lê as artes (acha os blocos de produto, preço, nome e embalagem: areas.js, OCR no navegador, sem IA paga)
   2. conferência com ajuste (corrigir textos, apagar ou desenhar blocos)
   3. editar produtos e atualizar preços/nomes por planilha
   4. "Gerar artes": redesenha só o que mudou, nas cores da arte, e as artes novas viram as de baixar (a original fica guardada)
   Uso: BFArte.abrir({ e, furl, subir, salvar, toast, bloq, quem }) — salvar({ ar, arquivos? }) devolve o encarte atualizado. */
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nrm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const brl = v => "R$ " + (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fm = v => (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const isImg = f => /^image\//.test(f.tipo || "") || /\.(png|jpe?g|webp|gif)$/i.test(f.nome || "");
  const clone = o => JSON.parse(JSON.stringify(o));
  const IC = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>',
    sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    chk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
  };
  /* ===== estilos (usa as cores do app: --bg, --c, --c2, --l, --t, --m, --y) ===== */
  const ESTILO = `.bfa{position:fixed;inset:0;z-index:900;background:var(--bg);color:var(--t);overflow:auto;-webkit-overflow-scrolling:touch;animation:bfaIn .22s ease-out}
@keyframes bfaIn{from{opacity:0;transform:translateY(8px)}}
.bfa *{box-sizing:border-box}.bfa svg{width:18px;height:18px;flex:none}
.bfa-hd{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;padding:12px 18px;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-bottom:1px solid var(--l)}
.bfa-hd h2{margin:0;font-size:17px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bfa-hd small{display:block;color:var(--m);font-size:12px;font-weight:600}
.bfa-x{width:38px;height:38px;border-radius:12px;border:1px solid var(--l);background:var(--c2);color:var(--t);display:grid;place-items:center;cursor:pointer;flex:none}
.bfa-w{max-width:1180px;margin:0 auto;padding:18px 18px 120px}
.bfa-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 14px;border-bottom:1px solid var(--l)}
.bfa-tabs button{border:0;background:none;color:var(--m);font-weight:800;padding:10px 4px;margin-right:14px;border-bottom:2px solid transparent;white-space:nowrap;cursor:pointer;display:flex;gap:6px;align-items:center}
.bfa-tabs button.on{color:var(--t);border-color:var(--y)}
.bfa-arts{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:14px}
.bfa-arts button{flex:none;display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px;border-radius:12px;border:1px solid var(--l);background:var(--c);color:var(--t);font-weight:700;font-size:13px;cursor:pointer}
.bfa-arts button.on{border-color:var(--y);background:linear-gradient(90deg,rgba(255,198,0,.08),transparent),var(--c)}
.bfa-arts img{width:30px;height:38px;object-fit:cover;border-radius:6px}.bfa-arts .nv{border-style:dashed;color:var(--m)}.bfa-arts em{font-style:normal;font-size:11px;color:var(--m)}
.bfa-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
/* computador: a arte acompanha a lista ao lado; celular: arte em cima (menor) e a lista rola normalmente embaixo */
.bfa-pv{position:sticky;top:76px}
@media(max-width:860px){.bfa-g{grid-template-columns:1fr}.bfa-pv{position:static}.bfa-cv{max-width:min(100%,460px);margin:0 auto}}
.bfa-cv{position:relative;width:100%;border-radius:14px;overflow:hidden;background:var(--c2) center/100% 100% no-repeat;box-shadow:0 10px 30px rgba(0,0,0,.25);touch-action:pan-y;user-select:none;-webkit-user-select:none}
.bfa-cv.dw{cursor:crosshair;touch-action:none}.bfa-cv.dw .bfa-bx{pointer-events:none}
.bfa-bx{position:absolute;border:2px solid transparent;border-radius:8px;background:none;cursor:pointer;transition:background .15s,border-color .15s,box-shadow .15s;padding:0}
.bfa-bx:hover{border-color:rgba(255,255,255,.75);background:rgba(255,255,255,.08)}.bfa-bx.on{border-color:#fff;background:rgba(255,255,255,.1);box-shadow:0 0 0 3px rgba(0,0,0,.35)}
.bfa-bx.esg{background:rgba(120,120,130,.35)}.bfa-bx i{display:none}
.bfa-cv.cf .bfa-bx{border-color:rgba(255,198,0,.85);background:rgba(255,198,0,.06)}.bfa-cv.cf .bfa-bx.on{border-color:#fff;background:rgba(255,198,0,.24);box-shadow:0 0 0 3px rgba(255,198,0,.6)}.bfa-cv.cf .bfa-bx i{display:block}
.bfa-bx i{position:absolute;top:2px;left:2px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#111;color:#ffc600;font:800 11px/18px system-ui;font-style:normal;text-align:center}
.bfa-rect{position:absolute;border:2px dashed #fff;background:rgba(255,255,255,.12);border-radius:6px;pointer-events:none}
.bfa-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.bfa-hint{color:var(--m);font-size:12.5px;margin-top:8px;line-height:1.45}
.bfa-l{display:grid;gap:10px}
.bfa-it{display:grid;grid-template-columns:62px minmax(0,1fr);gap:12px;padding:12px;border:1px solid var(--l);border-radius:16px;background:var(--c);transition:border-color .15s}
.bfa-it.on{border-color:var(--y)}.bfa-it.esg .bfa-th{filter:grayscale(1);opacity:.55}
.bfa-th{width:62px;border-radius:8px;background-repeat:no-repeat;background-color:var(--c2);cursor:pointer}
.bfa-it .in{margin:0 0 6px;padding:9px 10px;font-size:15px}
.bfa-f3{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.6fr) minmax(0,1.3fr);gap:6px}
.bfa-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.bfa-sp{flex:1}
.bfa-esg{margin:0;font-size:14px;padding:8px 12px 8px 4px;min-height:40px;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.bfa-esg input{width:22px;height:22px;accent-color:#f58a00}
.bfa-duv .in{border-color:rgba(255,170,0,.7)!important;box-shadow:0 0 0 3px rgba(255,170,0,.14)}
.bfa-tag{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;border-radius:20px;padding:2px 8px}
.bfa-tag.dv{color:#f5a000;background:rgba(255,170,0,.12)}.bfa-tag.bfa-ok{color:#34d399;background:rgba(52,211,153,.12)}.bfa-tag.es{color:var(--m);background:var(--c2)}
.bfa-ft{position:fixed;left:0;right:0;bottom:0;z-index:6;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--bg) 94%,transparent);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-top:1px solid var(--l)}
.bfa-ft>div{max-width:1180px;margin:0 auto;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bfa-ft small{color:var(--m);font-size:13px}
.bfa-hero{max-width:640px;margin:30px auto;text-align:center;padding:30px 22px;border:1px solid var(--l);border-radius:22px;background:radial-gradient(circle at 50% 0,rgba(255,198,0,.08),transparent 60%),var(--c)}
.bfa-hero .ic{width:58px;height:58px;border-radius:18px;margin:0 auto 14px;display:grid;place-items:center;background:linear-gradient(135deg,var(--y),var(--o,#f58a00));color:#111}.bfa-hero .ic svg{width:28px;height:28px}
.bfa-hero h3{margin:0 0 8px;font-size:20px}.bfa-hero p{color:var(--m);margin:0 auto 18px;max-width:480px;line-height:1.5}
.bfa-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 20px;text-align:left}
.bfa-steps div{padding:12px;border-radius:14px;background:var(--c2);font-size:12.5px;color:var(--m)}.bfa-steps b{display:block;color:var(--t);font-size:13px;margin-bottom:3px}
@media(max-width:560px){.bfa-steps{grid-template-columns:1fr}.bfa-f3{grid-template-columns:1fr 1fr}.bfa-f3 .in:last-child{grid-column:1/-1}}
.bfa-busy{position:fixed;inset:0;z-index:950;display:grid;place-items:center;background:rgba(10,10,14,.55);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.bfa-busy>div{width:min(360px,calc(100% - 40px));padding:22px;border-radius:20px;background:var(--c);border:1px solid var(--l);text-align:center}
.bfa-busy b{display:block;margin:12px 0 6px}.bfa-busy small{color:var(--m)}
.bfa-bar{height:6px;border-radius:6px;background:var(--c2);overflow:hidden;margin-top:14px}.bfa-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--y),var(--o,#f58a00));transition:width .3s}
.bfa-spin{width:34px;height:34px;margin:0 auto;border-radius:50%;border:3px solid var(--c2);border-top-color:var(--y);animation:bfaSp 1s linear infinite}@keyframes bfaSp{to{transform:rotate(360deg)}}
.bfa-pr{display:grid;gap:8px}
.bfa-pi{display:grid;grid-template-columns:22px 52px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--l);border-radius:14px;background:var(--c)}
.bfa-pi.on{border-color:rgba(255,198,0,.55)}.bfa-pi .nm{min-width:0}.bfa-pi .nm b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bfa-pi .nm small{display:block;color:var(--m);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bfa-pi .vl{text-align:right}.bfa-pi .vl s{display:block;color:var(--m);font-size:12px}.bfa-pi .vl b{font-family:ui-monospace,monospace}
.bfa-sgs{grid-column:2/-1;display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.bfa-sgs em{font-style:normal;font-size:11px;font-weight:800;color:var(--m);text-transform:uppercase;letter-spacing:.04em}
.bfa-sgs button{max-width:100%;border:1px dashed rgba(255,198,0,.55);background:rgba(255,198,0,.06);color:var(--t);border-radius:10px;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;text-align:left;white-space:normal}
.bfa-sgs button b{color:var(--y);margin-left:4px;white-space:nowrap}
.bfa-sgs button:hover{border-style:solid;background:rgba(255,198,0,.14)}
.bfa-sug{grid-column:2/-1;display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--m);padding:8px 10px;border-radius:10px;background:var(--c2)}.bfa-sug b{color:var(--t)}
.bfa-flt{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.bfa-flt button{border:1px solid var(--l);background:var(--c);color:var(--m);font-weight:700;font-size:13px;padding:7px 12px;border-radius:20px;cursor:pointer}.bfa-flt button.on{color:#111;background:var(--y);border-color:var(--y)}
.bfa-drop{display:block;width:100%;padding:34px 18px;border:1.5px dashed var(--l);border-radius:18px;background:var(--c);color:var(--t);text-align:center;font-weight:800;cursor:pointer}.bfa-drop small{display:block;color:var(--m);font-weight:600;margin-top:6px}
.bfa-opc{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;text-align:left;margin:4px 0 14px}.bfa-opc>div{display:flex;flex-direction:column;gap:8px;align-items:flex-start;padding:16px;border-radius:16px;border:1px solid var(--l);background:var(--c2)}.bfa-opc>div.on{border-color:rgba(255,198,0,.5);background:linear-gradient(160deg,rgba(255,198,0,.08),transparent 60%),var(--c2)}.bfa-opc b{font-size:15px}.bfa-opc small{color:var(--m);font-size:12.5px;line-height:1.45}
.bfa-txt{padding:14px;border:1px solid var(--l);border-radius:16px;background:var(--c);margin-bottom:12px}.bfa-txt h4{margin:0 0 10px;font-size:14px}.bfa-txt label{display:block;font-size:12px;color:var(--m);font-weight:700;margin-top:8px}.bfa-txt .in{margin:4px 0 0;padding:9px 10px;font-size:15px}
.bfa-ban{padding:12px 14px;border-radius:14px;margin-bottom:14px;font-size:13.5px;border:1px solid rgba(255,198,0,.35);background:rgba(255,198,0,.07)}
.bfa-pvb{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(15,15,18,.78);color:#fff;font:700 12px system-ui;pointer-events:none}.bfa-pvb .bfa-spin{width:14px;height:14px;border-width:2px;margin:0}
.bfa-shw{position:fixed;inset:0;z-index:940;display:flex;align-items:flex-end;justify-content:center;background:rgba(8,8,12,.5);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:bfaF .18s}@keyframes bfaF{from{opacity:0}}
.bfa-sh{width:min(560px,100%);max-height:min(88dvh,820px);overflow:auto;-webkit-overflow-scrolling:touch;padding:14px 16px calc(16px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--c);color:var(--t);border:1px solid var(--l);box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:bfaUp .24s cubic-bezier(.2,.8,.2,1)}@keyframes bfaUp{from{transform:translateY(40px);opacity:.4}}
@media(min-width:861px){.bfa-shw{align-items:center}.bfa-sh{border-radius:24px}}
.bfa-sh *{box-sizing:border-box}.bfa-sh svg{width:18px;height:18px;flex:none}.bfa-sh .in{margin:0;padding:10px 12px;font-size:15px}.bfa-sh label{display:block;font-size:12px;color:var(--m);font-weight:700;margin:8px 0 4px}
.bfa-shh{display:flex;align-items:center;gap:10px;margin-bottom:12px}.bfa-shh b{font-size:17px}
.bfa-shp{display:flex;gap:14px;align-items:flex-start}.bfa-shp .pv{flex:none;border-radius:14px;background-repeat:no-repeat;background-color:var(--c2);box-shadow:0 6px 18px rgba(0,0,0,.25);transition:opacity .2s}.bfa-shp .pv.ld{opacity:.55}
.bfa-acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}.bfa-acts button{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:14px;border-radius:16px;border:1px solid var(--l);background:var(--c2);color:var(--t);text-align:left;cursor:pointer;transition:border-color .15s,transform .15s}.bfa-acts button:not(:disabled):hover{border-color:rgba(255,198,0,.6);transform:translateY(-1px)}.bfa-acts button:disabled{opacity:.45;cursor:default}.bfa-acts svg{width:22px;height:22px;color:var(--y);margin-bottom:4px}.bfa-acts b{font-size:14px}.bfa-acts small{color:var(--m);font-size:12px;line-height:1.3}
.bfa-pede{display:flex;align-items:center;gap:12px;width:100%;margin-top:14px;padding:12px 14px;border-radius:16px;border:1px dashed var(--l);background:none;color:var(--t);text-align:left;cursor:pointer}.bfa-pede svg{width:22px;height:22px;color:var(--y)}.bfa-pede b{display:block;font-size:14px}.bfa-pede small{color:var(--m);font-size:12px}
.bfa-busca{position:relative;display:block;margin:0!important}.bfa-busca svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--m)}.bfa-busca .in{padding-left:38px}
.bfa-bg{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px;margin-top:12px}.bfa-bg button{display:flex;flex-direction:column;border:1px solid var(--l);border-radius:14px;background:var(--c2);color:var(--t);padding:0;overflow:hidden;cursor:pointer;text-align:left;transition:border-color .15s,transform .15s}.bfa-bg button:hover{border-color:rgba(255,198,0,.6);transform:translateY(-2px)}.bfa-bg .ph{position:relative;overflow:hidden;aspect-ratio:1;display:block;background:#fff}.bfa-bg img{position:absolute;inset:10px;width:calc(100% - 20px);height:calc(100% - 20px);object-fit:contain}.bfa-bg b{font-size:11.5px;line-height:1.25;padding:7px 8px 9px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bfa-lj button em{display:block;padding:0 9px 9px;font-style:normal;font-weight:800;font-size:13px;color:var(--y)}
.bfa-bg button.on{border-color:var(--y);box-shadow:0 0 0 2px rgba(255,198,0,.5)}.bfa-bg .num{position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:50%;background:var(--y);color:#111;font:800 12px/24px system-ui;font-style:normal;text-align:center}
.bfa-junta{position:sticky;bottom:-16px;margin:12px -16px -16px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(transparent,var(--c) 30%)}.bfa-junta .b{width:100%;justify-content:center}
.bfa-ord{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 8px}.bfa-ord>div{position:relative;flex:none;width:92px;border-radius:12px;border:1px solid var(--l);background:var(--c2);padding:6px;opacity:.5;transition:opacity .15s}.bfa-ord>div.on{opacity:1;border-color:rgba(255,198,0,.6)}.bfa-ord img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:8px}.bfa-ord b{position:absolute;left:10px;top:10px;min-width:20px;height:20px;border-radius:10px;background:#111;color:var(--y);font:800 11px/20px system-ui;text-align:center}.bfa-ord .ck2{position:absolute;right:10px;top:10px;width:22px;height:22px;border-radius:7px;border:2px solid #fff;background:rgba(0,0,0,.35);color:#111;display:grid;place-items:center;padding:0;cursor:pointer}.bfa-ord .on .ck2{background:var(--y);border-color:var(--y)}.bfa-ord .ck2 svg{width:14px;height:14px}.bfa-ord .mv{display:flex;gap:4px;margin-top:6px}.bfa-ord .mv button{flex:1;height:28px;border-radius:8px;border:1px solid var(--l);background:var(--c);color:var(--t);display:grid;place-items:center;cursor:pointer;padding:0}.bfa-ord .mv button:disabled{opacity:.35}.bfa-ord .mv svg{width:14px;height:14px}
.bfa-aj{position:relative;width:100%;margin:0 auto;border-radius:16px;overflow:hidden;background-repeat:no-repeat;background-color:#fff;touch-action:none;cursor:grab;box-shadow:inset 0 0 0 2px rgba(255,198,0,.6)}.bfa-aj:active{cursor:grabbing}.bfa-aj img{position:absolute;max-width:none;opacity:0;pointer-events:none;user-select:none;z-index:2;transition:opacity .15s}.bfa-aj::before{content:"";position:absolute;inset:0;background:rgba(255,255,255,.6);opacity:0;z-index:1;transition:opacity .15s}.bfa-aj.mx img,.bfa-aj.mx::before{opacity:1}`;
  let cssOk = false;
  function estilos() {
    if (cssOk) return; cssOk = true;
    const s = document.createElement("style"); s.textContent = ESTILO; document.head.appendChild(s);
    if (!document.querySelector('link[data-bfa-font]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.bfaFont = "1"; l.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800;900&display=swap"; document.head.appendChild(l); }
  }

  /* ===== planilha (sem IA): igual à do encarte virtual ===== */
  const carregaScript = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no({ message: "Não consegui carregar o leitor de planilhas. Verifique a internet" }); document.head.appendChild(s); });
  const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js", PDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PRECO_RE = /(?:R\$\s*:?\s*)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d+\.\d{2})(?!\d)/g;
  const numBR = s => { s = String(s).replace(/R\$\s*:?/i, "").trim(); if (/,\d{2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); const n = parseFloat(s); return isFinite(n) ? n : 0; };
  async function lerPlanilha(f) {
    const n = (f.name || "").toLowerCase(), out = [];
    const daLinha = txt => { const m = [...String(txt).matchAll(PRECO_RE)]; if (!m.length) return; const preco = numBR(m[m.length - 1][1]); if (!(preco > 0 && preco < 100000)) return;
      let nome = String(txt); m.forEach(x => nome = nome.replace(x[0], " ")); nome = nome.replace(/[|;\t]+/g, " ").replace(/\b\d{5,}\b/g, " ").replace(/\s+/g, " ").trim().replace(/^\d{3,}\s+/, "");
      if ((nome.match(/[a-zà-ú]/gi) || []).length >= 3) out.push({ nome, preco }); };
    if (/\.(xlsx|xls|xlsm|ods)$/.test(n)) {
      await carregaScript(XLSX_URL);
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      for (const sn of wb.SheetNames) {
        const R = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" }); let cN = -1, cP = -1;
        for (let i = 0; i < Math.min(R.length, 15) && cN < 0; i++) { const r = R[i].map(v => nrm(v)); const a = r.findIndex(v => /descri|produto|nome|item/.test(v)), b = r.findIndex(v => /preco|valor|venda|r\$/.test(v)); if (a >= 0 && b >= 0) { cN = a; cP = b; } }
        R.forEach(r => {
          if (cN >= 0) { const nome = String(r[cN] || "").trim(), v = r[cP], preco = typeof v == "number" ? v : numBR(v); if (nome && /[a-zà-ú]{3}/i.test(nome) && preco > 0 && preco < 100000) out.push({ nome, preco: Math.round(preco * 100) / 100 }); return; }
          const txt = r.filter(x => x !== "").map(v => typeof v == "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) : String(v)).join(" | "); if (txt) daLinha(txt);
        });
      }
    } else if (/\.pdf$/.test(n) || f.type == "application/pdf") {
      await carregaScript(PDF_URL); pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
      for (let i = 1; i <= doc.numPages; i++) { const c = await (await doc.getPage(i)).getTextContent(), L = {}; c.items.forEach(t => { const y = Math.round(t.transform[5] / 3); (L[y] = L[y] || []).push([t.transform[4], t.str]); }); Object.keys(L).map(Number).sort((a, b) => b - a).forEach(y => daLinha(L[y].sort((a, b) => a[0] - b[0]).map(x => x[1]).join(" "))); }
    } else {
      const bf = await f.arrayBuffer(); let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(bf); } catch (x) { t = new TextDecoder("windows-1252").decode(bf); }
      t.split(/\r?\n/).forEach(daLinha);
    }
    return out;
  }
  /* planilha com colunas (cabeçalho + linhas), para a importação completa da loja (nome, preço, categoria, foto…) */
  function csvLinhas(t) {
    t = t.replace(/^\uFEFF/, ""); const l1 = (t.split(/\r?\n/).find(x => x.trim()) || "");
    const cnt = ch => l1.split(ch).length - 1, sep = [";", ",", "\t", "|"].sort((a, b) => cnt(b) - cnt(a))[0];
    const R = []; let row = [], cel = "", q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c == '"') { if (t[i + 1] == '"') { cel += '"'; i++; } else q = false; } else cel += c; continue; }
      if (c == '"' && cel === "") q = true; else if (c == sep) { row.push(cel); cel = ""; } else if (c == "\n" || c == "\r") { if (c == "\r" && t[i + 1] == "\n") i++; row.push(cel); R.push(row); row = []; cel = ""; } else cel += c; }
    if (cel !== "" || row.length) { row.push(cel); R.push(row); }
    return R;
  }
  async function lerTabela(f) {
    const n = (f.name || "").toLowerCase(); let R = [];
    if (/\.(xlsx|xls|xlsm|ods)$/.test(n)) {
      await carregaScript(XLSX_URL); const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      for (const sn of wb.SheetNames) { const X = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" }); if (X.length > 1) { R = X; break; } }
    } else if (/\.(csv|txt|tsv)$/.test(n) || /csv|text/.test(f.type)) {
      const bf = await f.arrayBuffer(); let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(bf); } catch (x) { t = new TextDecoder("windows-1252").decode(bf); }
      R = csvLinhas(t);
    } else return null;
    R = R.map(r => r.map(v => typeof v == "string" ? v.trim() : v)).filter(r => r.some(v => v !== "" && v != null));
    let hi = -1; for (let i = 0; i < Math.min(R.length, 15); i++) { const r = R[i].map(v => nrm(v)); if (r.some(v => /produto|nome|descri|titulo|item/.test(v)) && r.some(v => /preco|valor|venda|r\$/.test(v))) { hi = i; break; } }
    if (hi < 0) return null;
    return { cab: R[hi].map(v => String(v == null ? "" : v).trim()), linhas: R.slice(hi + 1) };
  }
  const PARADAS = new Set(["de", "da", "do", "das", "dos", "com", "c", "e", "em", "cx", "caixa", "fd", "fardo", "un", "und", "unid", "pct", "pacote", "dp", "display"]);
  function tokens(s) {
    s = nrm(s).replace(/(\d)\s*,\s*(\d)/g, "$1.$2").replace(/(\d+(?:\.\d+)?)\s*(kg|g|gr|grs|ml|l|lt|lts|un|und|m)\b/g, (m, a, u) => a + ({ gr: "g", grs: "g", lt: "l", lts: "l", und: "un" }[u] || u));
    return s.split(/[^a-z0-9.]+/).map(w => w.replace(/^\.+|\.+$/g, "")).filter(w => w.length >= 2 && !PARADAS.has(w));
  }
  function nota(A, B) {
    if (!A.length || !B.length) return 0; let hit = 0, palavras = 0; const usados = new Set();
    A.forEach(a => { let best = 0, bi = -1; B.forEach((b, j) => { if (usados.has(j)) return; const v = a == b ? 1 : (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) ? .8 : 0; if (v > best) { best = v; bi = j; } }); if (bi >= 0) { usados.add(bi); hit += best; if (!/\d/.test(a)) palavras += best; } });
    if (!palavras) return 0;
    let s = 2 * hit / (A.length + B.length); const nA = A.filter(w => /\d/.test(w)), nB = B.filter(w => /\d/.test(w));
    if (nA.length && nB.length) s = nA.some(w => nB.includes(w)) ? Math.min(1, s + .12) : s * .55;
    return s;
  }
  /* nome da planilha arrumado para a arte ("ACHOC. TODDYNHO 200ML" -> "Achoc. Toddynho 200ml") */
  const titulo = s => String(s || "").trim().split(/\s+/).map(w => { const l = w.toLowerCase(); if (/^(cx|fd|dp|pct)\d+$/.test(l)) return l.toUpperCase(); if (/\d/.test(l)) return l; if (/^(de|da|do|das|dos|com|e|em|ou|c\/)$/.test(l)) return l; return l.charAt(0).toUpperCase() + l.slice(1); }).join(" ").replace(/^./, c => c.toUpperCase()).replace(/\/([a-zà-ú])/g, (a, c) => "/" + c.toUpperCase());

  /* ===== desenho das artes novas: só o que mudou, no lugar e nas cores da arte ===== */
  const carregaImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no({ message: "Não consegui abrir a imagem da arte" }); i.src = src; });
  const claro = c => { if (!/^#[0-9a-f]{6}$/i.test(c || "")) return true; const n = parseInt(c.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) > 150; };
  const FONTE = 'Montserrat, "Arial Black", Arial, sans-serif';
  function rrect(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* [x12] é só para o cálculo da planilha: some do nome mostrado na arte (os parênteses aparecem) */
  const mostra = s => String(s || "").replace(/\s*\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  const mudouNome = p => mostra(p.nome) !== mostra(p.o && p.o.nome);
  const mudouPreco = p => Math.abs((+p.preco || 0) - (+(p.o && p.o.preco) || 0)) > .004 || (p.un || "") !== ((p.o && p.o.un) || "");
  const mudouEmb = p => (p.emb || "") !== ((p.o && p.o.emb) || "");
  /* foto do produto (arte em HTML): arquivo + zoom + posição */
  const fk = f => f && f.id ? [f.id, (+f.z || 1).toFixed(3), (+f.dx || 0).toFixed(3), (+f.dy || 0).toFixed(3)].join("|") : "";
  const mudouFoto = p => fk(p.foto) !== fk(p.o && p.o.foto);
  const mudou = p => mudouNome(p) || mudouPreco(p) || p.esg || mudouFoto(p) || (!!(p.ref && p.ref.q) && mudouEmb(p));
  const txtMudou = t => (t.v || "") !== (t.o || "");
  function quebra(g, txt, larg) {
    const ws = String(txt).split(/\s+/).filter(Boolean), L = []; let cur = "";
    ws.forEach(w => { const t = cur ? cur + " " + w : w; if (cur && g.measureText(t).width > larg) { L.push(cur); cur = w; } else cur = t; }); if (cur) L.push(cur); return L;
  }
  function desenharNome(g, p) {
    const a = p.at; if (!a) return;
    const cf = p.cf || "#ffffff", tc = claro(cf) ? "#141414" : "#ffffff", txt = mostra(p.nome).toUpperCase();
    g.fillStyle = cf; rrect(g, a[0], a[1], a[2], a[3], Math.min(a[3] * .18, 8)); g.fill();
    let f = a[3] * .5, L = [];
    for (let i = 0; i < 40; i++) { g.font = `900 ${f}px ${FONTE}`; L = quebra(g, txt, a[2] * .92); const maior = Math.max(...L.map(l => g.measureText(l).width)); if (L.length * f * 1.12 <= a[3] * .9 && maior <= a[2] * .94) break; f *= .93; }
    g.fillStyle = tc; g.textAlign = "center"; g.textBaseline = "middle";
    const lh = f * 1.12, y0 = a[1] + a[3] / 2 - (L.length - 1) * lh / 2;
    L.forEach((l, i) => g.fillText(l, a[0] + a[2] / 2, y0 + i * lh));
  }
  function desenharPreco(g, p) {
    const a = p.ap; if (!a || !(p.preco > 0)) return;
    const cb = p.cb || "#fc7a03", ct = p.ct || "#ffffff", pr = fm(p.preco), un = String(p.un || "").toUpperCase();
    g.fillStyle = cb; rrect(g, a[0], a[1], a[2], a[3], Math.min(a[3] * .3, a[2] * .08)); g.fill();
    const med = (t, k) => { g.font = `900 ${100 * k}px ${FONTE}`; return g.measureText(t).width / 100; };
    const wR = med("R$:", .58), wP = med(pr, 1), wU = un ? med(un, .55) : 0, gap = .2, tot = wR + gap + wP + (un ? gap + wU : 0);
    const f = Math.min(a[3] * .7, a[2] * .9 / tot);
    let x = a[0] + a[2] / 2 - tot * f / 2; const y = a[1] + a[3] / 2 + f * .04;
    g.fillStyle = ct; g.textAlign = "left"; g.textBaseline = "middle";
    g.font = `900 ${f * .58}px ${FONTE}`; g.fillText("R$:", x, y); x += (wR + gap) * f;
    g.font = `900 ${f}px ${FONTE}`; g.fillText(pr, x, y); x += (wP + gap) * f;
    if (un) { g.font = `900 ${f * .55}px ${FONTE}`; g.fillText(un, x, y); }
  }
  function desenharEsgotado(g, img, p) {
    const { x, y, w, h } = p, r = Math.min(w, h) * .06;
    g.save(); rrect(g, x, y, w, h, r); g.clip();
    try { g.filter = `blur(${Math.max(2, w * .011)}px) grayscale(1)`; g.drawImage(img, x - 8, y - 8, w + 16, h + 16, x - 8, y - 8, w + 16, h + 16); } catch (e) { }
    g.filter = "none";
    const rg = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * .7);
    rg.addColorStop(0, "rgba(255,255,255,.86)"); rg.addColorStop(.38, "rgba(255,255,255,.62)"); rg.addColorStop(1, "rgba(246,246,248,.48)");
    g.fillStyle = rg; g.fillRect(x, y, w, h);
    const ac = p.cb || "#f58a00", R = w * .085, cx = x + w / 2, cy = y + h / 2 - w * .07;
    g.shadowColor = "rgba(0,0,0,.16)"; g.shadowBlur = w * .05; g.shadowOffsetY = w * .018;
    g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(cx, cy, R + w * .02, 0, Math.PI * 2); g.fill();
    g.shadowColor = "transparent"; g.fillStyle = ac; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    /* ícone: caixa com um risco */
    const s = R * .55, ic = claro(ac) ? "#111" : "#fff"; g.strokeStyle = ic; g.lineWidth = Math.max(1.5, R * .12); g.lineCap = g.lineJoin = "round";
    g.beginPath(); g.moveTo(cx + s * .9, cy - s * .45); g.lineTo(cx, cy - s * .95); g.lineTo(cx - s * .9, cy - s * .45); g.lineTo(cx - s * .9, cy + s * .45); g.lineTo(cx, cy + s * .95); g.lineTo(cx + s * .9, cy + s * .45); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - s * .9, cy - s * .45); g.lineTo(cx, cy + s * .05); g.lineTo(cx + s * .9, cy - s * .45); g.moveTo(cx, cy + s * .05); g.lineTo(cx, cy + s * .95); g.stroke();
    g.beginPath(); g.moveTo(cx - s * 1.05, cy - s * 1.05); g.lineTo(cx + s * 1.05, cy + s * 1.05); g.stroke();
    /* texto espaçado */
    const esp = (t, f, yy, cor, peso, ls) => { g.font = `${peso} ${f}px ${FONTE}`; g.fillStyle = cor; g.textAlign = "left"; g.textBaseline = "middle"; const ch = [...t], ww = ch.reduce((a, c) => a + g.measureText(c).width, 0) + ls * f * (ch.length - 1); let xx = cx - ww / 2; ch.forEach(c => { g.fillText(c, xx, yy); xx += g.measureText(c).width + ls * f; }); };
    esp("ESGOTADO", w * .086, cy + R + w * .085, "#18181b", 800, .2);
    if (w >= 190) esp("VOLTA EM BREVE", w * .034, cy + R + w * .16, "#71717a", 600, .24);
    g.restore();
  }
  async function desenharArte(src, prods) {
    try { await document.fonts.load(`900 40px Montserrat`); await document.fonts.load(`800 40px Montserrat`); } catch (e) { }
    const img = await carregaImg(src), c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    prods.forEach(p => { if (p.esg) return; if (mudouNome(p)) desenharNome(g, p); if (mudouPreco(p)) desenharPreco(g, p); });
    prods.forEach(p => { if (p.esg) desenharEsgotado(g, img, p); });
    return c;
  }

  /* ===== HTML editável (artes feitas em HTML, com áreas contenteditable) =====
     O HTML é sempre enviado pelo adm (o cliente não sobe HTML), então roda num iframe escondido da própria página. Este "motor" é posto dentro dele:
     acha os modelos (artes) e os produtos pela POSIÇÃO na arte (nome acima do preço, quantidade ao lado), troca os textos
     e devolve a imagem de cada modelo. Funciona com qualquer design: não precisa de blocos. */
  /* foto do produto sem a sobra vazia (transparente ou branca) em volta: assim o produto ocupa o espaço inteiro.
     Usada no motor (vai junto para o iframe) e no "Ajustar foto". Se não der para ler a imagem, fica a original. */
  function CORTA(src) {
    var C = CORTA.c || (CORTA.c = {}), F = CORTA.f || (CORTA.f = {}); if (!src) return Promise.resolve(src); if (C[src]) return C[src];
    return C[src] = new Promise(function (ok) {
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () {
        try {
          var W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 600 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
          var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h);
          var d = g.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
          /* foto com fundo (cantos opacos e coloridos): na arte ela ganha cantos arredondados */
          var fundo = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4].filter(function (i) { return d[i + 3] > 200 && (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235); }).length >= 3; if (fundo) F[src] = 1;
          for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var i = (y * w + x) * 4; if (d[i + 3] > 16 && !(d[i] > 244 && d[i + 1] > 244 && d[i + 2] > 244)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
          if (x1 < 0) return ok(src);
          var X0 = Math.max(0, Math.floor(x0 / k) - 1), Y0 = Math.max(0, Math.floor(y0 / k) - 1), X1 = Math.min(W, Math.ceil((x1 + 1) / k) + 1), Y1 = Math.min(H, Math.ceil((y1 + 1) / k) + 1), cw = X1 - X0, ch = Y1 - Y0;
          if (cw >= W * .97 && ch >= H * .97) return ok(src);
          var s = Math.min(1, 1600 / Math.max(cw, ch)), o = document.createElement("canvas"); o.width = Math.max(1, Math.round(cw * s)); o.height = Math.max(1, Math.round(ch * s));
          o.getContext("2d").drawImage(im, X0, Y0, cw, ch, 0, 0, o.width, o.height); var u = o.toDataURL("image/png"); if (fundo) F[u] = 1; ok(u);
        } catch (e) { ok(src); }
      };
      im.onerror = function () { ok(src); }; im.src = src;
    });
  }
  function MOTOR() {
    var raiz = function () { return document.body; };
    function caminho(el, top) { var p = []; while (el && el !== top) { var par = el.parentElement; if (!par) return null; p.unshift(Array.prototype.indexOf.call(par.children, el)); el = par; } return p.join("/"); }
    function pega(top, p) { if (p == null || p === "") return null; var el = top; String(p).split("/").forEach(function (i) { el = el && el.children[+i]; }); return el || null; }
    function rc(el, M) { var a = el.getBoundingClientRect(), b = M.getBoundingClientRect(), k = M.offsetWidth / (b.width || 1); return { x: (a.left - b.left) * k, y: (a.top - b.top) * k, w: a.width * k, h: a.height * k }; }
    function une(L) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; L.forEach(function (r) { if (!r) return; x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
    function sobreX(a, b) { return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); }
    function sobreY(a, b) { return Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); }
    var txt = function (el) { return String(el.innerText || el.textContent || "").replace(/ /g, " ").trim(); };
    /* modelos: caixas com tamanho de arte (9:16, 4:5, 1:1, 3:4, 2:3) que têm texto editável; ou data-modelo */
    function modelos() {
      var M = Array.prototype.slice.call(document.querySelectorAll("[data-modelo]"));
      if (!M.length) {
        var ed = document.querySelectorAll("[contenteditable]"), cand = [];
        document.querySelectorAll("body *").forEach(function (el) {
          var w = el.offsetWidth, h = el.offsetHeight; if (w < 300 || h < 300) return; var r = w / h;
          if (![9 / 16, 4 / 5, 1, 3 / 4, 2 / 3, 16 / 9].some(function (v) { return Math.abs(r - v) / v < .03; })) return;
          for (var i = 0; i < ed.length; i++) if (el.contains(ed[i])) { cand.push(el); return; }
        });
        M = cand.filter(function (el) { return !cand.some(function (o) { return o !== el && o.contains(el); }); });
        if (!M.length && ed.length) { var a = ed[0]; while (a && a !== document.body && !Array.prototype.every.call(ed, function (e) { return a.contains(e); })) a = a.parentElement; M = [a || document.body]; }
      }
      return M;
    }
    var RX = { cent: /^[,.]\s?\d{2}$/, int: /^\d{1,5}$/, full: /^(r\$\s*:?\s*)?\d{1,3}(\.\d{3})*[,.]\d{2}$/i, qtd: /^\d{1,4}\s*[a-z]{0,4}$/i, un: /^(cx|fd|un|und|pct|kg|dp|lt|sc|pc)$/i };
    function analisar() {
      var out = { modelos: [], prods: [], txt: [] };
      modelos().forEach(function (M, mi) {
        var W = M.offsetWidth, H = M.offsetHeight, top = M;
        out.modelos.push({ w: W, h: H, path: caminho(M, raiz()), nome: M.getAttribute("data-modelo") || M.id || ("Arte " + (mi + 1)) });
        var E = Array.prototype.slice.call(M.querySelectorAll("[contenteditable]")).filter(function (el) { return !el.parentElement.closest("[contenteditable]") && el.offsetWidth; })
          .map(function (el) { return { el: el, t: txt(el), r: rc(el, M) }; });
        var ints = E.filter(function (e) { return RX.int.test(e.t); }), cents = E.filter(function (e) { return RX.cent.test(e.t); }), usados = new Set(), grupos = [];
        /* preço em duas partes: inteiro + centavos logo à direita */
        ints.forEach(function (a) {
          var b = null, best = 1e9;
          cents.forEach(function (c) { if (usados.has(c)) return; var gap = c.r.x - (a.r.x + a.r.w); if (gap > -a.r.h * .3 && gap < a.r.h * .8 && sobreY(a.r, c.r) > 0) { if (gap < best) { best = gap; b = c; } } });
          if (b) { usados.add(a); usados.add(b); grupos.push({ pi: a, pc: b, r: une([a.r, b.r]) }); }
        });
        E.forEach(function (e) { if (!usados.has(e) && RX.full.test(e.t)) { usados.add(e); grupos.push({ pf: e, r: e.r }); } });
        /* unidade do preço (CX, FD…): texto curto perto do preço, editável ou não */
        var todos = Array.prototype.slice.call(M.querySelectorAll("*")).filter(function (el) { return !el.children.length || el.children.length == 1 && el.children[0].tagName == "SMALL"; });
        grupos.forEach(function (g) {
          /* só na faixa do preço (à direita/abaixo dos centavos), nunca dentro da quantidade ("10 UN") */
          var cx = { x: g.r.x, y: g.r.y, w: g.r.w + g.r.h * 1.6, h: g.r.h };
          var u = todos.find(function (el) { var t = txt(el); if (!RX.un.test(t)) return false; var ce = el.closest("[contenteditable]"); if (ce && ce !== el) return false; var r = rc(el, M); return sobreX(r, cx) > 0 && sobreY(r, cx) > r.h * .5; });
          if (u) { g.u = u; g.ur = rc(u, M); }
          var c = g.pi ? g.pi.el.parentElement : g.pf.el.parentElement; g.caixa = rc(c, M);
        });
        /* nomes e quantidades: ligados ao preço mais próximo na mesma coluna */
        var resto = E.filter(function (e) { return !usados.has(e); });
        var qtds = resto.filter(function (e) { return RX.qtd.test(e.t) && /\d/.test(e.t); }), nomes = resto.filter(function (e) { return qtds.indexOf(e) < 0 && (e.t.match(/[a-zà-ú]/gi) || []).length >= 4; });
        var liga = function (L, custo) { var pares = []; L.forEach(function (e, i) { grupos.forEach(function (g, j) { var v = custo(e, g); if (v != null) pares.push([v, i, j]); }); }); pares.sort(function (a, b) { return a[0] - b[0]; }); var A = {}, B = {}; pares.forEach(function (p) { if (A[p[1]] != null || B[p[2]] != null) return; A[p[1]] = p[2]; B[p[2]] = p[1]; }); return B; };
        var nomeDe = liga(nomes, function (e, g) { var ov = sobreX(e.r, g.caixa); if (ov < Math.min(e.r.w, g.caixa.w) * .3) return null; var dy = g.caixa.y - (e.r.y + e.r.h); return dy >= -e.r.h * .5 ? dy : (e.r.y - (g.caixa.y + g.caixa.h)) * 1.6 + 400; });
        var qtdDe = liga(qtds, function (e, g) { var ov = sobreX(e.r, g.caixa); if (ov < Math.min(e.r.w, g.caixa.w) * .2) return null; return Math.abs((e.r.y + e.r.h / 2) - (g.caixa.y + g.caixa.h / 2)); });
        /* espaços de foto do produto (data-foto): cada produto fica com o espaço que mais cruza a área dele */
        var slots = Array.prototype.slice.call(M.querySelectorAll("[data-foto]")).map(function (el) { var box = el.tagName == "IMG" ? el.parentElement : el, im = el.tagName == "IMG" ? el : el.querySelector("img"); return im ? { el: box, im: im, r: rc(box, M) } : null; }).filter(Boolean), slotUsado = new Set();
        /* fundo do produto (cartão) para o esgotado: elemento sem texto que contém o produto inteiro */
        var fundos = Array.prototype.slice.call(M.querySelectorAll("*")).filter(function (el) { return !txt(el) && el.offsetWidth > 40 && el.tagName != "IMG" && el.tagName != "svg" && !el.hasAttribute("data-foto"); }).map(function (el) { return { el: el, r: rc(el, M) }; });
        grupos.forEach(function (g, j) {
          var n = nomeDe[j] != null ? nomes[nomeDe[j]] : null, q = qtdDe[j] != null ? qtds[qtdDe[j]] : null;
          var u0 = une([g.caixa, n && n.r, q && q.r]);
          var f = fundos.filter(function (o) { var r = o.r; return r.x <= u0.x + 4 && r.y <= u0.y + 4 && r.x + r.w >= u0.x + u0.w - 4 && r.y + r.h >= u0.y + u0.h - 4 && r.w * r.h < u0.w * u0.h * 3 && r.w < W * .9; }).sort(function (a, b) { return a.r.w * a.r.h - b.r.w * b.r.h; })[0];
          var area = f ? f.r : { x: u0.x - 8, y: u0.y - 8, w: u0.w + 16, h: u0.h + 16 };
          var ql = q && q.el.closest("[class]") && q.el.closest("[class]").parentElement ? (function () { var par = q.el.parentElement; while (par && par !== M) { var lb = Array.prototype.slice.call(par.children).find(function (c) { return !c.contains(q.el) && /[a-z]/i.test(txt(c)) && txt(c).length <= 8; }); if (lb) return txt(lb); par = par.parentElement; } return ""; })() : "";
          var preco = g.pi ? parseFloat((g.pi.t + "." + g.pc.t.replace(/\D/g, ""))) : parseFloat(g.pf.t.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", "."));
          var sl = null, so = 0; slots.forEach(function (o) { if (slotUsado.has(o)) return; var v = Math.max(0, sobreX(o.r, area)) * Math.max(0, sobreY(o.r, area)); if (v > so) { so = v; sl = o; } });
          if (sl && so < sl.r.w * sl.r.h * .5) sl = null; if (sl) slotUsado.add(sl);
          var fb = sl ? (function () { var r = rc(sl.im, M); return [r.x, r.y, r.w, r.h].map(Math.round); })() : null;
          out.prods.push({ m: mi, fsrc: sl ? (sl.im.currentSrc || sl.im.src || "") : "", nome: n ? n.t.replace(/\s*\n\s*/g, " ") : "", preco: preco || 0, un: g.u ? txt(g.u).toUpperCase() : "", emb: q ? (ql ? ql + " " : "") + q.t.replace(/(\d)([a-z])/i, "$1 $2") : "",
            x: Math.round(area.x), y: Math.round(area.y), w: Math.round(area.w), h: Math.round(area.h),
            ap: [g.r.x, g.r.y, g.r.w, g.r.h].map(Math.round), at: n ? [n.r.x, n.r.y, n.r.w, n.r.h].map(Math.round) : null,
            ref: { n: n ? caminho(n.el, top) : "", pi: g.pi ? caminho(g.pi.el, top) : "", pc: g.pc ? caminho(g.pc.el, top) : "", pf: g.pf ? caminho(g.pf.el, top) : "", u: g.u ? caminho(g.u, top) : "", q: q ? caminho(q.el, top) : "", ql: ql, f: sl ? caminho(sl.el, top) : "", fw: sl ? Math.round(sl.r.w) : 0, fh: sl ? Math.round(sl.r.h) : 0, fb: fb } });
          [n, q].forEach(function (x) { if (x) usados.add(x); });
        });
        /* os outros textos editáveis da arte (validade, endereço, contato, selo…) */
        E.filter(function (e) { return !usados.has(e) && e.t; }).forEach(function (e) {
          var t = e.t, lb = /^\d{1,2}\/\d{1,2}/.test(t) ? "Data da validade" : /v[aá]lid/i.test(t) ? "Título da validade" : /rua|av\.|avenida|cep|bairro/i.test(t) ? "Endereço" : /contato|whats|\(\d{2}\)|link/i.test(t) ? "Contato" : "Texto";
          out.txt.push({ m: mi, path: caminho(e.el, top), label: lb, v: t });
        });
      });
      return out;
    }
    /* aplica as trocas e devolve a imagem do modelo */
    function cabe(el, w0, h0) { var fs = parseFloat(getComputedStyle(el).fontSize), lh = parseFloat(getComputedStyle(el).lineHeight), k = 1; for (var i = 0; i < 24 && (el.scrollHeight > h0 * 1.06 + 2 || el.scrollWidth > w0 * 1.03 + 2); i++) { k *= .95; el.style.fontSize = fs * k + "px"; if (lh) el.style.lineHeight = lh * k + "px"; } }
    function poeTexto(el, v) { if (!el) return; var sm = el.querySelector("small"); if (sm && el.firstChild && el.firstChild.nodeType == 3) { var m = String(v).match(/^\s*(\d[\d.,]*)\s*(.*)$/); if (m && (!m[2] || m[2].toUpperCase() == sm.textContent.trim().toUpperCase())) { el.firstChild.nodeValue = m[1]; return; } } el.textContent = v; }
    /* foto no espaço: encaixa inteira na área da foto (sem object-fit, que o html2canvas não entende), com zoom e deslocamento */
    function carregaFoto(im, src) { return new Promise(function (ok) { if (src) im.src = src; if (im.complete && im.naturalWidth) return ok(); im.onload = im.onerror = function () { ok(); }; }); }
    function poeFoto(box, f) {
      var im = box.tagName == "IMG" ? box : box.querySelector("img"); if (!im) return Promise.resolve();
      var bx = im.offsetLeft, by = im.offsetTop, bw = im.offsetWidth || box.offsetWidth, bh = im.offsetHeight || box.offsetHeight;
      var sF; return CORTA(f && f.src || im.getAttribute("src")).then(function (s) { sF = s; return carregaFoto(im, s); }).then(function () {
        var iw = im.naturalWidth, ih = im.naturalHeight; if (!iw || !ih) return;
        var z = f && +f.z || 1, k = Math.min(bw / iw, bh / ih) * z, w = iw * k, h = ih * k;
        var x = bx + (bw - w) / 2 + (f && +f.dx || 0) * bw, y = by + (bh - h) / 2 + (f && +f.dy || 0) * bh;
        im.style.cssText += ";position:absolute;left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;max-width:none;max-height:none;object-fit:fill;transform:none" + (CORTA.f && CORTA.f[sF] ? ";border-radius:10px" : "");
      });
    }
    /* cada desenho começa da arte original (a prévia ao vivo usa o mesmo HTML várias vezes) */
    function original(M) { if (M.__bfOrig == null) M.__bfOrig = M.innerHTML; else { M.innerHTML = M.__bfOrig; M.dispatchEvent(new Event("input", { bubbles: true })); window.dispatchEvent(new Event("resize")); } }
    function aplicar(M, mods) {
      var fotos = {}; (mods.prods || []).forEach(function (p) { if (p.ref && p.ref.f) fotos[p.ref.f] = p.foto || null; });
      var esperas = Array.prototype.map.call(M.querySelectorAll("[data-foto]"), function (el) { var box = el.tagName == "IMG" ? el.parentElement : el; return poeFoto(box, fotos[caminho(box, M)]); });
      (mods.prods || []).forEach(function (p) {
        var r = p.ref || {};
        if (p.nome != null) { var n = pega(M, r.n); if (n) { var w0 = n.offsetWidth, h0 = n.offsetHeight; n.textContent = p.nome; cabe(n, w0, h0); } }
        if (p.preco != null) {
          var s = (+p.preco).toFixed(2).split("."), int = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
          if (r.pi) { var a = pega(M, r.pi), b = pega(M, r.pc); if (a) a.textContent = int; if (b) b.textContent = "," + s[1]; [a, b].forEach(function (x) { if (x) x.dispatchEvent(new Event("input", { bubbles: true })); }); }
          else if (r.pf) { var f = pega(M, r.pf); if (f) { f.textContent = f.textContent.replace(/\d{1,3}(\.\d{3})*[,.]\d{2}/, int + "," + s[1]); f.dispatchEvent(new Event("input", { bubbles: true })); } }
        }
        if (p.un != null) { var u = pega(M, r.u); if (u) { u.textContent = p.un; u.dispatchEvent(new Event("input", { bubbles: true })); } }
        if (p.emb != null) { var q = pega(M, r.q); if (q) { var v = String(p.emb); if (r.ql && v.toUpperCase().indexOf(r.ql.toUpperCase()) == 0) v = v.slice(r.ql.length).trim(); poeTexto(q, v.replace(/(\d)\s+([a-z])/i, "$1$2")); q.dispatchEvent(new Event("input", { bubbles: true })); } }
      });
      (mods.txt || []).forEach(function (t) { var el = pega(M, t.path); if (el) { var w0 = el.offsetWidth, h0 = el.offsetHeight; el.textContent = t.v; el.dispatchEvent(new Event("input", { bubbles: true })); cabe(el, w0 * 1.15, h0 * 1.1); } });
      return Promise.all(esperas);
    }
    function carregaH2C() { return new Promise(function (ok, no) { if (window.html2canvas) return ok(); var s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    function pronto() { return Promise.all([document.fonts ? document.fonts.ready : 0, Promise.all(Array.prototype.map.call(document.images, function (i) { return i.complete ? 0 : new Promise(function (ok) { i.onload = i.onerror = ok; }); }))]).then(function () { return new Promise(function (ok) { setTimeout(ok, 350); }); }); }
    window.addEventListener("message", function (ev) {
      var d = ev.data || {}; if (!d.bf) return;
      var responde = function (r) { parent.postMessage(Object.assign({ bfr: d.id }, r), "*"); };
      pronto().then(function () {
        if (d.bf == "analisar") { modelos().forEach(original); return responde({ ok: true, r: analisar() }); }
        if (d.bf == "render") {
          var M = modelos()[d.m]; if (!M) return responde({ erro: "Modelo não encontrado" });
          document.querySelectorAll("[contenteditable]").forEach(function (e) { e.blur(); });
          original(M);
          return pronto().then(function () { return aplicar(M, d.mods || {}); }).then(pronto).then(carregaH2C).then(function () { return html2canvas(M, { scale: 1, backgroundColor: null, useCORS: true, logging: false }); })
            .then(function (c) { responde({ ok: true, url: c.toDataURL("image/png"), w: c.width, h: c.height }); });
        }
      }).catch(function (e) { responde({ erro: String(e && e.message || e) }); });
    });
    parent.postMessage({ bfpronto: 1 }, "*");
  }
  /* abre o HTML isolado e conversa com o motor */
  /* sessão do motor: o iframe fica aberto enquanto for usado (a prévia ao vivo reaproveita) */
  function abrirMotor(html) {
    return new Promise((ok, no) => {
      const f = document.createElement("iframe"); f.setAttribute("aria-hidden", "true");
      f.style.cssText = "position:fixed;left:-20000px;top:0;width:2400px;height:3000px;border:0;opacity:0;pointer-events:none";
      const motor = "<script>" + CORTA.toString() + "\n(" + MOTOR.toString() + ")();<\/script>";
      const doc = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => motor + "</body>") : html + motor;
      let n = 0, pronto = false; const esp = {};
      const fala = (msg) => new Promise((ok2, no2) => { if (!f.isConnected) return no2({ message: "O HTML foi fechado" }); const id = ++n; esp[id] = { ok2, no2 }; f.contentWindow.postMessage(Object.assign({ id }, msg), "*"); setTimeout(() => { if (esp[id]) { delete esp[id]; no2({ message: "O HTML demorou demais para responder" }); } }, 60000); });
      const fechar = () => { window.removeEventListener("message", ouve); f.remove(); Object.keys(esp).forEach(k => { esp[k].no2({ message: "O HTML foi fechado" }); delete esp[k]; }); };
      const ouve = ev => { if (ev.source !== f.contentWindow) return; const d = ev.data || {};
        if (d.bfpronto) { if (!pronto) { pronto = true; ok({ fala, fechar }); } return; }
        if (d.bfr && esp[d.bfr]) { const e = esp[d.bfr]; delete esp[d.bfr]; d.erro ? e.no2({ message: d.erro }) : e.ok2(d); } };
      window.addEventListener("message", ouve);
      setTimeout(() => { if (!pronto) { fechar(); no({ message: "Não consegui abrir esse HTML" }); } }, 45000);
      f.srcdoc = doc; document.body.appendChild(f);
    });
  }
  async function comHtml(html, fn) { const s = await abrirMotor(html); try { return await fn(s.fala); } finally { s.fechar(); } }

  /* ===== estado do editor ===== */
  let S = null;
  const arts = () => (S.e.arquivos || []).filter(isImg);
  const base = () => S.ar.base[S.i] || { prods: [] };
  const todos = () => S.ar.base.flatMap((b, bi) => b.prods.map(p => ({ p, bi })));
  const ids = L => (L || []).map(f => f.id).join(",");
  function situacao() {
    const ar = S.ar, at = arts();
    if (!ar.base.length) return "inicio";
    const cur = ids(at), orig = ids((ar.orig || []).filter(isImg)), ger = (ar.ger || []).filter(Boolean).join(",");
    if (cur != orig && cur != ger) return "trocou";
    return ar.ok ? "prod" : "conf";
  }
  /* cada produto precisa de um código só dele: a leitura numera b1, b2… em cada arte, e o mesmo código em duas artes
     fazia a alteração de um produto cair no produto da outra arte */
  function idsUnicos() { const vis = new Set(); (S.ar.base || []).forEach((b, bi) => (b.prods || []).forEach(p => { let id = String(p.id || "p"); if (vis.has(id)) { let k = 2; const raiz = id + "-a" + (bi + 1); id = raiz; while (vis.has(id)) id = raiz + "-" + k++; p.id = id; } vis.add(id); })); }
  function abrir(cfg) {
    estilos(); fechar(true);
    S = { cfg, e: cfg.e, ar: Object.assign({ base: [], orig: [], ger: [], gerado: 0, ok: false }, clone(cfg.e.ar || {})), i: 0, sel: null, aba: "prod", dw: false, prc: null, sujo: false, t: null, prev: {}, sh: null };
    const d = document.createElement("div"); d.className = "bfa"; d.id = "bfa"; document.body.appendChild(d);
    idsUnicos();
    document.documentElement.style.overflow = "hidden";
    d.addEventListener("click", clique); d.addEventListener("input", digita); d.addEventListener("change", digita);
    document.addEventListener("keydown", tecla);
    desenha();
    if (S.e.modelo && S.e.mhtml && !S.ar.base.length && !cfg.bloq && cfg.quem != "adm") importarHtml(S.e.mhtml);
    if (S.ar.html && S.ar.ok && S.ar.base[0] && (S.ar.base[0].prods.some(mudou) || (S.ar.txt || []).some(txtMudou))) prever();
  }
  function fechar(silencioso) {
    const d = $("#bfa"); if (!d) return;
    if (!silencioso && S && S.sujo) salvarJa();
    fecharVivo(); fechaSheet(); Object.values(S && S.prev || {}).forEach(u => URL.revokeObjectURL(u));
    d.remove(); document.documentElement.style.overflow = ""; document.removeEventListener("keydown", tecla);
    const cb = S && S.cfg.aoFechar; S = null; if (cb && !silencioso) cb();
  }
  function tecla(ev) { if (ev.key == "Escape" && S && S.sh && !$(".bfa-busy")) { fechaSheet(); desenha(); return; } if (ev.key == "Escape" && !$(".bfa-busy")) { if (S && S.dw) { S.dw = false; desenha(); } else fechar(); } }
  const toast = m => S && S.cfg.toast ? S.cfg.toast(m) : console.log(m);
  function ocupado(titulo, sub, frac) {
    let o = $(".bfa-busy"); if (titulo === null) { if (o) o.remove(); return; }
    if (!o) { o = document.createElement("div"); o.className = "bfa-busy"; o.innerHTML = '<div><div class="bfa-spin"></div><b></b><small></small><div class="bfa-bar"><i></i></div></div>'; document.body.appendChild(o); }
    o.querySelector("b").textContent = titulo || ""; o.querySelector("small").textContent = sub || ""; o.querySelector(".bfa-bar").style.display = frac == null ? "none" : ""; o.querySelector(".bfa-bar i").style.width = Math.round((frac || 0) * 100) + "%";
  }
  async function salvar(extra) {
    clearTimeout(S.t); S.sujo = false;
    const ar = clone(S.ar); ar.base.forEach(b => b.prods.forEach(p => { delete p._duv; }));
    const e = await S.cfg.salvar(Object.assign({ ar }, extra || {}));
    if (e && S) { S.e = e; }
    return e;
  }
  function salvarDepois() { S.ult = Date.now(); S.sujo = true; clearTimeout(S.t); S.t = setTimeout(() => salvarJa(), 1500); const st = $("#bfast"); if (st) st.textContent = "Salvando…"; }
  /* se a internet oscilar, a alteração não se perde: marca de novo como pendente e tenta outra vez */
  function salvarJa() { if (!S) return; const s = S; salvar().then(() => { const st = $("#bfast"); if (st && s === S) st.textContent = textoStatus(); }).catch(x => { if (s !== S) return; toast("Não salvou (" + (x.message || "sem conexão") + "). Tentando de novo…"); S.sujo = true; clearTimeout(S.t); S.t = setTimeout(salvarJa, 5000); }); }
  /* preço digitado com vírgula ou ponto: "117,5", "1.162,80", "117.50" */
  function lePreco(v) { let s = String(v || "").replace(/[^\d,.]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = parseFloat(s); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; }
  /* atualiza só o produto tocado (sem redesenhar a tela inteira: no celular isso atrasava o toque) */
  function marcaItem(p) {
    const it = document.getElementById("bfai-" + p.id); if (it) it.classList.toggle("esg", !!p.esg);
    const bx = document.querySelector(`.bfa-bx[data-v="${CSS.escape(p.id)}"]`); if (bx) { bx.classList.toggle("esg", !!p.esg); bx.classList.toggle("mud", S.ar.ok && mudou(p)); }
  }
  function textoStatus() {
    const n = todos().filter(o => mudou(o.p)).length, nt = (S.ar.txt || []).filter(txtMudou).length;
    if (S.sujo) return "Salvando…";
    if (nt && !n) return `${nt} texto${nt == 1 ? "" : "s"} alterado${nt == 1 ? "" : "s"} · toque em Gerar artes`;
    if (!n) return S.ar.ger && S.ar.ger.length ? "Artes geradas · baixe na galeria" : "Nenhuma alteração ainda";
    return `${n} produto${n == 1 ? "" : "s"} alterado${n == 1 ? "" : "s"} · toque em Gerar artes`;
  }

  /* ===== telas ===== */
  function desenha() {
    const d = $("#bfa"); if (!d || !S) return; const sit = situacao(), e = S.e, ro = !!S.cfg.bloq;
    const head = `<div class="bfa-hd"><button class="bfa-x" data-b="fechar" aria-label="Fechar">${IC.back}</button><div style="min-width:0;flex:1"><h2>${esc(e.nome || "Artes")}</h2><small>Alterar valores e nomes das artes</small></div></div>`;
    let corpo = "", pe = "";
    if (ro) corpo += `<div class="bfa-ban">Edição bloqueada: a mensalidade está com mais de 15 dias de atraso.</div>`;
    const adm = S.cfg.quem == "adm";
    const htmls = (e.arquivos || []).filter(f => /html/i.test(f.tipo || "") || /\.html?$/i.test(f.nome || ""));
    if (!S.ar.base.length || sit == "inicio" || sit == "trocou") corpo += `<div class="bfa-hero"><div class="ic">${IC.scan}</div><h3>${sit == "trocou" ? "As artes foram trocadas" : "Vamos preparar as suas artes"}</h3>
      <p>${sit == "trocou" ? "Este encarte recebeu artes novas. Prepare de novo para alterar os valores nelas." : "Escolha como as artes chegam. Depois é só editar ou subir a planilha e gerar as artes novas."}</p>
      <div class="bfa-opc">${adm ? `<div class="on"><span class="bfa-tag bfa-ok">Recomendado</span><b>HTML editável</b><small>O arquivo da arte em HTML. Nomes e preços são lidos exatos, sem erro de leitura, e as artes novas saem no próprio design.</small>
        <button class="b" data-b="html"${ro ? " disabled" : ""}>${IC.up}Subir o HTML</button>${htmls.map(f => `<button class="b g sm" data-b="htmlarq" data-v="${esc(f.id)}"${ro ? " disabled" : ""}>Usar ${esc(f.nome || "o HTML deste encarte")}</button>`).join("")}</div>`
        : e.modelo && e.mhtml ? `<div class="on"><b>Seu modelo de redes sociais</b><small>Prepare o modelo e troque título, produtos, preços e fotos. Pela planilha, só os preços mudam.</small><button class="b" data-b="htmlarq" data-v="${esc(e.mhtml)}"${ro ? " disabled" : ""}>${IC.spark}Preparar o modelo</button></div>`
        : `<div class="on"><b>HTML editável</b><small>Quando a equipe enviar a versão editável desta arte, ela aparece aqui pronta: é só alterar os valores ou subir a planilha.</small></div>`}
      ${arts().length ? `<div><b>Imagens</b><small>Lê as ${arts().length} arte${arts().length == 1 ? "" : "s"} em imagem: acha os produtos e lê os textos. Precisa conferir a leitura.</small><button class="b g" data-b="ler"${ro ? " disabled" : ""}>${IC.scan}Ler as imagens</button></div>` : ""}</div>
      <div class="bfa-hint">Tudo roda no seu navegador.</div></div>`;
    else {
      const conf = sit == "conf";
      if (S.i >= S.ar.base.length) S.i = 0;
      corpo += conf ? `<div class="bfa-ban"><b>Confira a leitura.</b> Corrija nomes e preços que vieram errados. Se um produto ficou sem bloco, toque em <b>Desenhar bloco</b> e marque ele na arte; se um bloco não é produto, selecione e toque em <b>Apagar bloco</b>.</div>`
        : `<div class="bfa-tabs"><button class="${S.aba == "prod" ? "on" : ""}" data-b="aba" data-v="prod">Produtos (${todos().length})</button><button class="${S.aba == "prc" ? "on" : ""}" data-b="aba" data-v="prc">${IC.sheet}Atualizar pela planilha</button></div>`;
      if (!conf && S.aba == "prc") corpo += telaPlanilha();
      else corpo += telaArte(conf);
      pe = conf ? `<div class="bfa-ft"><div><small>${todos().length} produtos lidos em ${S.ar.base.length} arte${S.ar.base.length == 1 ? "" : "s"}</small><span class="bfa-sp"></span><button class="b g" data-b="reler"${ro ? " disabled" : ""}>${IC.scan}Ler de novo</button><button class="b g" data-b="salvaja"${ro ? " disabled" : ""}>${IC.chk}Salvar</button><button class="b" data-b="confirmar"${ro ? " disabled" : ""}>${IC.chk}Confirmar leitura</button></div></div>`
        : S.aba == "prc" ? "" : `<div class="bfa-ft"><div><small id="bfast">${textoStatus()}</small><span class="bfa-sp"></span>${S.ar.ger && S.ar.ger.some(Boolean) ? `<button class="b g" data-b="original"${ro ? " disabled" : ""}>${IC.undo}Voltar às originais</button>` : ""}${S.ar.html && S.cfg.quem == "adm" ? `<button class="b g" data-b="html"${ro ? " disabled" : ""}>${IC.up}Novo HTML</button>` : ""}<button class="b g" data-b="salvaja"${ro ? " disabled" : ""}>${IC.chk}Salvar</button><button class="b" data-b="gerar"${ro ? " disabled" : ""}>${IC.spark}Gerar artes</button>${S.ar.html && S.ar.ok ? `<button class="b" data-b="postar"${ro ? " disabled" : ""}>${IC.up}Postar ou baixar</button>` : ""}</div></div>`;
    }
    const y = d.scrollTop; d.innerHTML = head + `<div class="bfa-w">${corpo}</div>` + pe; d.scrollTop = y;
    ligarDesenho();
  }
  function telaArte(conf) {
    const b = base(), a = arts(), ro = !!S.cfg.bloq;
    const dup = !conf && S.ar.html && S.ar.ok;
    const seletor = S.ar.base.length > 1 || dup ? `<div class="bfa-arts">${S.ar.base.map((x, i) => { const n = x.prods.filter(mudou).length; return `<button class="${i == S.i ? "on" : ""}" data-b="arte" data-v="${i}"><img src="${srcDe(x)}" alt="">Arte ${i + 1}<em>${x.k ? "cópia" : x.prods.length + " prod."}${n && !conf ? ` · ${n} alt.` : ""}</em></button>`; }).join("")}${dup && S.ar.base.length < 10 ? `<button class="nv" data-b="duplica"${ro ? " disabled" : ""}>${IC.pen}Duplicar esta arte</button>` : ""}</div>`
      + (dup && S.ar.base.length > 1 ? `<div class="bfa-row" style="margin:-6px 0 12px;gap:6px"><small style="color:var(--m)">Arte ${S.i + 1} de ${S.ar.base.length} · é a ordem de baixar e de postar</small><span class="bfa-sp"></span><button class="b g sm" data-b="move" data-v="-1"${S.i == 0 || ro ? " disabled" : ""}>${IC.back}Antes</button><button class="b g sm" data-b="move" data-v="1"${S.i >= S.ar.base.length - 1 || ro ? " disabled" : ""}>Depois<span style="display:inline-flex;transform:scaleX(-1)">${IC.back}</span></button>${b.k ? `<button class="b g sm" data-b="apagacopia"${ro ? " disabled" : ""}>${IC.del}Apagar cópia</button>` : ""}</div>` : "") : "";
    const src = srcDe(b);
    const caixas = b.prods.map((p, k) => `<button class="bfa-bx${S.sel == p.id ? " on" : ""}${p.esg ? " esg" : ""}${!conf && mudou(p) ? " mud" : ""}" data-b="sel" data-v="${esc(p.id)}" style="left:${p.x / b.w * 100}%;top:${p.y / b.h * 100}%;width:${p.w / b.w * 100}%;height:${p.h / b.h * 100}%" aria-label="${esc(p.nome || "Produto " + (k + 1))}"><i>${k + 1}</i></button>`).join("");
    const th = p => { const k = 62 / (p.w || 1); return `<span class="bfa-th" data-bi="${S.i}" data-b="sel" data-v="${esc(p.id)}" style="height:${Math.round(p.h * k)}px;background-image:url(${src});background-size:${Math.round(b.w * k)}px auto;background-position:-${Math.round(p.x * k)}px -${Math.round(p.y * k)}px"></span>`; };
    const lista = b.prods.map((p, k) => { const dv = p._duv || {};
      return `<div class="bfa-it${S.sel == p.id ? " on" : ""}${p.esg ? " esg" : ""}" id="bfai-${esc(p.id)}">${th(p)}<div style="min-width:0">
      <div class="${dv.nome ? "bfa-duv" : ""}"><input class="in" data-p="${esc(p.id)}" data-k="nome" value="${esc(p.nome)}" placeholder="Nome do produto"${ro ? " disabled" : ""}></div>
      <div class="bfa-f3"><span class="${dv.preco ? "bfa-duv" : ""}"><input class="in" data-p="${esc(p.id)}" data-k="preco" type="text" inputmode="decimal" autocomplete="off" value="${p.preco ? fm(p.preco).replace(/\./g, "") : ""}" placeholder="Preço R$"${ro ? " disabled" : ""}></span><input class="in" data-p="${esc(p.id)}" data-k="un" value="${esc(p.un)}" placeholder="Un." maxlength="6"${ro ? " disabled" : ""}><input class="in" data-p="${esc(p.id)}" data-k="emb" value="${esc(p.emb)}" placeholder="Embalagem"${ro ? " disabled" : ""}></div>
      <div class="bfa-row" style="margin-top:2px">${conf ? `<b style="font-size:12px;color:var(--m)">#${k + 1}</b>` : ""}${conf ? (dv.nome || dv.preco ? `<span class="bfa-tag dv">confira</span>` : "") : `<label class="ck bfa-esg"><input type="checkbox" data-p="${esc(p.id)}" data-k="esg"${p.esg ? " checked" : ""}${ro ? " disabled" : ""}>Esgotado</label>${mudouNome(p) || mudouPreco(p) ? `<span class="bfa-tag bfa-ok">alterado</span>` : ""}${!p.at && mudouNome(p) ? `<span class="bfa-tag dv">sem área do nome</span>` : ""}`}<span class="bfa-sp"></span>${!conf && temFoto(p) ? `<button class="b sm" data-b="edita" data-v="${esc(p.id)}"${ro ? " disabled" : ""}>${IC.pen}Trocar / foto</button>` : ""}${!conf && (mudouNome(p) || mudouPreco(p) || mudouFoto(p)) ? `<button class="b g sm" data-b="desfaz" data-v="${esc(p.id)}"${ro ? " disabled" : ""}>${IC.undo}Original</button>` : ""}</div></div></div>`; }).join("") || `<div class="bfa-hint">Nenhum produto nesta arte. Use <b>Desenhar bloco</b> para marcar os produtos.</div>`;
    const tools = conf ? `<div class="bfa-tools"><button class="b g sm" data-b="dw"${ro ? " disabled" : ""}>${IC.pen}${S.dw ? "Cancelar desenho" : "Desenhar bloco"}</button>${S.sel ? `<button class="b g sm" data-b="apaga"${ro ? " disabled" : ""}>${IC.del}Apagar bloco</button><button class="b g sm" data-b="relebloco"${ro ? " disabled" : ""}>${IC.scan}Ler este bloco de novo</button>` : ""}</div><div class="bfa-hint">${S.dw ? "Arraste na arte para marcar o produto inteiro (foto, nome e preço)." : "Toque num bloco para achar o produto na lista."}</div>`
      : `<div class="bfa-hint">Toque num produto da arte para trocar por outro da sua loja ou mudar o preço. Só o que mudou é redesenhado, no mesmo lugar e nas cores da arte.</div>`;
    const tx = !conf && S.ar.html ? (S.ar.txt || []).map((t, i) => ({ t, i })).filter(o => o.t.m == b.m) : [];
    const textos = tx.length ? `<div class="bfa-txt"><h4>Textos da arte</h4>${tx.map(({ t, i }) => `<label>${esc(t.label)}${txtMudou(t) ? ` <span class="bfa-tag bfa-ok">alterado</span>` : ""}</label><input class="in" data-t="${i}" value="${esc(t.v)}"${ro ? " disabled" : ""}>`).join("")}</div>` : "";
    return seletor + `<div class="bfa-g"><div class="bfa-pv"><div class="bfa-cv${S.dw ? " dw" : ""}${conf ? " cf" : ""}" id="bfacv" style="aspect-ratio:${b.w}/${b.h};background-image:url(${src})">${caixas}<span class="bfa-pvb" id="bfapvb"${S.rend ? "" : " hidden"}><i class="bfa-spin"></i>Atualizando a prévia…</span></div>${tools}</div><div class="bfa-l">${textos}${lista}</div></div>`;
  }
  /* "Não achado": até 3 linhas parecidas da planilha para escolher (nada é aplicado sozinho) */
  function artSugs(r) {
    const P = S.prc; if (r.st != "nao" || !P.linhas || !window.BFCasar || !BFCasar.sugerir) return "";
    const o = todos()[r.i], nome = o && o.p.nome; if (!nome) return "";
    if (!r.sugs) r.sugs = BFCasar.sugerir(nome, P.linhas, 3); if (!r.sugs.length) return "";
    const k = BFCasar.fator(nome) || 1;
    return `<div class="bfa-sgs"><em>Talvez seja:</em>${r.sugs.map(j => `<button data-b="psug" data-v="${r.i}:${j}"${S.cfg.bloq ? " disabled" : ""}>${esc(P.linhas[j].nome)} <b>${brl(Math.round(P.linhas[j].preco * k * 100) / 100)}</b></button>`).join("")}</div>`;
  }
  function telaPlanilha() {
    const P = S.prc;
    if (!P || !P.res) return `<div class="bfa-hero" style="margin-top:6px"><div class="ic">${IC.sheet}</div><h3>Atualizar pela planilha</h3><p>Envie a planilha com os preços atuais. O sistema acha cada produto pelo nome em todas as artes, troca o preço e, quando o nome da planilha for diferente, sugere a troca do nome para você aprovar.</p>
      <button class="bfa-drop" data-b="planilha"${S.cfg.bloq ? " disabled" : ""}>${P && P.lendo ? "Lendo a planilha…" : "Escolher a planilha"}<small>XLSX, XLS, CSV, PDF com texto ou TXT</small></button></div>`;
    const R = P.res, c = k => R.filter(r => r.st == k).length, L = P.f == "all" ? R : R.filter(r => r.st == P.f), nSel = R.filter(r => r.sel || r.nomeSel).length;
    const ST = { alt: ["Alterar", "pe"], dup: ["Conferir", "info"], igual: ["Sem mudança", "nv"], nao: ["Não achado", "al"] };
    return `<div class="bfa-row" style="margin-bottom:6px"><b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(P.arq)}</b><small style="color:var(--m)">${P.n} linhas com preço · ${R.length} produtos</small><button class="b g sm" data-b="planilha">Trocar arquivo</button></div>
    <div class="bfa-flt">${[["alt", "Alterar"], ["dup", "Conferir"], ["igual", "Sem mudança"], ["nao", "Não achados"], ["all", "Todos"]].map(([k, t]) => `<button class="${P.f == k ? "on" : ""}" data-b="pflt" data-v="${k}">${t} · ${k == "all" ? R.length : c(k)}</button>`).join("")}</div>
    <div class="bfa-pr">${L.map(r => { const o = todos()[r.i], p = o.p, b = S.ar.base[o.bi], l = r.ri >= 0 ? P.linhas[r.ri] : null, s = ST[r.st], k = 52 / (p.w || 1);
      const th = `<span class="bfa-th" style="width:52px;height:${Math.round(p.h * k)}px;background-image:url(${S.cfg.furl(b.id)});background-size:${Math.round(b.w * k)}px auto;background-position:-${Math.round(p.x * k)}px -${Math.round(p.y * k)}px"></span>`;
      return `<div class="bfa-pi${r.sel ? " on" : ""}">${r.st == "alt" || r.st == "dup" ? `<input type="checkbox" data-r="${r.i}" data-k="sel"${r.sel ? " checked" : ""}>` : "<span></span>"}${th}<span class="nm"><b>${esc(p.nome || "Produto sem nome")}</b><small>${l ? "Planilha: " + esc(l.nome) : "Não está na planilha"} · Arte ${o.bi + 1}${r.memo ? " · ligação lembrada" : ""}</small>${r.aviso ? `<small style="color:#f5a000;font-weight:700">⚠ ${esc(r.aviso)}</small>` : ""}</span>
      <span class="vl">${l && r.st != "nao" ? `<s>${brl(p.preco)}</s><b>${brl(r.novo)}</b>` : `<b style="color:var(--m)">${brl(p.preco)}</b>`}<br><i class="chip ${s[1]}">${s[0]}</i></span>
      ${artSugs(r)}${r.sug ? `<label class="bfa-sug"><input type="checkbox" data-r="${r.i}" data-k="nomeSel"${r.nomeSel ? " checked" : ""}>Trocar o nome para <b>${esc(r.sug)}</b></label>` : ""}</div>`; }).join("") || `<div class="bfa-hint">Nada nesta lista.</div>`}</div>
    <div class="bfa-ft"><div><small>Produtos fora da planilha ficam como estão.</small><span class="bfa-sp"></span><button class="b g" data-b="pcancela">Cancelar</button><button class="b" data-b="paplica"${nSel ? "" : " disabled"}>Aplicar ${nSel} alteraç${nSel == 1 ? "ão" : "ões"}</button></div></div>`;
  }

  /* ===== desenhar um bloco novo na arte (conferência) ===== */
  function ligarDesenho() {
    const cv = $("#bfacv"); if (!cv || !S.dw) return;
    let ini = null, rect = null;
    const pos = ev => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))]; };
    cv.onpointerdown = ev => { ev.preventDefault(); ini = pos(ev); rect = document.createElement("div"); rect.className = "bfa-rect"; cv.appendChild(rect); cv.setPointerCapture(ev.pointerId); };
    cv.onpointermove = ev => { if (!ini) return; const p = pos(ev), x = Math.min(p[0], ini[0]), y = Math.min(p[1], ini[1]); Object.assign(rect.style, { left: x * 100 + "%", top: y * 100 + "%", width: Math.abs(p[0] - ini[0]) * 100 + "%", height: Math.abs(p[1] - ini[1]) * 100 + "%" }); };
    cv.onpointerup = async ev => {
      if (!ini) return; const p = pos(ev), b = base(), x = Math.min(p[0], ini[0]) * b.w, y = Math.min(p[1], ini[1]) * b.h, w = Math.abs(p[0] - ini[0]) * b.w, h = Math.abs(p[1] - ini[1]) * b.h; ini = null;
      if (w < b.w * .03 || h < b.h * .02) { rect.remove(); return; }
      const np = { id: "m" + Date.now().toString(36), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
      S.dw = false; await lerBlocos(S.i, [np], true);
    };
  }
  /* lê (ou relê) blocos de uma arte: área do preço, nome, preço, embalagem, cores */
  async function lerBlocos(bi, novos, adicionar) {
    const b = S.ar.base[bi], src = S.cfg.furl(b.id);
    try {
      ocupado("Lendo o produto…", "Achando o preço e o nome dentro do bloco");
      const img = await carregaImg(src), c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d").drawImage(img, 0, 0);
      novos.forEach(p => { delete p.ap; delete p.at; });
      await BFAreas.detectarAreas(src, novos);
      const L = await BFAreas.lerTextos(c, novos.map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h, ap: p.ap, at: p.at, ant: 0, precisa: { preco: true, nome: true, emb: true } })), null, todos().map(o => o.p.nome));
      L.forEach(l => { const p = novos.find(q => q.id == l.id); if (!p) return; if (l.nome) p.nome = l.nome; if (l.preco != null) p.preco = l.preco; if (l.emb) p.emb = l.emb; if (l.un) p.un = l.un; if (l.at) p.at = l.at; p._duv = l.duv || {}; });
      await BFAreas.coresNasAreas(src, novos); novos.forEach(p => { if (p._cb) { p.cb = p._cb; p.ct = p._ct; p.cf = p._cf || p.cf; } delete p._cb; delete p._ct; delete p._cf; });
      novos.forEach(p => { p.nome = p.nome || ""; p.emb = p.emb || ""; p.un = p.un || ""; p.preco = +p.preco || 0; p.esg = !!p.esg; p.o = p.o || { nome: p.nome, emb: p.emb, preco: p.preco, un: p.un }; });
      if (adicionar) { b.prods.push(...novos); b.prods.sort((p, q) => (Math.round(p.y / (b.h * .04)) - Math.round(q.y / (b.h * .04))) || p.x - q.x); }
      S.sel = novos[0] && novos[0].id; salvarDepois();
    } catch (x) { toast(x.message || "Não consegui ler este bloco"); }
    ocupado(null); desenha();
    const it = S.sel && document.getElementById("bfai-" + S.sel); if (it) it.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  /* lê todas as artes do zero */
  async function lerTudo() {
    const A = arts(); if (!A.length || !window.BFAreas) return toast("O leitor ainda está carregando. Tente de novo em instantes");
    const base = [];
    try {
      for (let i = 0; i < A.length; i++) {
        const src = S.cfg.furl(A[i].id), tit = `Lendo a arte ${i + 1} de ${A.length}`;
        ocupado(tit, "Procurando os produtos…", i / A.length);
        const img = await carregaImg(src), c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d").drawImage(img, 0, 0);
        const B = await BFAreas.detectarBlocos(src, m => ocupado(tit, m, i / A.length));
        ocupado(tit, `${B.length} produtos achados · lendo nomes e preços…`, i / A.length);
        const L = await BFAreas.lerTextos(c, B.map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h, ap: p.ap, ant: p.preco || 0, precisa: { preco: true, nome: true, emb: true } })), (k, n) => ocupado(tit, `Lendo nomes e preços: ${k} de ${n}`, (i + k / n) / A.length), todos().map(o => o.p.nome));
        B.forEach(p => { const l = L.find(x => x.id == p.id) || {}; p.nome = l.nome || ""; if (l.preco != null) p.preco = l.preco; p.preco = +p.preco || 0; p.emb = l.emb || ""; p.un = l.un || ""; p.at = l.at || null; p.esg = false; p._duv = l.duv || {}; });
        await BFAreas.coresNasAreas(src, B); B.forEach(p => { p.cb = p._cb || ""; p.ct = p._ct || ""; p.cf = p._cf || ""; delete p._cb; delete p._ct; delete p._cf; p.o = { nome: p.nome, emb: p.emb, preco: p.preco, un: p.un }; });
        base.push({ id: A[i].id, w: c.width, h: c.height, prods: B });
      }
      BFAreas.fimOCR();
      S.ar = { base, orig: clone(S.e.arquivos || []), ger: [], gerado: 0, ok: false }; idsUnicos(); S.i = 0; S.sel = null;
      ocupado("Salvando a leitura…", "", 1); await salvar();
      const n = base.reduce((a, b) => a + b.prods.length, 0);
      toast(`${n} produtos lidos. Confira e toque em Confirmar leitura`);
    } catch (x) { toast(x.message || "Não consegui ler as artes. Tente de novo"); }
    ocupado(null); desenha();
  }
  /* planilha: casa os produtos de todas as artes */
  async function planilha(f) {
    S.prc = { lendo: true }; desenha();
    try {
      const L = await lerPlanilha(f);
      if (!L.length) throw { message: "Não achei nomes com preço nessa planilha. Use XLSX, CSV ou PDF com texto" };
      /* exatidão (casar.js): o nome da arte tem que estar inteiro na linha da planilha, medidas iguais;
         variações (fragrância/sabor) com o mesmo preço valem; preços diferentes = Conferir; senão, "Não achado" */
      const P = todos();
      const res = window.BFCasar.casar(P.map(o => ({ nome: o.p.nome, preco: o.p.preco, ali: o.p.ali })), L).map(r => ({ ...r, sug: "", nomeSel: false }));
      S.prc = { arq: f.name || "planilha", n: L.length, linhas: L, res, f: res.some(r => r.st == "alt") ? "alt" : "all" };
    } catch (x) { S.prc = null; toast(x.message || "Não consegui ler a planilha"); }
    desenha();
  }
  /* ===== HTML editável: importar e gerar ===== */
  async function paraWebp(dataUrl) {
    const im = await carregaImg(dataUrl), c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0);
    return { c, blob: await new Promise(ok => c.toBlob(ok, "image/webp", .93)) };
  }
  async function textoHtml() {
    if (S.htmlTxt && S.htmlTxt.id == S.ar.html) return S.htmlTxt.t;
    const t = await (await fetch(S.cfg.furl(S.ar.html))).text(); S.htmlTxt = { id: S.ar.html, t }; return t;
  }
  async function importarHtml(fonte) {
    try {
      ocupado("Abrindo o HTML…", "Lendo os modelos e os produtos");
      let html, hid, nomeArq;
      if (typeof fonte == "string") { hid = fonte; const f0 = (S.e.arquivos || []).find(f => f.id == fonte); nomeArq = f0 && f0.nome; html = await (await fetch(S.cfg.furl(fonte))).text(); }
      else { html = await fonte.text(); nomeArq = fonte.name; ocupado("Enviando o HTML…"); hid = (await S.cfg.subir(new File([html], fonte.name || "arte.html", { type: "text/html" }))).id; }
      if (!/contenteditable|data-modelo/i.test(html)) throw { message: "Esse HTML não tem áreas editáveis (contenteditable). Use o HTML editável da arte" };
      ocupado("Lendo o HTML…", "Achando os modelos e os produtos pela posição na arte");
      const res = await comHtml(html, async fala => {
        const an = (await fala({ bf: "analisar" })).r;
        if (!an.prods.length) throw { message: "Não achei preços editáveis nesse HTML" };
        const imgs = [];
        for (let i = 0; i < an.modelos.length; i++) { ocupado("Preparando as artes…", `Modelo ${i + 1} de ${an.modelos.length}`, i / an.modelos.length); imgs.push(await fala({ bf: "render", m: i, mods: {} })); }
        return { an, imgs };
      });
      const { an, imgs } = res, base = [], novos = [];
      for (let i = 0; i < an.modelos.length; i++) {
        ocupado("Salvando as artes…", `Modelo ${i + 1} de ${an.modelos.length}`, i / an.modelos.length);
        const { c, blob } = await paraWebp(imgs[i].url), M = an.modelos[i];
        const nome = String(M.nome || `arte-${i + 1}`).replace(/[^\wÀ-ú -]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() + ".webp";
        const up = await S.cfg.subir(new File([blob], nome, { type: "image/webp" }));
        novos.push({ id: up.id, nome, tipo: "image/webp", tam: blob.size });
        const k = c.width / (M.w || c.width);
        const prods = an.prods.filter(p => p.m == i).map((p, j) => { const sc = a => a ? a.map(v => Math.round(v * k)) : null;
          return { id: `h${i}-${j}`, x: Math.round(p.x * k), y: Math.round(p.y * k), w: Math.round(p.w * k), h: Math.round(p.h * k), ap: sc(p.ap), at: sc(p.at), nome: p.nome, emb: p.emb, preco: +p.preco || 0, un: p.un, esg: false, cb: "", ct: "", cf: "", foto: null, ref: Object.assign({}, p.ref, { fb: sc(p.ref.fb), fw: Math.round((p.ref.fw || 0) * k), fh: Math.round((p.ref.fh || 0) * k) }), o: { nome: p.nome, emb: p.emb, preco: +p.preco || 0, un: p.un, foto: null } }; });
        base.push({ id: up.id, w: c.width, h: c.height, m: i, prods });
      }
      /* as artes para baixar passam a ser os modelos do HTML (outros arquivos, como PDF, continuam) */
      const arquivos = novos.concat((S.e.arquivos || []).filter(f => !isImg(f)));
      S.ar = { html: hid, base, txt: an.txt.map(t => ({ ...t, o: t.v })), orig: clone(arquivos), ger: [], gerado: 0, ok: true }; S.i = 0; S.sel = null; S.aba = "prod"; S.htmlTxt = { id: hid, t: html };
      ocupado("Salvando…", "", 1); await salvar({ arquivos });
      fecharVivo(); S.prev = {};
      /* cada produto com foto entra no banco do cliente (para ele montar os próximos encartes) */
      try { await alimentarBanco(an.prods.filter(p => p.fsrc)); } catch (x) { console.warn(x); }
      const n = base.reduce((a, b) => a + b.prods.length, 0);
      toast(`${an.modelos.length} arte${an.modelos.length > 1 ? "s" : ""} e ${n} produtos lidos do HTML ✓ Confira a lista e comece a alterar`);
    } catch (x) { toast(x.message || "Não consegui ler esse HTML"); }
    ocupado(null); desenha();
  }
  /* o que muda em cada produto, no formato que o motor entende */
  async function modsDe(b) {
    const prods = [];
    for (const p of b.prods) {
      if (!(mudouNome(p) || mudouPreco(p) || mudouEmb(p) || mudouFoto(p))) continue;
      prods.push({ ref: p.ref, nome: mudouNome(p) ? mostra(p.nome) : null, preco: mudouPreco(p) ? +p.preco : null, un: (p.un || "") !== (p.o.un || "") ? p.un : null, emb: mudouEmb(p) ? p.emb : null,
        foto: mudouFoto(p) && p.foto && p.foto.id ? { src: await dataUrl(p.foto.id), z: p.foto.z, dx: p.foto.dx, dy: p.foto.dy } : null });
    }
    return { prods, txt: (S.ar.txt || []).filter(t => t.m == b.m && txtMudou(t)).map(t => ({ path: t.path, v: t.v })) };
  }
  /* imagem do motor + selo de esgotado por cima */
  async function comEsgotado(b, url) {
    const { c } = await paraWebp(url), g = c.getContext("2d"), k = c.width / b.w;
    if (b.prods.some(p => p.esg)) { const copia = document.createElement("canvas"); copia.width = c.width; copia.height = c.height; copia.getContext("2d").drawImage(c, 0, 0);
      b.prods.forEach(p => { if (p.esg) desenharEsgotado(g, copia, { ...p, x: p.x * k, y: p.y * k, w: p.w * k, h: p.h * k, cb: p.cb || "#f58a00" }); }); }
    return c;
  }
  async function gerarHtml() {
    const orig = S.ar.orig || [], novos = [], ger = [];
    const muda = b => b.prods.some(mudou) || (S.ar.txt || []).some(t => t.m == b.m && txtMudou(t));
    const alvo = S.ar.base.map((b, i) => muda(b) ? i : -1).filter(i => i >= 0);
    if (!alvo.length && !S.ar.base.some(b => b.k)) return { arquivos: clone(orig), ger: S.ar.base.map(b => b.id), n: 0 };
    const html = await textoHtml();
    const imgs = await comHtml(html, async fala => {
      const R = {};
      for (let k = 0; k < alvo.length; k++) {
        const b = S.ar.base[alvo[k]]; ocupado("Gerando as artes…", `Arte ${k + 1} de ${alvo.length}`, k / alvo.length);
        R[alvo[k]] = await fala({ bf: "render", m: b.m, mods: await modsDe(b) });
      }
      return R;
    });
    for (const i of alvo) {
      const b = S.ar.base[i], c = await comEsgotado(b, imgs[i].url);
      const bl = await new Promise(ok => c.toBlob(ok, "image/webp", .93)), f0 = orig.find(f => f.id == b.id) || { nome: `arte-${i + 1}.webp` };
      const up = await S.cfg.subir(new File([bl], f0.nome || `arte-${i + 1}.webp`, { type: "image/webp" }));
      novos[i] = { id: up.id, nome: f0.nome || `arte-${i + 1}.webp`, tipo: "image/webp", tam: bl.size };
    }
    /* as artes para baixar seguem a ordem das artes do editor (com as cópias); outros arquivos (PDF…) continuam no fim */
    const varias = S.ar.base.length > 1, imgs2 = S.ar.base.map((b, i) => { const f0 = orig.find(f => f.id == b.id) || { id: b.id, nome: `arte-${i + 1}.webp`, tipo: "image/webp" }, f = novos[i] || f0;
      return varias ? { ...f, nome: String(i + 1).padStart(2, "0") + "-" + String(f.nome || "arte.webp").replace(/^\d{2}-/, "") } : f; });
    const arquivos = imgs2.concat(orig.filter(f => !isImg(f)));
    return { arquivos, ger: imgs2.map(f => f.id), n: novos.filter(Boolean).length };
  }
  async function gerar() {
    if (S.ar.html) {
      if (S.sujo) await salvar();
      try { const r = await gerarHtml(); S.ar.ger = r.ger; S.ar.gerado = Date.now(); ocupado("Salvando…", "", 1); await salvar({ arquivos: r.arquivos });
        toast(r.n ? `${r.n} arte${r.n > 1 ? "s" : ""} gerada${r.n > 1 ? "s" : ""} ✓ Já estão prontas para baixar` : S.ar.base.length > 1 ? "Artes prontas para baixar ✓" : "Nenhuma alteração: as artes continuam as originais"); return true; }
      catch (x) { toast(x.message || "Não consegui gerar as artes"); return false; }
      finally { ocupado(null); desenha(); }
    }
    if (S.sujo) await salvar();
    const at = S.e.arquivos || [], orig = S.ar.orig && S.ar.orig.length ? S.ar.orig : at, novos = [], ger = [];
    try {
      for (let i = 0; i < S.ar.base.length; i++) {
        const b = S.ar.base[i], f0 = orig.find(f => f.id == b.id) || { id: b.id, nome: `arte-${i + 1}.webp`, tipo: "image/webp" };
        if (!b.prods.some(mudou)) { ger.push(""); continue; }
        ocupado("Gerando as artes…", `Arte ${i + 1} de ${S.ar.base.length}`, i / S.ar.base.length);
        const c = await desenharArte(S.cfg.furl(b.id), b.prods), bl = await new Promise(ok => c.toBlob(ok, "image/webp", .92));
        if (!bl) throw { message: "Este navegador não conseguiu gerar a imagem" };
        const nome = String(f0.nome || `arte-${i + 1}`).replace(/\.[^.]+$/, "") + ".webp", up = await S.cfg.subir(new File([bl], nome, { type: "image/webp" }));
        ger.push(up.id); novos[i] = { id: up.id, nome, tipo: "image/webp", tam: bl.size };
      }
      const arquivos = orig.map(f => { const i = S.ar.base.findIndex(b => b.id == f.id); return i >= 0 && novos[i] ? novos[i] : f; });
      S.ar.ger = S.ar.base.map((b, i) => ger[i] || b.id); S.ar.gerado = Date.now(); S.ar.orig = clone(orig);
      ocupado("Salvando…", "", 1); await salvar({ arquivos });
      const n = novos.filter(Boolean).length;
      toast(n ? `${n} arte${n > 1 ? "s" : ""} gerada${n > 1 ? "s" : ""} ✓ Já estão prontas para baixar` : "Nenhuma alteração: as artes continuam as originais");
    } catch (x) { toast(x.message || "Não consegui gerar as artes"); }
    ocupado(null); desenha();
  }
  async function voltarOriginais() {
    try { ocupado("Voltando às artes originais…"); S.ar.ger = []; S.ar.gerado = 0; await salvar({ arquivos: clone(S.ar.orig || []) }); toast("Pronto: as artes originais voltaram para baixar"); }
    catch (x) { toast(x.message || "Não consegui voltar"); }
    ocupado(null); desenha();
  }

  /* ===== fotos dos produtos (arte em HTML com espaços data-foto) ===== */
  const temFoto = p => !!(S && S.ar.html && p && p.ref && p.ref.f);
  async function dataUrl(id) {
    S.du = S.du || {}; if (S.du[id]) return S.du[id];
    const b = await (await fetch(S.cfg.furl(id))).blob();
    const u = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no({ message: "Não consegui abrir a foto" }); r.readAsDataURL(b); });
    S.du[id] = u; return u;
  }
  /* a foto que veio no HTML vira arquivo (para poder ajustar tamanho e posição); não entra no banco */
  async function alimentarBanco(lista) {
    const P = todos().map(o => o.p).filter(temFoto); let k = 0;
    for (const p of P) {
      const a = lista.find(x => x.ref && x.ref.f == p.ref.f && x.m == (S.ar.base.find(b => b.prods.includes(p)) || {}).m); if (!a || !a.fsrc) continue;
      ocupado("Preparando as fotos dos produtos…", `${++k} de ${P.length}`, k / P.length);
      try { const r = await BFFoto.prep(a.fsrc, { aparar: false, max: 1200 }), up = await S.cfg.subir(new File([r.blob], "produto.webp", { type: r.blob.type }));
        p.foto = { id: up.id, z: 1, dx: 0, dy: 0 }; p.o.foto = clone(p.foto); } catch (x) { }
    }
    if (k) await salvar();
  }
  async function carregaBanco() {
    if (S.banco) return S.banco; if (!S.cfg.banco) return S.banco = { cats: [], itens: [] };
    try { const d = await S.cfg.banco(); S.banco = { cats: d.cats || [], itens: d.itens || [] }; } catch (x) { S.banco = { cats: [], itens: [] }; toast(x.message || "Não consegui abrir o banco de imagens"); }
    return S.banco;
  }

  /* ===== prévia ao vivo: o próprio HTML desenha a arte com as mudanças ===== */
  function fecharVivo() { if (S && S.vivo) { const v = S.vivo; S.vivo = null; v.then(s => s.fechar()).catch(() => { }); } }
  function prever() { if (!S || !S.ar.html || !S.ar.ok) return; clearTimeout(S.tp); S.tp = setTimeout(previa, 380); }
  async function previa() {
    const s = S; if (!s || !s.ar.html) return; if (s.rend) { s.denovo = true; return; }
    const bi = s.i, b = s.ar.base[bi]; if (!b) return; const t0 = Date.now();
    s.rend = true; marcaPrevia(true);
    try {
      if (!s.vivo) s.vivo = textoHtml().then(abrirMotor);
      const mot = await s.vivo, r = await mot.fala({ bf: "render", m: b.m, mods: await modsDe(b) }), c = await comEsgotado(b, r.url);
      const url = await new Promise(ok => c.toBlob(bl => ok(URL.createObjectURL(bl)), "image/jpeg", .9));
      if (s.prev[bk(b)]) URL.revokeObjectURL(s.prev[bk(b)]); s.prev[bk(b)] = url;
      if (s === S) { const cv = $("#bfacv"); if (cv && S.i == bi) cv.style.backgroundImage = `url(${url})`; document.querySelectorAll(`.bfa-th[data-bi="${bi}"]`).forEach(e => e.style.backgroundImage = `url(${url})`); sheetPrevia(t0); }
    } catch (x) { console.warn(x); if (s.vivo) { fecharVivoDe(s); } }
    s.rend = false; if (s === S) marcaPrevia(false);
    if (s.denovo && s === S) { s.denovo = false; previa(); }
  }
  function fecharVivoDe(s) { const v = s.vivo; s.vivo = null; if (v) v.then(m => m.fechar()).catch(() => { }); }
  function marcaPrevia(on) { const e = $("#bfapvb"); if (e) e.hidden = !on; const j = $("#bfshpv"); if (j) j.classList.toggle("ld", on); }
  const bk = b => b.k || b.id;
  const srcDe = b => (S.prev && S.prev[bk(b)]) || S.cfg.furl(b.id);

  /* ===== janela do produto (trocar, foto, ajustar, esgotado) ===== */
  const ICS = {
    troca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    foto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    ajuste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>',
    fundo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z"/><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/></svg>',
    pede: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  };
  const corte = (b, p, larg) => { const k = larg / (p.w || 1); return `background-image:url(${srcDe(b)});background-size:${Math.round(b.w * k)}px auto;background-position:-${Math.round(p.x * k)}px -${Math.round(p.y * k)}px;width:${larg}px;height:${Math.round(p.h * k)}px`; };
  function abreSheet(id, modo) { const p = achar(id); if (!p) return; S.sh = { id, modo: modo || "menu", q: S.sh && S.sh.id == id ? S.sh.q : "", cat: S.sh && S.sh.cat }; desenhaSheet(); if (S.sh.modo == "banco") carregaBanco().then(() => S.sh && desenhaSheet()); }
  function fechaSheet() { S.sh = null; const w = $(".bfa-shw"); if (w) w.remove(); }
  function desenhaSheet() {
    let w = $(".bfa-shw"); if (!S || !S.sh) { if (w) w.remove(); return; }
    if (!w) { w = document.createElement("div"); w.className = "bfa-shw"; w.addEventListener("click", ev => { if (ev.target === w) fechaSheet(); else clique(ev); }); w.addEventListener("input", digita); w.addEventListener("change", digita); document.body.appendChild(w); }
    if (S.sh.modo == "post") { w.innerHTML = `<div class="bfa-sh">${telaPostar()}</div>`; return; }
    const p = achar(S.sh.id); if (!p) return fechaSheet(); const b = S.ar.base.find(x => x.prods.includes(p)), ro = !!S.cfg.bloq, cli = S.cfg.quem != "adm", modo = S.sh.modo;
    if (!w) { w = document.createElement("div"); w.className = "bfa-shw"; w.addEventListener("click", ev => { if (ev.target === w) fechaSheet(); else clique(ev); }); w.addEventListener("input", digita); w.addEventListener("change", digita); document.body.appendChild(w); }
    const cab = (tit, volta) => `<div class="bfa-shh">${volta ? `<button class="bfa-x" data-b="shm" aria-label="Voltar">${IC.back}</button>` : ""}<b>${tit}</b><span class="bfa-sp"></span><button class="bfa-x" data-b="shx" aria-label="Fechar">${IC.x}</button></div>`;
    let h = "";
    if (modo == "menu") {
      const k = b.prods.indexOf(p) + 1;
      h = cab("Editar produto") + `<div class="bfa-shp"><span class="pv" id="bfshpv" style="${corte(b, p, 132)}"></span><div style="min-width:0;flex:1">
          <label>Nome</label><input class="in" data-p="${esc(p.id)}" data-k="nome" value="${esc(p.nome)}"${ro ? " disabled" : ""}>
          <label>Preço</label><input class="in" data-p="${esc(p.id)}" data-k="preco" inputmode="decimal" autocomplete="off" value="${p.preco ? fm(p.preco).replace(/\./g, "") : ""}"${ro ? " disabled" : ""}></div></div>
        ${S.sh.aviso ? `<div class="bfa-ban" style="margin:12px 0 0">${S.sh.aviso}</div>` : ""}
        <div class="bfa-acts">
          <button data-b="shbanco"${ro ? " disabled" : ""}>${ICS.troca}<b>Trocar produto</b><small>${S.cfg.loja ? "Escolher da sua loja (foto e preço)" : "Escolher no banco de imagens"}</small></button>
          <button data-b="shfoto"${ro ? " disabled" : ""}>${ICS.foto}<b>Foto do celular</b><small>${cli ? "Vale só para este encarte" : "Só neste encarte (o banco não muda)"}</small></button>
          <button data-b="shajuste"${ro || !p.foto ? " disabled" : ""}>${ICS.ajuste}<b>Ajustar foto</b><small>Tamanho e posição</small></button>
          <button data-b="shfundo"${ro || !p.foto ? " disabled" : ""}>${ICS.fundo}<b>Tirar fundo</b><small>Grátis, no seu aparelho</small></button>
        </div>
        <div class="bfa-row" style="margin-top:12px"><label class="ck bfa-esg"><input type="checkbox" data-p="${esc(p.id)}" data-k="esg"${p.esg ? " checked" : ""}${ro ? " disabled" : ""}>Esgotado</label><span class="bfa-sp"></span>${S.sh.antes ? `<button class="b g sm" data-b="shfundox">${IC.undo}Foto com fundo</button>` : ""}${mudou(p) && !p.esg || mudouFoto(p) ? `<button class="b g sm" data-b="shorig">${IC.undo}Original</button>` : ""}</div>
        `;
    } else if (modo == "loja") {
      const Lj = S.loja;
      if (!Lj) h = cab("Escolher produto", 1) + `<div class="bfa-hero" style="margin:10px 0"><div class="bfa-spin"></div><p style="margin:12px 0 0">Abrindo a sua loja…</p></div>`;
      else {
        const ws = nrm(S.sh.q).split(/\s+/).filter(Boolean), cats = [...new Set(Lj.map(x => x.cat))].filter(Boolean), cat = cats.includes(S.sh.cat) ? S.sh.cat : "";
        const L = Lj.filter(x => (!cat || x.cat == cat) && ws.every(w => nrm(x.nome + " " + x.sub).includes(w))), n = S.sh.n || 60;
        h = cab("Escolher produto", 1) + (Lj.length ? `<label class="bfa-busca">${ICS.lupa}<input class="in" data-sq="1" value="${esc(S.sh.q)}" placeholder="Buscar na sua loja…" autocomplete="off"></label>
          ${cats.length > 1 ? `<div class="bfa-flt" style="margin:10px 0 0"><button class="${cat ? "" : "on"}" data-b="shcat" data-v="">Todos</button>${cats.map(c => `<button class="${c == cat ? "on" : ""}" data-b="shcat" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
          <div class="bfa-bg bfa-lj">${L.slice(0, n).map(x => `<button data-b="shloja" data-v="${esc(x.id)}"><span class="ph">${x.img ? `<img loading="lazy" src="${S.cfg.furl(x.img)}" alt="">` : ""}</span><b>${esc(x.nome)}</b><em>${x.preco ? brl(x.preco) : "sem preço"}</em></button>`).join("") || `<div class="bfa-hint" style="grid-column:1/-1">Nada encontrado com essa busca.</div>`}</div>
          ${L.length > n ? `<button class="b g" style="display:block;margin:12px auto 0" data-b="shmais">Mostrar mais (${L.length - n})</button>` : ""}`
          : `<div class="bfa-hero" style="margin:10px 0"><h3>Sua loja ainda não tem produtos</h3><p>Cadastre os produtos em Minha loja e eles aparecem aqui com foto e preço.</p></div>`);
      }
    } else if (modo == "banco") {
      const Bc = S.banco;
      if (!Bc) h = cab("Trocar produto", 1) + `<div class="bfa-hero" style="margin:10px 0"><div class="bfa-spin"></div><p style="margin:12px 0 0">Abrindo o banco…</p></div>`;
      else {
        const ws = nrm(S.sh.q).split(/\s+/).filter(Boolean), cats = Bc.cats, cat = cats.some(c => c.id == S.sh.cat) ? S.sh.cat : "";
        const L = Bc.itens.filter(x => (!cat || x.cat == cat) && ws.every(w => nrm(x.nome).includes(w))), n = S.sh.n || 60;
        h = cab("Trocar produto", 1) + (Bc.itens.length ? `<label class="bfa-busca">${ICS.lupa}<input class="in" data-sq="1" value="${esc(S.sh.q)}" placeholder="Buscar (nome, marca, peso)…" autocomplete="off"></label>
          ${cats.length > 1 ? `<div class="bfa-flt" style="margin:10px 0 0"><button class="${cat ? "" : "on"}" data-b="shcat" data-v="">Todas</button>${cats.map(c => `<button class="${c.id == cat ? "on" : ""}" data-b="shcat" data-v="${esc(c.id)}">${esc(c.nome)}</button>`).join("")}</div>` : ""}
          <div class="bfa-row" style="margin-top:10px"><label class="ck" style="margin:0;font-size:13.5px"><input type="checkbox" data-b="shmulti"${S.sh.multi ? " checked" : ""}>Juntar vários produtos neste espaço</label>${S.sh.multi ? `<span class="bfa-sp"></span><small style="color:var(--m)">${(S.sh.sel || []).length} de 4</small>` : ""}</div>
          ${S.sh.multi ? `<div class="bfa-hint" style="margin-top:4px">Toque nos produtos (até 4). As fotos ficam lado a lado no mesmo espaço; o nome e o preço continuam os do bloco.</div>` : ""}
          <div class="bfa-bg">${L.slice(0, n).map(x => { const si = S.sh.multi ? (S.sh.sel || []).indexOf(x.id) : -1; return `<button data-b="shusa" data-v="${esc(x.id)}"${si >= 0 ? ' class="on"' : ""}><span class="ph"><img loading="lazy" src="${S.cfg.furl(x.foto)}" alt="">${si >= 0 ? `<i class="num">${si + 1}</i>` : ""}</span><b>${esc(x.nome)}</b></button>`; }).join("") || `<div class="bfa-hint" style="grid-column:1/-1">Nada encontrado com essa busca.</div>`}</div>
          ${S.sh.multi && (S.sh.sel || []).length ? `<div class="bfa-junta"><button class="b" data-b="shjunta">${ICS.troca}Usar ${(S.sh.sel || []).length} produto${(S.sh.sel || []).length == 1 ? "" : "s"} neste espaço</button></div>` : ""}
          ${L.length > n ? `<button class="b g" style="display:block;margin:12px auto 0" data-b="shmais">Mostrar mais (${L.length - n})</button>` : ""}`
          : `<div class="bfa-hero" style="margin:10px 0"><h3>Nenhuma foto liberada ainda</h3><p>${cli ? "A equipe ainda não liberou o banco de imagens para você." : "Libere uma categoria do banco para este cliente (aba Banco de imagens)."}</p></div>`)
          + (cli && S.cfg.pedir ? `<button class="bfa-pede" data-b="shpede">${ICS.pede}<span><b>Não achou o produto?</b><small>Peça para a equipe colocar no seu banco</small></span></button>` : "");
      }
    } else if (modo == "ajuste") {
      const fb = (p.ref && p.ref.fb) || [p.x, p.y, p.w, p.h * .6], f = p.foto || { z: 1, dx: 0, dy: 0 };
      /* mostra o espaço inteiro da foto (inclusive o que fica por trás do preço) */
      const R = [fb[0], fb[1], Math.max(fb[2], p.ref.fw || 0), Math.min(Math.max(fb[3], p.ref.fh || 0), fb[3] * 1.9)];
      h = cab("Ajustar foto", 1) + `<div class="bfa-aj" id="bfaj" data-bw="${fb[2] / R[2]}" data-bh="${fb[3] / R[3]}" style="aspect-ratio:${R[2]}/${R[3]};width:min(100%,calc(50dvh * ${(R[2] / R[3]).toFixed(4)}));background-image:url(${srcDe(b)});background-size:${b.w / R[2] * 100}% auto;background-position:${R[0] / Math.max(1, b.w - R[2]) * 100}% ${R[1] / Math.max(1, b.h - R[3]) * 100}%"><img id="bfaji" src="${S.cfg.furl(f.id)}" alt="" draggable="false"></div>
        <div class="bfa-row" style="margin-top:12px;gap:12px"><small style="color:var(--m);font-weight:700">Tamanho</small><input type="range" id="bfajz" min="0.3" max="3" step="0.01" value="${f.z || 1}" style="flex:1;accent-color:#f58a00"></div>
        <div class="bfa-hint">Arraste a foto para posicionar. Use dois dedos (ou a barra) para mudar o tamanho. Ao soltar, aparece como fica de verdade, com o preço por cima.</div>
        <div class="bfa-row" style="margin-top:12px"><button class="b g sm" data-b="shcentro">Centralizar</button><span class="bfa-sp"></span><button class="b" data-b="shm">${IC.chk}Pronto</button></div>`;
    } else if (modo == "pede") {
      h = cab("Pedir produto novo", 1) + `<div class="bfa-hint" style="margin:0 0 10px">Escreva os produtos que você quer no seu banco de imagens (um por linha) ou anexe uma planilha. A equipe adiciona e avisa.</div>
        <textarea class="in" id="bfpdt" rows="5" placeholder="Ex.: Refrigerante Coca-Cola 2L&#10;Arroz Tio João 5kg">${esc(S.sh.pedeTxt || "")}</textarea>
        <div class="bfa-row" style="margin-top:10px"><button class="b g sm" data-b="shpedearq">${IC.up}${S.sh.pedeArq ? esc(S.sh.pedeArq.nome) : "Anexar planilha ou foto"}</button><span class="bfa-sp"></span><button class="b" data-b="shpedeok">Enviar pedido</button></div>`;
    }
    w.innerHTML = `<div class="bfa-sh">${h}</div>`;
    if (modo == "ajuste") ligarAjuste(p);
  }
  /* depois que a prévia fica pronta: a janela mostra o resultado real */
  function sheetPrevia(t0) {
    if (!S.sh) return; const p = achar(S.sh.id); if (!p) return; const b = S.ar.base.find(x => x.prods.includes(p));
    const pv = $("#bfshpv"); if (pv) pv.setAttribute("style", corte(b, p, 132));
    const aj = $("#bfaj"); if (aj) { aj.style.backgroundImage = `url(${srcDe(b)})`; if (!S.sh.arr && (S.sh.mexeu || 0) <= t0) aj.classList.remove("mx"); }
  }
  function ligarAjuste(p) {
    const st = $("#bfaj"), im = $("#bfaji"), zr = $("#bfajz"); if (!st || !im) return;
    const f = p.foto; const pts = new Map(); let ini = null;
    const lay = () => { const W = st.clientWidth * (+st.dataset.bw || 1), H = st.clientHeight * (+st.dataset.bh || 1), iw = im.naturalWidth, ih = im.naturalHeight; if (!iw || !W) return; const k = Math.min(W / iw, H / ih) * f.z, w = iw * k, h = ih * k;
      Object.assign(im.style, { width: w + "px", height: h + "px", left: (W - w) / 2 + f.dx * W + "px", top: (H - h) / 2 + f.dy * H + "px" }); };
    const mexe = () => { S.sh.mexeu = Date.now(); st.classList.add("mx"); lay(); salvarDepois(); prever(); };
    im.onload = lay; if (im.complete) lay();
    CORTA(im.getAttribute("src")).then(s => { if (s && s !== im.getAttribute("src")) im.src = s; });
    zr.oninput = () => { f.z = +zr.value; mexe(); };
    st.onpointerdown = ev => { ev.preventDefault(); st.setPointerCapture(ev.pointerId); pts.set(ev.pointerId, [ev.clientX, ev.clientY]); S.sh.arr = true; ini = { f: { ...f }, pts: new Map(pts) }; };
    st.onpointermove = ev => {
      if (!pts.has(ev.pointerId)) return; pts.set(ev.pointerId, [ev.clientX, ev.clientY]); const W = st.clientWidth * (+st.dataset.bw || 1), H = st.clientHeight * (+st.dataset.bh || 1);
      const A = [...pts.values()], A0 = [...ini.pts.values()];
      if (A.length >= 2 && A0.length >= 2) { const d = Math.hypot(A[0][0] - A[1][0], A[0][1] - A[1][1]), d0 = Math.hypot(A0[0][0] - A0[1][0], A0[0][1] - A0[1][1]) || 1; f.z = Math.max(.3, Math.min(3, ini.f.z * d / d0)); zr.value = f.z; }
      else { const a = A[0], a0 = A0[0]; f.dx = Math.max(-1.5, Math.min(1.5, ini.f.dx + (a[0] - a0[0]) / W)); f.dy = Math.max(-1.5, Math.min(1.5, ini.f.dy + (a[1] - a0[1]) / H)); }
      mexe();
    };
    const solta = ev => { pts.delete(ev.pointerId); ini = { f: { ...f }, pts: new Map(pts) }; if (!pts.size) { S.sh.arr = false; S.sh.mexeu = Date.now(); prever(); } };
    st.onpointerup = solta; st.onpointercancel = solta;
    st.onwheel = ev => { ev.preventDefault(); f.z = Math.max(.3, Math.min(3, f.z * (ev.deltaY < 0 ? 1.06 : 1 / 1.06))); zr.value = f.z; mexe(); };
  }
  /* foto do celular: só para este encarte (não entra no banco) */
  async function fotoDoAparelho(p, file) {
    try {
      ocupado("Preparando a foto…", "Aparando as sobras e ajustando o tamanho");
      const r = await BFFoto.prep(file, { max: 1200 }), up = await S.cfg.subir(new File([r.blob], "foto.webp", { type: r.blob.type }));
      p.foto = { id: up.id, z: 1, dx: 0, dy: 0 }; S.sh.antes = null;
      S.sh.aviso = r.fundo ? "Essa foto tem fundo. Toque em <b>Tirar fundo</b> para deixar só o produto." : r.pequena ? "Essa foto é pequena e pode ficar borrada na arte." : "";
      salvarDepois(); prever();
    } catch (x) { toast(x.message || "Não consegui usar essa foto"); }
    ocupado(null); desenhaSheet();
  }
  async function tirarFundoDe(p) {
    try {
      ocupado("Tirando o fundo…", "Preparando", 0);
      const bl = await (await fetch(S.cfg.furl(p.foto.id))).blob(), sem = await BFFoto.tirarFundo(bl, (m, f) => ocupado("Tirando o fundo…", m, f));
      ocupado("Tirando o fundo…", "Quase lá", 1);
      const r = await BFFoto.prep(sem, { max: 1200 }), up = await S.cfg.subir(new File([r.blob], "foto.webp", { type: r.blob.type }));
      S.sh.antes = clone(p.foto); p.foto = { id: up.id, z: p.foto.z || 1, dx: p.foto.dx || 0, dy: p.foto.dy || 0 }; S.sh.aviso = "";
      salvarDepois(); prever(); toast("Fundo removido ✓ Confira na arte");
    } catch (x) { toast(x.message || "Não consegui tirar o fundo"); }
    ocupado(null); desenhaSheet();
  }
  /* produtos da loja do cliente (catálogo): nome, preço e foto já vêm prontos; o preço ainda pode ser mudado */
  async function carregaLoja() {
    if (S.loja) return S.loja;
    try { const d = await S.cfg.loja(), cs = (d && d.loja && d.loja.dados && d.loja.dados.categorias) || [];
      S.loja = cs.flatMap(c => (c.produtos || []).filter(x => x.nome && !x.pend).map(x => ({ id: String(x.id), nome: x.nome, preco: +x.preco || 0, img: x.img || "", cat: c.nome || "", sub: x.sub || "" })));
    } catch (x) { S.loja = []; toast(x.message || "Não consegui abrir a sua loja"); }
    return S.loja;
  }
  function usarDaLoja(p, it) {
    p.nome = it.nome; if (it.preco) p.preco = it.preco;
    if (it.img) p.foto = { id: it.img, z: 1, dx: 0, dy: 0 }; p.ali = []; p.esg = false;
    S.sh.modo = "menu"; S.sh.antes = null; S.sh.aviso = "Produto trocado com a foto e o preço da sua loja. Se quiser, mude o preço aqui em cima.";
    salvarDepois(); desenha(); desenhaSheet(); prever();
  }
  function usarDoBanco(p, it) {
    if (it.nome) p.nome = it.nome; if (p.ref && p.ref.q && it.emb) p.emb = it.emb;
    if (it.foto) p.foto = { id: it.foto, z: 1, dx: 0, dy: 0 }; p.ali = []; p.esg = false;
    S.sh.modo = "menu"; S.sh.antes = null; S.sh.aviso = it.foto ? "Produto trocado. Confira o preço e, se precisar, ajuste a foto." : "";
    salvarDepois(); desenha(); desenhaSheet(); prever();
  }

  /* vários produtos no mesmo espaço: as fotos ficam lado a lado numa imagem só (vale para este encarte) */
  async function juntarFotos(p, L) {
    try {
      ocupado("Juntando as fotos…", `${L.length} produto${L.length == 1 ? "" : "s"}`);
      const ims = await Promise.all(L.map(x => carregaImg(S.cfg.furl(x.foto)))), H = 900, sob = L.length > 1 ? .07 : 0;
      const ws = ims.map(im => im.naturalWidth * H / im.naturalHeight), W = Math.round(ws.reduce((a, w) => a + w, 0) - ws.slice(1).reduce((a, w) => a + w * sob, 0));
      const c = document.createElement("canvas"); c.width = Math.max(1, W); c.height = H; const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
      /* da direita para a esquerda: o primeiro escolhido fica na frente */
      const xs = []; let x = 0; ws.forEach((w, i) => { xs.push(x); x += w * (1 - sob); });
      for (let i = ims.length - 1; i >= 0; i--) g.drawImage(ims[i], xs[i], 0, ws[i], H);
      const bl = await new Promise(ok => c.toBlob(ok, "image/webp", .92)), up = await S.cfg.subir(new File([bl], "juntos.webp", { type: "image/webp" }));
      p.foto = { id: up.id, z: 1, dx: 0, dy: 0 }; S.sh.modo = "menu"; S.sh.multi = false; S.sh.sel = []; S.sh.antes = null;
      S.sh.aviso = `${L.length} produtos juntos neste espaço. Confira o nome e o preço do bloco e, se precisar, ajuste a foto.`;
      salvarDepois(); prever();
    } catch (x) { toast(x.message || "Não consegui juntar as fotos"); }
    ocupado(null); desenhaSheet();
  }

  /* ===== postar ou baixar: ordem das artes, legenda automática (sem IA) e compartilhar ===== */
  async function abrePostar() {
    const pend = (todos().some(o => mudou(o.p)) || (S.ar.txt || []).some(txtMudou)) && (!S.ar.gerado || (S.ult || 0) > S.ar.gerado);
    if (pend || S.ar.base.length != arts().length) { const ok = await gerar(); if (!ok) return; }
    else if (S.sujo) await salvar();
    await carregaBanco().catch(() => { });
    const n = arts().length; S.sh = { modo: "post", ordem: arts().map((f, i) => i), inc: arts().map(() => true), lg: 0 }; S.sh.txt = legendas()[0];
    if (!n) return toast("Ainda não há artes para postar");
    desenhaSheet();
  }
  const R$ = v => "R$ " + fm(v);
  const tit = s => mostra(s).toLowerCase().replace(/(^|[\s/(])([a-zà-ú])/g, (m, a, c) => a + c.toUpperCase()).replace(/\b(\d+)(ml|l|g|kg|un)\b/gi, (m, a, u) => a + u.toUpperCase()).replace(/ (De|Da|Do|Das|Dos|Com|E|Em) /g, m => m.toLowerCase());
  const tag = s => "#" + nrm(s).replace(/[^a-z0-9]/g, "");
  const HASH = [[/mercad|atacad|super/, "#mercado #supermercado #atacado #atacarejo #compras"], [/a[cç]a[ií]/, "#acai #acaiteria #sobremesa #acaidelivery"], [/pizz/, "#pizza #pizzaria #pizzadelivery #noitedepizza"], [/padar|pao|p[aã]o/, "#padaria #paofrancês #cafedamanha #confeitaria"], [/sex|lingerie/, "#sexshop #lingerie #bemestar #autocuidado"]];
  function legendas() {
    const sel = (S.sh && S.sh.ordem ? S.sh.ordem.filter((i, k) => S.sh.inc[k]) : S.ar.base.map((b, i) => i)).map(i => S.ar.base[i]).filter(Boolean);
    const P = [], vis = new Set(); sel.forEach(b => b.prods.forEach(p => { const k = nrm(mostra(p.nome)); if (!p.esg && p.nome && p.preco > 0 && !vis.has(k)) { vis.add(k); P.push(p); } }));
    const T = lb => { const t = (S.ar.txt || []).find(x => x.label == lb); return t ? String(t.v).replace(/\s+/g, " ").trim() : ""; };
    const val = T("Data da validade"), end = T("Endereço"), con = T("Contato");
    const L1 = P.slice(0, 8).map(p => `✅ ${tit(p.nome)} — ${R$(p.preco)}${p.un ? " " + String(p.un).toLowerCase() : ""}`).join("\n");
    const L2 = P.slice(0, 8).map(p => `• ${tit(p.nome)} por ${R$(p.preco)}`).join("\n"), mais = P.length > 8 ? `\n…e mais ${P.length - 8} oferta${P.length - 8 == 1 ? "" : "s"} nas imagens!` : "";
    const rodape = [val ? `📅 Ofertas válidas até ${val}` : "", end ? `📍 ${end}` : "", con ? `💬 ${con.replace(/^contato:\s*/i, "")}` : ""].filter(Boolean).join("\n");
    const cats = ((S.banco && S.banco.cats) || []).map(c => c.nome).join(" ") + " " + (S.e.nome || "");
    const hs = new Set(["#ofertas", "#promocao", "#precobaixo", "#economia"]); HASH.forEach(([re, h]) => { if (re.test(nrm(cats))) h.split(" ").forEach(x => hs.add(x)); });
    if (!HASH.some(([re]) => re.test(nrm(cats)))) HASH[0][1].split(" ").forEach(x => hs.add(x));
    const marca = String(S.e.nome || "").split(/[-–|]/)[0].trim(); if (marca && marca.length > 2) hs.add(tag(marca));
    const bairro = (end.split(",").map(x => x.trim()).find(x => /^[a-zà-ú ]{4,30}$/i.test(x) && !/^(rua|av|avenida|brasil|brazil)/i.test(x)) || ""); if (bairro) hs.add(tag(bairro));
    const H = "\n\n" + [...hs].join(" "), n = sel.length;
    return [
      `🔥 OFERTAS IMPERDÍVEIS 🔥\n\n${L1}${mais}${rodape ? "\n\n" + rodape : ""}${H}`,
      `Chegou a hora de economizar! 🛒💛\nConfira os preços especiais${n > 1 ? " — arraste para o lado 👉" : ""}:\n\n${L2}${mais}\n\nCorre que é por tempo limitado! ⏳${rodape ? "\n\n" + rodape : ""}${H}`,
      `Preço baixo de verdade é aqui! 💥 ${P.length} oferta${P.length == 1 ? "" : "s"} esperando por você${n > 1 ? ". Arraste e confira todas 👉" : " 👆"}${val ? `\n\nVálido até ${val}.` : ""}${con ? `\n${con}` : ""}${H}`,
    ];
  }
  function telaPostar() {
    const A = arts(), O = S.sh.ordem, inc = S.sh.inc, n = O.filter((i, k) => inc[k]).length, celular = !!(navigator.canShare && navigator.share);
    return `<div class="bfa-shh"><b>Postar ou baixar</b><span class="bfa-sp"></span><button class="bfa-x" data-b="shx" aria-label="Fechar">${IC.x}</button></div>
      <label style="margin-top:0">Ordem das artes ${n > 1 ? "(é a sequência do carrossel)" : ""}</label>
      <div class="bfa-ord">${O.map((i, k) => { const f = A[i]; return f ? `<div class="${inc[k] ? "on" : ""}"><button class="ck2" data-b="poson" data-v="${k}" aria-label="Incluir">${inc[k] ? IC.chk : ""}</button><img src="${S.cfg.furl(f.id)}" alt=""><b>${k + 1}</b><span class="mv"><button data-b="posmv" data-v="${k},-1"${k == 0 ? " disabled" : ""} aria-label="Antes">${IC.back}</button><button data-b="posmv" data-v="${k},1"${k == O.length - 1 ? " disabled" : ""} aria-label="Depois"><span style="display:inline-flex;transform:scaleX(-1)">${IC.back}</span></button></span></div>` : ""; }).join("")}</div>
      <label>Legenda (sugestão automática, pode editar)</label>
      <div class="bfa-flt" style="margin:0 0 8px">${["Ofertas", "Economia", "Curta"].map((t, i) => `<button class="${S.sh.lg == i ? "on" : ""}" data-b="poslg" data-v="${i}">${t}</button>`).join("")}</div>
      <textarea class="in" data-pt="1" rows="9" style="font-size:14px;line-height:1.45">${esc(S.sh.txt || "")}</textarea>
      <div class="bfa-row" style="margin-top:12px;gap:8px"><button class="b g" data-b="poscopia">Copiar legenda</button><span class="bfa-sp"></span><button class="b g" data-b="poszip"${n ? "" : " disabled"}>${IC.up}Baixar ${n > 1 ? "todas" : "a arte"}</button>${celular ? `<button class="b" data-b="posshare"${n ? "" : " disabled"}>${IC.spark}Postar</button>` : ""}</div>
      <div class="bfa-hint">${celular ? "<b>Postar</b> abre o Instagram, o WhatsApp ou outro app com as artes nesta ordem. A legenda já vai copiada: é só colar." : "No computador: baixe as artes e poste pelo Instagram. No celular aparece o botão <b>Postar</b>, que abre o Instagram ou o WhatsApp direto."}</div>`;
  }
  async function copiarLegenda(quieto) { try { await navigator.clipboard.writeText(S.sh.txt || ""); if (!quieto) toast("Legenda copiada ✓"); return true; } catch (x) { if (!quieto) toast("Não consegui copiar. Selecione o texto e copie"); return false; } }
  /* artes escolhidas, na ordem, em JPG (o Instagram não aceita WebP) */
  async function arquivosParaPostar() {
    const A = arts(), L = S.sh.ordem.filter((i, k) => S.sh.inc[k]).map(i => A[i]).filter(Boolean), out = [], base0 = String(S.e.nome || "arte").replace(/[^\wÀ-ú -]+/g, "").trim().replace(/[\s-]+/g, "-").toLowerCase() || "arte";
    for (let k = 0; k < L.length; k++) {
      ocupado("Preparando as artes…", `${k + 1} de ${L.length}`, k / L.length);
      const im = await carregaImg(S.cfg.furl(L[k].id)), c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
      const bl = await new Promise(ok => c.toBlob(ok, "image/jpeg", .95)); out.push(new File([bl], `${base0}-${String(k + 1).padStart(2, "0")}.jpg`, { type: "image/jpeg" }));
    }
    ocupado(null); return out;
  }
  async function baixarTodas() {
    try {
      const F = await arquivosParaPostar(); if (!F.length) return;
      const baixa = (blob, nome) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
      if (F.length == 1) { baixa(F[0], F[0].name); return toast("Arte baixada ✓"); }
      ocupado("Juntando num arquivo ZIP…");
      if (!window.JSZip) await carregaScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
      const z = new JSZip(); F.forEach(f => z.file(f.name, f)); const blob = await z.generateAsync({ type: "blob" });
      baixa(blob, String(S.e.nome || "artes").replace(/[^\wÀ-ú -]+/g, "").trim().replace(/[\s-]+/g, "-").toLowerCase() + ".zip"); toast(`${F.length} artes baixadas (ZIP) na ordem ✓`);
    } catch (x) { toast(x.message || "Não consegui baixar"); }
    ocupado(null);
  }
  async function compartilhar() {
    try {
      await copiarLegenda(true);
      const F = await arquivosParaPostar(); if (!F.length) return;
      if (navigator.canShare && !navigator.canShare({ files: F })) { toast("Este celular não compartilha imagens por aqui. Baixe as artes e poste pelo app"); return; }
      await navigator.share({ files: F, text: S.sh.txt || "" });
      toast("Legenda copiada: cole no Instagram ✓");
    } catch (x) { if (x && x.name != "AbortError") toast(x.message || "Não consegui compartilhar"); }
    ocupado(null);
  }

  /* ===== eventos ===== */
  let armado = null;
  const confirma = (k, m) => { if (armado == k) { armado = null; return true; } armado = k; toast(m); setTimeout(() => { if (armado == k) armado = null; }, 3000); return false; };
  const escolher = (accept, cb) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.onchange = () => { if (i.files[0]) cb(i.files[0]); }; i.click(); };
  function achar(id) { const cur = S.ar.base[S.i]; if (cur) { const p = cur.prods.find(q => q.id == id); if (p) return p; } for (const b of S.ar.base) { const p = b.prods.find(q => q.id == id); if (p) return p; } return null; }
  function clique(ev) {
    const t = ev.target.closest("[data-b]"); if (!t || !S) return; const v = t.dataset.v, ro = !!S.cfg.bloq;
    const A = {
      fechar: () => fechar(),
      ler: () => { if (!ro) lerTudo(); },
      html: () => { if (!ro && S.cfg.quem == "adm") escolher(".html,.htm,text/html", f => importarHtml(f)); },
      htmlarq: () => { if (!ro && (S.cfg.quem == "adm" || (S.e.modelo && v == S.e.mhtml))) importarHtml(v); },
      reler: () => { if (!ro && confirma("reler", "Toque de novo para ler todas as artes do zero (as correções desta conferência se perdem)")) lerTudo(); },
      arte: () => { S.i = +v; S.sel = null; S.dw = false; desenha(); const b = base(); if (S.ar.html && !S.prev[bk(b)] && (b.prods.some(mudou) || (S.ar.txt || []).some(t => t.m == b.m && txtMudou(t)))) prever(); },
      aba: () => { S.aba = v; desenha(); },
      sel: () => { if (S.dw) return; const p = achar(v); if (S.ar.ok && temFoto(p) && situacao() == "prod") { S.sel = v; return abreSheet(v); } S.sel = v; desenha(); const it = document.getElementById("bfai-" + v); if (it) it.scrollIntoView({ behavior: "smooth", block: "center" }); },
      edita: () => abreSheet(v),
      shx: () => { fechaSheet(); desenha(); },
      shm: () => { S.sh.modo = "menu"; desenhaSheet(); },
      shbanco: () => { if (S.cfg.loja) { S.sh.modo = "loja"; S.sh.q = ""; S.sh.cat = ""; S.sh.n = 60; desenhaSheet(); carregaLoja().then(() => S && S.sh && desenhaSheet()); return; } S.sh.modo = "banco"; S.sh.n = 60; desenhaSheet(); carregaBanco().then(() => S && S.sh && desenhaSheet()); },
      shcat: () => { S.sh.cat = v; S.sh.n = 60; desenhaSheet(); },
      shmais: () => { S.sh.n = (S.sh.n || 60) + 120; desenhaSheet(); },
      shusa: () => { const p = achar(S.sh.id), it = S.banco && S.banco.itens.find(x => x.id == v); if (!p || !it || ro) return;
        if (S.sh.multi) { const L = S.sh.sel = S.sh.sel || [], i = L.indexOf(v); if (i >= 0) L.splice(i, 1); else if (L.length < 4) L.push(v); else toast("Até 4 produtos no mesmo espaço"); desenhaSheet(); return; }
        usarDoBanco(p, it); },
      shloja: () => { const p = achar(S.sh.id), it = S.loja && S.loja.find(x => x.id == v); if (p && it && !ro) usarDaLoja(p, it); },
      shmulti: () => { S.sh.multi = !S.sh.multi; S.sh.sel = []; desenhaSheet(); },
      shjunta: () => { const p = achar(S.sh.id), L = (S.sh.sel || []).map(id => S.banco.itens.find(x => x.id == id)).filter(Boolean); if (p && L.length && !ro) juntarFotos(p, L); },
      duplica: () => { if (ro || !S.ar.html) return; if (S.ar.base.length >= 10) return toast("No máximo 10 artes por encarte");
        const b = base(), k = "d" + Date.now().toString(36), nb = clone(b); nb.k = k; nb.prods.forEach(p => { p.id = String(p.id).split("~")[0] + "~" + k; });
        S.ar.base.splice(S.i + 1, 0, nb); S.i++; S.sel = null; salvarDepois(); desenha(); window.scrollTo(0, 0); prever(); toast(`Arte ${S.i + 1} criada (cópia da ${S.i}) ✓ Agora é só trocar os produtos`); },
      move: () => { const j = S.i + (+v); if (ro || j < 0 || j >= S.ar.base.length) return; const L = S.ar.base; [L[S.i], L[j]] = [L[j], L[S.i]]; S.i = j; salvarDepois(); desenha(); },
      apagacopia: () => { const b = base(); if (ro || !b.k) return; if (!confirma("ac" + b.k, "Toque de novo para apagar esta cópia")) return; if (S.prev[bk(b)]) URL.revokeObjectURL(S.prev[bk(b)]); delete S.prev[bk(b)]; S.ar.base.splice(S.i, 1); S.i = Math.max(0, S.i - 1); salvarDepois(); desenha(); toast("Cópia apagada"); },
      postar: () => { if (!ro) abrePostar(); },
      poslg: () => { S.sh.lg = +v; S.sh.txt = legendas()[S.sh.lg]; desenhaSheet(); },
      poson: () => { const i = +v, L = S.sh.inc; L[i] = !L[i]; desenhaSheet(); },
      posmv: () => { const [i, d] = v.split(",").map(Number), O = S.sh.ordem, j = i + d; if (j < 0 || j >= O.length) return; [O[i], O[j]] = [O[j], O[i]]; [S.sh.inc[i], S.sh.inc[j]] = [S.sh.inc[j], S.sh.inc[i]]; desenhaSheet(); },
      poscopia: () => copiarLegenda(),
      poszip: () => baixarTodas(),
      posshare: () => compartilhar(),
      shfoto: () => { const p = achar(S.sh.id); if (p && !ro) escolher("image/*", f => fotoDoAparelho(p, f)); },
      shajuste: () => { const p = achar(S.sh.id); if (p && p.foto && !ro) { S.sh.modo = "ajuste"; desenhaSheet(); } },
      shcentro: () => { const p = achar(S.sh.id); if (p && p.foto) { p.foto.z = 1; p.foto.dx = 0; p.foto.dy = 0; S.sh.mexeu = Date.now(); salvarDepois(); desenhaSheet(); $("#bfaj") && $("#bfaj").classList.add("mx"); prever(); } },
      shfundo: () => { const p = achar(S.sh.id); if (p && p.foto && !ro) tirarFundoDe(p); },
      shfundox: () => { const p = achar(S.sh.id); if (p && S.sh.antes) { p.foto = S.sh.antes; S.sh.antes = null; salvarDepois(); desenhaSheet(); prever(); } },
      shorig: () => { const p = achar(S.sh.id); if (!p || ro) return; p.nome = p.o.nome; p.preco = p.o.preco; p.un = p.o.un; p.emb = p.o.emb; p.foto = p.o.foto ? clone(p.o.foto) : null; p.esg = false; S.sh.antes = null; S.sh.aviso = ""; salvarDepois(); desenha(); desenhaSheet(); prever(); },
      shpede: () => { S.sh.modo = "pede"; desenhaSheet(); },
      shpedearq: () => escolher(".xlsx,.xls,.csv,.pdf,.txt,image/*", async f => { try { ocupado("Enviando o arquivo…"); S.sh.pedeTxt = ($("#bfpdt") || {}).value || ""; S.sh.pedeArq = await S.cfg.subir(f); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); desenhaSheet(); }),
      shpedeok: async () => { const txt = (($("#bfpdt") || {}).value || "").trim(), arq = S.sh.pedeArq; if (!txt && !arq) return toast("Escreva os produtos ou anexe a planilha");
        try { ocupado("Enviando o pedido…"); await S.cfg.pedir({ obs: "Produtos novos para o banco de imagens:\n" + txt, arquivos: arq ? [arq] : [] }); S.sh.pedeTxt = ""; S.sh.pedeArq = null; S.sh.modo = "menu"; toast("Pedido enviado ✓ A equipe vai colocar no seu banco"); } catch (x) { toast(x.message || "Não consegui enviar"); } ocupado(null); desenhaSheet(); },
      dw: () => { if (ro) return; S.dw = !S.dw; S.sel = null; desenha(); },
      apaga: () => { if (ro || !S.sel) return; const b = base(); b.prods = b.prods.filter(p => p.id != S.sel); S.sel = null; salvarDepois(); desenha(); },
      relebloco: () => { if (ro) return; const p = base().prods.find(q => q.id == S.sel); if (p) lerBlocos(S.i, [p], false); },
      confirmar: async () => { if (ro) return; S.ar.base.forEach(b => b.prods.forEach(p => { p.o = { nome: p.nome || "", emb: p.emb || "", preco: +p.preco || 0, un: p.un || "" }; delete p._duv; })); S.ar.ok = true; S.aba = "prod"; try { ocupado("Salvando…"); await salvar(); toast("Leitura confirmada ✓ Agora é só alterar e gerar as artes"); } catch (x) { toast(x.message); } ocupado(null); desenha(); },
      desfaz: () => { const p = achar(v); if (!p || ro) return; p.nome = p.o.nome; p.preco = p.o.preco; p.un = p.o.un; p.emb = p.o.emb; p.foto = p.o.foto ? clone(p.o.foto) : p.foto; salvarDepois(); desenha(); prever(); },
      planilha: () => { if (!ro) escolher(".xlsx,.xls,.xlsm,.ods,.csv,.txt,.pdf", planilha); },
      pflt: () => { S.prc.f = v; desenha(); },
      pcancela: () => { S.prc = null; desenha(); },
      psug: () => { if (ro || !S.prc) return; const [i, j] = String(v).split(":").map(Number), r = S.prc.res.find(x => x.i == i), l = S.prc.linhas[j], o = todos()[i]; if (!r || !l || !o) return; const k = BFCasar.fator(o.p.nome) || 1; Object.assign(r, { ri: j, novo: Math.round(l.preco * k * 100) / 100, st: "alt", sel: true, aviso: "Escolhido por você" + (k != 1 ? ` · ${brl(l.preco)} × ${k}` : "") }); desenha(); },
      salvaja: async () => { if (ro) return; const st = $("#bfast"); try { ocupado("Salvando…"); await salvar(); ocupado(null); toast("Alterações salvas ✓"); if (st) st.textContent = textoStatus(); } catch (x) { ocupado(null); S.sujo = true; toast("Não salvou (" + (x.message || "sem conexão") + "). Tente de novo"); } },
      paplica: () => {
        if (ro || !S.prc) return; const P = todos(); let n = 0, m = 0;
        S.prc.res.forEach(r => { const p = P[r.i] && P[r.i].p; if (!p) return; if (r.sel) { p.preco = r.novo; n++; } if (r.nomeSel && r.sug) { p.nome = r.sug; m++; }
          /* lembra esta ligação produto ↔ linha da planilha para as próximas planilhas */
          if ((r.sel || r.nomeSel) && r.ri >= 0) { const k = nrm(S.prc.linhas[r.ri].nome).replace(/[^a-z0-9]/g, ""); p.ali = [k, ...(p.ali || []).filter(x => x != k)].slice(0, 6); } });
        S.prc = null; S.aba = "prod"; salvarDepois(); desenha(); window.scrollTo(0, 0); prever();
        toast(`${n} preço${n == 1 ? "" : "s"}${m ? ` e ${m} nome${m == 1 ? "" : "s"}` : ""} alterado${n + m == 1 ? "" : "s"}. Confira e toque em Gerar artes`);
      },
      gerar: () => { if (!ro) gerar(); },
      original: () => { if (!ro && confirma("orig", "Toque de novo para voltar às artes originais (as alterações continuam salvas aqui)")) voltarOriginais(); },
    };
    if (A[t.dataset.b]) { ev.preventDefault(); A[t.dataset.b](); }
  }
  let tq = null;
  function digita(ev) {
    const t = ev.target; if (!S || S.cfg.bloq) return;
    if (t.dataset.pt && S.sh) { S.sh.txt = t.value; return; }
    if (t.dataset.sq && S.sh) { S.sh.q = t.value; S.sh.n = 60; clearTimeout(tq); tq = setTimeout(() => { const pos = t.selectionStart; desenhaSheet(); const n = document.querySelector(".bfa-shw [data-sq]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } }, 200); return; }
    if (t.dataset.p) {
      const p = achar(t.dataset.p); if (!p) return; const k = t.dataset.k;
      if (k == "esg") { if (ev.type != "change") return; p.esg = t.checked; marcaItem(p); salvarDepois(); prever(); return; }
      if (ev.type == "change") return;
      p[k] = k == "preco" ? lePreco(t.value) : t.value; if (p._duv) delete p._duv[k];
      const bx = document.querySelector(`.bfa-bx[data-v="${CSS.escape(p.id)}"]`); if (bx && S.ar.ok) bx.classList.toggle("mud", mudou(p));
      salvarDepois(); prever();
    } else if (t.dataset.t != null && ev.type != "change") { const x = (S.ar.txt || [])[+t.dataset.t]; if (x) { x.v = t.value; salvarDepois(); prever(); }
    } else if (t.dataset.r && S.prc && S.prc.res && ev.type == "change") { const r = S.prc.res.find(x => x.i == +t.dataset.r); if (r) { r[t.dataset.k] = t.checked; desenha(); } }
  }
  window.BFArte = { abrir, fechar, desenharArte, estilos };
  window.BFPlanilha = { ler: lerPlanilha, tabela: lerTabela, numBR };
})();
