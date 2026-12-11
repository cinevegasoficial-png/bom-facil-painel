/* PDV ligado ao servidor (loja real). Sem "?demo" na URL.
   Entrada: login da loja (o mesmo da área do cliente) + PIN de cada pessoa.
   Os dados vêm do banco do PDV; a tela continua usando o mesmo formato do protótipo (S.prods, S.vendas...). */
(() => {
if (MODO_DEMO) return;
const API = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? 'http://127.0.0.1:8787' : 'https://bom-facil-ia.bom-facil-ia.workers.dev';
const C = v => Math.round((+v || 0) * 100), R = c => (c || 0) / 100;
const ses = {
  get() { try { return JSON.parse(localStorage.getItem('bf_cli') || sessionStorage.getItem('bf_cli') || 'null'); } catch (e) { return null; } },
  set(v, manter) { try { localStorage.removeItem('bf_cli'); sessionStorage.removeItem('bf_cli'); if (v) (manter ? localStorage : sessionStorage).setItem('bf_cli', JSON.stringify(v)); } catch (e) { } }
};
let TK = (ses.get() || {}).t || '', OP = localStorage.bf_pdv_op || '';
const guardaOp = v => { OP = v || ''; try { v ? localStorage.setItem('bf_pdv_op', v) : localStorage.removeItem('bf_pdv_op'); } catch (e) { } };

const st = document.createElement('style');
st.textContent = `#ent{position:fixed;inset:0;z-index:60;background:var(--bg);display:grid;place-items:center;padding:20px;overflow:auto}
#ent .card{width:min(420px,100%);padding:24px}#ent .brand{justify-content:center;margin-bottom:18px}#ent h2{margin:0 0 4px}
#ent .pvlst{max-height:none}body.ocup,body.ocup *{cursor:progress!important}body.ocup #mdl .b{opacity:.6;pointer-events:none}`;
document.head.appendChild(st);

/* ---------- conversa com o servidor ---------- */
async function http(path, body) {
  let r;
  try { r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(TK ? { Authorization: 'Bearer ' + TK } : {}) }, body: JSON.stringify(body || {}) }); }
  catch (e) { throw { code: 'offline', message: 'Sem conexão com o servidor. Verifique a internet.' }; }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw { ...d, code: d.code || 'erro', message: d.message || 'Erro inesperado', status: r.status };
  return d;
}
async function pdv(rota, body) {
  try { return await http('/pdv/' + rota, { ...(body || {}), op: OP }); }
  catch (e) {
    if (e.code === 'no_session') { TK = ''; ses.set(null); guardaOp(''); telaLogin(); }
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
  if (perm && !S.perm[perm]) return faz(() => fn(''));
  S.ultAut = [tit, txt, fn];
  A.autoriza(tit, txt, () => faz(() => fn(S.autPin)));
}
const teclado = () => `<div class="pvdots" id="pdots">${'<i></i>'.repeat(4)}</div><div class="pvk">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-a="pk" data-k="${k}">${k}</button>`).join('')}</div>`;
function erroPin(m) { S.pinx = ''; const p = $('#pdots'); if (p) { p.classList.remove('shk'); void p.offsetWidth; p.classList.add('shk'); p.querySelectorAll('i').forEach(e => e.classList.remove('on')); } toast(m); }

/* ---------- telas de entrada ---------- */
function ent(html) { let e = $('#ent'); if (!e) { e = document.createElement('div'); e.id = 'ent'; document.body.appendChild(e); } e.innerHTML = `<div class="card">${document.querySelector('.brand').outerHTML}${html}</div>`; return e; }
function telaLogin() {
  fecha();
  ent(`<h2>Entrar no PDV</h2><div class="sb">Use o mesmo usuário e senha da sua área do cliente.</div><div style="height:14px"></div>
  <form id="flog"><label class="fl">Usuário<input class="in" id="lu" autocomplete="username" autocapitalize="none"></label>
  <label class="fl">Senha<input class="in" id="ls" type="password" autocomplete="current-password"></label>
  <label class="ck"><input type="checkbox" id="lm" checked> Manter conectado neste aparelho</label>
  <button class="b full" style="height:50px;margin-top:8px">Entrar</button></form>`);
  $('#flog').onsubmit = e => { e.preventDefault(); faz(async () => {
    const r = await http('/cliente/login', { usuario: $('#lu').value.trim(), senha: $('#ls').value });
    TK = r.token; ses.set({ t: TK }, $('#lm').checked); await telaPin();
  }); };
  setTimeout(() => $('#lu')?.focus(), 50);
}
async function telaPin() {
  fecha(); ent('<div class="sb" style="text-align:center">Carregando…</div>');
  let r;
  try { r = await http('/pdv/inicio'); }
  catch (e) {
    if (e.code === 'no_session') { TK = ''; ses.set(null); return telaLogin(); }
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
async function entrar(uid, pin) {
  try { const r = await http('/pdv/entrar', { uid, pin }); guardaOp(r.op); fecha(); await faz(carregar); toast('Olá, ' + pn(r.usuario.nome) + '!'); }
  catch (e) { erroPin(e.message); }
}

/* ---------- dados do servidor no formato da tela ---------- */
function mapProd(p) {
  const O = p.opcoes, simples = O.length === 1 && !O[0].nome, E = o => o.estoque === null ? SC : o.estoque, x = p.extra || {};
  const vs = simples ? null : O.map(o => ({ n: o.nome, e: E(o), oid: o.id, cod: o.cod, sc: o.estoque === null }));
  return { id: p.id, n: p.nome, c: p.cat || 'Geral', p: R(p.preco_c), cod: (O.find(o => o.cod) || {}).cod || '', ncm: p.ncm, g: +x.garantia || 0, s: x.serie ? 1 : 0, d: x.discreto || '',
    vs, e: simples ? E(O[0]) : 0, oid: simples ? O[0].id : '', sc: simples && O[0].estoque === null, conf: O.some(o => o.conferir) };
}
const opcDe = oid => S.opc.get(oid);
function mapItem(i) { const o = opcDe(i.opcao), p = o && prod(o.pid); return { pid: o ? o.pid : i.prod, oid: i.opcao, n: p ? p.n : i.nome, d: p ? p.d : '', g: p ? p.g : 0, v: o ? o.v : '', q: i.qtd, p: R(i.preco_c), serie: i.serie || '' }; }
function mapVenda(v) {
  return { id: v.num, sid: v.id, t: v.t, op: v.op, vend: v.vend, cli: v.cli, canal: v.canal, st: v.st, sub: R(v.sub_c), desc: R(v.desc_c), tot: R(v.tot_c), its: v.itens.map(mapItem),
    pag: v.pags.map(x => ({ f: x.forma, v: R(x.valor_c), parc: x.parc, ...(x.rec_c > x.valor_c ? { rec: R(x.rec_c), troco: R(x.rec_c - x.valor_c) } : {}) })) };
}
const dia = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
async function carregar() {
  const [de] = mes(-1);
  const [d, vs, cx, ct, oc, fi, em] = await Promise.all([pdv('dados'), pdv('vendas', { de }), pdv('caixa/atual'), pdv('contas'), pdv('orcamentos'), pdv('fiado/movs'), pdv('estoque/movs')]);
  const cfg = d.cfg;
  Object.assign(S, { nicho: cfg.nicho, disc: cfg.nicho === 'sexshop', loja: cfg.nome || S.loja || 'Minha loja', op: d.eu.id, perm: cfg.perm, peds: [],
    cfg: { larg: String(cfg.larg), rod: cfg.rod, zap: cfg.zap || '' },
    formas: Object.fromEntries(Object.entries(cfg.formas).map(([k, f]) => [k, { on: f.on, taxa: f.taxa_bp / 100, dias: f.dias }])) });
  S.vends = d.usuarios.map(u => ({ id: u.id, n: u.nome, pap: u.pap, com: u.com_bp / 100, meta: R(u.meta_c) || 1, ativo: u.ativo }));
  S.prods = d.produtos.map(mapProd);
  S.opc = new Map(); S.prods.forEach(p => (p.vs || [{ oid: p.oid, n: '' }]).forEach(o => S.opc.set(o.oid, { pid: p.id, v: o.n })));
  S.cats = [...new Set(S.prods.map(p => p.c))].sort();
  if (!S.cats.length) S.cats = ['Geral'];
  if (!S.cats.includes(S.cat)) S.cat = 'Todos';
  S.clis = d.clientes.map(c => ({ id: c.id, n: c.nome, tel: c.tel, vend: c.vend, lim: R(c.lim_c), ult: c.ult || 0 }));
  S.vendas = vs.vendas.filter(v => v.st === 'ok').map(mapVenda).sort((a, b) => a.t - b.t);
  S.caixa = cx.caixa ? { aberto: true, id: cx.caixa.id, ini: R(cx.caixa.inicial_c), desde: cx.caixa.aberto_t, op: cx.caixa.op_abre, ult: S.cxUlt,
    mov: cx.movs.map(m => ({ t: m.tipo, v: R(m.valor_c), f: m.forma, obs: m.obs, h: m.t })) } : { aberto: false, ult: S.cxUlt };
  S.contas = ct.contas.map(k => ({ id: k.id, d: k.descr, fo: k.fo || '—', c: k.cat || 'Outros', v: R(k.valor_c), venc: dia(k.venc), pago: k.pago_t || 0, rep: !!k.rep }));
  S.orcs = oc.orcamentos.map(o => ({ id: o.num, sid: o.id, cli: o.cli, t: o.t, its: o.itens.map(mapItem), sub: R(o.sub_c), desc: R(o.desc_c), tot: R(o.tot_c), val: o.val_dias, st: o.st, vend: o.vend, por: o.por, venda: o.venda }));
  S.fiado = fi.movs.map(m => m.tipo === 'compra' ? { cli: m.cli, t: m.t, tipo: 'compra', v: R(m.valor_c), venc: m.venc, desc: m.vnum ? 'Venda nº ' + m.vnum : 'Compra no balcão' } : { cli: m.cli, t: m.t, tipo: 'pag', v: R(m.valor_c), f: m.tipo === 'estorno' ? '' : 'pix' });
  S.movs = em.movs.filter(m => m.tipo === 'entrada' || m.tipo === 'correcao').map(m => { const o = opcDe(m.opcao) || {}; return { pid: o.pid, t: m.t, tipo: m.tipo === 'entrada' ? 'ent' : 'cor', txt: (o.v ? o.v + ' ' : '') + (m.qtd > 0 ? '+' : '') + m.qtd, obs: m.obs, por: m.usuario }; }).reverse();
  $('#ent')?.remove(); nav(); ir(S.tab || 'vender');
}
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
    const body = { cli: c ? c.id : null, vend: S.pg.vend || credito(), itens: itensDe(S.cart.its), desc_c: C(T.desc), orc: o ? o.sid : '', forca: !!S.cart.forcou, aut: T.desc ? S.autPin || '' : '',
      pags: S.pg.list.map(p => ({ forma: p.f, valor_c: C(p.v), parc: p.parc || 1, rec_c: C(p.rec || 0) })) };
    let r;
    try { r = await pdv('venda/finalizar', body); }
    catch (e) {
      if (e.code === 'estoque') return modal(`<h3>Estoque mudou</h3><div class="sb" style="margin-top:6px">Alguém vendeu enquanto isso. No sistema agora:</div><div class="pvlst">${e.falta.map(f => `<div class="pvli"><span><b>${esc(f.nome)}</b><small>tem ${f.tem}, a venda leva ${f.pede}</small></span></div>`).join('')}</div><p class="sb">Se as peças estão aqui no balcão, dá para vender. O produto fica marcado com <b>Conferir estoque</b>.</p><div class="row"><button class="b g" data-a="pgVolta">Voltar</button><button class="b sp" data-a="pgForca">Vender assim mesmo</button></div>`);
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
  /* entrada */
  tentar() { telaPin(); },
  sairLoja() { if (OP) http('/pdv/sair', { op: OP }).catch(() => { }); TK = ''; ses.set(null); guardaOp(''); telaLogin(); },
  primeiro() {
    const n = $('#gn').value.trim(), p = $('#gp').value, p2 = $('#gp2').value;
    if (n.length < 2) return toast('Digite o nome'); if (!/^\d{4}$/.test(p)) return toast('O PIN precisa ter 4 números'); if (p !== p2) return toast('Os PINs não conferem');
    faz(async () => { const r = await http('/pdv/primeiro', { nome: n, pin: p }); guardaOp(r.op); S.ocup = 0; await carregar(); toast('Bem-vindo, ' + pn(n) + '!'); });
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
    if (typeof S.pinmode == 'function') { const f = S.pinmode; S.pinmode = null; S.autPin = pin; return f(); }
    entrar(S.pinv, pin);
  },
  pgVolta() { S.pg.list.pop(); modalPg(); },
  pgForca() { S.cart.forcou = true; finalizar(); },

  /* clientes */
  salvaCli(d) {
    const n = $('#nn').value.trim(), t = $('#nt').value.replace(/\D/g, '').replace(/^55/, ''), vend = $('#nv').value || null;
    if (n.length < 2) return toast('Digite o nome'); if (t.length < 10) return toast('Digite o WhatsApp com DDD');
    faz(async () => { const r = await pdv('cliente/salvar', { nome: n, tel: t, vend }); await carregar(); toast('Cliente cadastrada');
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
    const c = cl(d.id), v = r2(num($('#rv').value)); if (!v) return toast('Digite o valor');
    faz(async () => { await pdv('fiado/receber', { cli: c.id, valor_c: C(v), forma: S.rf2 }); fecha(); await carregar(); toast('Recebido ' + brl(v) + ' · entrou no caixa'); });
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
    faz(async () => { await pdv('produto/salvar', { id: d.id || '', nome: n, preco_c: C(pr), cat: $('#pc').value.trim(), ncm: $('#pncm').value.trim(), extra, opcoes }); fecha(); await carregar(); ir('produtos'); toast('Produto salvo'); });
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
  abrirOk() { const v = num($('#ci').value); faz(async () => { await pdv('caixa/abrir', { inicial_c: C(v) }); fecha(); await carregar(); toast('Caixa aberto'); }); },
  movOk(d) {
    const v = num($('#mv').value), obs = $('#mo').value.trim(); if (!v) return toast('Digite o valor');
    if (d.t == 'sangria' && v > cxResumo().gaveta) return toast('Não há esse valor na gaveta');
    faz(async () => { await pdv('caixa/mov', { tipo: d.t, valor_c: C(v), obs, aut: S.autPin || '' }); fecha(); await carregar(); });
  },
  fecharOk() {
    const v = $('#cc').value; if (!v) return toast('Digite o dinheiro contado');
    faz(async () => { const r = await pdv('caixa/fechar', { contado_c: C(num(v)) }); S.cxUlt = { h: Date.now(), op: S.op, tot: R(r.vendas.t), dif: R(r.diferenca_c) }; fecha(); await carregar(); toast('Caixa fechado'); });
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
    const n = $('#un').value.trim(), pin = $('#up').value.trim(), com = num($('#uc').value), meta = num($('#um').value), ativo = $('#ua') ? $('#ua').checked : true, pap = S.upap;
    if (n.length < 2) return toast('Digite o nome');
    if ((!d.id || pin) && !/^\d{4}$/.test(pin)) return toast('O PIN precisa ter 4 números');
    if (com > 50) return toast('Comissão alta demais');
    comPin(d.id ? 'Salvar usuário' : 'Criar usuário', 'Só a gerência cria e edita usuários.', null, async aut => {
      await pdv('usuario/salvar', { id: d.id || '', nome: n, pap, pin, com_bp: Math.round(com * 100), meta_c: C(meta), ativo, aut }); fecha(); await carregar(); ir('vendedores');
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

/* começa */
(async () => {
  if (!TK) return telaLogin();
  if (OP) { try { ent('<div class="sb" style="text-align:center">Carregando…</div>'); await carregar(); return; } catch (e) { if (e.code === 'no_session' || e.code === 'sem_operador') return; } }
  telaPin();
})();
})();
