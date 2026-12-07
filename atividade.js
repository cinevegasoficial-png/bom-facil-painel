/* BOM FÁCIL · aba Atividade (só no painel do adm)
   Quem está usando a área do cliente agora, horas de uso por dia e de onde (cidade/estado aproximados pela conexão, sem guardar IP).
   BFAtv.view({ dados, clientes, dias, carregando, furl }) devolve o HTML da aba. */
(function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fh = m => { m = Math.round(+m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? " " + String(r).padStart(2, "0") + "min" : ""}` : `${r} min`; };
  const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const ddmm = d => d.slice(8, 10) + "/" + d.slice(5, 7);
  const sem = d => SEM[new Date(d + "T12:00:00").getDay()];
  const ha = (agora, t) => { const s = Math.max(0, (agora - t) / 1000); return s < 90 ? "agora" : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 86400 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} dia(s)`; };
  const CORES = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6", "#f97316"];
  const cor = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return CORES[h % CORES.length]; };
  const av = (c, nome, id, furl) => { const f = c && c.foto; return `<span class="atv-av" style="${f ? `background-image:url(${furl(f)})` : `background:${cor(id)}`}">${f ? "" : esc((String(nome || "?").trim()[0] || "?").toUpperCase())}</span>`; };
  /* mapa do Brasil em quadrados (cada estado no lugar aproximado) */
  const UF = { RR: [1, 0], AP: [3, 0], AM: [1, 1], PA: [2, 1], MA: [3, 1], CE: [4, 1], RN: [5, 1], AC: [0, 2], RO: [1, 2], TO: [2, 2], PI: [3, 2], PE: [4, 2], PB: [5, 2], MT: [1, 3], GO: [2, 3], BA: [3, 3], SE: [4, 3], AL: [5, 3], MS: [1, 4], DF: [2, 4], MG: [3, 4], ES: [4, 4], PR: [1, 5], SP: [2, 5], RJ: [3, 5], SC: [1, 6], RS: [1, 7] };
  const CSS = `.cmp-h{display:flex;align-items:flex-start;gap:12px;margin-bottom:12px}.cmp-ht{flex:1;min-width:0}
.cmp-per{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:16px}.cmp-per button{border:1px solid var(--l);background:var(--c2);color:var(--m);font-weight:800;font-size:13px;padding:7px 14px;border-radius:999px;cursor:pointer}.cmp-per button.on{background:var(--y);border-color:var(--y);color:#111}.cmp-per span{margin-left:auto;color:var(--m);font-size:12px}
.cmp-ch{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:6px}.cmp-ch h2{margin:0}
.cmp-t{width:100%;border-collapse:collapse;font-size:13px}.cmp-t th{text-align:right;color:var(--m);font-weight:700;font-size:11.5px;padding:8px 10px;border-bottom:1px solid var(--l);white-space:nowrap;vertical-align:bottom}.cmp-t th small{display:block;font-weight:600;font-size:10.5px;opacity:.8}
.cmp-t td{text-align:right;padding:11px 10px;border-bottom:1px solid var(--l);vertical-align:top;white-space:nowrap;font-weight:700}.cmp-t tr:last-child td{border-bottom:0}.cmp-t tbody tr:hover td{background:rgba(127,127,127,.05)}
.cmp-t th:first-child,.cmp-t td:first-child{text-align:left;white-space:normal;width:28%}.cmp-t td{vertical-align:middle}.cmp-cdh{align-items:center!important}.cmp-t td small{display:flex;gap:6px;align-items:center;justify-content:flex-end;color:var(--m);font-size:11px;font-weight:600;margin-top:3px}.cmp-t td:first-child small{justify-content:flex-start}.cmp-t td .chip{font-size:10px}
.cmp-roas{display:inline-block;min-width:52px;text-align:center;padding:4px 8px;border-radius:8px;font-weight:900;font-size:13px;color:var(--m);background:rgba(127,127,127,.1)}.cmp-roas.pos{color:var(--g);background:rgba(16,185,129,.12)}.cmp-roas.neg{color:var(--r);background:rgba(239,68,68,.12)}
.cmp-cards{display:none;flex-direction:column;gap:10px;margin-top:8px}.cmp-cd{border:1px solid var(--l);border-radius:14px;padding:12px}.cmp-cdh{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}.cmp-cdh>div{flex:1;min-width:0}.cmp-cdh b{display:block;font-size:14px}.cmp-cdh small{display:flex;gap:6px;align-items:center;color:var(--m);font-size:11px;margin-top:4px}.cmp-cdh .chip{font-size:10px}
.cmp-cdg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.cmp-cdg>div{background:rgba(127,127,127,.06);border-radius:10px;padding:8px}.cmp-cdg small{display:block;color:var(--m);font-size:10.5px}.cmp-cdg b{font-size:13px}.cmp-cdg b small{display:block;color:var(--m);font-size:10.5px;font-weight:600}
.cmp-c{container-type:inline-size}@container (max-width:1020px){.cmp-t{display:none}.cmp-cards{display:flex}}@media(max-width:760px){.cmp-per span{width:100%;margin:2px 0 0}}
.cmp-f{display:flex;flex-direction:column;gap:10px;margin-top:14px}.cmp-f label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--m)}.cmp-f .b{align-self:flex-end}.cmp-ol{margin:10px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:13px;line-height:1.45;color:var(--t)}.atv-nt code{font-size:11.5px;background:rgba(127,127,127,.12);padding:1px 5px;border-radius:5px}
.cx-top{display:flex;align-items:flex-start;gap:12px;margin-bottom:14px}.cx-tt{flex:1;min-width:0}.cx-tt h1{margin:0 0 6px}.cx-acc{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--m);font-size:13px;font-weight:600}.cx-ic{width:24px;height:24px;border-radius:8px;display:grid;place-items:center;background:rgba(255,198,0,.14);color:var(--y)}.cx-ic svg{width:14px;height:14px}
.cx-up{display:inline-flex;align-items:center;gap:6px;font-size:12px}.cx-up i{width:7px;height:7px;border-radius:50%;background:var(--g);box-shadow:0 0 0 3px rgba(16,185,129,.18)}
.cx-act{display:flex;gap:8px;align-items:center}.cx-ib{width:34px;height:34px;border-radius:10px;border:1px solid var(--l);background:var(--c2);color:var(--t);display:grid;place-items:center;cursor:pointer}.cx-ib svg{width:16px;height:16px}.cx-ib:hover{border-color:var(--y);color:var(--y)}.cx-ib.gira svg{animation:cxg .8s linear infinite}@keyframes cxg{to{transform:rotate(360deg)}}
.cx-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px}.cx-dt{margin-left:auto;color:var(--m);font-size:12px;font-weight:700}
.cx-seg{display:inline-flex;padding:4px;gap:2px;border-radius:12px;background:var(--c2);border:1px solid var(--l)}.cx-seg button{border:0;background:transparent;color:var(--m);font-weight:800;font-size:13px;padding:7px 14px;border-radius:9px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.cx-seg button:hover{color:var(--t)}.cx-seg button.on{background:var(--y);color:#111;box-shadow:0 2px 8px rgba(255,198,0,.25)}.cx-seg button span{font-size:11px;padding:1px 6px;border-radius:99px;background:rgba(127,127,127,.18)}.cx-seg button.on span{background:rgba(0,0,0,.14)}.cx-seg.sm button{font-size:12.5px;padding:6px 11px}
.cx-hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;margin-bottom:14px}
.cx-roi{position:relative;padding:20px 22px;border-radius:20px;border:1px solid var(--l);background:var(--c);overflow:hidden;--k:var(--m)}.cx-roi:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 100% 0,color-mix(in srgb,var(--k) 18%,transparent),transparent 62%);pointer-events:none}.cx-roi.pos{--k:var(--g)}.cx-roi.mid{--k:var(--y)}.cx-roi.neg{--k:var(--r)}
.cx-roi small,.cx-hs small{display:block;color:var(--m);font-size:12px;font-weight:700;letter-spacing:.02em}.cx-big{font-size:46px;line-height:1.05;font-weight:900;letter-spacing:-.02em;margin:6px 0 4px;color:var(--k)}.cx-roi:not(.pos):not(.mid):not(.neg) .cx-big{color:var(--t)}.cx-big span{font-size:24px;margin-left:2px;opacity:.8}
.cx-st{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;color:var(--k);padding:4px 10px;border-radius:99px;background:color-mix(in srgb,var(--k) 12%,transparent)}.cx-st i{width:7px;height:7px;border-radius:50%;background:currentColor}
.cx-gauge{position:relative;margin:20px 0 26px}.cx-gt{height:8px;border-radius:99px;background:rgba(127,127,127,.16);overflow:hidden}.cx-gt b{display:block;height:100%;border-radius:99px;background:var(--k);transition:width .5s}.cx-gauge>em{position:absolute;top:-3px;width:2px;height:14px;background:var(--t);opacity:.35;border-radius:2px;transform:translateX(-1px)}.cx-gl{position:relative;height:14px;margin-top:6px;font-size:10.5px;color:var(--m);font-weight:700}.cx-gl span{position:absolute;transform:translateX(-50%);white-space:nowrap}.cx-gl span:first-child{transform:none}.cx-gl span:last-child{transform:translateX(-100%)}
.cx-roi p{margin:0;font-size:13px;color:var(--m)}.cx-roi p b{color:var(--t)}
.cx-hs{display:grid;grid-template-rows:repeat(3,1fr);gap:10px}.cx-hs>div{padding:14px 16px;border-radius:16px;border:1px solid var(--l);background:var(--c);display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:12px}.cx-hs b{grid-row:1/3;grid-column:2;font-size:22px;font-weight:900;text-align:right}.cx-hs em{font-style:normal;font-size:11.5px;color:var(--m)}.cx-hs .ok b{color:var(--g)}
.cx-ch{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:12px}.cx-ch h2{margin:0;flex:1}.cx-ch>span{color:var(--m);font-size:12px;font-weight:700}
.cx-fun{margin-bottom:14px}.cx-steps{display:flex;align-items:stretch;gap:6px}.cx-step{flex:1;min-width:0;padding:12px 14px;border-radius:14px;background:rgba(127,127,127,.06);border:1px solid transparent}.cx-step small{display:block;color:var(--m);font-size:11.5px;font-weight:700}.cx-step b{display:block;font-size:20px;font-weight:900;margin:3px 0 2px}.cx-step em{font-style:normal;font-size:11.5px;color:var(--m)}.cx-step.s3{background:rgba(16,185,129,.08);border-color:rgba(16,185,129,.25)}.cx-step.s3 b{color:var(--g)}.cx-arr{display:grid;place-items:center;color:var(--m);opacity:.6}.cx-arr svg{width:16px;height:16px}
.cx-tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.cx-ord{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--m);font-weight:700}.cx-ord select{width:auto;padding:7px 10px;font-size:12.5px}
.cx-sp{display:block;height:4px;border-radius:99px;background:rgba(127,127,127,.14);margin:6px 0 0 auto;width:72px;overflow:hidden}.cx-sp b{display:block;height:100%;background:var(--y);border-radius:99px}.cmp-cdg .cx-sp{margin:6px 0 0;width:100%}
.cmp-cdg .w2{grid-column:span 2}.cmp-roas.mid{color:var(--y);background:rgba(255,198,0,.13)}
@media(max-width:900px){.cx-hero{grid-template-columns:1fr}.cx-hs{grid-template-rows:none;grid-template-columns:repeat(3,minmax(0,1fr))}.cx-hs>div{display:block}.cx-hs b{display:block;text-align:left;font-size:18px;margin:4px 0 2px}}
@media(max-width:640px){.cx-ch>span{width:100%}.cx-ch h2{flex:none}.cx-hs{grid-template-columns:1fr}.cx-hs>div{display:grid}.cx-hs b{text-align:right;margin:0}.cx-steps{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cx-arr{display:none}.cx-big{font-size:40px}.cx-ord{margin-left:0}.cx-tools .cx-seg{width:100%}.cx-tools .cx-seg button{flex:1;justify-content:center}}
.vuf-h{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px}.vuf-h>div:first-child{flex:1;min-width:200px}.vuf-h h2{margin:0 0 2px}
.vuf-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}.vuf-k>div{padding:12px 14px;border-radius:14px;background:rgba(127,127,127,.06)}.vuf-k b{display:block;font-size:22px;font-weight:900}.vuf-k>div:first-child b{color:var(--y)}.vuf-k small{color:var(--m);font-size:11.5px;font-weight:700}
.vuf-b2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}.vuf-m{max-width:440px;width:100%;margin:0 auto}.vuf-svg{width:100%;height:auto;display:block}.vuf-g path{fill:#1b1b21;stroke:#34343e;stroke-width:1.4;stroke-linejoin:round;transition:fill .3s}.vuf-g path:hover{stroke:var(--y);stroke-width:2.4}
.vuf-ls{display:flex;flex-direction:column;gap:4px;max-height:430px;overflow:auto;padding-right:4px}.vuf-r{display:flex;gap:10px;align-items:flex-start;padding:8px 6px;border-radius:10px}.vuf-r:hover{background:rgba(127,127,127,.06)}.vuf-r>div{flex:1;min-width:0}.vuf-n{width:22px;height:22px;flex:none;border-radius:7px;display:grid;place-items:center;font-size:11px;font-weight:900;color:var(--m);background:rgba(127,127,127,.1)}.vuf-r:first-child .vuf-n{background:var(--y);color:#111}
.vuf-l{display:flex;align-items:baseline;gap:8px}.vuf-l b{flex:1;font-size:13.5px}.vuf-l em{font-style:normal;font-weight:900;font-size:14px}.vuf-l em small{color:var(--m);font-weight:700;font-size:11px;margin-left:5px}.vuf-b{display:block;height:5px;border-radius:99px;background:rgba(127,127,127,.12);margin:6px 0 4px;overflow:hidden}.vuf-b b{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#f58a00,#ffc600)}.vuf-r>div>small{color:var(--m);font-size:11.5px}
@media(max-width:900px){.vuf-b2{grid-template-columns:1fr}.vuf-m{max-width:340px}.vuf-ls{max-height:none}}@media(max-width:600px){.vuf-k{grid-template-columns:1fr 1fr}}
.cmp-sw{width:42px;height:24px;border-radius:99px;border:0;background:rgba(127,127,127,.32);position:relative;cursor:pointer;flex:none;transition:background .15s;padding:0}.cmp-sw:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .15s}.cmp-sw.on{background:var(--y)}.cmp-sw.on:after{left:21px}.cmp-sw:disabled{opacity:.35;cursor:default}.cmp-sw.wait{opacity:.6;pointer-events:none}
.cmp-nm{display:flex;gap:10px;align-items:center}.cmp-nm>div{min-width:0}.cmp-nm small{justify-content:flex-start!important}.cmp-t tr.off td{color:var(--m)}.cmp-t tr.off .cmp-roas,.cmp-cd.off .cmp-roas{opacity:.6}.cmp-cd.off b{color:var(--m)}
.cmp-orc{display:inline-flex;align-items:center;gap:5px;border:1px solid transparent;background:rgba(127,127,127,.08);color:var(--t);font:inherit;font-weight:800;font-size:12.5px;padding:5px 8px;border-radius:8px;cursor:pointer;white-space:nowrap}.cmp-orc span{color:var(--m);font-weight:600}.cmp-orc svg{width:13px;height:13px;color:var(--m)}.cmp-orc:hover{border-color:var(--y)}.cmp-orc:hover svg{color:var(--y)}.cmp-cdh .cmp-orc{font-size:12px;padding:3px 7px}
.rg-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}.rg-h>div{flex:1;min-width:200px}.rg-h h2{margin:0}.rg-l{display:flex;flex-direction:column;gap:8px}
.rg-i{display:flex;gap:12px;align-items:center;border:1px solid var(--l);border-radius:12px;padding:10px 12px}.rg-i.off{opacity:.55}.rg-i>div{flex:1;min-width:0}.rg-i>div>b{display:flex;gap:6px;align-items:center;font-size:13.5px}.rg-i>div>b .chip{font-size:10px}.rg-i small{display:block;color:var(--m);font-size:12px;margin-top:3px;line-height:1.4}
.rg-sw{width:38px;height:22px;border-radius:99px;border:0;background:rgba(127,127,127,.3);position:relative;cursor:pointer;flex:none}.rg-sw:after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:.15s}.rg-sw.on{background:var(--y)}.rg-sw.on:after{left:19px}
.rg-ib{border:0;background:transparent;color:var(--m);cursor:pointer;padding:5px 8px;border-radius:8px;font-size:12px;font-weight:800}.rg-ib:hover{color:var(--t);background:rgba(127,127,127,.1)}
.rg-s{margin-top:16px}.rg-s h3{font-size:12px;color:var(--m);text-transform:uppercase;letter-spacing:.04em;margin:0 0 6px}.rg-e{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--l);font-size:12.5px}.rg-e:last-child{border-bottom:0}.rg-e>div{flex:1;min-width:0}.rg-e small{display:block;color:var(--m);font-size:11.5px;margin-top:2px}.rg-e em{font-style:normal;color:var(--m);font-size:11px;white-space:nowrap}.rg-e .er{color:var(--r)}
.rg-f{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rg-f label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--m)}.rg-f .full{grid-column:1/-1}.rg-al{max-height:150px;overflow:auto;border:1px solid var(--l);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:6px}.rg-al label{flex-direction:row;align-items:center;gap:8px;color:var(--t);font-size:12.5px}
.rg-pv{grid-column:1/-1;background:rgba(127,127,127,.07);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.45}@media(max-width:600px){.rg-f{grid-template-columns:1fr}}
.atv-np{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin-top:12px}.atv-np>div{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--l);border-radius:12px}.atv-np .nm{flex:1;min-width:0}.atv-np .nm b{display:block;font-size:13px}.atv-np .nm small{display:block;color:var(--m);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.atv-np .tm{font-size:12px;font-weight:700;color:var(--t);white-space:nowrap}.atv-np .chip{font-size:10px}.atv-np>div.oc{opacity:.6}.atv-np>div.oc .atv-pd{animation:none;background:var(--m)}.atv-pd{width:9px;height:9px;border-radius:50%;background:var(--y);flex:none;animation:atvPd 1.2s ease-in-out infinite}@keyframes atvPd{50%{opacity:.25;transform:scale(.7)}}
.atv-k>.ok b{color:var(--g)}.atv-k>.pe b{color:var(--y)}.atv-vh{display:flex;justify-content:space-between;font-size:13px;margin:14px 0 6px;color:var(--m);font-weight:700}.atv-vh b{color:var(--t)}.atv-vt{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--l);font-size:13px}.atv-vt .nm{flex:1}.atv-vt em{font-style:normal;color:var(--m);min-width:90px;text-align:right}.atv-vt .dot{width:8px;height:8px;border-radius:50%}.atv-vt .dot.ok{background:var(--g)}.atv-vt .dot.pe{background:var(--y)}.atv-fd{display:flex;flex-direction:column;gap:6px;margin-top:10px;max-height:380px;overflow:auto}.atv-ev{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--l);border-radius:12px}.atv-ev .nm{flex:1;min-width:0}.atv-ev .nm b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.atv-ev .nm small{display:block;color:var(--m);font-size:11.5px}.atv-ev .tm{font-size:11.5px;color:var(--m);white-space:nowrap}.atv-ev .tp{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}.atv-ev .chip{font-size:10px}.atv-ev.nv{border-color:var(--y);animation:atvNv 1.4s ease-in-out 3}@keyframes atvNv{50%{background:rgba(255,198,0,.12)}}
.atv-h{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}.atv-h>div:first-child{flex:1;min-width:200px}
.atv-seg{display:inline-flex;padding:4px;border-radius:12px;background:var(--c2);border:1px solid var(--l)}.atv-seg button{border:0;background:none;color:var(--m);font-weight:800;font-size:13px;padding:7px 12px;border-radius:9px;cursor:pointer}.atv-seg button.on{background:var(--c);color:var(--t);box-shadow:0 1px 4px rgba(0,0,0,.18)}
.atv-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}@media(max-width:900px){.atv-k{grid-template-columns:repeat(2,minmax(0,1fr))}}
.atv-k>div{position:relative;padding:16px;border-radius:18px;border:1px solid var(--l);background:var(--c);overflow:hidden;min-width:0}
.atv-k small{display:block;color:var(--m);font-size:12px;font-weight:700;letter-spacing:.02em}.atv-k b{display:block;font-size:26px;font-weight:900;margin:6px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-k em{font-style:normal;color:var(--m);font-size:12px}
.atv-k .on{background:radial-gradient(circle at 100% 0,rgba(16,185,129,.16),transparent 60%),var(--c)}.atv-k .on b{color:#10b981}
.atv-pul{position:absolute;right:16px;top:18px;width:10px;height:10px;border-radius:50%;background:#10b981;box-shadow:0 0 0 0 rgba(16,185,129,.6);animation:atvP 1.8s infinite}@keyframes atvP{70%{box-shadow:0 0 0 10px rgba(16,185,129,0)}100%{box-shadow:0 0 0 0 rgba(16,185,129,0)}}
.atv-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}@media(max-width:900px){.atv-g{grid-template-columns:1fr}}
.atv-c{padding:18px;border-radius:20px;border:1px solid var(--l);background:var(--c);min-width:0}.atv-c h2{margin:0 0 4px;font-size:16px}.atv-c>.sb{margin-bottom:14px}
.atv-av{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:900;font-size:15px;background-size:cover;background-position:center}
.atv-on{display:grid;gap:8px}.atv-on>div{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:var(--c2)}.atv-on .nm{flex:1;min-width:0}.atv-on b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-on small{color:var(--m);font-size:12px}
.atv-on .st{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#10b981;white-space:nowrap}.atv-on .st i{width:8px;height:8px;border-radius:50%;background:#10b981}
.atv-vz{display:grid;place-items:center;text-align:center;padding:26px 10px;color:var(--m);font-size:13px}.atv-vz b{display:block;color:var(--t);font-size:14px;margin-bottom:4px}
.atv-cl{display:grid;gap:12px}.atv-cl>div{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:12px;align-items:center}.atv-cl b{font-size:14px}.atv-cl .bar{height:8px;border-radius:8px;background:var(--c2);margin-top:6px;overflow:hidden}.atv-cl .bar i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,var(--y),var(--o,#f58a00))}
.atv-cl small{display:block;color:var(--m);font-size:12px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-cl .vl{text-align:right}.atv-cl .vl b{display:block}.atv-cl .vl small{margin:0}
.atv-ch{display:flex;align-items:flex-end;gap:6px;height:190px;padding-top:22px}.atv-ch>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px}
.atv-ch .bx{position:relative;width:100%;max-width:46px;border-radius:9px 9px 4px 4px;background:linear-gradient(180deg,var(--y),var(--o,#f58a00));min-height:3px;transition:height .4s cubic-bezier(.2,.8,.2,1)}.atv-ch .bx.z{background:var(--c2)}.atv-ch .bx em{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:4px;font-style:normal;font-size:11px;font-weight:800;white-space:nowrap}
.atv-ch small{font-size:11px;color:var(--m);text-align:center;line-height:1.2}.atv-ch .hj small{color:var(--t);font-weight:800}
.atv-mp{display:grid;grid-template-columns:repeat(6,1fr);grid-auto-rows:1fr;gap:5px;max-width:330px;margin:0 auto}.atv-mp span{aspect-ratio:1;border-radius:9px;display:grid;place-items:center;font-size:11px;font-weight:800;color:var(--m);background:var(--c2);border:1px solid transparent}
.atv-mp span.on{color:#111;border-color:rgba(255,198,0,.6)}
.atv-ci{display:grid;gap:6px;margin-top:14px}.atv-ci>div{display:flex;align-items:center;gap:10px;font-size:13px}.atv-ci>div span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-ci em{font-style:normal;color:var(--m);font-size:12px}
.atv-sk{height:120px;border-radius:18px;background:linear-gradient(90deg,var(--c) 25%,var(--c2) 50%,var(--c) 75%);background-size:200% 100%;animation:atvS 1.2s infinite}@keyframes atvS{to{background-position:-200% 0}}
.atv-nt{color:var(--m);font-size:12px;margin-top:14px}
.atv-full{grid-column:1/-1}
/* mapa: sempre escuro, nas cores da marca */
.atv-map{position:relative;margin-bottom:14px;padding:18px;border-radius:22px;color:#f4f4f5;border:1px solid #23232b;background:radial-gradient(circle at 72% 18%,rgba(255,198,0,.13),transparent 46%),radial-gradient(circle at 10% 100%,rgba(245,138,0,.10),transparent 40%),linear-gradient(180deg,#121216,#0b0b0e);overflow:hidden}
.atv-map::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.06) 1px,transparent 1px);background-size:22px 22px;mask-image:linear-gradient(180deg,#000,transparent 85%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 85%);pointer-events:none}
.atv-mh{position:relative;display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:6px}.atv-mh>div:first-child{flex:1;min-width:200px}.atv-mh h2{margin:0 0 6px;font-size:17px;color:#fff}
.atv-mh .lg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#a1a1aa}.atv-mh .lg span{display:flex;align-items:center;gap:6px}.atv-mh .lg i{width:9px;height:9px;border-radius:50%}.atv-mh .lg .a{background:#ffc600;box-shadow:0 0 8px #ffc600}.atv-mh .lg .o{background:#f58a00}
.atv-mh .atv-ms{display:flex;border:1px solid #2a2a33;border-radius:16px;background:rgba(255,255,255,.03);overflow:hidden}.atv-mh .atv-ms>div{padding:9px 16px;text-align:center;border-left:1px solid #2a2a33}.atv-mh .atv-ms>div:first-child{border-left:0}
.atv-mh .atv-ms b{display:block;font-size:22px;font-weight:900;line-height:1.1}.atv-mh .atv-ms b.y{color:#ffc600;text-shadow:0 0 14px rgba(255,198,0,.45)}.atv-mh .atv-ms small{font-size:11px;color:#a1a1aa;font-weight:700}
.atv-mb{position:relative;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,1fr);gap:18px;align-items:center}@media(max-width:820px){.atv-mb{grid-template-columns:1fr}}
.atv-mw{position:relative;width:min(100%,520px,calc(62vh * 1.03));margin:0 auto}
.atv-svg{display:block;width:100%;height:auto;filter:drop-shadow(0 18px 40px rgba(0,0,0,.55))}
.atv-svg .uf path{fill:#1b1b21;stroke:#34343e;stroke-width:1.4;stroke-linejoin:round;transition:fill .3s}.atv-svg .uf path:hover{fill:#24242c}
.atv-svg .uf path.on{fill:rgba(255,198,0,.13);stroke:rgba(255,198,0,.55)}
.atv-svg .pt-o{fill:#f58a00;stroke:#0b0b0e;stroke-width:2.5}
.atv-svg .pt-a{fill:#ffc600;stroke:#fff6cc;stroke-width:2.5}
.atv-svg .pt-r{fill:none;stroke:#ffc600;stroke-width:3;transform-box:fill-box;transform-origin:center;animation:atvR 2s ease-out infinite}@keyframes atvR{0%{transform:scale(1);opacity:.9}100%{transform:scale(3.4);opacity:0}}
.atv-lb{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;padding:3px 9px;border-radius:999px;background:rgba(15,15,18,.85);border:1px solid rgba(255,198,0,.5);color:#ffc600;font-size:11px;font-weight:800;pointer-events:none;backdrop-filter:blur(4px)}
.atv-ml h3{margin:0 0 10px;font-size:13px;color:#a1a1aa;text-transform:uppercase;letter-spacing:.08em}
.atv-ml>div{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:12px;font-size:13px}.atv-ml>div:not(.vz):hover{background:rgba(255,255,255,.04)}
.atv-ml>div i{flex:none;width:8px;height:8px;border-radius:50%;background:#f58a00}.atv-ml>div.on i{background:#ffc600;box-shadow:0 0 8px #ffc600}
.atv-ml span{flex:1;min-width:0}.atv-ml b{display:block;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-ml small{display:block;color:#a1a1aa;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.atv-ml em{font-style:normal;color:#a1a1aa;font-weight:800}
.atv-ml .vz{color:#a1a1aa;font-size:13px;line-height:1.5;padding:0}`;
  let css = false;
  function estilo() { if (css) return; css = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); }

  function view(o) {
    estilo();
    const furl = o.furl || (x => x), C = o.clientes || [], cliDe = id => C.find(c => c.id == id), n = o.dias || 7;
    const head = `<div class="atv-h"><div><h1>Atividade</h1><div class="sb">Uso da área do cliente pelos seus clientes · atualiza sozinho a cada 30 s</div></div><div class="atv-seg">${[7, 30].map(d => `<button class="${n == d ? "on" : ""}" data-a="atvdias" data-d="${d}">${d} dias</button>`).join("")}</div></div>`;
    if (!o.dados) return head + `<div class="atv-k">${"<div class='atv-sk'></div>".repeat(4)}</div><div class="atv-g"><div class="atv-sk" style="height:260px"></div><div class="atv-sk" style="height:260px"></div></div>`;
    const D = o.dados, agora = D.agora || Date.now(), dias = D.dias || [], hoje = (dias[0] || { itens: [] }).itens;
    const online = hoje.filter(x => agora - (x.ult || 0) < 6.5 * 6e4).sort((a, b) => b.ult - a.ult);
    const minHoje = hoje.reduce((a, x) => a + (+x.min || 0), 0), totDia = dias.map(d => d.itens.reduce((a, x) => a + (+x.min || 0), 0));
    const media = totDia.reduce((a, v) => a + v, 0) / Math.max(1, dias.length);
    /* por cliente no período */
    const por = {}; dias.forEach(d => d.itens.forEach(x => { const p = por[x.id] = por[x.id] || { id: x.id, nome: x.nome, min: 0, dias: 0, ult: 0, cid: "", uf: "", disp: "", hoje: 0 }; p.min += +x.min || 0; p.dias++; if ((x.ult || 0) > p.ult) { p.ult = x.ult; p.cid = x.cid || p.cid; if (x.la != null && x.lo != null) { p.la = x.la; p.lo = x.lo; } p.uf = x.uf || p.uf; p.disp = x.disp || p.disp; } }));
    hoje.forEach(x => { if (por[x.id]) por[x.id].hoje = +x.min || 0; });
    const L = Object.values(por).sort((a, b) => b.min - a.min), top = L[0], max = Math.max(1, ...L.map(x => x.min));
    const kpis = `<div class="atv-k">
      <div class="on"><span class="atv-pul"></span><small>Online agora</small><b>${online.length}</b><em>de ${C.length} cliente${C.length == 1 ? "" : "s"}</em></div>
      <div><small>Uso hoje</small><b>${fh(minHoje)}</b><em>${hoje.length} cliente${hoje.length == 1 ? "" : "s"} entraram</em></div>
      <div><small>Média por dia</small><b>${fh(media)}</b><em>últimos ${dias.length} dias</em></div>
      <div><small>Mais ativo</small><b>${top ? esc(top.nome || (cliDe(top.id) || {}).nome || "—") : "—"}</b><em>${top ? fh(top.min) + ` em ${dias.length} dias` : "ninguém ainda"}</em></div></div>`;
    const onl = `<div class="atv-c"><h2>Online agora</h2><div class="sb">Com a área do cliente aberta nos últimos minutos</div>${online.length ? `<div class="atv-on">${online.map(x => { const c = cliDe(x.id); return `<div>${av(c, x.nome, x.id, furl)}<span class="nm"><b>${esc((c && c.nome) || x.nome)}</b><small>${esc([x.cid, x.uf].filter(Boolean).join(" · ") || "Local não informado")}${x.disp ? " · " + esc(x.disp) : ""} · ${fh(x.min)} hoje</small></span><span class="st"><i></i>${ha(agora, x.ult)}</span></div>`; }).join("")}</div>` : `<div class="atv-vz"><div><b>Ninguém online agora</b>Quando um cliente abrir a área dele, aparece aqui na hora.</div></div>`}</div>`;
    const cls = `<div class="atv-c"><h2>Por cliente</h2><div class="sb">Tempo de uso nos últimos ${dias.length} dias</div>${L.length ? `<div class="atv-cl">${L.map(x => { const c = cliDe(x.id); return `<div>${av(c, x.nome, x.id, furl)}<div style="min-width:0"><b>${esc((c && c.nome) || x.nome)}</b><div class="bar"><i style="width:${Math.max(3, x.min / max * 100)}%"></i></div><small>${x.dias} dia${x.dias == 1 ? "" : "s"} com acesso · último ${ha(agora, x.ult)}${x.cid || x.uf ? " · " + esc([x.cid, x.uf].filter(Boolean).join(", ")) : ""}</small></div><div class="vl"><b>${fh(x.min)}</b><small>${x.hoje ? fh(x.hoje) + " hoje" : "—"}</small></div></div>`; }).join("")}</div>` : `<div class="atv-vz"><div><b>Sem uso registrado ainda</b>O tempo começa a contar quando os clientes entrarem na área deles.</div></div>`}</div>`;
    const mx = Math.max(1, ...totDia), ordem = dias.slice().reverse(), poucos = ordem.length <= 7;
    const chart = `<div class="atv-c"><h2>Horas por dia</h2><div class="sb">Soma do tempo de todos os clientes</div><div class="atv-ch">${ordem.map((d, i) => { const v = totDia[dias.length - 1 - i]; return `<div class="${i == ordem.length - 1 ? "hj" : ""}" title="${ddmm(d.dia)} · ${fh(v)} · ${d.itens.length} cliente(s)"><span class="bx${v ? "" : " z"}" style="height:${Math.max(2, v / mx * 100)}%">${v && (poucos || v == mx) ? `<em>${fh(v)}</em>` : ""}</span><small>${poucos ? sem(d.dia) + "<br>" : ""}${poucos || i % 5 == 0 || i == ordem.length - 1 ? ddmm(d.dia) : "&nbsp;"}</small></div>`; }).join("")}</div></div>`;
    const mapa = mapaHtml(L, online, agora, cliDe, dias.length);
    return head + kpis + mapa + `<div class="atv-g">${onl}${cls}<div class="atv-full">${chart}</div></div><div class="atv-nt">Conta o tempo com a área do cliente aberta na tela. A localização vem da conexão (pode mostrar a cidade do provedor de internet). Nenhum IP é guardado; os dados ficam 90 dias.</div>`;
  }
  /* mapa escuro do Brasil: estados com acesso acendem; cada cliente é um ponto na cidade dele (amarelo pulsando = online agora) */
  function mapaHtml(L, online, agora, cliDe, nd) {
    const B = window.BFBrasil;
    const on = new Set(online.map(x => x.id)), pts = [], ufs = {}, cid = {};
    L.forEach(x => {
      const nome = (cliDe(x.id) || {}).nome || x.nome; if (x.uf) ufs[x.uf] = (ufs[x.uf] || 0) + 1;
      const k = [x.cid, x.uf].filter(Boolean).join(" · "); if (k) (cid[k] = cid[k] || { n: [], on: 0 }).n.push(nome), on.has(x.id) && cid[k].on++;
      if (!B) return; let p = x.la != null && x.lo != null ? B.xy(x.la, x.lo) : x.uf && B.c[x.uf] ? B.c[x.uf].slice() : null; if (!p) return;
      /* clientes na mesma cidade: espalha um pouco para não ficarem um em cima do outro */
      const junto = pts.filter(q => Math.hypot(q.x - p[0], q.y - p[1]) < 14).length; if (junto) { const a = junto * 2.4; p = [p[0] + Math.cos(a) * 16 * Math.sqrt(junto), p[1] + Math.sin(a) * 16 * Math.sqrt(junto)]; }
      pts.push({ x: p[0], y: p[1], on: on.has(x.id), nome, k, ult: x.ult, min: x.min });
    });
    const cids = Object.entries(cid).sort((a, b) => b[1].on - a[1].on || b[1].n.length - a[1].n.length), nU = Object.keys(ufs).length;
    const svg = B ? `<svg class="atv-svg" viewBox="-60 -80 ${B.w + 120} ${B.h + 110}" role="img" aria-label="Mapa do Brasil com os clientes">
      <defs><radialGradient id="atvGa"><stop offset="0" stop-color="#ffc600" stop-opacity=".75"/><stop offset=".45" stop-color="#ffc600" stop-opacity=".18"/><stop offset="1" stop-color="#ffc600" stop-opacity="0"/></radialGradient>
      <radialGradient id="atvGo"><stop offset="0" stop-color="#f58a00" stop-opacity=".55"/><stop offset="1" stop-color="#f58a00" stop-opacity="0"/></radialGradient>
      <linearGradient id="atvPin" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffc600"/><stop offset="1" stop-color="#ffc600" stop-opacity="0"/></linearGradient></defs>
      <g class="uf">${Object.entries(B.uf).map(([k, d]) => `<path d="${d}" class="${ufs[k] ? "on" : ""}"><title>${k}${ufs[k] ? ` · ${ufs[k]} cliente(s)` : ""}</title></path>`).join("")}</g>
      <g>${pts.filter(p => !p.on).map(p => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="26" fill="url(#atvGo)"/><circle r="7" class="pt-o"/><title>${esc(p.nome)} · ${esc(p.k)} · último acesso ${ha(agora, p.ult)}</title></g>`).join("")}
      ${pts.filter(p => p.on).map(p => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="46" fill="url(#atvGa)"/><line y2="-58" stroke="url(#atvPin)" stroke-width="5" stroke-linecap="round"/><circle r="10" class="pt-r"/><circle r="10" class="pt-a"/><title>${esc(p.nome)} · ${esc(p.k)} · online agora</title></g>`).join("")}</g></svg>
      ${(() => { /* etiquetas dos online: se uma encostar na outra, sobe um pouco */ const feitas = [];
        return pts.filter(p => p.on).slice(0, 8).sort((a, b) => b.y - a.y).map(p => { const l = (p.x + 60) / (B.w + 120) * 100; let t = (p.y - 62 + 80) / (B.h + 110) * 100;
          const larg = Math.min(40, 3 + String(p.nome).length * 2.1); while (feitas.some(f => Math.abs(f.l - l) < (f.w + larg) / 2 && Math.abs(f.t - t) < 5.2)) t -= 5.4;
          feitas.push({ l, t, w: larg }); return `<span class="atv-lb" style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%">${esc(p.nome)}</span>`; }).join(""); })()}` : `<div class="atv-vz">Carregando o mapa…</div>`;
    return `<div class="atv-map"><div class="atv-mh"><div><h2>Onde estão</h2><div class="lg"><span><i class="a"></i>Online agora</span><span><i class="o"></i>Acessou nos últimos ${nd} dias</span></div></div>
      <div class="atv-ms"><div><b class="y">${online.length}</b><small>online agora</small></div><div><b>${Object.keys(cid).length}</b><small>cidades</small></div><div><b>${nU}</b><small>estados</small></div></div></div>
      <div class="atv-mb"><div class="atv-mw">${svg}</div><div class="atv-ml"><h3>Cidades</h3>${cids.length ? cids.slice(0, 10).map(([k, v]) => `<div class="${v.on ? "on" : ""}"><i></i><span><b>${esc(k)}</b><small>${esc(v.n.join(", "))}</small></span><em>${v.n.length}</em></div>`).join("") : `<div class="vz">Os pontos acendem quando os clientes entrarem na área deles.</div>`}</div></div></div>`;
  }
  /* ===== vendas ao vivo: quem está na landing page (pisca) e no checkout agora ===== */
  function vendas(o) {
    estilo();
    const D = o.dados, head = `<div class="atv-h"><div><h1>Atividade</h1><div class="sb">Vendas ao vivo · landing page e checkout · atualiza sozinho a cada 5 s</div></div><button class="b g sm" data-a="rast">Rastreamento</button></div>`;
    if (!D) return head + `<div class="atv-k">${"<div class='atv-sk'></div>".repeat(4)}</div><div class="atv-sk" style="height:320px"></div>`;
    if (D.erro) return head + `<div class="atv-vz" style="min-height:200px"><div><b>Não consegui carregar</b>${esc(D.erro)}</div></div>`;
    const it = D.itens || [], pg = it.filter(x => x.k == "p"), ck = it.filter(x => x.k == "c"), pico = D.pico || {};
    const ufs = {}; it.forEach(x => { if (x.uf && (!x.pais || x.pais == "BR")) ufs[x.uf] = (ufs[x.uf] || 0) + 1; });
    const conv = D.p ? Math.round(D.c / D.p * 100) : 0;
    const aviso = D.ok ? "" : `<div class="banner pe" style="margin-bottom:14px"><div><b>Conecte a landing page e o checkout</b>Copie os códigos em Perfil → Rastreamento e cole nas suas páginas. Os números aparecem aqui na hora.</div><button class="b sm" data-a="rast">Ver códigos</button></div>`;
    const V = D.vendas, vok = V && V.ok;
    const kpis = `<div class="atv-k">
      <div class="on"><span class="atv-pul"></span><small>Users na página</small><b>${D.p || 0}</b><em>pico hoje: ${pico.p || 0}</em></div>
      <div><small>Users no checkout</small><b>${D.c || 0}</b><em>${D.p ? conv + "% da página · " : ""}pico hoje: ${pico.c || 0}</em></div>
      ${vok ? `<div class="ok"><small>Vendas aprovadas hoje</small><b>${V.ap.n}</b><em>${brl(V.ap.v)}</em></div><div class="pe"><small>Pendentes hoje</small><b>${V.pe.n}</b><em>${brl(V.pe.v)} · aguardando pagamento</em></div>`
        : `<div><small>Página → checkout</small><b>${D.p ? conv + "%" : "—"}</b><em>dos que estão online agora</em></div><div><small>Estados</small><b>${Object.keys(ufs).length}</b><em>com gente online agora</em></div>`}</div>`;
    return head + aviso + kpis + vendasHtml(V, D.ev || [], D.agora || Date.now()) + mapaVivo(pg, ck, ufs, D.agora || Date.now()) + visitasUF(D.dias, o.uf || "hoje", D.agora || Date.now()) + naPagina(pg, D.agora || Date.now()) + `<div class="atv-nt">Conta quem está com a página aberta. Quem fica mais de 10 minutos em outra aba sem voltar sai da conta e reaparece quando volta. A localização vem da conexão e pode mostrar a cidade do provedor de internet. Nenhum IP é guardado.</div>`;
  }
  const brl = window.BFbrl = v => "R$ " + (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const PG = { pix: "Pix", pix_auto: "Pix automático", boleto: "Boleto", credit_card: "Cartão", debit_card: "Débito", threeDs: "Cartão", picpay: "PicPay", smart_installment: "Parcelado", googlepay: "Google Pay", applepay: "Apple Pay" };
  const pgN = k => PG[k] || (k ? k.replace(/_/g, " ") : "Outro");
  const EV = { purchase_approved: ["Venda aprovada", "ok"], pix_gerado: ["Pix gerado", "pe"], boleto_gerado: ["Boleto gerado", "pe"], picpay_gerado: ["PicPay gerado", "pe"], checkout_abandonment: ["Saiu do checkout", "nv"], purchase_refused: ["Pagamento recusado", "al"], pix_expirado: ["Pix expirou", "nv"], refund: ["Reembolso", "al"], chargeback: ["Chargeback", "al"] };
  /* vendas da Cakto: aprovadas e pendentes por tipo de pagamento + avisos chegando na hora */
  function vendasHtml(V, ev, agora) {
    if (!V) return "";
    if (!V.ok) return `<div class="banner al" style="margin-bottom:14px"><div><b>Cakto</b>${esc(V.erro || "Não consegui buscar as vendas")}</div><button class="b sm" data-a="rast">Ver conexão</button></div>`;
    const tipos = (r, cls) => { const L = Object.entries(r.por || {}).sort((a, b) => b[1].v - a[1].v); return L.length ? L.map(([k, x]) => `<div class="atv-vt"><span class="dot ${cls}"></span><span class="nm">${esc(pgN(k))}</span><b>${x.n}</b><em>${brl(x.v)}</em></div>`).join("") : `<div class="sb">Nada ainda hoje.</div>`; };
    const feed = ev.length ? ev.slice(0, 15).map(e => { const k = EV[e.ev] || [e.ev, "nv"], novo = agora - e.t < 9e4; return `<div class="atv-ev${novo ? " nv" : ""}"><span class="nm"><span class="tp"><span class="chip ${k[1]}">${esc(k[0])}</span><span class="tm">${ha(agora, e.t)}</span></span><b>${esc(e.prod || "Produto")}${e.v ? " · " + brl(e.v) : ""}</b><small>${esc([e.nome, e.pg ? pgN(e.pg) : "", [e.cid, e.uf].filter(Boolean).join(" · ")].filter(Boolean).join(" · "))}</small></span></div>`; }).join("")
      : `<div class="atv-vz" style="min-height:120px"><div><b>Esperando os avisos da Cakto</b>Cada Pix gerado, venda aprovada ou recusa aparece aqui na hora.</div></div>`;
    return `<div class="atv-g" style="margin-bottom:16px"><div class="atv-c"><h2>Vendas de hoje</h2><div class="sb">Pela Cakto · por tipo de pagamento</div>
      <h3 class="atv-vh">Aprovadas <b>${V.ap.n} · ${brl(V.ap.v)}</b></h3>${tipos(V.ap, "ok")}
      <h3 class="atv-vh">Pendentes <b>${V.pe.n} · ${brl(V.pe.v)}</b></h3>${tipos(V.pe, "pe")}</div>
      <div class="atv-c"><h2>Ao vivo</h2><div class="sb">Avisos da Cakto no momento em que acontecem</div><div class="atv-fd">${feed}</div></div></div>`;
  }
  /* uma linha por visitante na landing page: cidade, tempo na página e se foi para o checkout */
  function naPagina(pg, agora) {
    const L = pg.slice().sort((a, b) => (a.ini || a.t) - (b.ini || b.t)), tp = x => { const s = Math.max(0, Math.round((agora - (x.ini || x.t)) / 1000)); return s < 60 ? s + " s" : s < 3600 ? Math.floor(s / 60) + " min" + (s % 60 && s < 600 ? " " + (s % 60) + " s" : "") : Math.floor(s / 3600) + " h " + Math.floor(s % 3600 / 60) + " min"; };
    const nOc = L.filter(x => x.oc).length, nCk = L.filter(x => x.ck == "agora").length, nFoi = L.filter(x => x.ck == "foi").length;
    return `<div class="atv-c" style="margin-top:16px"><div class="row" style="display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><h2>Na página agora</h2><div class="sb">${L.length} pessoa${L.length == 1 ? "" : "s"} na landing page${nOc ? ` · ${nOc} em outra aba` : ""}${nCk ? ` · ${nCk} também no checkout` : ""}${nFoi ? ` · ${nFoi} ${nFoi == 1 ? "já passou" : "já passaram"} pelo checkout` : ""}</div></div></div>
      ${L.length ? `<div class="atv-np">${L.slice(0, 100).map((x, i) => `<div class="${x.oc ? "oc" : ""}"><span class="atv-pd"></span><span class="nm"><b>Visitante ${i + 1}</b><small>${esc([x.cid, x.uf].filter(Boolean).join(" · ") || (x.pais && x.pais != "BR" ? "Fora do Brasil (" + x.pais + ")" : "Local não informado"))}</small></span>${x.oc ? `<span class="chip nv">Em outra aba</span>` : ""}${x.ck == "agora" ? `<span class="chip pe">No checkout agora</span>` : x.ck == "foi" ? `<span class="chip nv">Passou pelo checkout</span>` : ""}<span class="tm">${tp(x)}</span></div>`).join("")}</div>${L.length > 100 ? `<div class="sb" style="margin-top:8px">Mostrando 100 de ${L.length}.</div>` : ""}`
        : `<div class="atv-vz" style="min-height:110px"><div><b>Ninguém na página agora</b>Quando alguém abrir a landing page, aparece aqui na hora.</div></div>`}</div>`;
  }
  /* visitas do dia por estado: mapa de calor + ranking (pessoas diferentes, não recontam quem volta) */
  const UFN = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins", EX: "Fora do Brasil", "?": "Não informado" };
  const diaBRc = (t, m) => new Date(t - (m || 0) * 864e5).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  function visitasUF(dias, per, agora) {
    const B = window.BFBrasil, ks = per == "ontem" ? [diaBRc(agora, 1)] : per == "d7" ? [0, 1, 2, 3, 4, 5, 6].map(i => diaBRc(agora, i)) : [diaBRc(agora)];
    const p = {}, c = {}, cid = {}; ks.forEach(k => { const d = (dias || {})[k]; if (!d) return; for (const u in d.p) p[u] = (p[u] || 0) + d.p[u]; for (const u in d.c) c[u] = (c[u] || 0) + d.c[u]; for (const x in d.cid || {}) cid[x] = (cid[x] || 0) + d.cid[x]; });
    const tot = Object.values(p).reduce((a, n) => a + n, 0), totC = Object.values(c).reduce((a, n) => a + n, 0);
    const L = Object.keys(p).sort((a, b) => p[b] - p[a]), max = Math.max(1, ...L.filter(u => u.length == 2 && u != "EX").map(u => p[u]));
    const topC = u => { const x = Object.entries(cid).filter(([k]) => k.startsWith(u + "|")).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => esc(k.split("|")[1]) + " " + n); return x.join(" · "); };
    const pills = [["hoje", "Hoje"], ["ontem", "Ontem"], ["d7", "7 dias"]].map(([k, t]) => `<button class="${per == k ? "on" : ""}" data-a="atvuf" data-p="${k}">${t}</button>`).join("");
    const mapa = B ? `<svg class="vuf-svg" viewBox="-20 -20 ${B.w + 40} ${B.h + 40}" role="img" aria-label="Mapa de visitas por estado"><g class="vuf-g">${Object.entries(B.uf).map(([k, d]) => { const n = p[k] || 0; return `<path d="${d}" ${n ? `style="fill:rgba(255,198,0,${(0.16 + 0.74 * n / max).toFixed(2)});stroke:rgba(255,198,0,.7)"` : ""}><title>${UFN[k] || k}: ${n} visita${n == 1 ? "" : "s"}</title></path>`; }).join("")}</g></svg>` : "";
    const lista = L.length ? L.slice(0, 27).map((u, i) => `<div class="vuf-r"><span class="vuf-n">${i + 1}</span><div><div class="vuf-l"><b>${UFN[u] || u}</b><em>${p[u]}<small>${tot ? Math.round(p[u] / tot * 100) : 0}%</small></em></div><i class="vuf-b"><b style="width:${Math.round(p[u] / L.reduce((m, x) => Math.max(m, p[x]), 1) * 100)}%"></b></i><small>${[c[u] ? c[u] + " no checkout" : "", topC(u)].filter(Boolean).join(" · ")}</small></div></div>`).join("")
      : `<div class="atv-vz" style="min-height:160px"><div><b>Nenhuma visita ${per == "ontem" ? "ontem" : per == "d7" ? "nos últimos 7 dias" : "hoje"} ainda</b>Cada pessoa que abrir a landing page entra aqui, com o estado de onde acessou.</div></div>`;
    return `<div class="atv-c vuf" style="margin-top:16px"><div class="vuf-h"><div><h2>Visitas por estado</h2><div class="sb">Pessoas diferentes que abriram a landing page${per == "d7" ? " (somando os 7 dias)" : ""}</div></div><div class="cx-seg sm">${pills}</div></div>
      <div class="vuf-k"><div><b>${tot}</b><small>visita${tot == 1 ? "" : "s"}</small></div><div><b>${L.filter(u => u.length == 2 && u != "EX").length}</b><small>estado${L.length == 1 ? "" : "s"}</small></div><div><b>${totC}</b><small>no checkout${tot ? " · " + Math.round(totC / tot * 100) + "%" : ""}</small></div>${L[0] ? `<div><b>${L[0] == "EX" || L[0] == "?" ? "—" : L[0]}</b><small>mais visitas</small></div>` : ""}</div>
      <div class="vuf-b2">${mapa ? `<div class="vuf-m">${mapa}</div>` : ""}<div class="vuf-ls">${lista}</div></div></div>`;
  }
  function mapaVivo(pg, ck, ufs, agora) {
    const B = window.BFBrasil, cid = {};
    const add = (x, k) => { const nome = [x.cid, x.uf].filter(Boolean).join(" · ") || (x.pais && x.pais != "BR" ? "Fora do Brasil (" + x.pais + ")" : "Local não informado"); const c = cid[nome] = cid[nome] || { nome, p: 0, c: 0, la: x.la, lo: x.lo, uf: x.uf, br: !x.pais || x.pais == "BR" }; c[k]++; };
    pg.forEach(x => add(x, "p")); ck.forEach(x => add(x, "c"));
    const L = Object.values(cid).sort((a, b) => b.p + b.c - a.p - a.c), pts = [];
    if (B) L.forEach(c => { if (!c.br) return; let p = c.la != null && c.lo != null ? B.xy(c.la, c.lo) : c.uf && B.c[c.uf] ? B.c[c.uf].slice() : null; if (p) pts.push({ x: p[0], y: p[1], ...c }); });
    const r = n => Math.min(22, 8 + Math.sqrt(n) * 3);
    const svg = B ? `<svg class="atv-svg" viewBox="-60 -80 ${B.w + 120} ${B.h + 110}" role="img" aria-label="Mapa do Brasil com quem está online">
      <defs><radialGradient id="atvGa"><stop offset="0" stop-color="#ffc600" stop-opacity=".75"/><stop offset=".45" stop-color="#ffc600" stop-opacity=".18"/><stop offset="1" stop-color="#ffc600" stop-opacity="0"/></radialGradient>
      <radialGradient id="atvGo"><stop offset="0" stop-color="#f58a00" stop-opacity=".55"/><stop offset="1" stop-color="#f58a00" stop-opacity="0"/></radialGradient></defs>
      <g class="uf">${Object.entries(B.uf).map(([k, d]) => `<path d="${d}" class="${ufs[k] ? "on" : ""}"><title>${k}${ufs[k] ? ` · ${ufs[k]} online` : ""}</title></path>`).join("")}</g>
      <g>${pts.filter(p => p.c).map(p => `<g transform="translate(${(p.x + (p.p ? 18 : 0)).toFixed(1)} ${(p.y + (p.p ? 12 : 0)).toFixed(1)})"><circle r="30" fill="url(#atvGo)"/><circle r="${r(p.c)}" class="pt-o"/><title>${esc(p.nome)} · ${p.c} no checkout</title></g>`).join("")}
      ${pts.filter(p => p.p).map(p => `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="48" fill="url(#atvGa)"/><circle r="${r(p.p)}" class="pt-r"/><circle r="${r(p.p)}" class="pt-a"/><title>${esc(p.nome)} · ${p.p} na página</title></g>`).join("")}</g></svg>` : `<div class="atv-vz">Carregando o mapa…</div>`;
    return `<div class="atv-map"><div class="atv-mh"><div><h2>Onde estão agora</h2><div class="lg"><span><i class="a"></i>Na página</span><span><i class="o"></i>No checkout</span></div></div>
      <div class="atv-ms"><div><b class="y">${pg.length}</b><small>na página</small></div><div><b>${ck.length}</b><small>no checkout</small></div><div><b>${L.length}</b><small>cidades</small></div></div></div>
      <div class="atv-mb"><div class="atv-mw">${svg}</div><div class="atv-ml"><h3>Cidades</h3>${L.length ? L.slice(0, 12).map(c => `<div class="${c.p ? "on" : ""}"><i></i><span><b>${esc(c.nome)}</b><small>${[c.p ? c.p + " na página" : "", c.c ? c.c + " no checkout" : ""].filter(Boolean).join(" · ")}</small></span><em>${c.p + c.c}</em></div>`).join("") : `<div class="vz">Ninguém online agora. Quando alguém abrir a landing page ou o checkout, aparece aqui na hora.</div>`}</div></div></div>`;
  }
  /* ===== Campanhas do Facebook Ads + retorno real com as vendas da Cakto ===== */
  const n0 = v => (+v || 0).toLocaleString("pt-BR"), pc = v => (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
  const STC = { ACTIVE: ["Ativa", "ok"], PAUSED: ["Pausada", "nv"], CAMPAIGN_PAUSED: ["Pausada", "nv"], ARCHIVED: ["Arquivada", "nv"], DELETED: ["Excluída", "nv"], IN_PROCESS: ["Em análise", "pe"], WITH_ISSUES: ["Com problema", "al"], PENDING_REVIEW: ["Em análise", "pe"], DISAPPROVED: ["Reprovada", "al"] };
  function campanhas(o) {
    estilo();
    const D = o.dados, per = o.per || "hoje", PER = [["hoje", "Hoje"], ["ontem", "Ontem"], ["d7", "7 dias"], ["d30", "30 dias"]];
    const lig = D && !D.conectar, x2 = v => (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    const hora = D && D.em ? new Date(D.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
    const head = `<div class="cx-top"><div class="cx-tt"><h1>Campanhas</h1><div class="cx-acc">${typeof ICON != "undefined" && ICON.mega ? `<span class="cx-ic">${ICON.mega}</span>` : ""}<span>${D && D.conta ? esc(D.conta) : "Facebook Ads"}</span>${hora ? `<span class="cx-up"><i></i>atualizado às ${hora}</span>` : ""}</div></div>
      ${lig ? `<div class="cx-act"><button class="cx-ib" data-a="cmpatt" title="Atualizar agora" aria-label="Atualizar agora"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button><button class="b g sm" data-a="fbcon">Conexão</button></div>` : ""}</div>
      ${lig ? `<div class="cx-bar"><div class="cx-seg">${PER.map(([k, t]) => `<button class="${per == k ? "on" : ""}" data-a="cmpper" data-p="${k}">${t}</button>`).join("")}</div>${D && D.de ? `<span class="cx-dt">${D.de == D.ate ? ddmm(D.de) : ddmm(D.de) + " a " + ddmm(D.ate)}</span>` : ""}</div>` : ""}`;
    if (!D) return head + `<div class="atv-sk" style="height:190px;margin-bottom:14px"></div><div class="atv-sk" style="height:110px;margin-bottom:14px"></div><div class="atv-sk" style="height:300px"></div>`;
    if (D.conectar) return head + conectarFb();
    if (!D.ok) return head + `<div class="banner al"><div><b>Não consegui ler as campanhas</b>${esc(D.erro || "")}</div><button class="b sm" data-a="fbcon">Conexão</button></div>`;
    const T = D.tot || {}, K = D.ck, roi = K && T.gasto ? K.v / T.gasto : 0, cpv = K && K.n ? T.gasto / K.n : 0, cpm = T.imp ? T.gasto / T.imp * 1000 : 0;
    const nv = r => r >= 2 ? "pos" : r >= 1 ? "mid" : r ? "neg" : "";
    const nvTxt = r => r >= 2 ? "Pronto para escalar" : r >= 1 ? "Pagando o investimento" : r ? "Abaixo do investido" : "Sem vendas ainda";
    const pos = r => Math.min(100, (r || 0) / 3 * 100);
    /* destaque: ROI com régua (empate 1x, meta 2x) + investido, faturamento e custo por venda */
    const hero = `<div class="cx-hero"><div class="cx-roi ${nv(roi)}"><small>Retorno real (ROI)</small><div class="cx-big">${roi ? x2(roi) + "<span>x</span>" : "—"}</div>
        <div class="cx-st"><i></i>${K ? nvTxt(roi) : "Conecte a Cakto para ver o retorno"}</div>
        <div class="cx-gauge"><div class="cx-gt"><b style="width:${pos(roi)}%"></b></div><em style="left:${pos(1)}%"></em><em style="left:${pos(2)}%"></em><div class="cx-gl"><span>0</span><span style="left:${pos(1)}%">1x empate</span><span style="left:${pos(2)}%">2x meta</span><span style="left:100%">3x+</span></div></div>
        <p>${roi ? `Cada <b>R$ 1</b> investido voltou <b>${brl(roi)}</b> em vendas` : "Vendas aprovadas ÷ valor investido"}</p></div>
      <div class="cx-hs"><div><small>Investido</small><b>${brl(T.gasto)}</b><em>${n0(T.imp)} impressões · CPM ${brl(cpm)}</em></div>
        <div class="ok"><small>Faturamento (Cakto)</small><b>${K ? brl(K.v) : "—"}</b><em>${K ? K.n + " venda" + (K.n == 1 ? "" : "s") + " aprovada" + (K.n == 1 ? "" : "s") : D.erroCk ? esc(D.erroCk) : "conecte a Cakto"}</em></div>
        <div><small>Custo por venda</small><b>${cpv ? brl(cpv) : "—"}</b><em>${K && K.v && T.gasto ? "lucro bruto " + brl(K.v - T.gasto) : "gasto ÷ vendas"}</em></div></div></div>`;
    /* funil: do anúncio até a venda aprovada */
    const pct = (a, b) => b ? x2(a / b * 100) + "%" : "—";
    const fun = [["Impressões", n0(T.imp), T.alc ? n0(T.alc) + " pessoas alcançadas" : "vezes que o anúncio apareceu"], ["Cliques", n0(T.cliques), pct(T.cliques, T.imp) + " clicaram"], ["Compras (Pixel)", n0(T.fbCompras), pct(T.fbCompras, T.cliques) + " dos cliques"], ["Vendas (Cakto)", K ? n0(K.n) : "—", K ? pct(K.n, T.cliques) + " dos cliques" : "conecte a Cakto"]];
    const funil = `<div class="atv-c cx-fun"><div class="cx-ch"><h2>Do anúncio à venda</h2><span>CPM ${brl(cpm)} · CPC ${T.cpc ? brl(T.cpc) : "—"} · CTR ${pc(T.ctr)}</span></div>
      <div class="cx-steps">${fun.map((f, i) => `<div class="cx-step s${i}"><small>${f[0]}</small><b>${f[1]}</b><em>${f[2]}</em></div>`).join(`<div class="cx-arr"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></div>`)}</div></div>`;
    /* lista de campanhas com filtro e ordem */
    const todas = D.camp || [], temUtm = todas.some(x => x.ck && x.ck.n), f = o.f || "todas", so = o.s || "gasto";
    const roiDe = x => x.ck && x.gasto ? x.ck.v / x.gasto : 0;
    const ORD = { gasto: (a, b) => b.gasto - a.gasto, roi: (a, b) => roiDe(b) - roiDe(a), vendas: (a, b) => ((b.ck || {}).n || 0) - ((a.ck || {}).n || 0), cpm: (a, b) => (a.cpm || 1e9) - (b.cpm || 1e9) };
    const L = todas.filter(x => f == "todas" || (f == "lig" ? ligada(x) : !ligada(x))).sort(ORD[so] || ORD.gasto), maxG = Math.max(1, ...todas.map(x => x.gasto || 0));
    const nl = todas.filter(ligada).length;
    const linha = x => { const st = STC[x.status] || [x.status ? x.status.toLowerCase().replace(/_/g, " ") : "—", "nv"], r = roiDe(x), cp = x.cpm || (x.imp ? x.gasto / x.imp * 1000 : 0);
      return { r, cpm: cp ? brl(cp) : "—", aviso: /^(ACTIVE|PAUSED|CAMPAIGN_PAUSED)$/.test(x.status || "") ? "" : `<span class="chip ${st[1]}">${esc(st[0])}</span>`,
        rs: `<span class="cmp-roas ${nv(r)}">${r ? x2(r) + "x" : "—"}</span>`, barra: `<i class="cx-sp"><b style="width:${Math.round((x.gasto || 0) / maxG * 100)}%"></b></i>`,
        fb: x.fbCompras ? `${n0(x.fbCompras)}<small>${brl(x.gasto / x.fbCompras)} cada</small>` : "—", ck: x.ck && x.ck.n ? `${x.ck.n}<small>${brl(x.ck.v)}</small>` : "—" }; };
    const filtro = `<div class="cx-tools"><div class="cx-seg sm">${[["todas", "Todas", todas.length], ["lig", "Ligadas", nl], ["des", "Desligadas", todas.length - nl]].map(([k, t, n]) => `<button class="${f == k ? "on" : ""}" data-a="cmpf" data-f="${k}">${t}<span>${n}</span></button>`).join("")}</div>
      <label class="cx-ord">Ordenar<select class="in" data-cmpord="1">${[["gasto", "Maior gasto"], ["roi", "Melhor ROI"], ["vendas", "Mais vendas"], ["cpm", "Menor CPM"]].map(([k, t]) => `<option value="${k}"${so == k ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>`;
    const tab = todas.length ? `<div class="atv-c cmp-c"><div class="cx-ch"><h2>Suas campanhas</h2><span>${nl} ligada${nl == 1 ? "" : "s"} de ${todas.length}</span></div>${filtro}
      ${L.length ? `<table class="cmp-t"><thead><tr><th>Campanha</th><th>Orçamento</th><th>Gasto</th><th>Impressões</th><th>CPM</th><th>CPC</th><th>CTR</th><th>Compras<small>Pixel</small></th><th>Vendas<small>Cakto</small></th><th>ROI</th></tr></thead><tbody>
      ${L.map(x => { const l = linha(x); return `<tr class="${ligada(x) ? "" : "off"}"><td><div class="cmp-nm">${chave(x)}<div><b>${esc(x.nome)}</b>${l.aviso ? `<small>${l.aviso}</small>` : ""}</div></div></td><td>${orcBtn(x)}</td><td>${brl(x.gasto)}${l.barra}</td><td>${n0(x.imp)}${x.alc ? `<small>alcance ${n0(x.alc)}</small>` : ""}</td><td>${l.cpm}</td><td>${x.cpc ? brl(x.cpc) : "—"}</td><td>${pc(x.ctr)}<small>${n0(x.cliques)} cliques</small></td><td>${l.fb}</td><td>${l.ck}</td><td>${l.rs}</td></tr>`; }).join("")}</tbody></table>
      <div class="cmp-cards">${L.map(x => { const l = linha(x); return `<div class="cmp-cd ${ligada(x) ? "" : "off"}"><div class="cmp-cdh">${chave(x)}<div><b>${esc(x.nome)}</b><small>${l.aviso}${orcBtn(x)}</small></div>${l.rs}</div>
        <div class="cmp-cdg"><div class="w2"><small>Gasto</small><b>${brl(x.gasto)}</b>${l.barra}</div><div><small>Impressões</small><b>${n0(x.imp)}${x.alc ? `<small>alcance ${n0(x.alc)}</small>` : ""}</b></div><div><small>CPM</small><b>${l.cpm}</b></div><div><small>CPC</small><b>${x.cpc ? brl(x.cpc) : "—"}</b></div><div><small>CTR</small><b>${pc(x.ctr)}<small>${n0(x.cliques)} cliques</small></b></div><div><small>Compras (Pixel)</small><b>${l.fb}</b></div><div class="w2"><small>Vendas (Cakto)</small><b>${l.ck}</b></div></div></div>`; }).join("")}</div>`
        : `<div class="atv-vz" style="min-height:110px"><div><b>Nenhuma campanha ${f == "lig" ? "ligada" : "desligada"} com gasto nesse período</b></div></div>`}
      ${K && !temUtm ? `<div class="atv-nt" style="margin-top:12px">Para ver as vendas da Cakto por campanha, coloque no anúncio (Parâmetros de URL) <code>utm_source=facebook&amp;utm_campaign={{campaign.name}}</code>. O total do topo já conta todas as vendas.</div>` : ""}</div>`
      : `<div class="atv-c"><div class="atv-vz" style="min-height:160px"><div><b>Nenhuma campanha com gasto nesse período</b>Troque o período ou confira se a conta certa está conectada.</div></div></div>`;
    return head + hero + funil + tab + regrasHtml(o.regras) + `<div class="atv-nt">O Facebook atualiza os números com uns minutos de atraso. "Compras (Pixel)" é o que o Pixel registrou; "Vendas (Cakto)" são as vendas aprovadas de verdade.</div>`;
  }
  /* ----- controles manuais e regras automáticas ----- */
  const ligada = x => /^(ACTIVE|IN_PROCESS|WITH_ISSUES|PENDING_REVIEW)$/.test(x.status || "");
  const chave = x => { const ok = /^[0-9]+$/.test(x.id || ""), on = ligada(x), pode = ok && (on || /PAUSED/.test(x.status || ""));
    return `<button class="cmp-sw ${on ? "on" : ""}" ${pode ? `data-a="cmpst" data-i="${x.id}" data-s="${on ? "PAUSED" : "ACTIVE"}"` : "disabled"} title="${on ? "Ligada · toque para desligar" : "Desligada · toque para ligar"}" aria-label="${on ? "Desligar" : "Ligar"} campanha"></button>`; };
  const LAPIS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`;
  const orcBtn = x => /^[0-9]+$/.test(x.id || "") ? `<button class="cmp-orc" data-a="cmporc" data-i="${x.id}" data-v="${x.orc || ""}" data-n="${esc(x.nome)}">${x.orc ? brl(x.orc) + "<span>/dia</span>" : "Nos conjuntos"}${LAPIS}</button>` : (x.orc ? brl(x.orc) + "/dia" : "—");
  const MET = { roas_real: "ROI real (Cakto)", roas_fb: "ROI do Facebook", cpa_real: "Custo por venda real (Cakto)", cpa_fb: "Custo por compra (Facebook)", gasto: "Gasto", ctr: "CTR", cpc: "CPC" };
  const PERR = { hoje: "hoje", d3: "nos últimos 3 dias", d7: "nos últimos 7 dias" };
  const fmtM = (m, v) => /^roas/.test(m) ? (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "x" : m == "ctr" ? pc(v) : brl(v);
  const acaoTxt = (a, p) => ({ aumentar: `aumentar o orçamento em ${p}%`, diminuir: `diminuir o orçamento em ${p}%`, pausar: "pausar a campanha", ativar: "ativar a campanha" })[a] || a;
  function regraTxt(r) {
    const ex = [/aumentar|diminuir/.test(r.acao) ? "1 vez por dia" : "", r.minGasto ? "só com gasto acima de " + brl(r.minGasto) : "", r.acao == "aumentar" && r.teto ? "até " + brl(r.teto) + "/dia" : "", r.alvo && r.alvo.length ? r.alvo.length + " campanha" + (r.alvo.length > 1 ? "s" : "") : "todas as campanhas ativas"].filter(Boolean);
    return `Se <b>${MET[r.metrica] || r.metrica}</b> ${PERR[r.periodo] || ""} for <b>${r.op == "<=" ? "até" : "a partir de"} ${fmtM(r.metrica, r.valor)}</b> → <b>${acaoTxt(r.acao, r.pct)}</b><br><span style="color:var(--m);font-size:12px">${ex.join(" · ")}${r.modo == "sugerir" ? " · só sugere, você aprova" : ""}</span>`;
  }
  const quando = t => { const d = new Date(t), h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); return new Date().toDateString() == d.toDateString() ? h : ddmm(d.toISOString().slice(0, 10)) + " " + h; };
  const feitoTxt = a => acaoTxt(a.acao, a.pct).replace("aumentar", "aumentou").replace("diminuir", "diminuiu").replace("pausar", "pausou").replace("ativar", "ativou") + (a.de != null && a.para != null ? ` (${brl(a.de)} → ${brl(a.para)}/dia)` : "");
  function regrasHtml(R) {
    if (!R) return `<div class="atv-c rg-s"><div class="atv-sk" style="height:90px"></div></div>`;
    const L = R.regras || [], S = R.sug || [], H = R.log || [];
    return `<div class="atv-c" style="margin-top:14px"><div class="rg-h"><div><h2>Regras automáticas</h2><div class="sb">Confere a cada 30 minutos${R.ult ? " · última ação " + quando(R.ult) : ""}</div></div>
      ${L.length ? `<button class="b g sm" data-a="rgsim">Testar regras</button>` : ""}<button class="b sm" data-a="rgnova">Nova regra</button></div>
      ${L.length ? `<div class="rg-l">${L.map((r, i) => `<div class="rg-i ${r.ativa ? "" : "off"}"><button class="rg-sw ${r.ativa ? "on" : ""}" data-a="rgliga" data-i="${i}" title="${r.ativa ? "Desligar" : "Ligar"}"></button><div><b>${esc(r.nome || "Regra " + (i + 1))}<span class="chip ${r.modo == "sugerir" ? "pe" : "ok"}">${r.modo == "sugerir" ? "Sugere" : "Automática"}</span></b><small>${regraTxt(r)}</small></div><button class="rg-ib" data-a="rged" data-i="${i}">Editar</button></div>`).join("")}</div>`
        : `<div class="atv-vz" style="min-height:120px"><div><b>Nenhuma regra ainda</b>Comece por um modelo pronto e ajuste do seu jeito.<div class="row" style="gap:8px;justify-content:center;margin-top:12px"><button class="b g sm" data-a="rgnova" data-m="esc">Escalar ROI a partir de 2x</button><button class="b g sm" data-a="rgnova" data-m="cpa">Pausar se o custo por venda estourar</button></div></div></div>`}
      ${S.length ? `<div class="rg-s"><h3>Esperando sua aprovação</h3>${S.map(a => `<div class="rg-e"><div><b>${esc(a.nome)}</b>: ${acaoTxt(a.acao, a.pct)}<small>${esc(a.motivo)} · ${esc(a.regra)}</small></div><button class="b sm" data-a="rgsug" data-i="${a.id}" data-x="1">Aplicar</button><button class="rg-ib" data-a="rgsug" data-i="${a.id}" data-x="0">Ignorar</button></div>`).join("")}</div>` : ""}
      ${H.length ? `<div class="rg-s"><h3>O que as regras fizeram</h3>${H.slice(0, 8).map(a => `<div class="rg-e"><div><b>${esc(a.nome)}</b>: ${a.ok ? feitoTxt(a) : `<span class="er">não consegui ${acaoTxt(a.acao, a.pct)}</span>`}<small>${a.ok ? esc(a.motivo) : esc(a.erro || "")} · ${esc(a.regra)}${a.modo == "aprovada" ? " · aprovada por você" : ""}</small></div><em>${quando(a.t)}</em></div>`).join("")}</div>` : ""}</div>`;
  }
  const NOVA = { esc: { nome: "Escalar ROI 2x", metrica: "roas_real", op: ">=", valor: 2, acao: "aumentar", pct: 30, minGasto: 20 }, cpa: { nome: "Pausar custo por venda alto", metrica: "cpa_real", op: ">=", valor: 50, acao: "pausar", minGasto: 50 } };
  function regraForm(r, camps) {
    r = Object.assign({ nome: "", ativa: true, metrica: "roas_real", periodo: "hoje", op: ">=", valor: 2, acao: "aumentar", pct: 30, minGasto: 0, teto: 0, modo: "auto", alvo: [] }, r || {});
    const op = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k == v ? " selected" : ""}>${t}</option>`).join("");
    const cs = (camps || []).filter(c => /^[0-9]+$/.test(c.id || "")), alvo = r.alvo || [];
    return `<div class="rg-f" id="rgf">
      <label class="full">Nome da regra<input class="in" id="rgnome" value="${esc(r.nome)}" placeholder="Ex.: Escalar ROI 2x" maxlength="60"></label>
      <label>Olhar para<select class="in" id="rgmet">${op(MET, r.metrica)}</select></label>
      <label>Período<select class="in" id="rgper">${op({ hoje: "Hoje (dia atual)", d3: "Últimos 3 dias", d7: "Últimos 7 dias" }, r.periodo)}</select></label>
      <label>Quando for<select class="in" id="rgop">${op({ ">=": "A partir de (≥)", "<=": "Até (≤)" }, r.op)}</select></label>
      <label>Valor<input class="in" id="rgval" value="${String(r.valor).replace(".", ",")}" inputmode="decimal"></label>
      <label>Então<select class="in" id="rgacao">${op({ aumentar: "Aumentar orçamento", diminuir: "Diminuir orçamento", pausar: "Pausar campanha", ativar: "Ativar campanha" }, r.acao)}</select></label>
      <label>Quanto (%)<input class="in" id="rgpct" value="${r.pct}" inputmode="numeric"></label>
      <label>Só se gastou pelo menos (R$)<input class="in" id="rgmin" value="${r.minGasto || ""}" placeholder="0" inputmode="decimal"></label>
      <label>Orçamento máximo por dia (R$)<input class="in" id="rgteto" value="${r.teto || ""}" placeholder="sem limite" inputmode="decimal"></label>
      <label class="full">Como agir<select class="in" id="rgmodo">${op({ auto: "Fazer sozinha e me mostrar no histórico", sugerir: "Só sugerir (eu aprovo)" }, r.modo)}</select></label>
      <label class="full">Campanhas (nenhuma marcada = todas)<div class="rg-al">${cs.length ? cs.map(c => `<label><input type="checkbox" name="rgalvo" value="${c.id}"${alvo.includes(c.id) ? " checked" : ""}>${esc(c.nome)}</label>`).join("") : `<span style="color:var(--m);font-size:12px">Vale para todas as campanhas ativas.</span>`}</div></label>
      <div class="rg-pv" id="rgpv">${regraTxt(r)}</div></div>`;
  }
  function regraLer() {
    const v = id => (document.getElementById(id) || {}).value || "", n = id => parseFloat(v(id).replace(",", ".")) || 0;
    return { nome: v("rgnome").trim(), metrica: v("rgmet"), periodo: v("rgper"), op: v("rgop"), valor: n("rgval"), acao: v("rgacao"), pct: Math.round(n("rgpct")) || 30, minGasto: n("rgmin"), teto: n("rgteto"), modo: v("rgmodo"), alvo: [...document.querySelectorAll("input[name=rgalvo]:checked")].map(x => x.value) };
  }
  function simHtml(L) {
    if (!L.length) return `<div class="atv-vz" style="min-height:110px"><div><b>Nenhuma regra seria acionada agora</b>Os números de hoje não batem com nenhuma condição.</div></div>`;
    return L.map(a => a.erro ? `<div class="rg-e"><div><span class="er">${esc(a.regra)}: ${esc(a.erro)}</span></div></div>` : `<div class="rg-e"><div><b>${esc(a.nome)}</b>: ${acaoTxt(a.acao, a.pct)}${a.modo == "sugerir" ? " (vai sugerir)" : ""}<small>${esc(a.motivo)} · ${esc(a.regra)}${a.feito ? " · já feito hoje" : ""}</small></div></div>`).join("");
  }
  function conectarFb() {
    return `<div class="atv-g"><div class="atv-c"><h2>Conectar o Facebook Ads</h2><div class="sb">Cole o ID da conta de anúncios e o token. O token fica guardado só no servidor.</div>
      <div class="cmp-f"><label>ID da conta de anúncios<input class="in" id="fbconta" placeholder="Ex.: 1234567890" inputmode="numeric"></label><label>Token de acesso<input class="in" id="fbtk" type="password" placeholder="Cole o token" autocomplete="new-password"></label><button class="b" data-a="fbsalva">Conectar</button></div></div>
      <div class="atv-c"><h2>Como pegar (uma vez só)</h2><ol class="cmp-ol">
        <li>Em <b>business.facebook.com</b>, crie o seu Gerenciador de Negócios (grátis) e adicione a sua conta de anúncios.</li>
        <li>Em <b>developers.facebook.com</b> → Meus apps → Criar app → tipo <b>Empresa</b>, ligado ao seu Gerenciador.</li>
        <li>No Gerenciador: Configurações → Usuários → <b>Usuários do sistema</b> → Adicionar (Administrador) → Atribuir ativos → a sua conta de anúncios.</li>
        <li>Ainda no usuário do sistema: <b>Gerar novo token</b> → escolha o app → marque <b>ads_read</b> e <b>ads_management</b> (para as regras e os botões poderem mudar as campanhas) → validade <b>Nunca</b> → copie o token.</li>
        <li>O ID da conta é o número que aparece no Gerenciador de Anúncios, ao lado do nome da conta.</li></ol></div></div>`;
  }
  window.BFAtv = { view, vendas, campanhas, fh, regraForm, regraLer, regraTxt, simHtml, NOVA };
})();
