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
  const CSS = `.atv-h{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}.atv-h>div:first-child{flex:1;min-width:200px}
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
.atv-nt{color:var(--m);font-size:12px;margin-top:14px}`;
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
    /* onde: por estado (clientes distintos no período) e cidades */
    const uf = {}, cid = {}; L.forEach(x => { if (x.uf) uf[x.uf] = (uf[x.uf] || 0) + 1; const k = [x.cid, x.uf].filter(Boolean).join(" · "); if (k) (cid[k] = cid[k] || []).push((cliDe(x.id) || {}).nome || x.nome); });
    const mu = Math.max(1, ...Object.values(uf)), grid = [];
    Object.entries(UF).forEach(([k, [c, r]]) => { const v = uf[k] || 0; grid.push(`<span class="${v ? "on" : ""}" style="grid-column:${c + 1};grid-row:${r + 1};${v ? `background:color-mix(in srgb,var(--y) ${Math.round(35 + v / mu * 65)}%,var(--c2))` : ""}" title="${k}${v ? ` · ${v} cliente(s)` : ""}">${k}</span>`); });
    const cids = Object.entries(cid).sort((a, b) => b[1].length - a[1].length);
    const mapa = `<div class="atv-c"><h2>Onde estão</h2><div class="sb">Estado e cidade aproximados pela conexão de internet</div><div class="atv-mp">${grid.join("")}</div>${cids.length ? `<div class="atv-ci">${cids.slice(0, 6).map(([k, ns]) => `<div><span><b>${esc(k)}</b> <em>· ${esc(ns.join(", "))}</em></span><em>${ns.length}</em></div>`).join("")}</div>` : `<div class="atv-nt">O mapa preenche quando os clientes acessarem.</div>`}</div>`;
    return head + kpis + `<div class="atv-g">${onl}${cls}${chart}${mapa}</div><div class="atv-nt">Conta o tempo com a área do cliente aberta na tela. A localização vem da conexão (pode mostrar a cidade do provedor de internet). Nenhum IP é guardado; os dados ficam 90 dias.</div>`;
  }
  window.BFAtv = { view, fh };
})();
