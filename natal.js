/* BOM FÁCIL · Natal (painel do adm)
   - BFNatal.adm(cfg): e-mails liberados para entrar em /natal/ e modelos de personagem (PNG com o rosto vazado). */
(function () {
  let N = null;
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    back: ic('<path d="M15 6l-6 6 6 6"/>'),
    up: ic('<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>'),
    del: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    mail: ic('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>'),
    link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    star: ic('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
    search: ic('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  };
  const CSS = `.bfn-sec{border:1px solid var(--l);border-radius:18px;background:var(--c);padding:16px;margin-bottom:14px}
.bfn-sec h3{margin:0;font-size:17px}.bfn-sec .sub{color:var(--m);font-size:12.5px;margin:2px 0 12px}
.bfn-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.bfn-top>div{flex:1;min-width:180px}
.bfn-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px}
.bfn-i{position:relative;border:1px solid var(--l);border-radius:16px;background:var(--bg);overflow:hidden}
.bfn-ph{display:block;aspect-ratio:3/4;background:conic-gradient(var(--c2) 25%,transparent 0 50%,var(--c2) 0 75%,transparent 0) 0 0/16px 16px,var(--c)}
.bfn-ph img{width:100%;height:100%;object-fit:contain;display:block}
.bfn-i b{display:block;padding:8px 10px;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bfn-i .bfn-d{position:absolute;top:6px;right:6px;width:32px;height:32px;border-radius:10px;border:0;background:rgba(0,0,0,.6);color:#fff;display:grid;place-items:center;cursor:pointer}
.bfn-i .bfn-d svg,.bfn-r button svg{width:16px;height:16px}
.bfn-drop{display:block;width:100%;padding:30px 16px;border:1.5px dashed var(--l);border-radius:16px;background:var(--bg);color:var(--t);text-align:center;font-weight:800;cursor:pointer}.bfn-drop small{display:block;color:var(--m);font-weight:600;margin-top:6px}
.bfn-add{display:flex;gap:8px;align-items:flex-start;margin-bottom:12px}.bfn-add textarea{flex:1;min-height:46px;resize:vertical;margin:0}
.bfn-q{position:relative;margin-bottom:10px}.bfn-q svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:18px;color:var(--m)}.bfn-q .in{margin:0;padding-left:38px}
.bfn-l{display:grid;gap:6px}.bfn-r{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--l);border-radius:12px;background:var(--bg)}
.bfn-r .mn{flex:1;min-width:0}.bfn-r .mn b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bfn-r .mn small{color:var(--m);font-size:12px}
.bfn-r button{flex:none;width:34px;height:34px;border-radius:10px;border:1px solid var(--l);background:var(--c);color:var(--m);display:grid;place-items:center;cursor:pointer}
.bfn-r button:hover{color:var(--r);border-color:var(--r)}`;
  const quando = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  const linkNatal = () => location.origin + location.pathname.replace(/[^/]*$/, "") + "natal/";

  function adm(cfg) {
    if (window.BFArte && BFArte.estilos) BFArte.estilos();
    if (!$("style[data-bfn]")) { const s = document.createElement("style"); s.dataset.bfn = "1"; s.textContent = CSS; document.head.appendChild(s); }
    fechar(true);
    N = { cfg, d: { emails: [], modelos: [] }, q: "", carregando: true };
    const el = document.createElement("div"); el.className = "bfa"; el.id = "bfn"; document.body.appendChild(el);
    document.documentElement.style.overflow = "hidden";
    el.addEventListener("click", clique);
    el.addEventListener("input", ev => { if (ev.target.dataset.k == "q") { N.q = ev.target.value; filtra(); } });
    document.addEventListener("keydown", tecla);
    desenha();
    cfg.api("/admin/natal", {}).then(d => { if (!N) return; N.d = d; N.carregando = false; desenha(); }).catch(x => { if (N) { N.carregando = false; cfg.toast(x.message || "Não consegui abrir"); desenha(); } });
  }
  function fechar(silencioso) { const el = $("#bfn"); if (!el) return; el.remove(); document.documentElement.style.overflow = ""; document.removeEventListener("keydown", tecla); const cb = N && N.cfg.aoFechar; N = null; if (cb && !silencioso) cb(); }
  function tecla(ev) { if (ev.key == "Escape") fechar(); }

  function desenha() {
    const el = $("#bfn"); if (!el || !N) return;
    const D = N.d, E = D.emails.slice().sort((a, b) => (b.ult || b.em || 0) - (a.ult || a.em || 0));
    const head = `<div class="bfa-hd"><button class="bfa-x" data-k="fechar" aria-label="Voltar">${IC.back}</button><div style="min-width:0;flex:1"><h2>Personagem de Natal</h2><small>${D.emails.length} e-mail${D.emails.length == 1 ? "" : "s"} liberado${D.emails.length == 1 ? "" : "s"} · ${D.modelos.length} modelo${D.modelos.length == 1 ? "" : "s"}</small></div><a class="b g sm" href="${linkNatal()}" target="_blank" rel="noopener">${IC.link}Abrir página</a></div>`;
    let corpo;
    if (N.carregando) corpo = `<div class="bfa-hero"><div class="bfa-spin"></div><p style="margin:14px 0 0">Abrindo…</p></div>`;
    else corpo = `<div class="bfn-sec"><div class="bfn-top"><div><h3>Modelos de personagem</h3><div class="sub" style="margin:2px 0 0">O fundo sai sozinho ao adicionar. Boneco sem cabeça: a cabeça do cliente vai por cima. Rosto vazado: a foto vai por trás.</div></div>${D.modelos.length ? `<button class="b sm" data-k="add">${IC.up}Adicionar modelos</button>` : ""}</div>
      ${D.modelos.length ? `<div class="bfn-g">${D.modelos.map(m => `<div class="bfn-i"><span class="bfn-ph"><img loading="lazy" src="${N.cfg.furl(m.id)}" alt=""></span><b title="${esc(m.nome)}">${esc(m.nome || "Modelo")}</b><button class="bfn-d" data-k="delm" data-v="${esc(m.id)}" aria-label="Apagar modelo">${IC.del}</button></div>`).join("")}</div>`
        : `<button class="bfn-drop" data-k="add">${IC.star} Adicione o primeiro modelo<small>PNG ou JPG em alta resolução. O fundo sai sozinho (os que já vêm transparentes ficam como estão). Pode escolher vários de uma vez.</small></button>`}</div>
     <div class="bfn-sec"><h3>E-mails liberados</h3><div class="sub">Só quem estiver aqui consegue entrar. Cole um ou vários (um por linha, ou separados por vírgula).</div>
      <div class="bfn-add"><textarea class="in" data-k="novos" placeholder="cliente@email.com"></textarea><button class="b" data-k="addm">${IC.mail}Liberar</button></div>
      ${E.length ? `<label class="bfn-q">${IC.search}<input class="in" data-k="q" value="${esc(N.q)}" placeholder="Buscar e-mail"></label>` : ""}
      <div class="bfn-l">${E.map(x => `<div class="bfn-r" data-n="${esc((x.e + " " + (x.nome || "")).toLowerCase())}"><div class="mn"><b>${esc(x.e)}</b><small>${x.ult ? `Último acesso ${quando(x.ult)} · ${x.n || 0} acesso${x.n == 1 ? "" : "s"} · ${x.g || 0} personage${x.g == 1 ? "m" : "ns"}` : "Ainda não entrou"}</small></div><button data-k="dele" data-v="${esc(x.e)}" aria-label="Remover e-mail">${IC.del}</button></div>`).join("") || `<div class="sb">Nenhum e-mail liberado ainda.</div>`}</div></div>`;
    const y = el.scrollTop; el.innerHTML = head + `<div class="bfa-w">${corpo}</div>`; el.scrollTop = y; filtra();
  }
  function filtra() { const q = (N && N.q || "").trim().toLowerCase(); document.querySelectorAll("#bfn .bfn-r").forEach(r => r.hidden = !!q && !r.dataset.n.includes(q)); }

  async function salvar(body, msg) {
    try { const d = await N.cfg.api("/admin/natal/salvar", body); if (N) { N.d = d; desenha(); } if (msg) N.cfg.toast(msg); return d; }
    catch (x) { N && N.cfg.toast(x.message || "Não consegui salvar"); }
  }
  function escolher() {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/png,image/webp,image/jpeg"; i.multiple = true;
    i.onchange = () => adicionar([...i.files]); i.click();
  }
  function ocupado(t, sub, fr) {
    let o = $(".bfa-busy"); if (t === null) { if (o) o.remove(); return; }
    if (!o) { o = document.createElement("div"); o.className = "bfa-busy"; o.innerHTML = '<div><div class="bfa-spin"></div><b></b><small></small><div class="bfa-bar"><i></i></div></div>'; document.body.appendChild(o); }
    o.querySelector("b").textContent = t || ""; o.querySelector("small").textContent = sub || ""; o.querySelector(".bfa-bar").style.display = fr == null ? "none" : ""; o.querySelector(".bfa-bar i").style.width = Math.round((fr || 0) * 100) + "%";
  }
  /* ao adicionar: tira o fundo sozinho (mesma ferramenta do Banco de imagens); PNG que já vem transparente fica como está */
  async function adicionar(fs) {
    if (!fs.length || !N) return;
    const novos = [], F = window.BFFoto;
    try {
      for (let k = 0; k < fs.length; k++) {
        const f = fs[k], nome = f.name.replace(/.[^.]+$/, ""), sub = fs.length > 1 ? `${k + 1} de ${fs.length} · ${nome}` : nome;
        let arq = f;
        try {
          if (F && F.temFundo && await F.temFundo(f)) {
            ocupado("Tirando o fundo…", sub, 0);
            const b = await F.tirarFundo(f, (t, fr) => ocupado(t, sub, fr));
            arq = new File([b], nome + ".png", { type: "image/png" });
          }
        } catch (x) { N.cfg.toast(`Não consegui tirar o fundo de "${nome}". Enviei como está`); }
        ocupado("Enviando…", sub);
        try { const r = await N.cfg.subir(arq); novos.push({ id: r.id, nome: nome.replace(/[_-]+/g, " ").trim(), em: Date.now() }); }
        catch (x) { N.cfg.toast(x.message || "Falhou: " + f.name); }
      }
    } finally { ocupado(null); }
    if (novos.length && N) await salvar({ modelos: N.d.modelos.concat(novos) }, novos.length == 1 ? "Modelo adicionado" : novos.length + " modelos adicionados");
  }
    async function clique(ev) {
    const t = ev.target.closest("[data-k]"); if (!t || !N) return;
    const k = t.dataset.k, v = t.dataset.v, D = N.d;
    if (k == "fechar") return fechar();
    if (k == "add") return escolher();
    if (k == "delm") { if (!confirm("Apagar este modelo? Os clientes não vão mais vê-lo.")) return; return salvar({ modelos: D.modelos.filter(m => m.id != v), apagar: [v] }, "Modelo apagado"); }
    if (k == "dele") { if (!confirm(`Remover ${v}? Essa pessoa não vai mais conseguir entrar.`)) return; return salvar({ emails: D.emails.filter(x => x.e != v) }, "E-mail removido"); }
    if (k == "addm") {
      const ta = $('#bfn [data-k="novos"]'), L = String(ta.value || "").toLowerCase().split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
      const ok = L.filter(e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e)), ruins = L.length - ok.length, ja = new Set(D.emails.map(x => x.e));
      const add = [...new Set(ok)].filter(e => !ja.has(e));
      if (!L.length) return N.cfg.toast("Digite pelo menos um e-mail");
      if (!add.length) return N.cfg.toast(ruins ? "E-mail inválido" : "Esse e-mail já está liberado");
      await salvar({ emails: D.emails.concat(add.map(e => ({ e }))) }, `${add.length} e-mail${add.length == 1 ? "" : "s"} liberado${add.length == 1 ? "" : "s"}${ruins ? ` · ${ruins} inválido${ruins == 1 ? "" : "s"} ignorado${ruins == 1 ? "" : "s"}` : ""}`);
    }
  }
  window.BFNatal = { adm, fechar };
})();
