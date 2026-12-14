/* PDV ligado ao servidor (loja real). Sem "?demo" na URL.
   Entrada: login da loja (o mesmo da área do cliente) + PIN de cada pessoa.
   Os dados vêm do banco do PDV; a tela continua usando o mesmo formato do protótipo (S.prods, S.vendas...). */
(() => {
if (MODO_DEMO) return;
/* versões locais (do protótipo): usadas para mostrar na hora o que foi feito sem internet */
const D0 = { ...A }, fin0 = finalizar;
const API = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? 'http://127.0.0.1:8787' : 'https://bom-facil-ia.bom-facil-ia.workers.dev';
const C = v => Math.round((+v || 0) * 100), R = c => (c || 0) / 100;
const ses = {
  get() { try { return JSON.parse(localStorage.getItem('bf_cli') || sessionStorage.getItem('bf_cli') || 'null'); } catch (e) { return null; } },
  set(v, manter) { try { localStorage.removeItem('bf_cli'); sessionStorage.removeItem('bf_cli'); if (v) (manter ? localStorage : sessionStorage).setItem('bf_cli', JSON.stringify(v)); } catch (e) { } }
};
/* suporte da Cinevegas: aberto pelo painel do adm (pdv.html#sup=<cliente>), com o login do adm, sem PIN; nada se mistura com o caixa da própria loja neste aparelho */
const SUP = (/[#&]sup=([a-z0-9]{4,40})/i.exec(location.hash) || [])[1] || '';
const admT = () => { try { return (JSON.parse(localStorage.getItem('bf_adm') || sessionStorage.getItem('bf_adm') || 'null') || {}).t || ''; } catch (e) { return ''; } };
const OPK = SUP ? 'bf_pdv_op:sup:' + SUP : 'bf_pdv_op', OPS = SUP ? sessionStorage : localStorage;
let TK = SUP ? admT() : (ses.get() || {}).t || '', OP = OPS.getItem(OPK) || '';
/* tela vazia até carregar (o topo e o menu leem estes campos) */
Object.assign(S, { caixa: { aberto: false, mov: [] }, peds: [], prods: [], vendas: [], clis: [], vends: [], orcs: [], fiado: [], contas: [], movs: [], formas: {}, cats: ['Geral'], loja: 'Minha loja', opc: new Map() });
const guardaOp = v => { OP = v || ''; try { v ? OPS.setItem(OPK, v) : OPS.removeItem(OPK); } catch (e) { } };

const st = document.createElement('style');
st.textContent = `#ent{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:24px 16px;overflow:auto;background:var(--bg);background-image:radial-gradient(600px 360px at 85% -5%,rgba(255,198,0,.16),transparent 70%),radial-gradient(640px 400px at -10% 105%,rgba(245,138,0,.14),transparent 70%)}
#ent::before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(127,127,127,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(127,127,127,.06) 1px,transparent 1px);background-size:34px 34px;-webkit-mask-image:radial-gradient(circle at 50% 40%,#000,transparent 75%);mask-image:radial-gradient(circle at 50% 40%,#000,transparent 75%);pointer-events:none}
#ent .lgb .hx{position:relative}#ent .pvsel2{position:absolute;right:-12px;bottom:-4px;width:30px;height:30px;border-radius:10px;background:var(--t);color:var(--bg);display:grid;place-items:center;box-shadow:0 0 0 3px var(--bg)}#ent .pvsel2 svg{width:17px;height:17px}
#ent .pvtag{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;background:var(--t);color:var(--bg);font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}#ent .pvtag svg{width:15px;height:15px}
#ent .lgf h2{margin:0 0 4px}#ent .pvlst{max-height:none}#ent .lgf .row .b{width:auto;height:44px;font-size:14px}body.ocup,body.ocup *{cursor:progress!important}body.ocup #mdl .b{opacity:.6;pointer-events:none}`;
document.head.appendChild(st);

/* ---------- conversa com o servidor ---------- */
async function http(path, body) {
  let r;
  try { r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(TK ? { Authorization: 'Bearer ' + TK } : {}) }, body: JSON.stringify(SUP && path.startsWith('/pdv/') ? { ...(body || {}), comoCli: SUP } : body || {}) }); }
  catch (e) { if (!semServ) { semServ = true; setTimeout(status, 0); } throw { code: 'offline', message: 'Sem internet. Vendas, clientes novos, fiado e caixa funcionam normalmente; isso aqui precisa de conexão.' }; }
  if (semServ) { semServ = false; setTimeout(status, 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw { ...d, code: d.code || 'erro', message: d.message || 'Erro inesperado', status: r.status };
  return d;
}
async function pdv(rota, body) {
  try { return await http('/pdv/' + rota, { ...(body || {}), op: OP }); }
  catch (e) {
    if (e.code === 'no_session') { TK = ''; if (!SUP) ses.set(null); guardaOp(''); telaLogin(); }
    else if (e.code === 'sem_operador') { guardaOp(''); telaPin(); }
    throw e;
  }
}
/* uma ação por vez (evita cobrar duas vezes no clique duplo) */
async function faz(fn) {
  if (S.ocup) return; S.ocup = 1; document.body.classList.add('ocup');
  try { await fn(); }
  catch (e) {
    if (e.code === 'pin_gerente' && S.ultAut) { const [t, x, fn2] = S.ultAut; toast(e.message); return setTimeout(() => comPin(t, x, null, fn2), 0); }
    if (e.code !== 'no_session' && e.code !== 'sem_operador') toast(e.message || 'Erro inesperado');
  }
  finally { S.ocup = 0; document.body.classList.remove('ocup'); }
}
/* pede o PIN da gerência só quando a regra está ligada (perm = null: sempre) */
function comPin(tit, txt, perm, fn) {
  if (SUP) return faz(() => fn(''));
  if (perm && !S.perm[perm]) return faz(() => fn(''));
  S.ultAut = [tit, txt, fn];
  A.autoriza(tit, txt, () => faz(() => fn(S.autPin)));
}
const teclado = () => `<div class="pvdots" id="pdots">${'<i></i>'.repeat(4)}</div><div class="pvk">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-a="pk" data-k="${k}">${k}</button>`).join('')}</div>`;
function erroPin(m) { S.pinx = ''; const p = $('#pdots'); if (p) { p.classList.remove('shk'); void p.offsetWidth; p.classList.add('shk'); p.querySelectorAll('i').forEach(e => e.classList.remove('on')); } toast(m); }

/* ---------- sem internet ----------
   Vendas, cliente novo, fiado e caixa vão para uma fila guardada no aparelho e aparecem na tela na hora.
   Quando a internet volta, a fila é enviada sozinha (ou pelo botão no topo), na ordem em que foi feita.
   Cada item leva uma chave: se o envio cair no meio, o servidor não duplica. */
const rid = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join(''); };
const SUF = SUP ? ':sup:' + SUP : '';
const lsJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k + SUF) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const lsP = (k, v) => { try { localStorage.setItem(k + SUF, JSON.stringify(v)); } catch (e) { } };
let fila = lsJ('bf_pdv_fila', []), falhas = lsJ('bf_pdv_falhas', []), sinc = 0;
var semServ = false; /* Wi-Fi ligado, mas o servidor não responde */
const semNet = e => e && e.code === 'offline';
const offline = () => fila.length > 0 || navigator.onLine === false || semServ;
const guardaFila = () => { lsP('bf_pdv_fila', fila); lsP('bf_pdv_falhas', falhas); };
/* cópia da tela para abrir sem internet */
const CK = 'bf_pdv_cache', CAMPOS = ['nicho', 'disc', 'loja', 'op', 'perm', 'cfg', 'formas', 'lojaOn', 'vends', 'prods', 'cats', 'clis', 'vendas', 'caixa', 'contas', 'orcs', 'fiado', 'movs', 'peds', 'pclis', 'seq', 'cxUlt'];
function guardaCache() { const x = {}; CAMPOS.forEach(k => x[k] = S[k]); lsP(CK, { em: Date.now(), S: x }); }
function restaura() {
  const c = lsJ(CK, null); if (!c || !c.S || !c.S.prods) return false;
  Object.assign(S, c.S); S.cacheEm = c.em;
  S.opc = new Map(); S.prods.forEach(p => (p.vs || [{ oid: p.oid, n: '' }]).forEach(o => S.opc.set(o.oid, { pid: p.id, v: o.n })));
  $('#ent')?.remove(); fecha(); nav(); ir(S.tab || 'vender'); status(); return true;
}
/* PIN sem internet: só de quem já entrou neste aparelho (guardado embaralhado) */
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function lembraPin(uid, pin) { try { const m = lsJ('bf_pdv_pins', {}); m[uid] = await sha('bfpdv|' + uid + '|' + pin); lsP('bf_pdv_pins', m); } catch (e) { } }
async function pinLocal(uid, pin) { try { const m = lsJ('bf_pdv_pins', {}); return !!m[uid] && m[uid] === await sha('bfpdv|' + uid + '|' + pin); } catch (e) { return false; } }
/* faz no servidor; sem internet, guarda na fila e aplica na tela */
async function muda(rota, body, local) {
  const it = { chave: rid(16), rota, body: { ...body }, t: Date.now(), por: S.op };
  if (!offline()) { try { return { r: await pdv(rota, { ...body, chave: it.chave }) }; } catch (e) { if (!semNet(e)) throw e; } }
  fila.push(it); guardaFila(); if (local) local(); guardaCache(); status(); return { off: true };
}
async function sincroniza(manual) {
  if (sinc) return;
  if (!fila.length) { if (manual) toast(falhas.length ? 'Nada na fila. Veja os itens com problema.' : 'Tudo em dia'); status(); return; }
  if (!OP) { if (manual) toast('Entre com o seu PIN para enviar o que ficou guardado'); return; }
  sinc = 1; status();
  let ok = 0, parou = null; const f0 = falhas.length;
  while (fila.length) {
    const it = fila[0];
    try {
      const r = await http('/pdv/' + it.rota, { ...it.body, op: OP, chave: it.chave, quando: it.t, por: it.por, fora: 1 });
      /* cliente que já existia: as vendas da fila passam a usar a que existe */
      if (it.rota === 'cliente/salvar' && it.body.novo_id && r.cliente && r.cliente.id !== it.body.novo_id) fila.forEach(x => { if (x.body.cli === it.body.novo_id) x.body.cli = r.cliente.id; });
      ok++;
    } catch (e) {
      if (semNet(e) || e.code === 'no_session' || e.code === 'sem_operador' || e.status >= 500 || e.status === 429) { parou = e; break; }
      falhas.push({ ...it, erro: e.message || 'Erro' });
    }
    fila.shift(); guardaFila();
  }
  sinc = 0;
  if (ok || falhas.length > f0) { try { await carregarNet(); guardaCache(); } catch (e) { } }
  status();
  if (parou && parou.code === 'sem_operador') { guardaOp(''); toast('Entre com o seu PIN para enviar o que ficou guardado'); return A.operador(); }
  if (parou && parou.code === 'no_session') { TK = ''; if (!SUP) ses.set(null); return telaLogin(); }
  if (ok || falhas.length > f0) {
    const conf = S.prods.filter(p => p.conf).length, nf = falhas.length - f0;
    toast([ok ? ok + (ok == 1 ? ' operação enviada' : ' operações enviadas') : '', nf ? nf + ' com problema (toque no aviso do topo)' : '', conf ? conf + ' produto' + (conf == 1 ? '' : 's') + ' para conferir estoque' : ''].filter(Boolean).join(' · '));
  } else if (manual && parou) toast('Ainda sem internet. Tento de novo sozinho.');
}
window.addEventListener('online', () => { status(); setTimeout(() => sincroniza(), 1500); });
window.addEventListener('offline', () => status());
setInterval(() => {
  if (document.hidden || sinc) return;
  if (fila.length) return sincroniza();
  if (semServ && OP) carregarNet().then(() => { guardaCache(); toast('Internet de volta'); }).catch(() => { });
}, 20000);
/* aviso no topo */
const st2 = document.createElement('style');
st2.textContent = `.pvnet{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--l);background:var(--c);color:var(--m);font:600 12px/1 inherit;cursor:pointer;white-space:nowrap}
.pvnet svg{width:16px;height:16px;flex:none}.pvnet.on{color:#15803d}.pvnet.off{color:#b45309;border-color:#f59e0b66;background:#f59e0b14}.pvnet.env{color:#1d4ed8;border-color:#3b82f666}.pvnet.env svg{animation:pvgira 1s linear infinite}.pvnet.err{color:#b91c1c;border-color:#ef444466}
@keyframes pvgira{to{transform:rotate(360deg)}}.pvsegw{flex-wrap:wrap;max-width:100%}.pvsegw button{white-space:nowrap}@media(max-width:600px){.pvnet.on span{display:none}.pvnet{padding:0 10px}}`;
document.head.appendChild(st2);
const NUV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5H7z"/>';
const ICN = { on: NUV + '<path d="M9.5 13.5l2 2 3.5-4"/></svg>', off: NUV + '<path d="M4 4l16 16"/></svg>', env: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/></svg>', err: NUV + '<path d="M12 10v3M12 16h.01"/></svg>' };
function status() {
  let p = $('#pvnet'); const h = $('.pvr8'); if (!p && h) { p = document.createElement('button'); p.id = 'pvnet'; p.dataset.a = 'sincAgora'; h.prepend(p); } if (!p) return;
  const n = fila.length, off = navigator.onLine === false || semServ, k = sinc ? 'env' : falhas.length && !n ? 'err' : n || off ? 'off' : 'on';
  p.className = 'pvnet ' + k; p.innerHTML = ICN[k] + '<span>' + (sinc ? 'Enviando…' : k === 'err' ? falhas.length + ' com problema' : n ? (off ? 'Sem internet · ' : 'Para enviar · ') + n : off ? 'Sem internet' : 'Online') + '</span>';
  p.title = n ? n + ' operação(ões) guardada(s) neste aparelho. Toque para enviar agora.' : off ? 'Sem internet: dá para vender normalmente.' : 'Tudo enviado.';
}
/* PDV instalável (ícone na tela inicial, abre sem internet) */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('pdv-sw.js', { scope: 'pdv' }).catch(() => { });

/* ---------- telas de entrada ---------- */
const ICX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="10.5" width="17" height="9" rx="2"/><path d="M7 10.5V5.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v5M9 7.5h6M8 15h.01M12 15h.01M16 15h.01"/></svg>';
const SVG2 = {
  palm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 21.5c.7-4.2.4-8-1-11.2"/><path d="M11.5 10.3C9.2 7.6 6.2 7.4 3.6 9.3"/><path d="M11.5 10.3C10.4 6.8 7.6 5.2 4.6 5.6"/><path d="M11.5 10.3c.8-3.6 3.4-5.6 7-5.3"/><path d="M11.5 10.3c2.6-2 5.8-1.8 8.4.6"/><path d="M8 21.5h9"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-3.8 4-6 8-6s7.2 2.2 8 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' };
/* mesma cara do login da área do cliente; o selo "PDV · Frente de caixa" mostra que é o caixa */
function ent(html, rod) {
  let e = $('#ent'); if (!e) { e = document.createElement('div'); e.id = 'ent'; document.body.appendChild(e); }
  e.innerHTML = `<div class="lgc"><div class="lgb"><div class="hx">${SVG2.palm}<span class="pvsel2">${ICX}</span></div><div class="wm">Cine<i>vegas</i></div><span class="pvtag">${ICX}PDV · Frente de caixa</span></div>
  <div class="lgf">${html}</div>${rod ? `<div class="lgx">${rod}</div>` : ''}</div>`; return e;
}
function telaLogin() {
  fecha();
  if (SUP) return ent(`<h2>Entre no painel</h2><p class="sb">Para abrir o PDV deste cliente como suporte, entre primeiro no painel do administrador e toque de novo em Abrir PDV.</p>`);
  ent(`<form id="flog" novalidate><h2>Abrir o caixa da loja</h2><p>Entre com o mesmo usuário e senha da sua área do cliente. Depois, cada pessoa usa o próprio PIN.</p>
  <label class="fl">Usuário<div class="lgi">${SVG2.user}<input id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Seu usuário"></div></label>
  <label class="fl">Senha<div class="lgi">${SVG2.lock}<input id="ls" type="password" autocomplete="current-password" placeholder="Sua senha"><button type="button" class="lgv" id="lv" aria-label="Mostrar senha">${SVG2.eye}</button></div></label>
  <label class="ck"><input type="checkbox" id="lm" checked>Manter conectado neste aparelho</label>
  <div class="lge" role="alert" id="le"></div><button class="b" type="submit" id="lb">Entrar no PDV</button></form>`, 'Esqueceu a senha? Fale com a Cinevegas.');
  $('#lv').onclick = () => { const p = $('#ls'); p.type = p.type == 'password' ? 'text' : 'password'; p.focus(); };
  $('#flog').onsubmit = async e => {
    e.preventDefault(); const er = $('#le'), bt = $('#lb'), f = $('#flog'); er.textContent = '';
    if (!$('#lu').value.trim() || !$('#ls').value) { er.textContent = 'Preencha usuário e senha'; return; }
    bt.disabled = true; bt.textContent = 'Entrando…';
    try { const r = await http('/cliente/login', { usuario: $('#lu').value.trim(), senha: $('#ls').value }); TK = r.token; ses.set({ t: TK }, $('#lm').checked); await telaPin(); return; }
    catch (x) { er.textContent = x.message || 'Não foi possível entrar'; f.classList.remove('shk'); void f.offsetWidth; f.classList.add('shk'); $('#ls').select(); }
    bt.disabled = false; bt.textContent = 'Entrar no PDV';
  };
  setTimeout(() => $('#lu')?.focus(), 50);
}
async function telaPin() {
  if (SUP) return entraSup();
  fecha(); ent('<p style="text-align:center;margin:6px 0">Carregando…</p>');
  let r;
  try { r = await http('/pdv/inicio'); }
  catch (e) {
    if (e.code === 'no_session') { TK = ''; ses.set(null); return telaLogin(); }
    if (semNet(e) && restaura()) { toast('Sem internet: usando os dados guardados neste aparelho'); return A.operador(); }
    return ent(`<h2>${e.code === 'nao_liberado' || e.code === 'sem_pdv' ? 'PDV não liberado' : 'Não deu para abrir'}</h2><p class="sb">${esc(e.message)}</p><div class="row"><button class="b g" data-a="sairLoja">Sair</button><span class="sp"></span><button class="b" data-a="tentar">Tentar de novo</button></div>`);
  }
  S.loja = r.loja.nome || S.loja || 'Minha loja';
  if (r.primeiro) return ent(`<h2>Primeiro acesso</h2><div class="sb">Crie o gerente da loja. Ele cadastra os vendedores depois, cada um com o próprio PIN.</div><div style="height:14px"></div>
    <label class="fl">Nome do gerente<input class="in" id="gn" autocomplete="off"></label>
    <div class="f2"><label class="fl">PIN (4 números)<input class="in" id="gp" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label><label class="fl">Repita o PIN<input class="in" id="gp2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label></div>
    <button class="b full" style="height:50px" data-a="primeiro">Criar e entrar</button>`);
  S.vends = r.usuarios.map(u => ({ id: u.id, n: u.nome, pap: u.pap, ativo: true }));
  ent(`<h2>Quem está no caixa?</h2><div class="sb">Toque no seu nome e digite o seu PIN.</div><div class="pvlst" style="margin-top:14px">${S.vends.map(v => `<button class="pvli" data-a="pin" data-id="${v.id}"><span class="av">${ini(v.n)}</span><span><b>${esc(v.n)}</b><small>${v.pap === 'gerente' ? 'Gerente' : 'Vendedor'}</small></span>${ic('chev', 'width="16" style="color:var(--m)"')}</button>`).join('')}</div>
  <div class="row" style="margin-top:10px"><button class="b g sm" data-a="sairLoja">Sair da loja</button></div>`);
}
/* suporte: entra direto, sem PIN */
async function entraSup() {
  fecha(); ent('<p style="text-align:center;margin:6px 0">Abrindo como Suporte Cinevegas…</p>');
  try { const r = await http('/pdv/suporte'); guardaOp(r.op); fecha(); await faz(carregar); toast('Você está no PDV como Suporte Cinevegas'); }
  catch (e) { if (e.code === 'no_session') { TK = ''; return telaLogin(); } ent(`<h2>Não deu para abrir</h2><p class="sb">${esc(e.message || 'Erro inesperado')}</p>`); }
}
async function entrar(uid, pin) {
  try { const r = await http('/pdv/entrar', { uid, pin }); guardaOp(r.op); lembraPin(uid, pin); fecha(); await faz(carregar); toast('Olá, ' + pn(r.usuario.nome) + '!'); }
  catch (e) {
    if (!semNet(e)) return erroPin(e.message);
    if (!(await pinLocal(uid, pin))) return erroPin(lsJ('bf_pdv_pins', {})[uid] ? 'PIN não confere' : 'Sem internet: essa pessoa ainda não entrou neste aparelho.');
    S.op = uid; fecha(); if (!S.prods.length) restaura(); else { nav(); ir(S.tab || 'vender'); } guardaCache(); toast('Olá, ' + pn(vn(uid)) + '! (sem internet)');
  }
}

/* ---------- dados do servidor no formato da tela ---------- */
function mapProd(p) {
  const O = p.opcoes, simples = O.length === 1 && !O[0].nome, E = o => o.estoque === null ? SC : o.estoque, x = p.extra || {};
  const vs = simples ? null : O.map(o => ({ n: o.nome, e: E(o), oid: o.id, cod: o.cod, sc: o.estoque === null }));
  return { id: p.id, n: p.nome, c: p.cat || 'Geral', p: R(p.preco_c), cod: (O.find(o => o.cod) || {}).cod || '', ncm: p.ncm, g: +x.garantia || 0, s: x.serie ? 1 : 0, d: x.discreto || '',
    orig: !!p.origem, vs, e: simples ? E(O[0]) : 0, oid: simples ? O[0].id : '', sc: simples && O[0].estoque === null, conf: O.some(o => o.conferir) };
}
const opcDe = oid => S.opc.get(oid);
function mapItem(i) { const o = opcDe(i.opcao), p = o && prod(o.pid); return { pid: o ? o.pid : i.prod, oid: i.opcao, n: p ? p.n : i.nome, d: p ? p.d : '', g: p ? p.g : 0, v: o ? o.v : '', q: i.qtd, p: R(i.preco_c), serie: i.serie || '' }; }
function mapVenda(v) {
  return { id: v.num, sid: v.id, t: v.t, op: v.op, vend: v.vend, cli: v.cli, canal: v.canal, st: v.st, sub: R(v.sub_c), desc: R(v.desc_c), tot: R(v.tot_c), its: v.itens.map(mapItem),
    pag: v.pags.map(x => ({ f: x.forma, v: R(x.valor_c), parc: x.parc, ...(x.rec_c > x.valor_c ? { rec: R(x.rec_c), troco: R(x.rec_c - x.valor_c) } : {}) })) };
}
const dia = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
async function carregar() {
  if (fila.length) { if (!S.prods.length) restaura(); return sincroniza(); }
  try { await carregarNet(); guardaCache(); status(); }
  catch (e) { if (!semNet(e) || !restaura()) throw e; toast('Sem internet: usando os dados guardados neste aparelho'); }
}
async function carregarNet() {
  const [de] = mes(-1);
  const [d, vs, cx, ct, oc, fi, em, pe] = await Promise.all([pdv('dados'), pdv('vendas', { de }), pdv('caixa/atual'), pdv('contas'), pdv('orcamentos'), pdv('fiado/movs'), pdv('estoque/movs'), pdv('pedidos')]);
  const cfg = d.cfg;
  Object.assign(S, { nicho: cfg.nicho, disc: cfg.nicho === 'sexshop', loja: cfg.nome || S.loja || 'Minha loja', op: d.eu.id, perm: cfg.perm,
    cfg: { larg: String(cfg.larg), rod: cfg.rod, zap: cfg.zap || '' },
    formas: Object.fromEntries(Object.entries(cfg.formas).map(([k, f]) => [k, { on: f.on, taxa: f.taxa_bp / 100, dias: f.dias }])) });
  S.lojaOn = d.loja_online && d.loja_online.slug ? d.loja_online : null;
  S.vends = d.usuarios.map(u => ({ ...(u.sup ? { sup: 1 } : {}), id: u.id, n: u.nome, tel: u.tel, pap: u.pap, com: u.com_bp / 100, meta: R(u.meta_c) || 1, ativo: u.ativo }));
  S.prods = d.produtos.map(mapProd);
  S.opc = new Map(); S.prods.forEach(p => (p.vs || [{ oid: p.oid, n: '' }]).forEach(o => S.opc.set(o.oid, { pid: p.id, v: o.n })));
  S.cats = [...new Set(S.prods.map(p => p.c))].sort();
  if (!S.cats.length) S.cats = ['Geral'];
  if (!S.cats.includes(S.cat)) S.cat = 'Todos';
  S.clis = d.clientes.map(c => ({ id: c.id, n: c.nome, tel: c.tel, vend: c.vend, lim: R(c.lim_c), ult: c.ult || 0, doc: c.doc || '', nasc: c.nasc || '', email: c.email || '', ender: c.ender || '', site: c.site || 0 }));
  S.vendas = vs.vendas.filter(v => v.st === 'ok').map(mapVenda).sort((a, b) => a.t - b.t);
  S.caixa = cx.caixa ? { aberto: true, id: cx.caixa.id, ini: R(cx.caixa.inicial_c), desde: cx.caixa.aberto_t, op: cx.caixa.op_abre, ult: S.cxUlt,
    mov: cx.movs.map(m => ({ t: m.tipo, v: R(m.valor_c), f: m.forma, obs: m.obs, h: m.t })) } : { aberto: false, ult: S.cxUlt };
  S.contas = ct.contas.map(k => ({ id: k.id, d: k.descr, fo: k.fo || '—', c: k.cat || 'Outros', v: R(k.valor_c), venc: dia(k.venc), pago: k.pago_t || 0, rep: !!k.rep }));
  S.orcs = oc.orcamentos.map(o => ({ id: o.num, sid: o.id, cli: o.cli, t: o.t, its: o.itens.map(mapItem), sub: R(o.sub_c), desc: R(o.desc_c), tot: R(o.tot_c), val: o.val_dias, st: o.st, vend: o.vend, por: o.por, venda: o.venda }));
  S.fiado = fi.movs.map(m => m.tipo === 'compra' ? { cli: m.cli, t: m.t, tipo: 'compra', v: R(m.valor_c), venc: m.venc, desc: m.vnum ? 'Venda nº ' + m.vnum : 'Compra no balcão' } : { cli: m.cli, t: m.t, tipo: 'pag', v: R(m.valor_c), f: m.tipo === 'estorno' ? '' : 'pix' });
  S.movs = em.movs.filter(m => m.tipo === 'entrada' || m.tipo === 'correcao').map(m => { const o = opcDe(m.opcao) || {}; return { pid: o.pid, t: m.t, tipo: m.tipo === 'entrada' ? 'ent' : 'cor', txt: (o.v ? o.v + ' ' : '') + (m.qtd > 0 ? '+' : '') + m.qtd, obs: m.obs, por: m.usuario }; }).reverse();
  mapPeds(pe.pedidos);
  S.seq = Math.max(0, ...S.vendas.map(v => +v.id || 0)); S.rel = null;
  $('#ent')?.remove(); nav(); ir(S.tab || 'vender');
}
/* pedidos do site: cliente cadastrado pelo telefone; se não tiver, fica só com o nome e o telefone do pedido */
const PST2 = { novo: 'novo', separando: 'sep', ok: 'ok' };
function mapPeds(L) {
  S.pclis = []; const hoje = new Date().setHours(0, 0, 0, 0);
  S.peds = L.filter(x => PST2[x.st] && (x.st !== 'ok' || x.t >= hoje)).map(x => {
    let c = (x.cli && S.clis.find(k => k.id === x.cli)) || (x.tel && S.clis.find(k => k.tel && k.tel.slice(-8) === x.tel.slice(-8)));
    if (!c) { c = { id: 'ped:' + x.id, n: x.nome || 'Cliente do site', tel: x.tel || '', vend: null, novo: true }; S.pclis.push(c); }
    return { id: '#' + x.num, sid: x.id, vend: x.vend || '', cli: c.id, its: x.itens.map(mapItem), tot: R(x.tot_c), h: x.t, st: PST2[x.st], ent: esc((x.entrega || {}).end || 'A combinar'), pag: 'Combinar no WhatsApp', falta: x.itens.some(i => i.falta) };
  });
}
/* confere pedidos novos a cada 45 s (sem recarregar o resto) */
let nPed = -1;
setInterval(async () => {
  if (!OP || document.hidden || S.ocup || offline()) return;
  try {
    const r = await pdv('pedidos'); mapPeds(r.pedidos);
    const n = S.peds.filter(p => p.st === 'novo').length;
    if (nPed >= 0 && n > nPed) toast('Novo pedido do site');
    nPed = n; nav(); if (S.tab === 'pedidos' && !$('#sh')) ir('pedidos');
  } catch (e) { }
}, 45000);
const oidDe = i => { const p = prod(i.pid); return p ? (p.vs ? (p.vs.find(x => x.n === i.v) || {}).oid : p.oid) : i.oid; };
const itensDe = L => L.map(i => ({ opcao: oidDe(i) || i.oid, qtd: i.q, serie: i.serie || '' }));

/* cliente: a última compra vem do servidor (o histórico carregado é só de 2 meses) */
const cliInfo0 = cliInfo;
cliInfo = function () { const m = cliInfo0(); S.clis.forEach(c => { if (c.ult && m[c.id] && c.ult > m[c.id].ult) m[c.id].ult = c.ult; }); return m; };
/* venda forçada com estoque zerado: o servidor também precisa saber */
const addItem0 = addItem;
addItem = function (p, v, serie, forca) { if (forca) S.cart.forcou = true; return addItem0(p, v, serie, forca); };

/* ---------- venda ---------- */
finalizar = function () {
  faz(async () => {
    const T = totais(), c = cl(S.cart.cli), o = S.cart.orc ? S.orcs.find(x => x.id == S.cart.orc) : null;
    const body = { cli: c ? c.id : null, vend: S.pg.vend || credito(), itens: itensDe(S.cart.its), desc_c: C(T.desc), orc: o ? o.sid : '', pedido: S.cart.ped || '', forca: !!S.cart.forcou, aut: T.desc ? S.autPin || '' : '',
      pags: S.pg.list.map(p => ({ forma: p.f, valor_c: C(p.v), parc: p.parc || 1, rec_c: C(p.rec || 0) })) };
    body.novo_id = rid(14);
    let r;
    try { const x = await muda('venda/finalizar', body, () => fin0()); if (x.off) return; r = x.r; }
    catch (e) {
      if (e.code === 'estoque') return modal(`<h3>Estoque mudou</h3><div class="sb" style="margin-top:6px">Alguém vendeu enquanto isso. No sistema agora:</div><div class="pvlst">${e.falta.map(f => `<div class="pvli"><span><b>${esc(f.nome)}</b><small>tem ${f.tem} livre${f.reservado ? ' (' + f.reservado + ' reservado para pedido do site)' : ''}, a venda leva ${f.pede}</small></span></div>`).join('')}</div><p class="sb">Se as peças estão aqui no balcão, dá para vender. O produto fica marcado com <b>Conferir estoque</b>.</p><div class="row"><button class="b g" data-a="pgVolta">Voltar</button><button class="b sp" data-a="pgForca">Vender assim mesmo</button></div>`);
      if (e.code === 'pin_gerente') { S.ultAut = null; return A.autoriza('Autorização para desconto', 'Só o dono ou o gerente pode dar desconto.', () => finalizar()); }
      S.pg.list.pop(); modalPg(); throw e;
    }
    const vinc = r.vinculou && c;
    S.cart = { its: [], cli: null, desc: { t: 'v', v: 0 } }; S.pg = null; S.cupDisc = S.disc;
    await carregar();
    cupom(S.vendas.find(x => x.sid === r.venda.id) || mapVenda(r.venda));
    if (vinc) setTimeout(() => toast(pn(c.n) + ' agora é cliente de ' + pn(vn(r.venda.vend))), 400);
  });
};

Object.assign(A, {
  /* WhatsApp do usuário: mostra o link dele na loja online */
  utPoe(d) { $('#ut').value = fone(String(d.t).replace(/^55(?=\d{10,11}$)/, '')); A.utLink(); },
  utLink() { const e = $('#utl'), t = $('#ut'); if (!e || !t) return; const l = linkVend(t.value);
    e.innerHTML = l ? `<div class="banner" style="margin:0 0 12px"><div style="flex:1;min-width:0"><b>Link de ${esc(pn(l.nome))} na loja online</b><span class="mono" style="word-break:break-all;font-size:12px">${esc(l.url)}</span><br><small>Quem compra por esse link fala direto com ${esc(pn(l.nome))}, e o pedido conta para essa pessoa.</small></div><button class="b g sm" data-a="utCopia" data-u="${esc(l.url)}">Copiar</button></div>`
      : t.value.replace(/\D/g, '').length >= 10 ? '<div class="sb" style="margin:-4px 0 12px">Esse número não está entre os vendedores da loja online. Cadastre-o na Minha loja para ter um link próprio.</div>' : ''; },
  utCopia(d) { navigator.clipboard.writeText(d.u).then(() => toast('Link copiado'), () => toast('Não deu para copiar')); },
  /* pedidos do site */
  pedSep(d) { const p = S.peds.find(x => x.id == d.id); faz(async () => { await pdv('pedido/separar', { id: p.sid }); mapPeds((await pdv('pedidos')).pedidos); ir('pedidos'); modalPed(d.id); }); },
  pedRec(d) { const p = S.peds.find(x => x.id == d.id); if (!confirm('Recusar o pedido ' + p.id + '? O estoque reservado volta para a loja. Avise a cliente no WhatsApp.')) return;
    faz(async () => { await pdv('pedido/recusar', { id: p.sid }); fecha(); mapPeds((await pdv('pedidos')).pedidos); nav(); ir('pedidos'); toast('Pedido recusado'); }); },
  pedOk(d) {
    const p = S.peds.find(x => x.id == d.id), c = cl(p.cli);
    if (S.cart.its.length && !confirm('Trocar a venda atual por este pedido?')) return;
    S.cart = { its: p.its.map(i => ({ ...i })), cli: c && !c.novo ? c.id : null, desc: { t: 'v', v: 0 }, ped: p.sid, pvend: p.vend };
    fecha(); ir('vender'); toast(c && c.novo ? 'Pedido carregado. Cadastre ' + pn(c.n) + ' se quiser e cobre.' : 'Pedido carregado. Confira e cobre.');
  },
  /* sem internet: situação e envio manual */
  sincAgora() {
    const n = fila.length, quando = S.cacheEm ? new Date(S.cacheEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const nome = r => ({ 'venda/finalizar': 'Venda', 'cliente/salvar': 'Cliente nova', 'fiado/receber': 'Recebimento de fiado', 'caixa/abrir': 'Abertura do caixa', 'caixa/mov': 'Sangria / reforço', 'caixa/fechar': 'Fechamento do caixa' })[r] || r;
    const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    modal(`<h3>${navigator.onLine === false || semServ ? 'Sem internet' : n ? 'Para enviar' : 'Tudo em dia'}</h3><div class="sb">${n ? n + (n == 1 ? ' operação guardada' : ' operações guardadas') + ' neste aparelho. Ela' + (n == 1 ? '' : 's') + ' vai' + (n == 1 ? '' : 'o') + ' sozinha' + (n == 1 ? '' : 's') + ' quando a internet voltar.' : 'Tudo o que foi feito já está no servidor.'}${quando && (navigator.onLine === false || semServ) ? ' Dados de ' + quando + '.' : ''}</div>
    ${n ? `<div class="pvlst" style="margin-top:12px">${fila.slice(0, 30).map(x => `<div class="pvli"><span><b>${nome(x.rota)}</b><small>${hora(x.t)}${x.body.pags ? ' · ' + brl(R(x.body.pags.reduce((a, p) => a + p.valor_c, 0))) : x.body.valor_c ? ' · ' + brl(R(x.body.valor_c)) : ''}</small></span></div>`).join('')}</div>` : ''}
    ${falhas.length ? `<div class="sec" style="margin-top:14px">Não entraram no servidor</div><div class="pvlst">${falhas.map((x, i) => `<div class="pvli"><span><b>${nome(x.rota)} · ${hora(x.t)}</b><small>${esc(x.erro)}</small></span><button class="b g sm" data-a="falhaTira" data-i="${i}">Descartar</button></div>`).join('')}</div><p class="sb">Confira com a gerência e lance de novo se precisar.</p>` : ''}
    <div class="row"><span class="sp"></span><button class="b g" data-a="fecha">Fechar</button>${n ? '<button class="b" data-a="sincVai">Sincronizar agora</button>' : ''}</div>`);
  },
  sincVai() { fecha(); sincroniza(true); },
  falhaTira(d) { if (!confirm('Descartar este item? Ele não vai para o servidor.')) return; falhas.splice(+d.i, 1); guardaFila(); status(); A.sincAgora(); },
  /* entrada */
  tentar() { telaPin(); },
  sairLoja() { if (SUP) { if (OP) http('/pdv/sair', { op: OP }).catch(() => { }); guardaOp(''); return window.close(); } if (OP) http('/pdv/sair', { op: OP }).catch(() => { }); TK = ''; ses.set(null); guardaOp(''); telaLogin(); },
  primeiro() {
    const n = $('#gn').value.trim(), p = $('#gp').value, p2 = $('#gp2').value;
    if (n.length < 2) return toast('Digite o nome'); if (!/^\d{4}$/.test(p)) return toast('O PIN precisa ter 4 números'); if (p !== p2) return toast('Os PINs não conferem');
    faz(async () => { const r = await http('/pdv/primeiro', { nome: n, pin: p }); guardaOp(r.op); await carregar(); toast('Bem-vindo, ' + pn(n) + '!'); });
  },
  operador() {
    modal(`<h3>Quem está no caixa?</h3><div class="sb">Cada pessoa entra com o próprio PIN.</div><div class="pvlst">${S.vends.filter(v => v.ativo !== false).map(v => `<button class="pvli" data-a="pin" data-id="${v.id}"><span class="av">${ini(v.n)}</span><span><b>${esc(v.n)}</b><small>${v.id == S.op ? 'No caixa agora' : 'Toque para entrar'}</small></span></button>`).join('')}</div>
    <div class="row"><button class="b g sm" data-a="sairLoja">Sair da loja</button><span class="sp"></span><button class="b g sm" data-a="fecha">Fechar</button></div>`);
  },
  pin(d) { S.pinv = d.id; S.pinx = ''; S.pinmode = null; const v = S.vends.find(x => x.id == d.id); modal(`<div class="c" style="text-align:center"><span class="av" style="width:54px;height:54px;font-size:20px;margin:0 auto">${ini(v.n)}</span><h3 style="margin-top:10px">${esc(v.n)}</h3><div class="sb">Digite o seu PIN</div></div>${teclado()}`); },
  autoriza(tit, txt, cb) { S.pinmode = cb; S.pinx = ''; modal(`<div style="text-align:center"><span class="av" style="width:54px;height:54px;margin:0 auto;background:var(--c2);color:var(--ya)">${ic('lock', 'width="24"')}</span><h3 style="margin-top:10px">${tit}</h3><div class="sb">${txt}</div><div class="sb" style="margin-top:4px">Digite o PIN de um gerente.</div></div>${teclado()}`); },
  pk(d) {
    if (d.k == '⌫') S.pinx = S.pinx.slice(0, -1); else if (S.pinx.length < 4) S.pinx += d.k;
    document.querySelectorAll('#pdots i').forEach((e, i) => e.classList.toggle('on', i < S.pinx.length));
    if (S.pinx.length < 4) return;
    const pin = S.pinx; S.pinx = '';
    if (typeof S.pinmode == 'function') {
      if (offline()) return (async () => { let okp = false; for (const g of S.vends.filter(v => v.pap === 'gerente' && v.ativo !== false)) if (await pinLocal(g.id, pin)) okp = true;
        if (!okp) return erroPin('PIN não confere. Sem internet, vale o PIN de um gerente que já entrou neste aparelho.');
        const f = S.pinmode; S.pinmode = null; S.autPin = pin; f(); })();
      const f = S.pinmode; S.pinmode = null; S.autPin = pin; return f();
    }
    entrar(S.pinv, pin);
  },
  pgVolta() { S.pg.list.pop(); modalPg(); },
  pgForca() { S.cart.forcou = true; finalizar(); },

  /* clientes */
  salvaCli(d) {
    const n = $('#nn').value.trim(), t = $('#nt').value.replace(/\D/g, '').replace(/^55/, ''), vend = $('#nv').value || null;
    if (n.length < 2) return toast('Digite o nome'); if (t.length < 10) return toast('Digite o WhatsApp com DDD');
    if (S.clis.some(c => c.tel == t)) return toast('Já existe cliente com esse WhatsApp');
    const dc = ($('#nd') ? $('#nd').value : '').replace(/\D/g, '');
    if (dc && !docValido(dc)) return toast('CPF ou CNPJ inválido'); if (dc && S.clis.some(c => c.doc == dc)) return toast('Já existe cliente com esse CPF/CNPJ');
    const nid = rid(12);
    faz(async () => {
      const x = await muda('cliente/salvar', { nome: n, tel: t, vend, novo_id: nid, ...(dc ? { doc: dc } : {}) }, () => { S.clis.push({ id: nid, n, tel: t, vend, lim: 0, ult: 0, doc: dc }); toast('Cliente cadastrada'); if (d.v) { S.cart.cli = nid; fecha(); if (S.tab == 'vender') rCart(); } else { fecha(); ir('clientes'); } });
      if (x.off) return; const r = x.r; await carregar(); toast('Cliente cadastrada');
      if (d.v) { S.cart.cli = r.cliente.id; fecha(); if (S.tab == 'vender') rCart(); } else { fecha(); ir('clientes'); } });
  },
  setVend(id, v, sel) {
    const c = cl(id); if (sel) sel.value = c.vend || ''; if ((c.vend || '') == (v || '')) return;
    comPin('Trocar vendedor da cliente', `${esc(c.n)}: de <b>${c.vend ? esc(vn(c.vend)) : 'sem vendedor'}</b> para <b>${v ? esc(vn(v)) : 'sem vendedor'}</b>.`, c.vend ? 'vend' : '', async aut => {
      await pdv('cliente/salvar', { id, nome: c.n, tel: c.tel, vend: v || null, aut }); fecha(); await carregar(); toast(v ? 'Agora as compras dela contam para ' + pn(vn(v)) : 'Cliente sem vendedor'); });
  },
  libOk() {
    const id = $('#lc').value, v = num($('#ll').value), c = cl(id);
    comPin('Liberar fiado', 'Definir limite de fiado precisa da gerência.', 'fiado', async aut => {
      await pdv('cliente/salvar', { id, nome: c.n, tel: c.tel, lim_c: C(v), aut }); fecha(); await carregar(); toast(v ? 'Fiado de ' + pn(c.n) + ': ' + brl(v) : 'Fiado desligado'); });
  },
  rfOk(d) {
    const c = cl(d.id), v = r2(num($('#rv').value)); if (!v) return toast('Digite o valor'); if (v > fiadoInfo(c.id).saldo + .001) return toast('Maior que o saldo');
    faz(async () => { const x = await muda('fiado/receber', { cli: c.id, valor_c: C(v), forma: S.rf2 }, () => D0.rfOk(d)); if (x.off) return; fecha(); await carregar(); toast('Recebido ' + brl(v) + ' · entrou no caixa'); });
  },

  /* estoque e produtos */
  estOk(d) {
    const p = prod(d.id), L = p.vs || [p], em = S.em, obs = $('#eo').value.trim();
    const vals = [...document.querySelectorAll('[data-ei]')].filter(i => i.value.trim() !== '').map(i => [+i.dataset.ei, Math.round(num(i.value))]).filter(([, n]) => em == 'cor' || n > 0);
    if (!vals.length) return toast('Digite alguma quantidade');
    const vai = async aut => { for (const [k, n] of vals) await pdv('estoque/mov', { opcao: L[k].oid, tipo: em == 'ent' ? 'entrada' : 'correcao', qtd: n, obs, aut }); fecha(); await carregar(); toast(em == 'ent' ? 'Entrada registrada' : 'Estoque corrigido'); };
    em == 'cor' ? comPin('Corrigir estoque', 'Correção de estoque precisa da gerência.', 'estoque', vai) : faz(() => vai(''));
  },
  salvaProd(d) {
    const n = $('#pn').value.trim(), pr = num($('#pp').value), cod = $('#pb').value.trim(), ops = [...new Set($('#po').value.split(',').map(x => x.trim()).filter(Boolean))];
    if (n.length < 2) return toast('Digite o nome'); if (!pr) return toast('Digite o preço');
    const p = d.id ? prod(d.id) : null;
    const opcoes = ops.length ? ops.map(o => { const x = p && p.vs && p.vs.find(y => y.n == o); return { id: x ? x.oid : '', nome: o, cod: x ? x.cod : '', controla: x ? !x.sc : true }; })
      : [{ id: p && !p.vs ? p.oid : '', nome: '', cod, controla: p && !p.vs ? !p.sc : true }];
    const extra = { serie: $('#ps') ? $('#ps').checked : !!(p && p.s), garantia: $('#pg') ? $('#pg').value.trim() : (p && p.g) || '', discreto: $('#pd') ? $('#pd').value.trim() : (p && p.d) || '' };
    faz(async () => { await pdv('produto/salvar', { id: d.id || '', nome: n, preco_c: C(pr), cat: $('#pc').value.trim(), ncm: (p && p.ncm) || '', extra, opcoes }); fecha(); await carregar(); ir('produtos'); toast('Produto salvo'); });
  },

  /* financeiro */
  salvaConta() {
    const d = $('#kd').value.trim(), v = num($('#kv').value), t = $('#kt').value;
    if (d.length < 2) return toast('Digite a descrição'); if (!v) return toast('Digite o valor'); if (!t) return toast('Escolha o vencimento');
    faz(async () => { await pdv('conta/salvar', { descr: d, fo: $('#kf').value.trim(), cat: $('#kc').value, valor_c: C(v), venc: t, rep: $('#kr').checked }); fecha(); await carregar(); ir('pagar'); toast('Conta cadastrada'); });
  },
  pagarK(d) {
    const k = S.contas.find(x => x.id == d.id); if (!confirm('Marcar "' + k.d + '" (' + brl(k.v) + ') como paga?')) return;
    faz(async () => { await pdv('conta/pagar', { id: k.id }); await carregar(); toast('Conta paga' + (k.rep ? ' · a do próximo mês já foi criada' : '')); });
  },
  abrirOk() { const v = num($('#ci').value); faz(async () => { const x = await muda('caixa/abrir', { inicial_c: C(v) }, () => D0.abrirOk()); if (x.off) return; fecha(); await carregar(); toast('Caixa aberto'); }); },
  movOk(d) {
    const v = num($('#mv').value), obs = $('#mo').value.trim(); if (!v) return toast('Digite o valor');
    if (d.t == 'sangria' && v > cxResumo().gaveta) return toast('Não há esse valor na gaveta');
    faz(async () => { const x = await muda('caixa/mov', { tipo: d.t, valor_c: C(v), obs, aut: S.autPin || '' }, () => D0.movOk(d)); if (x.off) return; fecha(); await carregar(); });
  },
  fecharOk() {
    const v = $('#cc').value; if (!v) return toast('Digite o dinheiro contado');
    faz(async () => { const x = await muda('caixa/fechar', { contado_c: C(num(v)) }, () => { D0.fecharOk(); S.cxUlt = S.caixa.ult; }); if (x.off) return; const r = x.r; S.cxUlt = { h: Date.now(), op: S.op, tot: R(r.vendas.t), dif: R(r.diferenca_c) }; fecha(); await carregar(); toast('Caixa fechado'); });
  },

  /* orçamentos */
  salvaOrc() {
    const c = cl(S.cart.cli); if (!c) { toast('Escolha a cliente do orçamento'); return modalCliVenda(); }
    const T = totais();
    faz(async () => {
      const r = await pdv('orcamento/salvar', { cli: c.id, vend: credito(), itens: itensDe(S.cart.its), desc_c: C(T.desc), aut: T.desc ? S.autPin || '' : '' });
      S.cart = { its: [], cli: null, desc: { t: 'v', v: 0 } }; A.fechaCart(); await carregar(); modalOrc(r.orcamento.num); toast('Orçamento nº ' + r.orcamento.num + ' salvo');
    });
  },
  orcCanc(d) {
    const o = S.orcs.find(x => x.id == d.id); if (!confirm('Cancelar o orçamento nº ' + o.id + '?')) return;
    faz(async () => { await pdv('orcamento/cancelar', { id: o.sid }); await carregar(); modalOrcs(o.cli); toast('Orçamento cancelado'); });
  },

  /* usuários */
  salvaUser(d) {
    const n = $('#un').value.trim(), pin = $('#up').value.trim(), com = num($('#uc').value), meta = num($('#um').value), ativo = $('#ua') ? $('#ua').checked : true, pap = S.upap, tel = $('#ut') ? $('#ut').value.replace(/\D/g, '') : (S.vends.find(v => v.id == d.id) || {}).tel || '';
    if (tel && tel.length < 10) return toast('WhatsApp incompleto: use DDD + número');
    if (n.length < 2) return toast('Digite o nome');
    if ((!d.id || pin) && !/^\d{4}$/.test(pin)) return toast('O PIN precisa ter 4 números');
    if (com > 50) return toast('Comissão alta demais');
    comPin(d.id ? 'Salvar usuário' : 'Criar usuário', 'Só a gerência cria e edita usuários.', null, async aut => {
      await pdv('usuario/salvar', { id: d.id || '', nome: n, pap, pin, tel, com_bp: Math.round(com * 100), meta_c: C(meta), ativo, aut }); fecha(); await carregar(); ir('vendedores');
      toast(d.id ? 'Usuário atualizado' : pn(n) + ' já pode entrar com o PIN');
    });
  },

  /* configurações (só gerente) */
  cfgMuda(k, v) {
    const [a, b, c] = k.split('.'), x = {};
    if (a == 'formas') { const f = { ...S.formas[b], [c]: v }; x.formas = { [b]: { on: f.on, taxa_bp: Math.round(f.taxa * 100), dias: f.dias } }; } else x[a] = v;
    faz(async () => { try { await pdv('config/salvar', { cfg: x }); toast('Salvo'); } finally { await carregar(); } });
  },
  perm(k, el) {
    const v = el.checked; el.checked = !v;
    comPin('Mudar permissão', 'Só a gerência muda estas regras.', null, async aut => { await pdv('config/salvar', { cfg: { perm: { [k]: v ? 1 : 0 } }, aut }); fecha(); await carregar(); toast('Permissão atualizada'); });
  },
});

/* ---------- relatórios de qualquer período (vêm do servidor) ---------- */
const vPainel0 = vPainel, dias0 = desenhaDias;
S.rper = S.rper || 'mes';
const PERS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['mesp', 'Mês passado'], ['ano', '12 meses'], ['per', 'Período']];
const dIn = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function faixa() {
  const h = hoje0(), n = new Date();
  if (S.rper === 'hoje') return [h, h + DIA, 'hoje', 'ontem'];
  if (S.rper === '7d') return [h - 6 * DIA, h + DIA, 'nos últimos 7 dias', '7 dias antes'];
  if (S.rper === 'mesp') { const [a, b] = mes(-1); return [a, b, 'em ' + MESES[new Date(a).getMonth()], 'mês anterior']; }
  if (S.rper === 'ano') return [new Date(n.getFullYear() - 1, n.getMonth() + 1, 1).getTime(), h + DIA, 'nos últimos 12 meses', '12 meses antes'];
  if (S.rper === 'per' && S.rde && S.rate) return [dia(S.rde), dia(S.rate) + DIA, 'de ' + dt(dia(S.rde)) + ' a ' + dt(dia(S.rate)), 'período anterior'];
  const [a] = mes(0); return [a, h + DIA, 'em ' + MESES[n.getMonth()] + ' até agora', 'mês passado'];
}
async function buscaRel() {
  const [de, ate] = faixa(), k = de + '-' + ate;
  if (S.relBusca === k) return; S.relBusca = k;
  try { const r = await pdv('relatorio', { de, ate }); S.rel = { k, r }; S.relErro = ''; }
  catch (e) { S.relErro = e.message; S.rel = { k, off: true }; }
  S.relBusca = ''; if (S.tab === 'painel') ir('painel');
}
vPainel = function () {
  const [de, ate, quando, contra] = faixa(), k = de + '-' + ate, X = S.rel && S.rel.k === k ? S.rel : null;
  const cab = `<div class="pvt"><div><h1>Relatórios</h1><p class="sb">Vendas ${quando}${X && X.r ? '' : ''}</p></div>
  <div class="row" style="gap:8px"><div class="pvseg pvsegw">${PERS.map(([p, n]) => `<button class="${S.rper == p ? 'on' : ''}" data-a="rper" data-p="${p}">${n}</button>`).join('')}</div>
  ${X && X.r ? `<button class="b g sm" data-a="relCsv">${ic('down', 'width="16"')} Planilha</button>` : ''}</div></div>
  ${S.rper === 'per' ? `<div class="row" style="gap:8px;margin:-4px 0 12px"><label class="fl" style="margin:0">De<input class="in" type="date" id="rde" value="${S.rde || dIn(hoje0() - 30 * DIA)}"></label><label class="fl" style="margin:0">Até<input class="in" type="date" id="rat" value="${S.rate || dIn(hoje0())}"></label><button class="b sm" data-a="relPer" style="align-self:flex-end">Ver</button></div>` : ''}`;
  if (S.rper === 'per' && !(S.rde && S.rate)) return cab + '<div class="empty">Escolha as datas e toque em Ver.</div>';
  if (!X) { buscaRel(); return cab + '<div class="empty">Carregando os números…</div>'; }
  if (X.off) { /* sem internet: os números do aparelho (este mês e o passado) */
    return cab + `<div class="banner pe" style="margin-bottom:12px"><div style="flex:1"><b>Sem internet</b>Mostrando os números guardados neste aparelho (este mês e o passado). ${esc(S.relErro || '')}</div><button class="b g sm" data-a="relDeNovo">Tentar de novo</button></div>` + vPainel0().replace(/^[\s\S]*?<div class="stats">/, '<div class="stats">');
  }
  const r = X.r, t = r.tot, a = r.ant, f = R(t.f), pf = R(a.f), tk = t.n ? f / t.n : 0, ptk = a.n ? pf / a.n : 0;
  const liq = R(r.formas.reduce((x, y) => x + y.liq, 0)), ft = r.formas.reduce((x, y) => x + y.f, 0) || 1;
  const pm = r.prods.slice(0, 8), pmx = pm[0] ? pm[0].f : 1;
  const can = Object.fromEntries(r.canais.map(c => [c.canal, R(c.f)]));
  const vs = r.vends.map(v => { const u = S.vends.find(x => x.id === v.vend) || { n: 'Usuário removido', com: 0 }; return { n: u.n, f: R(v.f), q: v.n, com: R(v.f) * (u.com || 0) / 100 }; }).sort((x, y) => y.f - x.f);
  const pico = r.horas.slice().sort((x, y) => y.f - x.f).slice(0, 3).filter(x => x.n);
  const D = (x, y) => delta(x, y, contra);
  return cab + `<div class="stats">
   <div class="stat"><span>Faturamento</span><b>${brl(f)}</b>${D(f, pf)}</div>
   <div class="stat"><span>Vendas</span><b>${t.n}</b>${D(t.n, a.n)}</div>
   <div class="stat"><span>Ticket médio</span><b>${brl(tk)}</b>${D(tk, ptk)}</div>
   <div class="stat"><span>Clientes atendidas</span><b>${t.c}</b>${D(t.c, a.c)}</div></div>
  <div class="stats" style="margin-top:10px">
   <div class="stat"><span>Líquido (depois das taxas)</span><b>${brl(liq)}</b><span class="pvd nt">taxas: ${brl(f - liq)}</span></div>
   <div class="stat"><span>Descontos dados</span><b>${brl(R(t.d))}</b><span class="pvd nt">${f ? (R(t.d) / (f + R(t.d)) * 100).toFixed(1).replace('.', ',') : 0}% do bruto</span></div>
   <div class="stat"><span>Canceladas</span><b>${r.canc.n}</b><span class="pvd nt">${brl(R(r.canc.f))}</span></div>
   <div class="stat"><span>Clientes novas</span><b>${r.clientes_novos}</b><span class="pvd nt">cadastradas no período</span></div></div>
  <div class="card" style="margin-top:12px"><div class="row"><h2>${S.rper === 'hoje' ? 'Vendas por hora' : S.rper === 'ano' ? 'Vendas por mês' : 'Vendas por dia'}</h2><span class="sp"></span><span class="sb">${pico.length ? 'Mais movimento: ' + pico.map(x => x.h + 'h').join(', ') : ''}</span></div><div class="pvchart" id="chd"></div></div>
  <div class="grid g3">
   <div class="card"><h2 style="margin-bottom:14px">Mais vendidos</h2><div class="pvhb">${pm.map(x => `<div class="pvhr"><div class="row"><span>${esc(x.nome)}</span><span>${brl(R(x.f))}</span></div><div class="pvtr"><i style="width:${x.f / pmx * 100}%"></i></div><small>${x.q} ${x.q == 1 ? 'unidade' : 'unidades'}</small></div>`).join('') || '<div class="empty">Sem vendas.</div>'}</div></div>
   <div class="card"><h2 style="margin-bottom:14px">Formas de pagamento</h2><div class="pvhb">${r.formas.slice().sort((x, y) => y.f - x.f).map(x => `<div class="pvhr"><div class="row"><span>${(FORMAS[x.forma] || { n: x.forma }).n}</span><span>${Math.round(x.f / ft * 100)}%</span></div><div class="pvtr"><i style="width:${x.f / ft * 100}%"></i></div><small>${brl(R(x.f))}${x.liq !== x.f ? ' · líquido ' + brl(R(x.liq)) : ''}</small></div>`).join('') || '<div class="empty">Sem vendas.</div>'}</div></div>
   <div class="card"><h2 style="margin-bottom:14px">De onde vieram</h2><div class="pvhb">${[['Balcão (PDV)', can.balcao || 0], ['Catálogo online', can.catalogo || 0]].map(([n, v]) => `<div class="pvhr"><div class="row"><span>${n}</span><span>${brl(v)}</span></div><div class="pvtr"><i style="width:${f ? v / f * 100 : 0}%"></i></div><small>${f ? Math.round(v / f * 100) : 0}% do faturamento</small></div>`).join('')}</div>
    <div class="sec" style="margin:22px 0 10px">Vendedores</div>${vs.map((v, i) => `<div class="row" style="margin-bottom:8px;flex-wrap:nowrap"><span class="av" style="width:28px;height:28px;font-size:11px">${i + 1}º</span><span style="flex:1;min-width:0"><b style="font-size:13.5px">${esc(v.n)}</b><small class="sb" style="display:block">${v.q} ${v.q == 1 ? 'venda' : 'vendas'} · comissão ${brl(v.com)}</small></span><span style="font:700 13px ui-monospace,monospace">${brl(v.f)}</span></div>`).join('') || '<div class="empty">Sem vendas.</div>'}</div>
  </div>`;
};
desenhaDias = function () {
  const el = $('#chd'), X = S.rel; if (!el) return;
  if (!X || !X.r) return dias0();
  const r = X.r, [de, ate] = faixa(), sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  let data;
  if (S.rper === 'hoje') data = Array.from({ length: 24 }, (_, h) => { const x = r.horas.find(y => y.h === h) || { f: 0, n: 0 }; return { v: R(x.f), n: x.n, lab: h % 3 ? '' : h + 'h', tip: h + 'h às ' + (h + 1) + 'h', fut: de + h * 3600e3 > Date.now() }; });
  else if (S.rper === 'ano') { const m = {}; r.dias.forEach(x => { const d = new Date(x.t), k = d.getFullYear() * 12 + d.getMonth(); (m[k] = m[k] || { v: 0, n: 0 }); m[k].v += R(x.f); m[k].n += x.n; });
    const d0 = new Date(de); data = Array.from({ length: 12 }, (_, i) => { const k = d0.getFullYear() * 12 + d0.getMonth() + i, x = m[k] || { v: 0, n: 0 }; return { ...x, lab: MESES[k % 12].slice(0, 3), tip: MESES[k % 12] + ' de ' + Math.floor(k / 12) }; }); }
  else { const nd = Math.min(400, Math.round((ate - de) / DIA)), mp = {}; r.dias.forEach(x => mp[Math.round((x.t - de) / DIA)] = x);
    data = Array.from({ length: nd }, (_, i) => { const t = de + i * DIA, x = mp[i] || { f: 0, n: 0 }, d = new Date(t); return { v: R(x.f), n: x.n, lab: nd <= 10 || d.getDate() === 1 || (d.getDate() % 5 === 0 && nd <= 62) ? String(d.getDate()) : '', tip: dt(t) + ' · ' + sem[d.getDay()], fut: t > Date.now() }; }); }
  barras(el, data);
};
/* planilha do relatório (abre no Excel / Google Planilhas) */
function csv(L) { return '\ufeff' + L.map(r => r.map(c => { const v = typeof c === 'number' ? String(c).replace('.', ',') : String(c ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n'); }
Object.assign(A, {
  rper(d) { S.rper = d.p; ir('painel'); },
  relPer() { const a = $('#rde').value, b = $('#rat').value; if (!a || !b) return toast('Escolha as duas datas'); if (a > b) return toast('A data inicial vem antes da final'); S.rde = a; S.rate = b; ir('painel'); },
  relDeNovo() { S.rel = null; ir('painel'); },
  relCsv() {
    const r = S.rel.r, [de, ate, quando] = faixa();
    const L = [['Relatório ' + S.loja, quando], [], ['Faturamento', R(r.tot.f)], ['Vendas', r.tot.n], ['Ticket médio', r.tot.n ? +(R(r.tot.f) / r.tot.n).toFixed(2) : 0], ['Descontos', R(r.tot.d)], ['Líquido depois das taxas', R(r.formas.reduce((x, y) => x + y.liq, 0))], ['Canceladas', r.canc.n, R(r.canc.f)], [],
      ['Dia', 'Vendas', 'Faturamento'], ...r.dias.map(x => [dt(x.t), x.n, R(x.f)]), [],
      ['Forma de pagamento', 'Vendas', 'Valor', 'Líquido'], ...r.formas.map(x => [(FORMAS[x.forma] || { n: x.forma }).n, x.n, R(x.f), R(x.liq)]), [],
      ['Produto', 'Quantidade', 'Valor'], ...r.prods.map(x => [x.nome, x.q, R(x.f)]), [],
      ['Vendedor', 'Vendas', 'Faturamento', 'Comissão'], ...r.vends.map(v => { const u = S.vends.find(x => x.id === v.vend) || { n: '?', com: 0 }; return [u.n, v.n, R(v.f), +(R(v.f) * u.com / 100).toFixed(2)]; })];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv(L)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'relatorio-' + dIn(de) + '-a-' + dIn(ate - DIA) + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
});

/* começa */
(async () => {
  status();
  if (!TK) return navigator.onLine === false && restaura() ? A.operador() : telaLogin();
  if (OP) { try { ent('<div class="sb" style="text-align:center">Carregando…</div>'); await carregar(); return; } catch (e) { if (e.code === 'no_session' || e.code === 'sem_operador') return; } }
  telaPin();
})();
})();
