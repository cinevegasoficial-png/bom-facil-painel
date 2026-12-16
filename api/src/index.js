// Servidor do BOM FÁCIL (Cloudflare Worker), sem IA.
// Guarda clientes, pedidos de alteração, arquivos e mensalidades no KV (binding DB).
// O painel do administrador (index.html) e a área do cliente (cliente.html) no GitHub Pages usam esta API.

import { VAPID_PUB, inscricaoOk, avisaCliente, avisa } from "./push.js";
import { pdvRota, sincronizaLoja, estoquePublico, aplicaEstoque, novoPedido, cadastroSite, pedidoCatalogo, pedidosCliente, etapaPedido } from "./pdv.js";
/* pedido da loja online: a página manda em segundo plano (o WhatsApp abre do mesmo jeito).
   Só lojas com PDV guardam. Proteções: 6 pedidos por conexão a cada 10 min, pedido repetido em 2 min é ignorado,
   envio feito menos de 3 s depois de abrir a página é ignorado (robô). */
const PED_JS = "(function(){var T0=Date.now(),pend=null;function tel(s){var d=String(s||'').replace(/\\D/g,'');if(d.length==10||d.length==11)d='55'+d;return d.length>=12?d:''}function vends(){var L=((window.TEMA||{}).loja||{}).vend||[];return L.map(function(v){return{nome:v.nome||'Atendimento',foto:v.foto||'',tel:tel(v.tel)}}).filter(function(v){return v.tel})}function cods(V){var vi={};return V.map(function(v){var c=String(v.nome||'vendedor').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24)||'vendedor';vi[c]=(vi[c]||0)+1;return vi[c]>1?c+'-'+vi[c]:c})}var m=/[?&]v=([a-z0-9-]{1,30})/.exec(location.search),cod=m?m[1]:'';try{if(cod)sessionStorage.setItem('bf_v',cod);else cod=sessionStorage.getItem('bf_v')||''}catch(e){}function manda(p,vt){try{var cd={};try{cd=JSON.parse(localStorage.getItem('bf_cad:'+(window.TEMA_BASE||''))||'{}')||{}}catch(e){}var b=JSON.stringify({itens:p.itens,nome:p.nome||cd.nome||'',end:p.end||cd.ender||'',tel:cd.tel||'',doc:cd.doc||'',vtel:vt||'',ms:Date.now()-T0});if(!window.TEMA_PED)return;if(navigator.sendBeacon&&navigator.sendBeacon(window.TEMA_PED,new Blob([b],{type:'text/plain'})))return;fetch(window.TEMA_PED,{method:'POST',body:b,keepalive:true,headers:{'Content-Type':'text/plain'}})}catch(e){}}window.TEMA_VLINK=function(){if(!cod)return null;var V=vends(),C=cods((((window.TEMA||{}).loja||{}).vend||[]).filter(function(v){return tel(v.tel)}));for(var i=0;i<V.length;i++)if(C[i]===cod)return V[i];return null};function ev(o){try{if(!window.TEMA_EV)return;var b=JSON.stringify(o);if(navigator.sendBeacon&&navigator.sendBeacon(window.TEMA_EV,new Blob([b],{type:'text/plain'})))return;fetch(window.TEMA_EV,{method:'POST',body:b,keepalive:true,headers:{'Content-Type':'text/plain'}})}catch(e){}}try{var kb='bf_vis:'+(window.TEMA_BASE||'');if(!sessionStorage.getItem(kb)){sessionStorage.setItem(kb,'1');ev({t:'v'})}}catch(e){ev({t:'v'})}var vis={};window.TEMA_VISTO=function(id){if(id==null||vis[id])return;vis[id]=1;ev({t:'p',id:String(id)})};window.TEMA_STAT=function(p){if(!p||!p.itens||!p.itens.length)return;ev({t:'o',itens:p.itens.map(function(x){return{id:String(x.id),n:x.n||1,v:x.v||0}}),ms:Date.now()-T0})};window.TEMA_PEDIDO=function(p){if(!p||!p.itens||!p.itens.length)return;window.TEMA_STAT(p);var fx=window.TEMA_VLINK(),V=vends();if(fx)return manda(p,fx.tel);if(V.length<2)return manda(p,V.length?V[0].tel:'');pend=p};window.TEMA_ESCOLHA=function(t){if(pend){manda(pend,t);pend=null}};})();";
/* ===== atividade da loja online: visitas, produtos vistos e pedidos (contadores por dia no D1, sem dado pessoal) ===== */
const EVM = new Map(); /* memória do servidor: corta repetição da mesma conexão (some quando o servidor reinicia) */
const PUBC = new Map(); /* pubt em memória por 60 s: evento não lê o KV toda vez */
async function pubCache(env, slug) {
  const c = PUBC.get(slug); if (c && Date.now() - c.t < 6e4) return c.v;
  const v = await env.DB.get("pubt:" + slug, "json"); PUBC.set(slug, { t: Date.now(), v }); if (PUBC.size > 500) PUBC.delete(PUBC.keys().next().value); return v;
}
const horaBR = () => new Date(Date.now() - 3 * 36e5).getUTCHours();
function contaAtiv(env, loja, L) {
  const dia = diaBR();
  return env.PDV.batch(L.map(([k, n, v]) => env.PDV.prepare("INSERT INTO ativ (loja,dia,k,n,v) VALUES (?,?,?,?,?) ON CONFLICT(loja,dia,k) DO UPDATE SET n=n+excluded.n, v=v+excluded.v").bind(loja, dia, k.slice(0, 80), n, v || 0)));
}
async function recebeEvento(req, env, slug) {
  const nada = new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*" } });
  try {
    if (!env.PDV || !/^[a-z0-9-]{3,60}$/.test(slug)) return nada;
    const t = await req.text(); if (t.length > 8000) return nada;
    const b = JSON.parse(t); if (!b || !["v", "p", "o"].includes(b.t)) return nada;
    const pv = await pubCache(env, slug); if (!pv || !pv.ativo || !pv._c || !pv.dados) return nada;
    const ip = req.headers.get("CF-Connecting-IP") || "?", chave = slug + "|" + ip + "|" + b.t + "|" + (b.t === "p" ? b.id : ""), ja = EVM.get(chave), agora = Date.now();
    if (ja && agora - ja < (b.t === "v" ? 30 * 6e4 : b.t === "p" ? 10 * 6e4 : 6e4)) return nada;
    EVM.set(chave, agora); if (EVM.size > 5000) EVM.delete(EVM.keys().next().value);
    const prods = new Map(); (pv.dados.categorias || []).forEach(c => (c.produtos || []).forEach(p => prods.set(String(p.id), p)));
    const L = [];
    if (b.t === "v") {
      const cf = req.cf || {}, uf = str(cf.regionCode, 4), cid = str(cf.city, 40), mob = /Mobi|Android|iPhone|iPad/i.test(req.headers.get("User-Agent") || "");
      L.push(["v", 1], ["dev:" + (mob ? "m" : "d"), 1], ["h:" + horaBR(), 1]);
      if (uf && (cf.country || "BR") === "BR") L.push(["uf:" + uf, 1]); if (cid) L.push(["cid:" + cid + "|" + uf, 1]);
    } else if (b.t === "p") {
      if (!prods.has(String(b.id))) return nada; L.push(["p:" + b.id, 1]);
    } else {
      if (!(+b.ms >= 3000)) return nada;
      const its = (Array.isArray(b.itens) ? b.itens : []).slice(0, 60).map(x => { const p = prods.get(String(x && x.id)), n = Math.max(1, Math.min(999, Math.round(+x.n || 1))); if (!p) return null; const v = +x.v > 0 ? Math.min(1e7, Math.round(+x.v)) * n : Math.round((+p.preco || 0) * 100) * n; return [String(p.id), n, v]; }).filter(Boolean);
      if (!its.length) return nada;
      L.push(["o", 1, its.reduce((a, x) => a + x[2], 0)], ...its.map(([id, n, v]) => ["i:" + id, n, v]));
      /* aviso no celular do lojista: pedido novo no catálogo */
      const tot = its.reduce((a, x) => a + x[2], 0) / 100, nm = its.map(([id, n]) => (n > 1 ? n + "x " : "") + ((prods.get(String(id)) || {}).nome || "produto"));
      const corpo = (nm.length > 2 ? nm.slice(0, 2).join(", ") + " e mais " + (nm.length - 2) : nm.join(" e ")) + (tot ? " · R$ " + tot.toFixed(2).replace(".", ",") : "");
      await contaAtiv(env, pv._c, L);
      await avisaCliente(env, pv._c, { t: "Novo pedido no catálogo", b: corpo, u: "cliente.html?aba=ped", tag: "ped" + Date.now() }).catch(() => { });
      return nada;
    }
    await contaAtiv(env, pv._c, L);
  } catch (e) { }
  return nada;
}
/* resumo para a área do cliente (e para o adm): período de 7, 30 ou 90 dias */
async function atividadeLoja(env, c, dias) {
  dias = [7, 30, 90].includes(+dias) ? +dias : 30;
  const de = diaBR(-(dias - 1)), R = { dias, de, ate: diaBR(), porDia: [], tot: {}, uf: [], cid: [], h: Array(24).fill(0), dev: { m: 0, d: 0 }, vistos: [], pedidos: [], pdv: null };
  if (!env.PDV) return R;
  const nomes = new Map(); ((c.loja && c.loja.dados && c.loja.dados.categorias) || []).forEach(k => (k.produtos || []).forEach(p => nomes.set(String(p.id), { nome: p.nome, img: p.img || "" })));
  const [ag, pd] = await Promise.all([
    env.PDV.prepare("SELECT k, SUM(n) AS n, SUM(v) AS v FROM ativ WHERE loja=? AND dia>=? GROUP BY k").bind(c.id, de).all(),
    env.PDV.prepare("SELECT dia, k, n, v FROM ativ WHERE loja=? AND dia>=? AND k IN ('v','o') ORDER BY dia").bind(c.id, de).all()]);
  const dm = {}; for (let i = dias - 1; i >= 0; i--) dm[diaBR(-i)] = { dia: diaBR(-i), v: 0, o: 0, ov: 0 };
  pd.results.forEach(r => { const x = dm[r.dia]; if (!x) return; if (r.k === "v") x.v = r.n; else { x.o = r.n; x.ov = r.v; } });
  R.porDia = Object.values(dm);
  const vis = [], ped = [];
  ag.results.forEach(({ k, n, v }) => {
    if (k === "v") R.tot.visitas = n; else if (k === "o") { R.tot.pedidos = n; R.tot.valor = v; }
    else if (k.startsWith("dev:")) R.dev[k.slice(4)] = n; else if (k.startsWith("h:")) R.h[+k.slice(2)] = n;
    else if (k.startsWith("uf:")) R.uf.push({ uf: k.slice(3), n }); else if (k.startsWith("cid:")) { const [cid, uf] = k.slice(4).split("|"); R.cid.push({ cid, uf, n }); }
    else if (k.startsWith("p:")) vis.push({ id: k.slice(2), n }); else if (k.startsWith("i:")) ped.push({ id: k.slice(2), n, v });
  });
  const top = (L, f) => L.filter(x => nomes.has(x.id)).sort((a, b) => b[f] - a[f]).slice(0, 10).map(x => ({ ...x, ...nomes.get(x.id) }));
  R.uf.sort((a, b) => b.n - a.n); R.cid = R.cid.sort((a, b) => b.n - a.n).slice(0, 10); R.uf = R.uf.slice(0, 10);
  R.vistos = top(vis, "n"); R.pedidos = top(ped, "n");
  /* PDV: campeões pelas vendas reais (balcão + catálogo) */
  if (c.pdv) {
    const t0 = new Date(de + "T03:00:00Z").getTime();
    const r = await env.PDV.prepare("SELECT i.prod AS id, MAX(i.nome) AS nome, SUM(i.qtd) AS n, SUM(i.qtd*i.preco_c) AS v FROM venda_itens i JOIN vendas v ON v.id=i.venda WHERE v.loja=? AND v.st='ok' AND v.t>=? GROUP BY i.prod ORDER BY n DESC LIMIT 10").bind(c.id, t0).all().catch(() => ({ results: [] }));
    R.pdv = r.results;
  }
  return R;
}
async function recebePedido(req, env, slug) {
  const nada = new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*" } });
  try {
    if (!env.PDV || !/^[a-z0-9-]{3,60}$/.test(slug)) return nada;
    const t = await req.text(); if (t.length > 20000) return nada;
    const b = JSON.parse(t); if (!b || !(+b.ms >= 3000)) return nada;
    const pv = await env.DB.get("pubt:" + slug, "json"); if (!pv || !pv.ativo || !pv._c) return nada;
    const c = await env.DB.get("cli:" + pv._c, "json"); if (!c) return nada;
    const ip = (await sha("ip|" + (req.headers.get("CF-Connecting-IP") || "?"))).slice(0, 24), ch = "pedrl:" + c.id + ":" + ip;
    const marca = (await sha(JSON.stringify(b.itens))).slice(0, 16), rl = (await env.DB.get(ch, "json")) || { n: 0 };
    if (rl.n >= 6 || (rl.m === marca && Date.now() - rl.t < 120000)) return nada;
    await env.DB.put(ch, JSON.stringify({ n: rl.n + 1, m: marca, t: Date.now() }), { expirationTtl: 600 });
    /* loja com PDV: reserva o estoque; sem PDV (ou produto fora do PDV): guarda o pedido do catálogo */
    let salvo = false;
    if (c.pdv) { const r = await novoPedido(env, c.id, b); salvo = !!(r && r.s === 200); }
    if (!salvo) await pedidoCatalogo(env, c.id, b, pv.dados);
    /* aviso para todos os vendedores com acesso (todos veem todos os pedidos) */
    const T8 = Object.keys(c.vacc || {});
    if (T8.length) {
      const P = new Map(); (pv.dados.categorias || []).forEach(k => (k.produtos || []).forEach(x => P.set(String(x.id), x)));
      const nm = (Array.isArray(b.itens) ? b.itens : []).slice(0, 50).map(x => { const pr = P.get(String(x && x.id)); return pr ? ((+x.n > 1 ? Math.round(+x.n) + "x " : "") + pr.nome) : null; }).filter(Boolean);
      if (nm.length) await Promise.all(T8.map(t8 => avisa(env, "push:" + c.id + ":" + t8, { t: "Novo pedido no catálogo", b: (b.nome ? String(b.nome).slice(0, 40) + " · " : "") + (nm.length > 2 ? nm.slice(0, 2).join(", ") + " e mais " + (nm.length - 2) : nm.join(" e ")), u: "cliente.html?aba=ped", tag: "pv" + Date.now() }).catch(() => { })));
    }
  } catch (e) { }
  return nada;
}
/* cadastro da cliente pela loja online: vai direto para os Clientes do PDV */
async function recebeCadastro(req, env, slug) {
  const R = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  try {
    if (!env.PDV || !/^[a-z0-9-]{3,60}$/.test(slug)) return R({ erro: "Cadastro indisponível." }, 404);
    const t = await req.text(); if (t.length > 4000) return R({ erro: "Dados demais." }, 400);
    const b = JSON.parse(t); if (!b || !(+b.ms >= 2500)) return R({ erro: "Tente de novo." }, 400);
    const pv = await env.DB.get("pubt:" + slug, "json"); if (!pv || !pv.ativo || !pv._c) return R({ erro: "Cadastro indisponível." }, 404);
    const c = await env.DB.get("cli:" + pv._c, "json"); if (!c || !c.pdv) return R({ erro: "Cadastro indisponível." }, 404);
    const ip = (await sha("ip|" + (req.headers.get("CF-Connecting-IP") || "?"))).slice(0, 24), ch = "cadrl:" + c.id + ":" + ip, rl = (await env.DB.get(ch, "json")) || { n: 0 };
    if (rl.n >= 5) return R({ erro: "Muitas tentativas. Tente daqui a pouco." }, 429);
    await env.DB.put(ch, JSON.stringify({ n: rl.n + 1 }), { expirationTtl: 600 });
    const r = await cadastroSite(env, c.id, b);
    return R(r, r.erro ? 400 : 200);
  } catch (e) { return R({ erro: "Não consegui cadastrar agora." }, 500); }
}
/* loja pública com o estoque do PDV aplicado (se a loja usa o PDV); qualquer falha mostra a loja como está */
async function usaPdv(env, pv) { try { const c = env.PDV && pv._c && await env.DB.get("cli:" + pv._c, { type: "json", cacheTtl: 60 }); return !!(c && c.pdv); } catch (e) { return false; } }
async function comEstoque(env, pv) { try { return aplicaEstoque(pv.dados, await estoquePublico(env, pv._c)); } catch (e) { return pv.dados; } }

const MAX_BODY = 21 * 1024 * 1024; // ~15 MB de arquivo em base64
const MAX_FILE = 15 * 1024 * 1024;
const DAY = 864e5;
const SESSION_TTL = 30 * 24 * 3600;
/* avisos no celular para uma chave (push:<cliente> ou push:<cliente>:<vendedor>): chave pública, inscrever, sair e teste */
async function rotaPush(env, h, acao, chave, body) {
  if (acao === "chave") return json({ chave: VAPID_PUB, ativo: !!env.VAPID_JWK }, 200, h);
  if (acao === "teste") return json({ ok: true, enviados: await avisa(env, chave, { t: "Avisos ligados ✓", b: "Assim vai chegar cada pedido novo do seu catálogo.", u: "cliente.html?aba=ped", tag: "teste" }) }, 200, h);
  const sub = inscricaoOk(body.sub); if (!sub) return fail("bad_request", "Aparelho inválido", 400, h);
  const L = ((await env.DB.get(chave, "json")) || []).filter(x => x.endpoint !== sub.endpoint);
  if (acao === "inscrever") L.unshift({ ...sub, em: Date.now() });
  await env.DB.put(chave, JSON.stringify(L.slice(0, 10)));
  return json({ ok: true, aparelhos: Math.min(L.length, 10) }, 200, h);
}
const fim8 = t => String(t || "").replace(/\D/g, "").slice(-8);
const USU_OK = /^[a-z0-9][a-z0-9._-]{2,39}$/;

// Administradores: sha256("bf-admin|<usuario>|<senha>") -> nome
const ADMINS = {
  "62d0efde4075eee81dd09dd13989ad16b78433f1f81712a0d781a24da2890c59": "Weslley",
  "381fc3c13079b93183657e56c28723f0be9140faf9922320d641cb6536d0dbdf": "Bernardo",
};

/* ---------- utilidades ---------- */
function cors(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = allowed.length === 0 || allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin || "*" : allowed[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
const json = (body, status, h) => new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
const fail = (code, message, status, h) => json({ code, message }, status, h);

async function sha(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function rid(n = 12) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return [...a].map(b => (b % 36).toString(36)).join("");
}
const str = (v, max = 500) => String(v ?? "").trim().slice(0, max);
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; };

/* ---------- datas (horário de Brasília) ---------- */
const nowBR = () => new Date(Date.now() - 3 * 36e5);
const ymOf = d => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
const nextYm = ym => { let [y, m] = ym.split("-").map(Number); m++; if (m > 12) { m = 1; y++; } return y + "-" + String(m).padStart(2, "0"); };
const lastDay = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
const dueMs = (ym, dia) => Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1, Math.min(dia || 10, lastDay(ym)), 23, 59, 59);
const okPay = p => !!p && (p.status === "pago" || p.status === "comprovante");

// Valor mensal: o preço do plano escolhido ou um valor personalizado
const planoDe = (c, cfg) => { const id = c.plano === "atacado" ? "rede" : c.plano; return (id && (cfg.planos || []).find(x => x.id === id)) || null; };
/* quem pode pedir para a equipe alterar: plano Master (antigos Atacado e Rede) por padrão; o adm libera ("sim") ou bloqueia ("nao") cliente por cliente */
const PLANOS_PEDIR = ["atacado", "rede", "master"];
const podePedir = (c, cfg) => c.pedir === "sim" ? true : c.pedir === "nao" ? false : PLANOS_PEDIR.some(k => c.plano === k || ((planoDe(c, cfg) || {}).nome || "").toLowerCase() === k);
const valorDe = (c, cfg) => { const p = planoDe(c, cfg); return p ? +p.preco || 0 : +c.valor || 0; };

// Situação da mensalidade e do bloqueio de um cliente
function situacao(c0, cfg) {
  const c = { ...c0, valor: valorDe(c0, cfg) };
  const now = nowBR(), t = now.getTime(), cur = ymOf(now), dias = cfg.diasBloqueio || 15, pg = c.pagamentos || {};
  if (!(c.valor > 0)) return { bloqueado: !!c.bloqueioManual, manual: !!c.bloqueioManual, atrasados: [], bloqueioEm: null, fatura: { mes: cur, valor: 0, status: "isento" } };
  const meses = [];
  for (let m = /^\d{4}-\d{2}$/.test(c.inicio || "") ? c.inicio : cur, i = 0; m <= cur && i < 120; m = nextYm(m), i++) meses.push(m);
  let bloqueado = false; const atrasados = [];
  for (const m of meses) {
    if (okPay(pg[m])) continue;
    const due = dueMs(m, c.dia);
    if (t > due) { atrasados.push(m); if (t > due + dias * DAY) bloqueado = true; }
  }
  const futuro = /^\d{4}-\d{2}$/.test(c.inicio || "") && c.inicio > cur ? c.inicio : null;
  const mes = meses.find(m => !okPay(pg[m])) || futuro || cur, p = pg[mes];
  const status = p && p.status === "pago" ? "pago" : p && p.status === "comprovante" ? "comprovante" : atrasados.includes(mes) ? (bloqueado ? "bloqueado" : "atrasado") : "pendente";
  const bloqueioEm = atrasados.length ? new Date(dueMs(atrasados[0], c.dia) + dias * DAY).toISOString().slice(0, 10) : null;
  return { bloqueado: bloqueado || !!c.bloqueioManual, manual: !!c.bloqueioManual, atrasados, bloqueioEm, fatura: { mes, valor: c.valor, vence: mes + "-" + String(Math.min(c.dia || 10, lastDay(mes))).padStart(2, "0"), status } };
}

/* ---------- banco ---------- */
/* planos iguais aos da landing (conheca/): lay = layouts de artes · mot/motp = vídeos em motion por semana/mês · pdv, cat (criamos o catálogo), com (artes comemorativas), pai (painel com a marca) */
const PL0 = () => [
  { id: "essencial", nome: "Starter", para: "Para dar o primeiro passo: seu catálogo no ar e suas promoções circulando.", preco: 69.9, lay: 1, mot: 1, motp: "semana", pdv: false, cat: false, com: false, pai: false },
  { id: "pro", nome: "Pro", para: "Para marcar presença toda semana e ser lembrado nas redes sociais.", preco: 99.9, lay: 2, mot: 6, motp: "semana", pdv: true, cat: true, com: true, pai: false, dest: true },
  { id: "rede", nome: "Master", para: "Para dominar a internet, divulgar sem parar e crescer muito mais rápido.", preco: 189.9, lay: 4, mot: 50, motp: "mês", pdv: true, cat: true, com: true, pai: true },
];
const PLV = 2; /* versão dos planos: abaixo disso, troca pelos planos da landing (o antigo Atacado vira Master) */
/* motions: cota por semana (o plano "por mês" vira semana: 50/mês ≈ 12/semana); volta ao total 7 dias depois do 1º pedido do ciclo */
const motSemana = p => !p ? 0 : p.motp === "mês" ? Math.round((+p.mot || 0) * 12 / 52) : (+p.mot || 0);
function motCota(c, cfg) {
  const q = motSemana(planoDe(c, cfg)), m = c.motc || {}, ativo = m.ini && Date.now() - m.ini < 7 * DAY;
  const usados = ativo ? Math.min(q, m.n || 0) : 0;
  return { q, usados, resta: Math.max(0, q - usados), renova: ativo ? m.ini + 7 * DAY : 0 };
}
/* prazo de entrega: horas úteis, segunda a sexta, das 8h às 18h (horário de Brasília) */
const HU_INI = 8, HU_FIM = 18;
/* prazo do motion em horas úteis (produção automática: o PC confere a fila a cada 1 h) */
const MOT_PRAZO = { produtos: 3, video: 4 };
function prazoUtil(ts, horas) {
  const F = 3 * 36e5; let t = ts - F, falta = horas * 36e5;
  for (let i = 0; i < 60 && falta > 0; i++) {
    const d = new Date(t), dia = d.getUTCDay(), h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    const ini = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), HU_INI), fim = ini + (HU_FIM - HU_INI) * 36e5;
    if (dia === 0 || dia === 6 || h >= HU_FIM) { t = ini + DAY; continue; }
    if (h < HU_INI) { t = ini; continue; }
    const usa = Math.min(falta, fim - t); t += usa; falta -= usa;
  }
  return t + F;
}
const planoPub = p => ({ id: p.id, nome: p.nome, para: p.para, preco: p.preco, lay: p.lay, mot: p.mot, motp: p.motp, motSem: motSemana(p), pdv: !!p.pdv, cat: !!p.cat, com: !!p.com, pai: !!p.pai, dest: !!p.dest });
const DB0 = () => ({ clientes: [], pedidos: [], config: { pix: { tipo: "cpf", chave: "", nome: "", cidade: "" }, diasBloqueio: 15, planos: PL0(), perfis: {} } });
/* ---------- dados do painel: cada cliente num registro próprio ----------
   cli:<id> = um cliente · clis = lista dos ids · cfg = ajustes · peds = pedidos · pubv:<link> = encarte virtual público (pronto, leve)
   Só o que mudou é gravado: o salvamento de um cliente nunca apaga o de outro. As rotas continuam usando { clientes, pedidos, config }. */
const SNAP = new WeakMap();
/* aviso para todos os clientes (banner abaixo do cabeçalho): abre um link ou uma janela com o Pix da promoção */
const AV_CORES = ["ouro", "verm", "verde", "azul", "roxo", "escuro"];
function avisoOk(a) {
  a = a || {}; const url = String(a.link || "").trim();
  return { on: !!a.on, id: str(a.id, 20) || rid(8), img: /^[a-z0-9]{6,40}$/.test(a.img || "") ? a.img : "", titulo: str(a.titulo, 70), texto: str(a.texto, 160), cta: str(a.cta, 30), tipo: ["link", "pix"].includes(a.tipo) ? a.tipo : "", link: /^https:\/\/[^\s<>"]+$/.test(url) ? url.slice(0, 400) : "", valor: Math.max(0, Math.min(99999, Math.round((+a.valor || 0) * 100) / 100)), info: str(a.info, 1200), cor: AV_CORES.includes(a.cor) ? a.cor : "ouro", planos: (Array.isArray(a.planos) ? a.planos : []).map(x => str(x, 40)).filter(Boolean).slice(0, 20), fim: /^\d{4}-\d{2}-\d{2}$/.test(a.fim || "") ? a.fim : "" };
}
/* vários banners (até 6), que passam um de cada vez na área do cliente; o formato antigo (um só) vira lista */
const AV_MAX = 6;
const avisosCfg = cfg => Array.isArray(cfg.avisos) ? cfg.avisos : cfg.aviso ? [cfg.aviso] : [];
/* o que o cliente vê: só os ligados, dentro da data e no plano escolhido */
function avisosDe(c, cfg) {
  const pl = (planoDe(c, cfg) || {}).id || "", hoje = diaBR(0);
  return avisosCfg(cfg).filter(a => a && a.on && (a.titulo || a.img) && !(a.fim && hoje > a.fim) && !(a.planos && a.planos.length && !a.planos.includes(pl)))
    .map(({ on, planos, fim, ...pub }) => pub);
}
const cfgOk = c => { const config = { ...DB0().config, ...(c || {}) }; if (!Array.isArray(config.planos) || config.plv !== PLV) { config.planos = PL0(); config.plv = PLV; } if (!config.perfis) config.perfis = {}; return config; };
function fotoDe(db, idx) { return { idx: idx.slice(), cfg: JSON.stringify(db.config), peds: JSON.stringify(db.pedidos), cli: Object.fromEntries(db.clientes.map(c => [c.id, JSON.stringify(c)])) }; }
/* so = id do cliente: carrega só ele (rotas da área do cliente) */
async function getDB(env, so) {
  let idx = await env.DB.get("clis", "json");
  if (!Array.isArray(idx)) { await migrar(env); idx = (await env.DB.get("clis", "json")) || []; }
  const ids = so ? idx.filter(i => i === so) : idx;
  const [cfg, peds, ...cs] = await Promise.all([env.DB.get("cfg", "json"), env.DB.get("peds", "json"), ...ids.map(i => env.DB.get("cli:" + i, "json"))]);
  const db = { clientes: cs.filter(Boolean), pedidos: Array.isArray(peds) ? peds : [], config: cfgOk(cfg) };
  SNAP.set(db, { ...fotoDe(db, idx), parcial: !!so });
  return db;
}
async function putDB(env, db) {
  const s = SNAP.get(db) || { idx: [], cli: {}, parcial: false }, ops = [];
  const cfg = JSON.stringify(db.config); if (cfg !== s.cfg) ops.push(env.DB.put("cfg", cfg));
  const peds = JSON.stringify(db.pedidos); if (peds !== s.peds) ops.push(env.DB.put("peds", peds));
  for (const c of db.clientes) { const j = JSON.stringify(c); if (j !== s.cli[c.id]) { ops.push(env.DB.put("cli:" + c.id, j)); ops.push(...pubOps(env, c, s.cli[c.id] ? JSON.parse(s.cli[c.id]) : null)); } }
  let idx = s.idx;
  if (!s.parcial) {
    idx = db.clientes.map(c => c.id);
    if (JSON.stringify(idx) !== JSON.stringify(s.idx)) {
      ops.push(env.DB.put("clis", JSON.stringify(idx)));
      s.idx.filter(i => !idx.includes(i)).forEach(i => { ops.push(env.DB.delete("cli:" + i)); if (s.cli[i]) ops.push(...pubOps(env, null, JSON.parse(s.cli[i]))); });
    }
  }
  await Promise.all(ops);
  SNAP.set(db, { ...fotoDe(db, idx), parcial: s.parcial });
}
/* encarte virtual público: o que o /pub/<link> devolve (guardado pronto, para cada visita ler só um registro pequeno) */
function pubDe(c, e) {
  const ev = e.ev || {};
  if (!ev.ativo || !ev.pub || !ev.pub.html) return { ativo: false, motivo: "desligado", nome: c.nome, _c: c.id, _e: e.id };
  return { ativo: true, nome: c.nome, titulo: e.nome, html: ev.pub.html, v: ev.pub.v, prod: (ev.pub.prod || []).map(({ x, y, w, h, pg, ...r }) => r), info: ev.pub.info, vend: (ev.vend || []).map(({ nome, tel, foto }) => ({ nome, tel, foto })), _c: c.id, _e: e.id };
}
const pubsDe = c => { const m = {}; if (c) (c.encartes || []).forEach(e => { if (e.tipo === "virtual" && e.ev && e.ev.slug) m[e.ev.slug] = JSON.stringify(pubDe(c, e)); }); return m; };
function pubOps(env, c, antes) {
  const n = pubsDe(c), a = pubsDe(antes), ops = [];
  Object.keys(n).forEach(s => { if (n[s] !== a[s]) ops.push(env.DB.put("pubv:" + s, n[s])); });
  Object.keys(a).forEach(s => { if (!(s in n)) ops.push(env.DB.delete("pubv:" + s)); });
  return ops;
}
/* grava todos os dados de uma vez (migração e restaurar backup) */
async function gravarTudo(env, d) {
  const antes = (await env.DB.get("clis", "json")) || [], clientes = Array.isArray(d.clientes) ? d.clientes : [], ids = clientes.map(c => c.id);
  const velhos = await Promise.all(antes.map(i => env.DB.get("cli:" + i, "json")));
  await Promise.all([
    ...clientes.map(c => env.DB.put("cli:" + c.id, JSON.stringify(c))),
    ...clientes.flatMap(c => pubOps(env, c, velhos.find(v => v && v.id === c.id) || null)),
    ...velhos.filter(v => v && !ids.includes(v.id)).flatMap(v => [env.DB.delete("cli:" + v.id), ...pubOps(env, null, v)]),
    env.DB.put("cfg", JSON.stringify(cfgOk(d.config))), env.DB.put("peds", JSON.stringify(Array.isArray(d.pedidos) ? d.pedidos : [])),
  ]);
  await env.DB.put("clis", JSON.stringify(ids)); /* por último: só conta como migrado quando tudo foi gravado */
}
/* 1ª vez: divide o registro antigo "db" (que fica guardado como estava, de segurança) */
async function migrar(env) {
  const d = await env.DB.get("db", "json");
  await gravarTudo(env, d || DB0());
  if (d) await env.DB.put("db-migrado", String(Date.now()));
}
const pub = c => { const { senhaHash, ...r } = c; return r; };

/* ---------- Natal: personagem de Natal (login só por e-mail liberado pelo adm) ---------- */
const natalGet = async env => { const n = (await env.DB.get("natal", "json")) || {}; return { emails: Array.isArray(n.emails) ? n.emails : [], modelos: Array.isArray(n.modelos) ? n.modelos : [], titulo: n.titulo || "", cks: Array.isArray(n.cks) ? n.cks : [] }; };
const emailOk = e => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);
async function natalSalvar(env, body) {
  const n = await natalGet(env), antes = Object.fromEntries(n.emails.map(x => [x.e, x]));
  if (Array.isArray(body.emails)) {
    const vistos = new Set();
    n.emails = body.emails.slice(0, 5000).map(x => ({ e: str(x && x.e, 254).toLowerCase(), nome: str(x && x.nome, 80) })).filter(x => emailOk(x.e) && !vistos.has(x.e) && vistos.add(x.e))
      .map(x => ({ ...(antes[x.e] || { em: Date.now() }), ...x }));
  }
  if (Array.isArray(body.modelos)) n.modelos = body.modelos.slice(0, 200).filter(x => x && /^[a-z0-9]{6,40}$/.test(x.id)).map(x => ({ id: x.id, nome: str(x.nome, 60), em: +x.em || Date.now() }));
  if (typeof body.titulo == "string") n.titulo = str(body.titulo, 80);
  const usados = n.modelos.map(x => x.id);
  for (const id of (Array.isArray(body.apagar) ? body.apagar : []).slice(0, 200).map(String)) if (/^[a-z0-9]{6,40}$/.test(id) && !usados.includes(id)) await env.DB.delete("file:" + id);
  await env.DB.put("natal", JSON.stringify(n));
  return n;
}
/* venda aprovada do Personagem de Natal na Cakto: o e-mail do cliente entra sozinho na lista de liberados.
   Reconhece a venda pela oferta do checkout (pay.cakto.com.br/acihfs2_...) ou pelo nome do produto.
   Cada pedido só é usado uma vez (cks): se o adm remover o e-mail depois, ele não volta sozinho. */
const NATAL_OFERTA = "acihfs2";
const ehNatal = o => { const of = String((o && o.offer && o.offer.id) || ""), u = String((o && o.checkoutUrl) || ""), nm = String((o && o.product && o.product.name) || ""); return of.startsWith(NATAL_OFERTA) || u.includes("/" + NATAL_OFERTA) || /personagem/i.test(nm) && /natal/i.test(nm); };
async function natalLibera(env, pedidos) {
  const L = (pedidos || []).filter(o => o && o.id && (!o.status || o.status === "paid") && ehNatal(o))
    .map(o => ({ ck: str(o.id, 60), e: str((o.customer && o.customer.email) || o.customerEmail, 254).toLowerCase(), nome: str((o.customer && o.customer.name) || o.customerName, 80) }));
  if (!L.length) return 0;
  const n = await natalGet(env), cks = Array.isArray(n.cks) ? n.cks : [], feitos = new Set(cks), tem = new Set(n.emails.map(x => x.e));
  let mudou = false, novos = 0;
  for (const x of L) {
    if (feitos.has(x.ck) || !emailOk(x.e)) continue;
    feitos.add(x.ck); cks.push(x.ck); mudou = true;
    if (!tem.has(x.e)) { tem.add(x.e); n.emails.push({ e: x.e, nome: x.nome, em: Date.now(), auto: 1 }); novos++; }
  }
  if (mudou) { n.cks = cks.slice(-3000); await env.DB.put("natal", JSON.stringify(n)); }
  return novos;
}

async function session(env, req) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "");
  return m ? await env.DB.get("sess:" + m[1], "json") : null;
}
/* limite de tentativas de login: 8 erros no mesmo usuário ou 30 na mesma conexão = espera 15 min (o IP é guardado só como código, e some sozinho) */
const TENT_MAX_U = 8, TENT_MAX_IP = 30, TENT_TTL = 15 * 60;
async function tentChaves(req, u) { return ["tent:u:" + u, "tent:ip:" + (await sha("ip|" + (req.headers.get("CF-Connecting-IP") || "?"))).slice(0, 24)]; }
async function tentBloqueado(env, req, u) {
  const [ku, ki] = await tentChaves(req, u), [a, b] = await Promise.all([env.DB.get(ku), env.DB.get(ki)]);
  return (+a || 0) >= TENT_MAX_U || (+b || 0) >= TENT_MAX_IP;
}
async function tentErro(env, req, u) {
  const ks = await tentChaves(req, u);
  await Promise.all(ks.map(async k => env.DB.put(k, String((+(await env.DB.get(k)) || 0) + 1), { expirationTtl: TENT_TTL })));
}
const tentLimpa = async (env, req, u) => { await env.DB.delete((await tentChaves(req, u))[0]); };
const TENT_MSG = "Muitas tentativas erradas. Espere 15 minutos e tente de novo";
function b64ToBytes(b64) {
  const bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
/* arquivos grandes (vídeo do celular, motion pronto) chegam em partes de até 6 MB: filep:<id>:<n>; o file:<id> guarda só a ficha (partes, tamanho) */
const PARTE = 6 * 1024 * 1024, MAX_GRANDE = 150 * 1024 * 1024;
async function apagaArq(env, id) {
  if (!/^[a-z0-9]{6,40}$/.test(id || "")) return;
  const r = await env.DB.getWithMetadata("file:" + id, "arrayBuffer").catch(() => ({}));
  const n = (r && r.metadata && +r.metadata.partes) || 0;
  await Promise.all([env.DB.delete("file:" + id), env.DB.delete("fileup:" + id), ...Array.from({ length: n }, (_, i) => env.DB.delete("filep:" + id + ":" + i))]);
}
/* robô do PC (produz os motions): chave secreta ROBO_TOKEN guardada na Cloudflare, nunca no código */
async function roboOk(env, req) {
  const m = /^Robo\s+(\S{20,})$/.exec(req.headers.get("Authorization") || "");
  return !!(m && env.ROBO_TOKEN && await sha("robo|" + m[1]) === await sha("robo|" + env.ROBO_TOKEN));
}
function bytesToB64(a) {
  let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
}
/* imagem por link: só http(s) público, até 10 MB, só imagem; links do Google Drive e Dropbox viram download direto */
const IMG_MAX = 10 * 1048576;
function linkDireto(u) {
  let m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/);
  if (m) return "https://drive.google.com/uc?export=download&id=" + m[1];
  if (/^https:\/\/(www\.)?dropbox\.com\//.test(u)) { try { const x = new URL(u); x.searchParams.set("dl", "1"); return x.toString(); } catch { } }
  return u;
}
function tipoImg(b) {
  if (b[0] === 0xFF && b[1] === 0xD8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && /avif|avis/.test(String.fromCharCode(b[8], b[9], b[10], b[11]))) return "image/avif";
  return "";
}
async function imgDoLink(u0) {
  let u; try { u = new URL(linkDireto(u0.trim())); } catch { return { erro: "Link inválido" }; }
  if (!/^https?:$/.test(u.protocol)) return { erro: "O link precisa começar com http ou https" };
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^(\d+\.){3}\d+$/.test(host) || host.includes(":")) return { erro: "Link não permitido" };
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
  try {
    const r = await fetch(u.toString(), { signal: ac.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; CatalogoBot/1.0)", Accept: "image/*,*/*;q=0.5" } });
    if (!r.ok) return { erro: "O site da imagem respondeu " + r.status };
    if (+r.headers.get("content-length") > IMG_MAX) return { erro: "Imagem grande demais (máx. 10 MB)" };
    const rd = r.body.getReader(), partes = []; let tot = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; tot += value.length; if (tot > IMG_MAX) { ac.abort(); return { erro: "Imagem grande demais (máx. 10 MB)" }; } partes.push(value); }
    const bytes = new Uint8Array(tot); let o = 0; partes.forEach(x => { bytes.set(x, o); o += x.length; });
    const tipo = tipoImg(bytes);
    if (!tipo) return { erro: "O link não é de uma imagem" + (/drive\.google/.test(host) ? " (o arquivo do Drive precisa estar compartilhado com qualquer pessoa com o link)" : "") };
    return { tipo, bytes };
  } catch (x) { return { erro: x && x.name === "AbortError" ? "A imagem demorou demais para baixar" : "Não consegui baixar a imagem" }; }
  finally { clearTimeout(t); }
}
const cleanFiles = a => (Array.isArray(a) ? a : []).slice(0, 30)
  .map(f => ({ id: str(f && f.id, 40), nome: str(f && f.nome, 160), tipo: str(f && f.tipo, 100), tam: +(f && f.tam) || 0 }))
  .filter(f => /^[a-z0-9]{6,40}$/.test(f.id));
/* artes de redes sociais (WhatsApp, Stories, Feed): produtos lidos de cada imagem e artes geradas com os valores novos */
const limpaAr = a => {
  a = a || {};
  const fid = v => /^[a-z0-9]{6,40}$/.test(v || "") ? v : "", hex = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : "", n = v => Math.max(0, Math.round(+v || 0));
  const cam = v => /^[0-9/]{0,200}$/.test(String(v || "")) ? String(v || "") : "";
  const lim = (v, a, b) => Math.max(a, Math.min(b, Math.round((+v || 0) * 1000) / 1000));
  /* foto do produto (arte em HTML): arquivo, zoom e deslocamento dentro do espaço da foto */
  const fot = v => v && fid(v.id) ? { id: fid(v.id), z: lim(v.z || 1, .2, 6), dx: lim(v.dx, -2, 2), dy: lim(v.dy, -2, 2) } : null;
  const r4 = v => Array.isArray(v) && v.length == 4 ? v.map(n) : null, pr = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100) / 100);
  return {
    base: (Array.isArray(a.base) ? a.base : []).slice(0, 30).map(b => ({
      id: fid(b && b.id), k: str(b && b.k, 20).replace(/[^a-z0-9]/g, ""), w: n(b && b.w), h: n(b && b.h), m: n(b && b.m),
      prods: (Array.isArray(b && b.prods) ? b.prods : []).slice(0, 250).map(x => ({
        id: str(x && x.id, 40), x: n(x && x.x), y: n(x && x.y), w: n(x && x.w), h: n(x && x.h), ap: r4(x && x.ap), at: r4(x && x.at),
        nome: str(x && x.nome, 160), emb: str(x && x.emb, 80), preco: pr(x && x.preco), un: str(x && x.un, 6), esg: !!(x && x.esg), foto: fot(x && x.foto),
        ali: (Array.isArray(x && x.ali) ? x.ali : []).slice(0, 6).map(v => str(v, 120).toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean),
        cb: hex(x && x.cb), ct: hex(x && x.ct), cf: hex(x && x.cf),
        ref: x && x.ref ? { n: cam(x.ref.n), pi: cam(x.ref.pi), pc: cam(x.ref.pc), pf: cam(x.ref.pf), u: cam(x.ref.u), q: cam(x.ref.q), ql: str(x.ref.ql, 12), f: cam(x.ref.f), fw: n(x.ref.fw), fh: n(x.ref.fh), fb: r4(x.ref.fb) } : null,
        o: { nome: str(x && x.o && x.o.nome, 160), emb: str(x && x.o && x.o.emb, 80), preco: pr(x && x.o && x.o.preco), un: str(x && x.o && x.o.un, 6), foto: fot(x && x.o && x.o.foto) },
      })).filter(x => x.id && x.w > 0 && x.h > 0),
    })).filter(b => b.id),
    html: fid(a.html),
    txt: (Array.isArray(a.txt) ? a.txt : []).slice(0, 60).map(t => ({ m: n(t && t.m), path: cam(t && t.path), label: str(t && t.label, 40), v: str(t && t.v, 400), o: str(t && t.o, 400) })).filter(t => t.path),
    orig: cleanFiles(a.orig), ger: (Array.isArray(a.ger) ? a.ger : []).slice(0, 30).map(fid), gerado: +a.gerado || 0, ok: !!a.ok,
  };
};

/* ---------- banco de imagens de produtos (só o adm adiciona; separado por categoria; cada cliente vê as categorias liberadas para ele) ---------- */
const CATS0 = ['Mercado', 'Açaí', 'Pizzaria', 'Padaria', 'Sex shop'].map((nome, i) => ({ id: 'c' + i, nome }));
const bancoGet = async env => { const b = await env.DB.get('banco', 'json'); return b && Array.isArray(b.itens) ? b : { cats: CATS0, itens: [] }; };
const okId = v => /^[a-z0-9]{2,24}$/.test(v || '');
const limpaItem = (x, cats) => ({ id: okId(x && x.id) ? x.id : rid(10), nome: str(x && x.nome, 160), emb: str(x && x.emb, 80),
  cat: cats.some(c => c.id === (x && x.cat)) ? x.cat : (cats[0] || {}).id || '', foto: /^[a-z0-9]{6,40}$/.test(x && x.foto || '') ? x.foto : '', sf: !!(x && x.sf), t: +(x && x.t) || Date.now() });
async function bancoSalvar(env, body, db) {
  const b = await bancoGet(env);
  if (Array.isArray(body.cats)) b.cats = body.cats.slice(0, 60).map(c => ({ id: okId(c && c.id) ? c.id : rid(6), nome: str(c && c.nome, 40) })).filter(c => c.nome);
  const del = new Set((Array.isArray(body.del) ? body.del : []).map(String));
  let itens = b.itens.filter(x => !del.has(x.id) && b.cats.some(c => c.id === x.cat));
  (Array.isArray(body.add) ? body.add : []).slice(0, 500).map(x => limpaItem(x, b.cats)).filter(x => x.foto && x.nome).forEach(x => { const i = itens.findIndex(o => o.id === x.id); if (i >= 0) itens[i] = x; else itens.unshift(x); });
  b.itens = itens.slice(0, 20000); await env.DB.put('banco', JSON.stringify(b));
  /* fotos trocadas ou apagadas do banco: o arquivo sai do servidor, a não ser que ainda esteja em uso (banco ou encarte de algum cliente) */
  const usados = JSON.stringify(db.clientes) + JSON.stringify(b.itens);
  for (const id of (Array.isArray(body.apagar) ? body.apagar : []).slice(0, 500).map(String)) if (/^[a-z0-9]{6,40}$/.test(id) && !usados.includes(id)) await env.DB.delete('file:' + id);
  return b;
}
const bancoDoCliente = (b, c) => { const ok = new Set(c.cats || []); return { cats: b.cats.filter(x => ok.has(x.id)), itens: b.itens.filter(x => ok.has(x.cat)) }; };

/* ---------- temas (catálogo do adm) e loja do cliente ----------
   temas = { cats:[{id,nome}], itens:[{ id, nome, cat, caminho (tema do site) | arquivo (HTML enviado), capa, desc, todos, planos:[ids], clientes:[ids] }] }
   c.loja = { tema, slug, ativo, dados } · pubt:<link> = página pública pronta (tema + dados com as imagens já em endereço) */
const TEMAS0 = () => ({ cats: [{ id: "tmerc", nome: "Mercado" }, { id: "tpizza", nome: "Pizzaria" }, { id: "thamb", nome: "Hamburgueria" }, { id: "tsex", nome: "Sex shop" }, { id: "tjoia", nome: "Joias e relógios" }, { id: "troupa", nome: "Moda masculina" }], itens: [
  { id: "mercado", nome: "Mercado", cat: "tmerc", caminho: "temas/mercado/index.html", arquivo: "", capa: "", desc: "Topo escuro, banner, promoção em destaque e lista de produtos por categoria.", todos: true, planos: [], clientes: [] },
  { id: "pizzaria", nome: "Pizzaria", cat: "tpizza", caminho: "temas/pizzaria/index.html", arquivo: "", capa: "", desc: "Cardápio de pizzas com tamanhos, meio a meio, pizzas doces e bebidas.", todos: true, planos: [], clientes: [] },
  { id: "hamburgueria", nome: "Hamburgueria", cat: "thamb", caminho: "temas/hamburgueria/index.html", arquivo: "", capa: "", desc: "Lanches com adicionais (bacon, cheddar, vira combo), acompanhamentos e bebidas.", todos: true, planos: [], clientes: [] },
  { id: "sexshop", nome: "Sex shop", cat: "tsex", caminho: "temas/sexshop/index.html", arquivo: "", capa: "", desc: "Vitrine com busca, produtos em faixas, desconto no Pix e compra discreta.", todos: true, planos: [], clientes: [] },
  { id: "joias", nome: "Joias e relógios", cat: "tjoia", caminho: "temas/joias/index.html", arquivo: "", capa: "", desc: "Vitrine elegante em preto e dourado: anéis, colares, brincos, relógios e pulseiras, com desconto no Pix.", todos: true, planos: [], clientes: [] },
  { id: "roupas", nome: "Moda masculina", cat: "troupa", caminho: "temas/roupas/index.html", arquivo: "", capa: "", desc: "Loja de roupas masculinas: camisetas, camisas, calças, calçados, relógios, pulseiras e acessórios, com troca fácil e desconto no Pix.", todos: true, planos: [], clientes: [] }] });
/* temas do site (caminho) que ainda não estão no catálogo salvo entram sozinhos, com a categoria deles */
/* "Redes sociais": modelos de arte (HTML editável, como o encarte do Instagram) exclusivos por cliente; categoria sempre presente */
const CAT_REDES = { id: "redes", nome: "Redes sociais" };
const comRedes = t => { if (!t.cats.some(k => k.id === CAT_REDES.id)) t.cats.push({ ...CAT_REDES }); return t; };
const FORMATOS = ["instagram", "stories", "whatsapp"];
const temasGet = async env => {
  const t = await env.DB.get("temas", "json"), b = TEMAS0(); if (!t || !Array.isArray(t.itens)) return comRedes(b);
  b.itens.forEach(x => { if (!t.itens.some(y => y.id === x.id || (y.caminho && y.caminho === x.caminho))) { t.itens.push(x); const c = b.cats.find(k => k.id === x.cat); if (c && !t.cats.some(k => k.id === c.id)) t.cats.push(c); } });
  return comRedes(t);
};
const okIdT = v => /^[a-z0-9-]{2,30}$/.test(v || "");
const fidT = v => /^[a-z0-9]{6,40}$/.test(v || "") ? v : "";
const limpaTema = (x, cats) => ({ id: okIdT(x && x.id) ? x.id : rid(8), nome: str(x && x.nome, 60), cat: cats.some(c => c.id === (x && x.cat)) ? x.cat : (cats[0] || {}).id || "",
  caminho: /^temas\/[a-z0-9-]+\/index\.html$/.test((x && x.caminho) || "") ? x.caminho : "", arquivo: fidT(x && x.arquivo), capa: fidT(x && x.capa), desc: str(x && x.desc, 300),
  formato: FORMATOS.includes(x && x.formato) ? x.formato : "instagram",
  todos: !!(x && x.todos), planos: (Array.isArray(x && x.planos) ? x.planos : []).map(String).slice(0, 30), clientes: (Array.isArray(x && x.clientes) ? x.clientes : []).map(String).slice(0, 500) });
const temaLiberado = (t, c) => !!t && (t.todos || (t.planos || []).includes(c.plano) || (t.clientes || []).includes(c.id));
const hexT = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
const num2 = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100) / 100);
const CORES_T = ["pri", "topo", "fundo", "texto", "preco", "menuFundo", "menuIcone", "carroFundo", "carroIcone", "logoFundo", "cartaoFundo", "cartaoTexto", "seloFundo", "seloTexto", "zap"];
function limpaLoja(d) {
  d = d || {}; const l = d.loja || {}, cores = {}; CORES_T.forEach(k => { const v = hexT((d.cores || {})[k]); if (v) cores[k] = v; }); cores.logoFundoComImagem = !!((d.cores || {}).logoFundoComImagem);
  /* nicho pizzaria: tamanhos, meio a meio (regra + adicional) e preço por tamanho em cada sabor */
  const pz = d.pizza || {}, tams = (Array.isArray(pz.tamanhos) ? pz.tamanhos : []).slice(0, 6).map(t => ({ id: str(t && t.id, 12).replace(/[^a-z0-9]/gi, "") || rid(4), nome: str(t && t.nome, 20), fatias: Math.min(32, Math.max(0, parseInt(t && t.fatias) || 0)) })).filter(t => t.nome);
  const precos = x => { const o = {}; if (x && x.precos && typeof x.precos === "object") tams.forEach(t => { const v = num2(x.precos[t.id]); if (v) o[t.id] = v; }); return o; };
  const prod = x => { const o = { id: str(x && x.id, 30) || rid(6), nome: str(x && x.nome, 160), desc: str(x && x.desc, 160), preco: num2(x && x.preco), de: num2(x && x.de), un: str(x && x.un, 6), img: fidT(x && x.img), esg: !!(x && x.esg) }; if (x && x.pend) o.pend = 1; const vt = str(x && x.tams, 80), vc = str(x && x.cores, 120); if (vt) o.tams = vt; if (vc) o.cores = vc; const vs = str(x && x.sub, 40).trim(); if (vs) o.sub = vs; const p = precos(x); if (Object.keys(p).length) { o.precos = p; if (!o.preco) o.preco = Math.min(...Object.values(p)); } return o; };
  return { loja: { nome: str(l.nome, 60), logo: fidT(l.logo), logoTam: Math.min(200, Math.max(60, Math.round(+l.logoTam || 100))), whatsapp: String(l.whatsapp || "").replace(/\D/g, "").slice(0, 15), endereco: str(l.endereco, 160), validade: str(l.validade, 120), instagram: str(l.instagram, 40).replace(/[^a-zA-Z0-9._]/g, ""), ...((+l.minimo > 0 && +l.minimo < 1e6) ? { minimo: Math.round(+l.minimo * 100) / 100 } : {}), ...(() => { const a = l.aviso || {}, av = { ...(a.on ? { on: true } : {}), ...(a.natal ? { natal: true } : {}), ...(str(a.txt, 90) ? { txt: str(a.txt, 90) } : {}), ...(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(a.fim || "") ? { fim: a.fim } : {}), ...Object.fromEntries(["cf", "ct", "cb", "cbt"].filter(k => /^#[0-9a-f]{6}$/i.test(a[k] || "")).map(k => [k, a[k]])) }; return Object.keys(av).length ? { aviso: av } : {}; })(), ...(() => { const vend = (Array.isArray(l.vend) ? l.vend : []).slice(0, 12).map(v => ({ nome: str(v && v.nome, 40), tel: String((v && v.tel) || "").replace(/\D/g, "").slice(0, 15), foto: fidT(v && v.foto) })).filter(v => v.tel.length >= 10); return vend.length ? { vend } : {}; })() }, cores,
    banners: (Array.isArray(d.banners) ? d.banners : []).slice(0, 10).map(b => ({ img: fidT(b && b.img), ...(fidT(b && b.imgD) ? { imgD: fidT(b.imgD) } : {}), link: /^https?:\/\//.test((b && b.link) || "") ? str(b.link, 300) : "" })).filter(b => b.img),
    destaques: (Array.isArray(d.destaques) ? d.destaques : []).slice(0, 10).map(x => ({ titulo: str(x && x.titulo, 30), ...prod(x), ...(Array.isArray(x && x.prods) && x.prods.length ? { prods: [...new Set(x.prods.slice(0, 60).map(v => str(v, 30)).filter(Boolean))] } : {}) })).filter(x => x.nome || x.preco),
    categorias: (Array.isArray(d.categorias) ? d.categorias : []).slice(0, 60).map(c => ({ nome: str(c && c.nome, 40), ...(c && (c.tipo === "pizza" || c.tipo === "extras") ? { tipo: c.tipo } : {}), ...(Array.isArray(c && c.subs) && c.subs.length ? { subs: [...new Set(c.subs.slice(0, 40).map(v => str(v, 40).trim()).filter(Boolean))] } : {}), produtos: (Array.isArray(c && c.produtos) ? c.produtos : []).slice(0, 500).map(prod).filter(p => p.nome) })).filter(c => c.nome),
    ...(d.pizza ? { pizza: { tamanhos: tams, meio: pz.meio !== false, regra: pz.regra === "maior" ? "maior" : "media", adicional: num2(pz.adicional) } } : {}),
    /* nicho hamburgueria: adicionais (lista única) para as categorias com tipo "extras" */
    ...(d.extras ? { extras: { titulo: str(d.extras.titulo, 40), max: Math.min(20, Math.max(0, parseInt(d.extras.max) || 0)), itens: (Array.isArray(d.extras.itens) ? d.extras.itens : []).slice(0, 40).map(a => ({ id: str(a && a.id, 12).replace(/[^a-z0-9]/gi, "") || rid(4), nome: str(a && a.nome, 60), preco: num2(a && a.preco) })).filter(a => a.nome) } } : {}),
    ...(d.layout ? { layout: { heroTit: str(d.layout.heroTit, 40), heroDest: str(d.layout.heroDest, 40), heroSub: str(d.layout.heroSub, 140), heroBtn: str(d.layout.heroBtn, 24), preco: d.layout.preco === "simples" ? "simples" : "grande", foto: d.layout.foto === "redonda" ? "redonda" : "quadrada", ...(fidT(d.layout.heroImg) ? { heroImg: fidT(d.layout.heroImg) } : {}) } } : {}) };
}
/* dados prontos para a página: imagens viram endereço completo */
/* produtos novos da planilha esperando a foto da equipe */
const pendDe = d => ((d && d.categorias) || []).reduce((a, cat) => a + (cat.produtos || []).filter(x => x.pend).length, 0);
function avisoFotos(db, c) {
  const n = pendDe(c.loja && c.loja.dados), ab = db.pedidos.find(x => x.clienteId === c.id && x.tipo === "fotos" && x.status !== "concluido");
  if (!n) { if (ab) { ab.status = "concluido"; ab.atualizado = Date.now(); } return; }
  const obs = `${n} produto${n == 1 ? "" : "s"} da loja aguardando foto. Coloque as fotos e publique.`;
  if (ab) { ab.obs = obs; ab.atualizado = Date.now(); return; }
  db.pedidos.unshift({ id: rid(8), tipo: "fotos", clienteId: c.id, clienteNome: c.nome, encarteId: "", encarteNome: "Loja: produtos novos pela planilha", obs, arquivos: [], status: "novo", criado: Date.now() });
  db.pedidos = db.pedidos.slice(0, 1000);
}
function lojaPublica(c, t, origem) {
  const L = c.loja || {}, d = L.dados || {}, u = id => id ? origem + "/f/" + id : "";
  const p = x => ({ ...x, img: u(x.img) });
  return { ativo: true, nome: c.nome, tema: { caminho: t.caminho || "", arquivo: t.arquivo || "" }, _c: c.id,
    dados: { loja: { ...d.loja, logo: u(d.loja && d.loja.logo), ...(d.loja && d.loja.vend ? { vend: d.loja.vend.map(v => ({ ...v, foto: u(v.foto) })) } : {}) }, cores: d.cores || {}, banners: (d.banners || []).map(b => ({ ...b, img: u(b.img), ...(b.imgD ? { imgD: u(b.imgD) } : {}) })), destaques: (d.destaques || []).map(p), categorias: (d.categorias || []).map(cat => ({ nome: cat.nome, ...(cat.tipo ? { tipo: cat.tipo } : {}), produtos: cat.produtos.filter(x => !x.pend).map(p), _n: cat.produtos.length })).filter(cat => cat.produtos.length || !cat._n).map(({ _n, ...cat }) => cat), ...(d.pizza ? { pizza: d.pizza } : {}), ...(d.extras ? { extras: d.extras } : {}), ...(d.layout ? { layout: { ...d.layout, ...(d.layout.heroImg ? { heroImg: u(d.layout.heroImg) } : {}) } } : {}) } };
}

/* dia no horário de Brasília (AAAA-MM-DD), com deslocamento em dias */
const diaBR = (d = 0) => new Date(Date.now() - 3 * 36e5 + d * 864e5).toISOString().slice(0, 10);

/* ---------- histórico das publicações do encarte virtual (últimas 10, guardado à parte em hist:<cliente>:<encarte>) ---------- */
const histKey = (c, e) => "hist:" + c + ":" + e;
const histGet = async (env, c, e) => { const L = await env.DB.get(histKey(c, e), "json"); return Array.isArray(L) ? L : []; };
async function histGuarda(env, c, e, pub) { if (!pub || !pub.html) return; const L = await histGet(env, c, e); if (L[0] && L[0].v === pub.v) return; L.unshift(pub); await env.DB.put(histKey(c, e), JSON.stringify(L.slice(0, 10))); }
/* resumo de cada versão: quantos produtos mudam em relação à que está no ar */
function histResumo(L, atual) {
  const m = {}; ((atual && atual.prod) || []).forEach(p => { m[p.id] = p; });
  return L.map(x => { let pr = 0, nm = 0, es = 0; (x.prod || []).forEach(p => { const a = m[p.id]; if (!a) return; if (Math.abs((a.preco || 0) - (p.preco || 0)) > .004) pr++; if ((a.nome || "") !== (p.nome || "")) nm++; if (!!a.esg !== !!p.esg) es++; });
    return { v: x.v, por: x.por || "adm", rest: x.rest || 0, n: (x.prod || []).length, pr, nm, es }; });
}
async function histRestaura(env, c, e, ev, v, por) {
  const L = await histGet(env, c.id, e.id), x = L.find(o => o.v === +v); if (!x) return false;
  await histGuarda(env, c.id, e.id, ev.pub);
  ev.pub = { ...x, v: Date.now(), por, rest: x.v }; ev.html = x.html; ev.pags = x.pags || ev.pags; ev.rascunho = { prod: x.prod, info: x.info };
  return true;
}

/* ---------- backup diário (todos os dados do painel, sem os arquivos de imagem; últimos 30 dias em backup:<AAAA-MM-DD>) ---------- */
async function fazBackup(env) {
  const dia = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10), dados = await getDB(env), banco = await env.DB.get("banco", "json");
  const db = { clientes: dados.clientes, pedidos: dados.pedidos, config: dados.config };
  const b = { em: Date.now(), db, banco: banco || null };
  await env.DB.put("backup:" + dia, JSON.stringify(b), { expirationTtl: 31 * 864e2, metadata: { em: b.em, clientes: (db.clientes || []).length } });
  return dia;
}

/* ---------- chat (cada cliente em chat:<id>; resumo para o administrador em "chats") ---------- */
const chatGet = async (env, id) => { const c = await env.DB.get("chat:" + id, "json"); return c && Array.isArray(c.m) ? c : { m: [], lidoCli: 0, lidoAdm: 0 }; };
async function chatPut(env, id, ch, ev) {
  await env.DB.put("chat:" + id, JSON.stringify(ch));
  const ix = (await env.DB.get("chats", "json")) || {}, x = ix[id] || { novasAdm: 0, novasCli: 0 };
  if (ev.txt) { x.ult = Date.now(); x.txt = ev.txt.slice(0, 120); x.de = ev.de; if (ev.nome) x.nome = ev.nome; if (ev.de === "cli") x.novasAdm = (x.novasAdm || 0) + 1; else x.novasCli = (x.novasCli || 0) + 1; }
  if (ev.lidoAdm) x.novasAdm = 0;
  if (ev.lidoCli) x.novasCli = 0;
  ix[id] = x;
  await env.DB.put("chats", JSON.stringify(ix));
}

/* ---------- rotas ---------- */
/* ===== rastreio ao vivo (landing page e checkout) =====
   Um contador só, na memória da Cloudflare (Durable Object): cada visitante manda um sinal a cada 30 s
   enquanto a página está aberta na tela; quem some por mais de 75 s sai da conta. Nada é gravado por visita
   (só os códigos e o pico do dia). Localização aproximada pela conexão, sem guardar IP. */
const RJS = `(function(){var s=document.currentScript;if(!s||window.__cvr)return;var t=s.getAttribute("data-t");if(!t)return;window.__cvr=1;
var U=s.src.split("/r.js")[0]+"/r/p",v;try{v=localStorage.getItem("cvr_v");if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem("cvr_v",v)}}catch(e){v=Math.random().toString(36).slice(2)}
try{var qv=new URLSearchParams(location.search).get("cvr");if(qv&&qv.length<41){v=qv;try{localStorage.setItem("cvr_v",v)}catch(e){}}}catch(e){}
document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a)return;try{var u=new URL(a.href,location.href);if(u.host!==location.host&&u.protocol.indexOf("http")===0){u.searchParams.set("cvr",v);a.href=u.toString()}}catch(x){}},true);
function m(x){var d=JSON.stringify({t:t,v:v,sai:x?1:0,h:document.hidden?1:0});if(x&&navigator.sendBeacon){try{navigator.sendBeacon(U,d);return}catch(e){}}try{fetch(U,{method:"POST",body:d,keepalive:true,mode:"no-cors"})}catch(e){}}
m(0);setInterval(function(){m(0)},30000);
document.addEventListener("visibilitychange",function(){m(0)});addEventListener("pagehide",function(){m(1)});addEventListener("pageshow",function(e){if(e.persisted)m(0)});})();`;
const OUTRA_ABA = 10 * 6e4; /* em outra aba por mais de 10 min sem voltar: sai da conta */
export class Presenca {
  constructor(state) { this.st = state; this.v = new Map(); this.ini = new Map(); this.fc = new Map(); this.tk = null; this.pk = null; }
  async fetch(req) {
    const u = new URL(req.url), b = req.method === "POST" ? await req.json().catch(() => ({})) : {}, agora = Date.now();
    if (!this.tk) { this.tk = (await this.st.storage.get("tk")) || {}; this.pk = (await this.st.storage.get("pk")) || {}; }
    for (const [k, x] of this.v) if (agora - x.t > 140e3 || (x.oc && agora - x.oc > OUTRA_ABA)) this.v.delete(k);
    if (this.ini.size > 5000 || Math.random() < 0.02) { for (const [k, x] of this.ini) if (agora - x.t > 30 * 6e4) this.ini.delete(k); for (const [k, t] of this.fc) if (agora - t > 2 * 36e5) this.fc.delete(k); }
    const conta = k => { let n = 0; for (const x of this.v.values()) if (x.k === k) n++; return n; };
    if (u.pathname === "/tk") { if (b.set) { this.tk = b.set; await this.st.storage.put("tk", this.tk); } return Response.json(this.tk); }
    if (u.pathname === "/ping") {
      const k = b.site || (this.tk.p && b.t === this.tk.p) ? "p" : this.tk.c && b.t === this.tk.c ? "c" : ""; if (!k || !b.v) return new Response("recusado", { status: 200 });
      const id = k + ":" + String(b.v).slice(0, 40);
      if (b.sai) this.v.delete(id);
      else if (this.v.has(id) || this.v.size < 20000) {
        /* início da visita guardado à parte: trocar de aba e voltar não zera o tempo na página */
        const vid = String(b.v).slice(0, 40), ik = k + ":" + vid, i0 = this.ini.get(ik), oc = b.h ? (i0 && i0.oc) || agora : 0;
        this.ini.set(ik, { ini: i0 && agora - i0.t < 30 * 6e4 ? i0.ini : agora, t: agora, oc });
        if (oc && agora - oc > OUTRA_ABA) { this.v.delete(id); return new Response("outra-aba:" + k, { status: 200 }); }
        if (k === "c") this.fc.set(vid, agora);
        this.v.set(id, { k, v: vid, t: agora, oc, ini: this.ini.get(ik).ini, uf: b.uf, cid: b.cid, pais: b.pais, la: b.la, lo: b.lo });
        const dia = b.dia || "", n = conta(k);
        if (this.pk.dia !== dia) this.pk = { dia, p: 0, c: 0 };
        if (n > (this.pk[k] || 0)) { this.pk[k] = n; this.pk.em = this.pk.em || {}; this.pk.em[k] = agora; await this.st.storage.put("pk", this.pk); }
        /* visitas únicas do dia por estado (e cidade), guardadas por 8 dias */
        if (dia) {
          if (!this.vd) this.vd = (await this.st.storage.get("vd")) || { dias: {}, vis: {}, visDia: "" };
          if (this.vd.visDia !== dia) { this.vd.vis = {}; this.vd.visDia = dia; }
          const vk = k + vid;
          if (!this.vd.vis[vk] && Object.keys(this.vd.vis).length < 40000) {
            this.vd.vis[vk] = 1;
            const Dd = this.vd.dias[dia] = this.vd.dias[dia] || { p: {}, c: {}, cid: {} }, br = !b.pais || b.pais === "BR", uf = br ? (b.uf || "?") : "EX";
            Dd[k][uf] = (Dd[k][uf] || 0) + 1;
            if (k === "p" && br && b.cid) { const ck = uf + "|" + String(b.cid).slice(0, 40); if (Dd.cid[ck] || Object.keys(Dd.cid).length < 400) Dd.cid[ck] = (Dd.cid[ck] || 0) + 1; }
            const ds = Object.keys(this.vd.dias).sort(); while (ds.length > 8) delete this.vd.dias[ds.shift()];
            await this.st.storage.put("vd", this.vd);
          }
        }
      }
      return new Response(b.sai ? "saiu:" + k : "contou:" + k, { status: 200 });
    }
    if (u.pathname === "/evento") {
      if (!this.ev) this.ev = (await this.st.storage.get("ev")) || [];
      const e = b.e || {}; if (!e.ev) return new Response(null, { status: 204 });
      if (e.id && this.ev.some(x => x.id === e.id && x.ev === e.ev)) return new Response(null, { status: 204 });
      this.ev.unshift({ ...e, t: agora }); this.ev = this.ev.filter(x => agora - x.t < 864e5).slice(0, 300);
      await this.st.storage.put("ev", this.ev); return new Response(null, { status: 204 });
    }
    if (u.pathname === "/estado") {
      if (!this.ev) this.ev = (await this.st.storage.get("ev")) || [];
      const noCk = new Set([...this.v.values()].filter(x => x.k === "c").map(x => x.v));
      const itens = [...this.v.values()].map(({ k, v, t, oc, ini, uf, cid, pais, la, lo }) => ({ k, t, ini, uf, cid, pais, la, lo, ...(oc ? { oc } : {}), ...(k === "p" ? { ck: noCk.has(v) ? "agora" : this.fc.has(v) ? "foi" : "" } : {}) }));
      if (!this.vd) this.vd = (await this.st.storage.get("vd")) || { dias: {} };
      const pk = this.pk.dia === b.dia ? this.pk : { p: 0, c: 0 };
      return Response.json({ agora, p: conta("p"), c: conta("c"), pico: { p: pk.p || 0, c: pk.c || 0 }, itens, ok: !!(this.tk.p && this.tk.c), ev: this.ev.slice(0, 40), dias: this.vd.dias || {} });
    }
    return new Response("not found", { status: 404 });
  }
}
const okUrl = u => { try { const x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") && x.hostname.includes("."); } catch (e) { return false; } };
/* ===== lojas dos clientes no link curto: catalogos.cinevegas.com.br/nome-da-loja ===== */
const CAT_HOST = "catalogos.cinevegas.com.br", SITE = "https://painel.cinevegas.com.br";
const CAT_VAZIO = "<!DOCTYPE html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>Catálogos Cinevegas</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#f4f4f5;font-family:system-ui,sans-serif;text-align:center;padding:24px}b{display:block;font-size:20px;margin-bottom:6px}span{color:#a1a1aa}</style></head><body><div><b>Loja não encontrada</b><span>Confira o link que você recebeu.</span></div></body></html>";
/* depois do nome da loja: categoria, subcategoria (opcional) e página (opcional) — ex.: /loja/cosmeticos/geis/2 */
function catOk(P) {
  if (!P.length) return true;
  const nome = x => /^[a-z0-9-]{1,80}$/.test(x), pag = x => /^[1-9][0-9]{0,3}$/.test(x);
  if (P.length > 3 || !nome(P[0])) return false;
  if (P.length == 1) return true;
  if (pag(P[1])) return P.length == 2;
  return nome(P[1]) && (P.length == 2 || pag(P[2]));
}
async function catalogo(url, env, req) {
  /* /nome-da-loja ou /nome-da-loja/categoria (a categoria a própria loja abre, sem recarregar) */
  const partes = decodeURIComponent(url.pathname).split("/").filter(Boolean).map(s => s.toLowerCase()), seg = partes[0] || "";
  const html = (b, st, cc) => new Response(b, { status: st, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cc || "public, max-age=300" } });
  if (req && req.method === "POST" && partes.length === 2 && partes[1] === "pedido") return recebePedido(req, env, seg);
  if (req && req.method === "POST" && partes.length === 2 && partes[1] === "ev") return recebeEvento(req, env, seg);
  if (req && req.method === "POST" && partes.length === 2 && partes[1] === "cadastro") return recebeCadastro(req, env, seg);
  if (!/^[a-z0-9-]{3,60}$/.test(seg) || !catOk(partes.slice(1)))return html(CAT_VAZIO, 404, "public, max-age=60");
  /* entrega a loja pronta numa ida só: dados + tema juntos (sem a página buscar um e depois o outro) */
  try {
    const pv = await env.DB.get("pubt:" + seg, "json");
    if (!pv) return html(CAT_VAZIO, 404, "public, max-age=30");
    if (!pv.ativo) return html(CAT_VAZIO.replace("Loja não encontrada", "Loja fora do ar no momento").replace("Confira o link que você recebeu.", "Volte daqui a pouco para ver as ofertas."), 200, "public, max-age=15");
    const t = pv.tema || {}; let tema = "";
    if (t.caminho && /^[a-z0-9/_.-]+\.html$/i.test(t.caminho)) { const r = await fetch(SITE + "/" + t.caminho, { cf: { cacheTtl: 300, cacheEverything: true } }); if (r.ok) tema = await r.text(); }
    else if (t.arquivo && /^[a-z0-9]{6,40}$/.test(t.arquivo)) tema = (await env.DB.get("file:" + t.arquivo, "text")) || "";
    if (tema) {
      const dados = "<script>window.TEMA_BASE=\"/" + seg + "\";window.TEMA_PED=\"/" + seg + "/pedido\";window.TEMA_EV=\"/" + seg + "/ev\";" + (await usaPdv(env, pv) ? "window.TEMA_CAD=\"/" + seg + "/cadastro\";" : "") + PED_JS + "window.TEMA=" + JSON.stringify(await comEstoque(env, pv)).replace(/</g, "\\u003c") + ";</script>";
      tema = /<head[^>]*>/i.test(tema) ? tema.replace(/<head[^>]*>/i, m => m + dados) : dados + tema;
      return html(tema, 200, "public, max-age=15");
    }
  } catch (x) { /* se algo falhar, cai no jeito antigo abaixo */ }
  /* a página da loja é a mesma do painel (/t/); a base faz os temas carregarem de lá */
  const r = await fetch(SITE + "/t/index.html", { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) return html(CAT_VAZIO, 502, "no-store");
  const h = (await r.text()).replace(/<head[^>]*>/i, m => m + "<base href=\"" + SITE + "/t/\">");
  return html(h, 200);
}
/* ===== site da Cinevegas: cinevegas.com.br mostra a landing page (painel.../conheca/) ===== */
const LP_HOSTS = ["cinevegas.com.br", "www.cinevegas.com.br"];
async function landing(url) {
  if (url.hostname !== LP_HOSTS[0]) return Response.redirect("https://" + LP_HOSTS[0] + url.pathname + url.search, 301);
  const p = url.pathname === "/" ? "/index.html" : url.pathname;
  if (!/^\/(index\.html|img\/[a-z0-9-]+\.(webp|png|jpg)|videos\/[a-z0-9-]+\.(mp4|jpg))$/.test(p)) return Response.redirect("https://" + LP_HOSTS[0] + "/", 302);
  const r = await fetch(SITE + "/conheca" + p, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) return new Response("Página indisponível no momento.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (p !== "/index.html") { const hd = new Headers(r.headers); hd.set("Cache-Control", "public, max-age=86400"); return new Response(r.body, { status: 200, headers: hd }); }
  /* links "../" da página apontam para o painel (temas, PDV, ícone) */
  const html = (await r.text()).replace(/(["'`(])\.\.\//g, "$1" + SITE + "/");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
/* ===== Cakto: vendas aprovadas e pendentes de hoje + avisos em tempo real (webhook) ===== */
const CK = "https://api.cakto.com.br/public_api/";
const CK_EVENTOS = ["purchase_approved", "purchase_refused", "pix_gerado", "boleto_gerado", "picpay_gerado", "checkout_abandonment", "pix_expirado", "refund", "chargeback"];
async function caktoToken(env, rc, novo) {
  const a = rc.api; if (!a || !a.secret) return null;
  if (!novo && rc.tok && rc.tok.em === a.em && rc.tok.exp > Date.now() + 12e4) return rc.tok.v;
  const r = await fetch(CK + "token/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: a.id, client_secret: a.secret }).toString() });
  if (!r.ok) throw { message: r.status === 401 ? "A Cakto recusou o Client ID ou o Client Secret" : r.status === 429 ? "A Cakto pediu para esperar um pouco (muitas tentativas)" : "A Cakto não respondeu (" + r.status + ")" };
  const d = await r.json(); rc.tok = { v: d.access_token, exp: Date.now() + (+d.expires_in || 36000) * 1000, em: a.em, scope: str(d.scope, 300) };
  await env.DB.put("rast", JSON.stringify(rc)); return rc.tok.v;
}
async function caktoGet(env, rc, path) {
  let tk = await caktoToken(env, rc), r = await fetch(CK + path, { headers: { Authorization: "Bearer " + tk } });
  if (r.status === 401) { tk = await caktoToken(env, rc, true); r = await fetch(CK + path, { headers: { Authorization: "Bearer " + tk } }); }
  if (!r.ok) throw { message: r.status === 403 ? "A chave da Cakto não tem permissão para ler pedidos (marque o escopo de pedidos)" : "A Cakto não respondeu (" + r.status + ")" };
  return r.json();
}
const ckNum = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
async function caktoVendas(env, rc) {
  if (!rc.api || !rc.api.secret) return null;
  const C = typeof caches !== "undefined" ? caches.default : null, ck = new Request("https://cache.cinevegas/cakto/" + diaBR() + "/" + rc.api.em + "/" + (rc.cv || 0));
  if (C) { const hit = await C.match(ck); if (hit) return hit.json(); }
  let out;
  try {
    const d = diaBR(), junta = async q => { const L = []; let pg = 1, tot = 0; do { const r = await caktoGet(env, rc, "orders/?" + q + "&limit=500&page=" + pg); tot = r.count || 0; L.push(...(r.results || [])); if (!r.next) break; pg++; } while (pg <= 4); return { L, tot }; };
    const [ap, pe] = await Promise.all([junta("status=paid&paidAt__gte=" + d + "&ordering=-paidAt"), junta("status=waiting_payment&createdAt__gte=" + d + "&ordering=-createdAt")]);
    const resumo = ({ L, tot }) => { const por = {}; let v = 0; L.forEach(o => { const m = o.paymentMethod || "outro", x = ckNum(o.amount || o.baseAmount); v += x; por[m] = por[m] || { n: 0, v: 0 }; por[m].n++; por[m].v += x; }); return { n: tot || L.length, v: Math.round(v * 100) / 100, por }; };
    const ult = L => L.slice(0, 8).map(o => ({ id: o.id, prod: str(o.product && o.product.name, 80), v: ckNum(o.amount || o.baseAmount), pg: o.paymentMethod || "", uf: str(o.address && o.address.state, 4), cid: str(o.address && o.address.city, 40), em: o.paidAt || o.createdAt }));
    out = { ok: true, ap: resumo(ap), pe: resumo(pe), ultAp: ult(ap.L), ultPe: ult(pe.L), em: Date.now() };
  } catch (x) { out = { ok: false, erro: x.message || "Não consegui falar com a Cakto", em: Date.now() }; }
  if (C) await C.put(ck, new Response(JSON.stringify(out), { headers: { "Cache-Control": "max-age=" + (out.ok ? 30 : 60) } }));
  return out;
}
/* registra (ou reaproveita) o webhook da Cakto apontando para este servidor */
async function caktoWebhook(env, rc, origem) {
  const url = origem + "/wh/cakto", tk = await caktoToken(env, rc);
  const H = { Authorization: "Bearer " + tk, "Content-Type": "application/json" };
  const lr = await fetch(CK + "webhook/?limit=100&url=" + encodeURIComponent(url), { headers: H });
  if (lr.ok) { const l = await lr.json(), w = (l.results || []).find(x => x.url === url); if (w && w.fields && w.fields.secret) return { id: w.id, secret: w.fields.secret }; }
  const pr = await fetch(CK + "products/?limit=500", { headers: H }); if (!pr.ok) throw { message: "Não consegui listar os produtos na Cakto (" + pr.status + ")" };
  const prods = ((await pr.json()).results || []).map(x => String(x.id)); if (!prods.length) throw { message: "Nenhum produto encontrado na Cakto" };
  const r = await fetch(CK + "webhook/", { method: "POST", headers: H, body: JSON.stringify({ name: "Cinevegas · painel ao vivo", url, products: prods, events: CK_EVENTOS, status: "active" }) });
  if (!r.ok) { const t = await r.text(); throw { message: r.status === 403 ? "A chave da Cakto não tem permissão de webhooks (marque o escopo de webhooks)" : "A Cakto não aceitou o webhook (" + r.status + ") " + t.slice(0, 120) }; }
  const w = await r.json(); return { id: w.id, secret: w.fields && w.fields.secret };
}
/* garante que o webhook avisa de todos os produtos (os criados depois de ligar a Cakto ficavam de fora) */
async function caktoWhGarante(env, rc) {
  if (!rc.api || !rc.api.secret || !rc.api.wh || !rc.api.wh.id) return;
  const tk = await caktoToken(env, rc), H = { Authorization: "Bearer " + tk, "Content-Type": "application/json" };
  const [wr, pr] = await Promise.all([fetch(CK + "webhook/" + rc.api.wh.id + "/", { headers: H }), fetch(CK + "products/?limit=500", { headers: H })]);
  if (!wr.ok || !pr.ok) return;
  const w = await wr.json(), prods = ((await pr.json()).results || []).map(x => String(x.id));
  const tem = (w.products || []).map(x => String((x && x.id) || x)), falta = prods.filter(id => !tem.includes(id));
  if (!falta.length) return;
  const evs = [...new Set((w.events || []).map(e => String((e && e.custom_id) || e)).concat(CK_EVENTOS))];
  await fetch(CK + "webhook/" + rc.api.wh.id + "/", { method: "PUT", headers: H, body: JSON.stringify({ name: w.name || "Cinevegas · painel ao vivo", url: w.url, products: tem.concat(falta), events: evs, status: w.status || "active" }) });
}
/* a cada 30 min: confere as vendas pagas dos últimos 10 dias e libera quem ficou de fora (se um aviso da Cakto se perder) */
async function natalSync(env) {
  const rc = (await env.DB.get("rast", "json")) || {}; if (!rc.api || !rc.api.secret) return;
  await caktoWhGarante(env, rc).catch(() => { });
  const de = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10), L = []; let pg = 1;
  do { const r = await caktoGet(env, rc, "orders/?status=paid&paidAt__gte=" + de + "&ordering=-paidAt&limit=500&page=" + pg); L.push(...(r.results || [])); if (!r.next) break; pg++; } while (pg <= 4);
  await natalLibera(env, L);
}
/* ===== Facebook Ads: métricas das campanhas (API de Marketing) + retorno real com as vendas da Cakto ===== */
const FB = "https://graph.facebook.com/v27.0/"; /* versão fixa: sem ela o Facebook usa a versão antiga do app e recusa */
const PERIODOS = { hoje: [0, 0], ontem: [-1, -1], d7: [-6, 0], d30: [-29, 0] };
/* quando o token falha: mostra o que ele enxerga (permissões e contas) para achar o problema rápido */
async function fbDiag(token, conta) {
  const out = [];
  try { const p = await fbGet(token, "me/permissions", {}); const ok = (p.data || []).filter(x => x.status === "granted").map(x => x.permission); out.push("Permissões do token: " + (ok.length ? ok.join(", ") : "nenhuma")); if (!ok.includes("ads_read") && !ok.includes("ads_management")) out.push("falta marcar ads_read/ads_management ao gerar o token"); } catch (x) { out.push(x.message); return " | " + out.join(" | "); }
  try { const a = await fbGet(token, "me/adaccounts", { fields: "name,account_id", limit: "50" }); const L = (a.data || []).map(x => x.name + " (" + x.account_id + ")"); out.push(L.length ? "Contas que o token enxerga: " + L.join(", ") + (L.some(t => t.includes(conta.replace("act_", "") + ")")) ? "" : " — o ID digitado (" + conta.replace("act_", "") + ") não está entre elas") : "O token não enxerga nenhuma conta de anúncios: atribua a conta ao usuário do sistema"); } catch (x) { out.push(x.message); }
  return " | " + out.join(" | ");
}
async function fbGet(token, path, q) {
  const u = new URL(FB + path); Object.entries(q || {}).forEach(([k, v]) => u.searchParams.set(k, v)); u.searchParams.set("access_token", token);
  const r = await fetch(u.toString()), d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) { const e = d.error || {}; throw { message: e.code === 190 ? "O token do Facebook é inválido ou expirou. Gere um novo e conecte de novo." : e.code === 10 || e.code === 200 || e.code === 100 && /permission/i.test(e.message || "") ? "O token não tem acesso a essa conta (" + str(e.message, 160) + ")" : e.code === 17 || e.code === 80004 ? "O Facebook pediu para esperar um pouco (muitas consultas)." : "Facebook: " + str(e.message || ("erro " + r.status), 200) }; }
  return d;
}
const fbAcao = (L, tipos) => { for (const t of tipos) { const a = (L || []).find(x => x.action_type === t); if (a) return ckNum(a.value); } return 0; };
const COMPRA = ["purchase", "offsite_conversion.fb_pixel_purchase", "omni_purchase"];
async function caktoPeriodo(env, rc, de, ate) {
  if (!rc.api || !rc.api.secret) return null;
  const L = []; let pg = 1;
  const ate1 = new Date(Date.parse(ate + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
  do { const r = await caktoGet(env, rc, "orders/?status=paid&paidAt__gte=" + de + "&paidAt__lt=" + ate1 + "&limit=500&page=" + pg); L.push(...(r.results || [])); if (!r.next) break; pg++; } while (pg <= 10);
  return L.map(o => ({ v: ckNum(o.amount || o.baseAmount), utm: str(o.utm_campaign, 200).toLowerCase(), src: str(o.utm_source, 60).toLowerCase() }));
}
async function fbCampanhas(env, rc, per, novo) {
  const f = rc.fb, P = PERIODOS[per] || PERIODOS.hoje, de = diaBR(P[0]), ate = diaBR(P[1]);
  const C = typeof caches !== "undefined" ? caches.default : null, ck = new Request("https://cache.cinevegas/fb/" + f.conta + "/" + f.em + "/" + per + "/" + de + "/" + (rc.cv || 0));
  if (C && !novo) { const hit = await C.match(ck); if (hit) return hit.json(); }
  const [ins, camps] = await Promise.all([
    fbGet(f.token, f.conta + "/insights", { level: "campaign", time_range: JSON.stringify({ since: de, until: ate }), fields: "campaign_id,campaign_name,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions,action_values", limit: "300" }),
    fbGet(f.token, f.conta + "/campaigns", { fields: "id,name,effective_status,daily_budget,lifetime_budget", limit: "300" })
  ]);
  const st = {}; (camps.data || []).forEach(c => st[c.id] = { status: c.effective_status, orc: ckNum(c.daily_budget) / 100 || 0 });
  let vendas = null, erroCk = "";
  try { vendas = await caktoPeriodo(env, rc, de, ate); } catch (x) { erroCk = x.message || "Cakto não respondeu"; }
  const L = (ins.data || []).map(x => {
    const id = x.campaign_id, nome = x.campaign_name || "", n = nome.toLowerCase();
    const mv = vendas ? vendas.filter(o => o.utm && (o.utm === id || o.utm === n || o.utm === n.replace(/ /g, "+") || o.utm === n.replace(/ /g, "_"))) : null;
    return { id, nome, status: (st[id] || {}).status || "", orc: (st[id] || {}).orc || 0, gasto: ckNum(x.spend), imp: +x.impressions || 0, alc: +x.reach || 0, cliques: +x.inline_link_clicks || +x.clicks || 0, ctr: ckNum(x.ctr), cpc: ckNum(x.cpc), cpm: ckNum(x.cpm),
      fbCompras: fbAcao(x.actions, COMPRA), fbValor: fbAcao(x.action_values, COMPRA), ck: mv ? { n: mv.length, v: Math.round(mv.reduce((a, o) => a + o.v, 0) * 100) / 100 } : null };
  }).sort((a, b) => b.gasto - a.gasto);
  const soma = k => Math.round(L.reduce((a, x) => a + (x[k] || 0), 0) * 100) / 100;
  const tot = { gasto: soma("gasto"), imp: soma("imp"), cliques: soma("cliques"), fbCompras: soma("fbCompras"), fbValor: soma("fbValor") };
  tot.ctr = tot.imp ? Math.round(tot.cliques / tot.imp * 10000) / 100 : 0; tot.cpc = tot.cliques ? Math.round(tot.gasto / tot.cliques * 100) / 100 : 0;
  const ckTot = vendas ? { n: vendas.length, v: Math.round(vendas.reduce((a, o) => a + o.v, 0) * 100) / 100, fb: vendas.filter(o => /facebook|fb|instagram|ig|meta/.test(o.src)).length, comUtm: vendas.filter(o => o.utm).length } : null;
  const out = { ok: true, per, de, ate, conta: f.nome || f.conta, moeda: f.moeda || "BRL", camp: L, tot, ck: ckTot, erroCk, em: Date.now() };
  if (C) await C.put(ck, new Response(JSON.stringify(out), { headers: { "Cache-Control": "max-age=" + (per === "hoje" ? 120 : 600) } }));
  return out;
}
/* ===== Facebook Ads: mudar campanha (status / orçamento) e regras automáticas ===== */
async function fbPost(token, path, campos) {
  const r = await fetch(FB + path, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...campos, access_token: token }).toString() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) { const e = d.error || {}; throw { message: e.code === 190 ? "O token do Facebook é inválido ou expirou." : e.code === 10 || e.code === 200 || e.code === 3 ? "O token não tem permissão para alterar campanhas (marque ads_management e dê Gerenciar campanhas na conta)." : "Facebook: " + str(e.error_user_msg || e.message || ("erro " + r.status), 200) }; }
  return d;
}
/* orçamento: na campanha (CBO) ou, se não tiver, em cada conjunto de anúncios com orçamento diário */
async function fbMudaOrcamento(token, campId, fator, teto) {
  const c = await fbGet(token, campId, { fields: "daily_budget,name" });
  const lim = v => teto > 0 ? Math.min(v, Math.round(teto * 100)) : v;
  if (+c.daily_budget > 0) { const de = +c.daily_budget, para = lim(Math.max(100, Math.round(de * fator))); if (para === de) return { de: de / 100, para: para / 100, igual: true }; await fbPost(token, campId, { daily_budget: String(para) }); return { de: de / 100, para: para / 100 }; }
  const as = await fbGet(token, campId + "/adsets", { fields: "id,daily_budget,effective_status", limit: "100" });
  const L = (as.data || []).filter(x => +x.daily_budget > 0 && x.effective_status !== "DELETED" && x.effective_status !== "ARCHIVED");
  if (!L.length) throw { message: "Essa campanha não tem orçamento diário (só total). Ajuste pelo Gerenciador." };
  const de = L.reduce((a, x) => a + +x.daily_budget, 0); let para = Math.round(de * fator); para = lim(para); const f2 = para / de;
  if (Math.abs(f2 - 1) < 0.001) return { de: de / 100, para: de / 100, igual: true };
  for (const x of L) await fbPost(token, x.id, { daily_budget: String(Math.max(100, Math.round(+x.daily_budget * f2))) });
  return { de: de / 100, para: para / 100, conjuntos: L.length };
}
const PER_REGRA = { hoje: [0, 0], d3: [-2, 0], d7: [-6, 0] };
const MET_NOME = { roas_real: "ROI real", roas_fb: "ROI do Facebook", cpa_real: "custo por venda real", cpa_fb: "custo por compra do Facebook", gasto: "gasto", ctr: "CTR", cpc: "CPC" };
async function fbMetricas(env, rc, per) {
  const P = PER_REGRA[per] || PER_REGRA.hoje, de = diaBR(P[0]), ate = diaBR(P[1]), f = rc.fb;
  const [ins, camps] = await Promise.all([
    fbGet(f.token, f.conta + "/insights", { level: "campaign", time_range: JSON.stringify({ since: de, until: ate }), fields: "campaign_id,campaign_name,spend,inline_link_clicks,clicks,impressions,ctr,cpc,actions,action_values", limit: "300" }),
    fbGet(f.token, f.conta + "/campaigns", { fields: "id,name,effective_status,daily_budget", limit: "300" })]);
  let vendas = null; try { vendas = await caktoPeriodo(env, rc, de, ate); } catch (x) { vendas = null; }
  const ins2 = {}; (ins.data || []).forEach(x => ins2[x.campaign_id] = x);
  return (camps.data || []).map(c => { const x = ins2[c.id] || {}, n = (c.name || "").toLowerCase(), gasto = ckNum(x.spend);
    const mv = vendas ? vendas.filter(o => o.utm && (o.utm === c.id || o.utm === n || o.utm === n.replace(/ /g, "+") || o.utm === n.replace(/ /g, "_"))) : null;
    const ckV = mv ? mv.reduce((a, o) => a + o.v, 0) : null, ckN = mv ? mv.length : null, fbN = fbAcao(x.actions, COMPRA), fbV = fbAcao(x.action_values, COMPRA);
    return { id: c.id, nome: c.name, status: c.effective_status, gasto,
      m: { gasto, ctr: ckNum(x.ctr), cpc: ckNum(x.cpc), roas_fb: gasto ? fbV / gasto : 0, cpa_fb: fbN ? gasto / fbN : (gasto ? Infinity : 0), roas_real: ckV != null && gasto ? ckV / gasto : (ckV == null ? null : 0), cpa_real: ckN ? gasto / ckN : (ckN == null ? null : gasto ? Infinity : 0) } };
  });
}
const fmtMet = (k, v) => v == null ? "sem dados" : v === Infinity ? "sem vendas" : /roas/.test(k) ? (Math.round(v * 100) / 100).toLocaleString("pt-BR") + "x" : k === "ctr" ? (Math.round(v * 100) / 100).toLocaleString("pt-BR") + "%" : "R$ " + (Math.round(v * 100) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
function limpaRegra(x) {
  const num = (v, a, b) => { const n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? Math.min(b, Math.max(a, n)) : 0; };
  return { id: str(x.id, 20) || rid(8), nome: str(x.nome, 60), ativa: !!x.ativa, metrica: MET_NOME[x.metrica] ? x.metrica : "roas_real", periodo: PER_REGRA[x.periodo] ? x.periodo : "hoje", op: x.op === "<=" ? "<=" : ">=", valor: num(x.valor, 0, 1e6),
    acao: ["aumentar", "diminuir", "pausar", "ativar"].includes(x.acao) ? x.acao : "aumentar", pct: num(x.pct, 1, 100) || 30, alvo: Array.isArray(x.alvo) ? x.alvo.slice(0, 200).map(v => str(v, 40)) : [], minGasto: num(x.minGasto, 0, 1e6), teto: num(x.teto, 0, 1e6), modo: x.modo === "sugerir" ? "sugerir" : "auto" };
}
/* confere as regras: age (ou sugere) e guarda no histórico; simular = só mostra o que faria */
async function rodarRegras(env, simular) {
  const rc = (await env.DB.get("rast", "json")) || {}; if (!rc.fb) return { ok: false, erro: "Facebook Ads não conectado", acoes: [] };
  const regras = (rc.regras || []).filter(r => r.ativa || simular); if (!regras.length) return { ok: true, acoes: [] };
  const log = (await env.DB.get("regras:log", "json")) || { itens: [], feito: {}, sug: [] }, dia = diaBR(), acoes = [], cache = {};
  for (const r of regras) {
    let L; try { L = cache[r.periodo] = cache[r.periodo] || await fbMetricas(env, rc, r.periodo); } catch (x) { acoes.push({ regra: r.nome, erro: x.message }); continue; }
    for (const c of L) {
      if (r.alvo.length && !r.alvo.includes(c.id)) continue;
      if (r.acao === "ativar" ? c.status !== "PAUSED" && c.status !== "CAMPAIGN_PAUSED" : c.status !== "ACTIVE") continue;
      if (r.acao !== "ativar" && c.gasto < r.minGasto) continue;
      const v = c.m[r.metrica]; if (v == null) continue;
      const bate = r.op === ">=" ? v >= r.valor : v <= r.valor; if (!bate) continue;
      const chave = r.id + ":" + c.id + ":" + dia; if (log.feito[chave] && !simular) continue;
      const motivo = MET_NOME[r.metrica] + " " + (r.periodo === "hoje" ? "hoje" : r.periodo === "d3" ? "em 3 dias" : "em 7 dias") + ": " + fmtMet(r.metrica, v) + " (regra: " + r.op + " " + fmtMet(r.metrica, r.valor) + ")";
      const a = { t: Date.now(), regra: r.nome || "Regra", regraId: r.id, camp: c.id, nome: c.nome, acao: r.acao, pct: r.pct, motivo, modo: r.modo, feito: !!log.feito[chave] };
      if (simular) { acoes.push(a); continue; }
      log.feito[chave] = 1;
      if (r.modo === "sugerir") { a.id = rid(8); log.sug.unshift(a); log.sug = log.sug.slice(0, 50); acoes.push(a); continue; }
      try { Object.assign(a, await aplicaAcao(rc.fb.token, c.id, r.acao, r.pct, r.teto)); a.ok = true; } catch (x) { a.ok = false; a.erro = x.message; }
      log.itens.unshift(a); acoes.push(a);
    }
  }
  if (!simular && acoes.length) { log.itens = log.itens.slice(0, 200); Object.keys(log.feito).forEach(k => { if (!k.endsWith(dia) && !k.endsWith(diaBR(-1))) delete log.feito[k]; }); log.ult = Date.now(); await env.DB.put("regras:log", JSON.stringify(log)); }
  return { ok: true, acoes };
}
async function aplicaAcao(token, campId, acao, pct, teto) {
  if (acao === "pausar" || acao === "ativar") { await fbPost(token, campId, { status: acao === "pausar" ? "PAUSED" : "ACTIVE" }); return {}; }
  const o = await fbMudaOrcamento(token, campId, acao === "aumentar" ? 1 + pct / 100 : 1 - pct / 100, acao === "aumentar" ? teto : 0);
  return { de: o.de, para: o.para, ...(o.igual ? { igual: true } : {}) };
}
const aoVivo = env => env.AOVIVO.get(env.AOVIVO.idFromName("adm"));

export default {
  /* backup automático todo dia (gatilho do wrangler.toml) */
  async scheduled(ev, env, ctx) { if (ev.cron === "0 6 * * *") { ctx.waitUntil(fazBackup(env)); if (env.PDV) ctx.waitUntil(env.PDV.prepare("DELETE FROM ativ WHERE dia < ?").bind(diaBR(-120)).run().catch(() => { })); } else { ctx.waitUntil(rodarRegras(env, false).catch(() => { })); ctx.waitUntil(natalSync(env).catch(() => { })); } },
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    const url = new URL(req.url), p = url.pathname;
    if (url.hostname === CAT_HOST) return catalogo(url, env, req);
    if (LP_HOSTS.includes(url.hostname)) return landing(url);
    if (req.method === "POST" && /^\/tl\/[^/]+\/pedido$/.test(p)) return recebePedido(req, env, decodeURIComponent(p.split("/")[2]).toLowerCase());

    try {
      if (req.method === "GET" && p === "/") return json({ ok: true }, 200, h);

      // rastreio ao vivo: o script que vai na landing page / checkout e o sinal que ele manda
      if (p === "/r.js") return new Response(RJS, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
      if (p === "/r/p" && req.method === "POST") {
        const b = await req.json().catch(() => ({})), cf = req.cf || {}, H0 = { "Access-Control-Allow-Origin": "*" };
        if (!env.AOVIVO || typeof b.t !== "string" || typeof b.v !== "string") return new Response(null, { status: 204, headers: H0 });
        const num = v => isFinite(parseFloat(v)) ? Math.round(parseFloat(v) * 100) / 100 : null;
        const meu = b.t === "site" && String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean).includes(req.headers.get("Origin") || "");
        const rr = await aoVivo(env).fetch("https://do/ping", { method: "POST", body: JSON.stringify({ site: meu, t: b.t.slice(0, 40), v: b.v.slice(0, 40), sai: !!b.sai, h: !!b.h, dia: diaBR(), uf: str(cf.regionCode, 4), cid: str(cf.city, 40), pais: str(cf.country, 3), la: num(cf.latitude), lo: num(cf.longitude) }) });
        return new Response(null, { status: 204, headers: { ...H0, "X-Cvr": (await rr.text()).slice(0, 20), "Access-Control-Expose-Headers": "X-Cvr" } });
      }

      // aviso da Cakto (webhook): venda aprovada, pix gerado, abandono... vai direto para o feed ao vivo
      if (p === "/wh/cakto" && req.method === "POST") {
        const raw = await req.text(); let b = {}; try { b = JSON.parse(raw); } catch (e) { }
        const rc = (await env.DB.get("rast", "json")) || {}, sec = rc.api && rc.api.wh && rc.api.wh.secret;
        if (!sec || b.secret !== sec) return new Response("forbidden", { status: 403 });
        const L = Array.isArray(b.data) ? b.data : [b.data || {}];
        for (const o of L) await aoVivo(env).fetch("https://do/evento", { method: "POST", body: JSON.stringify({ e: { ev: str(b.event, 40), id: str(o.id, 60), prod: str(o.product && o.product.name, 80), v: ckNum(o.amount || o.baseAmount), pg: str(o.paymentMethod, 30), uf: str(o.address && o.address.state, 4), cid: str(o.address && o.address.city, 40), nome: str(((o.customer && o.customer.name) || o.customerName || "").split(" ")[0], 30) } }) });
        if (b.event === "purchase_approved") await natalLibera(env, L).catch(() => { }); /* Personagem de Natal: libera o e-mail na hora */
        rc.cv = (rc.cv || 0) + 1; await env.DB.put("rast", JSON.stringify(rc)); /* força buscar as vendas de novo */
        return new Response("ok", { status: 200 });
      }

      // arquivos por id aleatório
      if (req.method === "GET" && p.startsWith("/f/")) {
        const id = p.slice(3);
        if (!/^[a-z0-9]{6,40}$/.test(id)) return fail("not_found", "Arquivo não encontrado", 404, h);
        const { value, metadata } = await env.DB.getWithMetadata("file:" + id, "arrayBuffer");
        if (!value) return fail("not_found", "Arquivo não encontrado", 404, h);
        const nome = (metadata && metadata.n) || "arquivo";
        const disp = url.searchParams.has("dl") ? "attachment" : "inline", tipo = (metadata && metadata.t) || "application/octet-stream";
        /* segurança: HTML/SVG/scripts enviados nunca rodam se alguém abrir o link direto (os sites leem o conteúdo, então nada muda para eles) */
        const ativo = /html|svg|xml|javascript|ecmascript/i.test(tipo);
        const H = { ...h, "Content-Type": tipo, "Content-Disposition": `${disp}; filename*=UTF-8''${encodeURIComponent(nome)}`, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes", ...(ativo ? { "Content-Security-Policy": "sandbox; default-src 'none'; img-src * data:; style-src * 'unsafe-inline'; font-src *" } : {}) };
        /* pedaço pedido pelo player de vídeo (Range): o iPhone só toca vídeo assim */
        const np = (metadata && +metadata.partes) || 0, tam = np ? +metadata.tam : value.byteLength;
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || "");
        let a = 0, b = tam - 1;
        if (rg && (rg[1] || rg[2])) { if (rg[1]) { a = +rg[1]; if (rg[2]) b = Math.min(tam - 1, +rg[2]); } else a = Math.max(0, tam - +rg[2]); if (a > b || a >= tam) return new Response(null, { status: 416, headers: { ...H, "Content-Range": `bytes */${tam}` } }); }
        const parcial = !!(rg && (rg[1] || rg[2])), H2 = { ...H, "Content-Length": String(b - a + 1), ...(parcial ? { "Content-Range": `bytes ${a}-${b}/${tam}` } : {}) };
        if (!np) return new Response(parcial ? value.slice(a, b + 1) : value, { status: parcial ? 206 : 200, headers: H2 });
        const ps = +metadata.ps || PARTE, i0 = Math.floor(a / ps), i1 = Math.floor(b / ps);
        const corpo = new ReadableStream({
          async start(ctl) {
            for (let i = i0; i <= i1; i++) {
              const buf = await env.DB.get("filep:" + id + ":" + i, "arrayBuffer"); if (!buf) break;
              const ini = i === i0 ? a - i * ps : 0, fim = i === i1 ? b - i * ps + 1 : buf.byteLength;
              ctl.enqueue(new Uint8Array(buf, ini, fim - ini));
            }
            ctl.close();
          }
        });
        return new Response(corpo, { status: parcial ? 206 : 200, headers: H2 });
      }

      // loja do tema (pública): tema + dados prontos
      if (req.method === "GET" && p.startsWith("/tl/")) {
        const slug = decodeURIComponent(p.slice(4)).toLowerCase(), H = { ...h, "Cache-Control": "public, max-age=10" };
        const pv = /^[a-z0-9-]{3,60}$/.test(slug) ? await env.DB.get("pubt:" + slug, "json") : null;
        if (!pv) return json({ ativo: false, motivo: "nao_existe" }, 404, H);
        const { _c, ...pr } = pv; if (pr.ativo && pr.dados) { pr.dados = await comEstoque(env, pv); pr.pedjs = PED_JS; } return json(pr, 200, H);
      }

      // encarte virtual publicado (público, leve: só os dados da versão publicada)
      if (req.method === "GET" && p.startsWith("/pub/")) {
        const slug = decodeURIComponent(p.slice(5)).toLowerCase();
        const H = { ...h, "Cache-Control": "public, max-age=10" };
        if (!(await env.DB.get("clis"))) await getDB(env); /* garante a migração */
        const pv = /^[a-z0-9-]{1,60}$/.test(slug) ? await env.DB.get("pubv:" + slug, "json") : null;
        if (!pv) return json({ ativo: false, motivo: "nao_existe" }, 404, H);
        const { _c, _e, ...pr } = pv;
        return json(pr, 200, H);
      }

      if (req.method !== "POST") return fail("not_found", "Rota inexistente", 404, h);
      if ((+req.headers.get("Content-Length") || 0) > MAX_BODY) return fail("too_large", "Arquivo grande demais (máx. 15 MB)", 413, h);
      let body = {};
      try { body = await req.json(); } catch { return fail("bad_request", "Dados inválidos", 400, h); }

      /* login */
      if (p === "/login") {
        const u = str(body.usuario, 60).toLowerCase(), s = String(body.senha || "");
        if (!u || !s) return fail("bad_login", "Informe usuário e senha", 400, h);
        if (await tentBloqueado(env, req, u)) return fail("too_many", TENT_MSG, 429, h);
        let sess = null;
        const ah = await sha("bf-admin|" + u + "|" + s);
        if (ADMINS[ah]) sess = { r: "adm", id: u, nome: ADMINS[ah] };
        else {
          const db = await getDB(env), c = db.clientes.find(x => x.usuario === u);
          if (c && c.senhaHash && c.senhaHash === await sha("bf-cli|" + c.id + "|" + s)) sess = { r: "cli", id: c.id, nome: c.nome };
        }
        if (!sess) { await tentErro(env, req, u); await new Promise(r => setTimeout(r, 700)); return fail("bad_login", "Usuário ou senha incorretos", 401, h); }
        await tentLimpa(env, req, u);
        const token = rid(32);
        await env.DB.put("sess:" + token, JSON.stringify(sess), { expirationTtl: SESSION_TTL });
        return json({ token, role: sess.r, nome: sess.nome }, 200, h);
      }

      /* login da área do cliente (rota própria, separada do login do administrador) */
      if (p === "/cliente/login") {
        const u = str(body.usuario, 60).toLowerCase(), s = String(body.senha || "");
        if (!u || !s) return fail("bad_login", "Informe usuário e senha", 400, h);
        if (await tentBloqueado(env, req, u)) return fail("too_many", TENT_MSG, 429, h);
        const db = await getDB(env), c = db.clientes.find(x => x.usuario === u);
        if (!c) {
          const va = await env.DB.get("vacc:" + u, "json");
          if (va && va.h === await sha("bf-ven|" + va.cid + "|" + u + "|" + s)) {
            await tentLimpa(env, req, u);
            const token = rid(32);
            await env.DB.put("sess:" + token, JSON.stringify({ r: "ven", id: va.cid, u, t8: va.t8, nome: va.nome }), { expirationTtl: SESSION_TTL });
            return json({ token, role: "ven", nome: va.nome }, 200, h);
          }
        }
        if (!(c && c.senhaHash && c.senhaHash === await sha("bf-cli|" + c.id + "|" + s))) { await tentErro(env, req, u); await new Promise(r => setTimeout(r, 700)); return fail("bad_login", "Usuário ou senha incorretos", 401, h); }
        await tentLimpa(env, req, u);
        const token = rid(32);
        await env.DB.put("sess:" + token, JSON.stringify({ r: "cli", id: c.id, nome: c.nome }), { expirationTtl: SESSION_TTL });
        return json({ token, role: "cli", nome: c.nome }, 200, h);
      }

      /* login do Natal: só e-mails liberados pelo adm, sem senha */
      if (p === "/natal/login") {
        const e = str(body.email, 254).toLowerCase();
        if (!emailOk(e)) return fail("bad_login", "Digite um e-mail válido", 400, h);
        if (await tentBloqueado(env, req, "natal|" + e)) return fail("too_many", TENT_MSG, 429, h);
        const n = await natalGet(env), x = n.emails.find(y => y.e === e);
        if (!x) { await tentErro(env, req, "natal|" + e); await new Promise(r => setTimeout(r, 700)); return fail("bad_login", "Este e-mail não está liberado. Fale com a Cinevegas", 401, h); }
        await tentLimpa(env, req, "natal|" + e);
        x.ult = Date.now(); x.n = (+x.n || 0) + 1; await env.DB.put("natal", JSON.stringify(n));
        const token = rid(32);
        await env.DB.put("sess:" + token, JSON.stringify({ r: "natal", id: e, nome: x.nome || "" }), { expirationTtl: SESSION_TTL });
        return json({ token, role: "natal", nome: x.nome || "", email: e }, 200, h);
      }

      let sess = (await roboOk(env, req)) ? { r: "robo", id: "robo", nome: "Produção automática" } : await session(env, req);
      if (!sess) return fail("no_session", "Faça login novamente", 401, h);

      /* ===== robô do PC: pega os pedidos de motion, avisa o andamento e entrega o vídeo ===== */
      if (sess.r === "robo") {
        if (p === "/robo/fila") {
          const peds = (await env.DB.get("peds", "json")) || [], agora = Date.now();
          /* novos, e os que ficaram presos "em produção" há mais de 3 h (PC desligou no meio) */
          const L = peds.filter(x => x.tipo === "motion" && (x.status === "novo" || (x.status === "andamento" && x.robo && x.robo.ini && agora - x.robo.ini > 3 * 36e5 && (x.robo.tent || 0) < 3))).slice(0, 10);
          const out = [];
          for (const x of L) {
            const c = await env.DB.get("cli:" + x.clienteId, "json"), d = (c && c.loja && c.loja.dados) || {}, lj = d.loja || {};
            out.push({ ...x, marca: { nome: lj.nome || (c && c.nome) || x.clienteNome, logo: lj.logo || "", whatsapp: lj.whatsapp || "", instagram: lj.instagram || "", endereco: lj.endereco || "", cores: d.cores || {} } });
          }
          return json({ pedidos: out }, 200, h);
        }
        if (p === "/robo/pedido") {
          const peds = (await env.DB.get("peds", "json")) || [], x = peds.find(q => q.id === body.id && q.tipo === "motion");
          if (!x) return fail("not_found", "Pedido não encontrado", 404, h);
          const r = x.robo || {}, pc = str(body.pc, 60) || "PC";
          /* vários PCs: cada um reserva o pedido com o seu nome; outro PC só pega se a reserva ficou presa há mais de 3 h */
          if (body.status === "andamento") {
            if (x.status === "concluido" || (x.status === "andamento" && r.pc && r.pc !== pc && r.ini && Date.now() - r.ini < 3 * 36e5)) return fail("ocupado", "Outro PC já está produzindo este pedido", 409, h);
            x.status = "andamento"; x.robo = { ...r, pc, ini: Date.now(), tent: (r.tent || 0) + 1, erro: "" };
          } else if (r.pc && r.pc !== pc) return fail("ocupado", "Este pedido é de outro PC", 409, h);
          if (body.erro) x.robo = { ...(x.robo || r), erro: str(body.erro, 300) };
          if (Array.isArray(body.entrega)) { x.entrega = cleanFiles(body.entrega); if (x.entrega.length) { x.status = "concluido"; x.robo = { ...(x.robo || r), fim: Date.now() }; } }
          if (body.resposta !== undefined) x.resposta = str(body.resposta, 1000);
          x.atualizado = Date.now();
          await env.DB.put("peds", JSON.stringify(peds));
          return json({ ok: true, pedido: x }, 200, h);
        }
        /* confere a reserva (alguns segundos depois de reservar, para dois PCs nunca fazerem o mesmo vídeo) */
        if (p === "/robo/ver") {
          const x = ((await env.DB.get("peds", "json")) || []).find(q => q.id === body.id && q.tipo === "motion");
          return x ? json({ pedido: x }, 200, h) : fail("not_found", "Pedido não encontrado", 404, h);
        }
        /* apaga o vídeo bruto do cliente depois de entregue (economiza espaço) */
        if (p === "/robo/apagar") {
          const peds = (await env.DB.get("peds", "json")) || [];
          const usado = peds.some(x => x.tipo === "motion" && x.video && x.video.id === body.id);
          if (!usado) return fail("forbidden", "Só apago vídeos enviados em pedidos de motion", 403, h);
          await apagaArq(env, body.id); return json({ ok: true }, 200, h);
        }
        if (p !== "/upload/parte") return fail("forbidden", "Acesso negado", 403, h);
      }

      /* envio em partes (vídeos grandes): n=0 cria o id; a última parte (fim) fecha a ficha do arquivo */
      if (p === "/upload/parte") {
        if (!["cli", "adm", "robo"].includes(sess.r)) return fail("forbidden", "Acesso negado", 403, h);
        let bytes;
        try { bytes = b64ToBytes(String(body.data || "")); } catch { return fail("bad_request", "Arquivo inválido", 400, h); }
        const n = Math.floor(+body.n || 0), by = sess.r + ":" + sess.id;
        if (!bytes.length || bytes.length > PARTE || n < 0 || n >= MAX_GRANDE / PARTE) return fail("bad_request", "Parte inválida", 400, h);
        let id = str(body.id, 40), up;
        if (n === 0) { id = rid(16); up = { by, tam: 0, n: 0 }; }
        else { up = /^[a-z0-9]{6,40}$/.test(id) && await env.DB.get("fileup:" + id, "json"); if (!up || up.by !== by || up.n !== n) return fail("bad_request", "Envio interrompido, tente de novo", 400, h); }
        if (n > 0 && up.ult !== PARTE) return fail("bad_request", "Parte inválida", 400, h);
        up.tam += bytes.length; up.n = n + 1; up.ult = bytes.length;
        if (up.tam > MAX_GRANDE) return fail("too_large", "Arquivo grande demais (máx. 150 MB)", 413, h);
        await env.DB.put("filep:" + id + ":" + n, bytes);
        if (body.fim) {
          const nome = str(body.nome, 160) || "arquivo", tipo = str(body.tipo, 100) || "application/octet-stream";
          await env.DB.put("file:" + id, "", { metadata: { n: nome, t: tipo, by, partes: up.n, tam: up.tam, ps: PARTE } });
          await env.DB.delete("fileup:" + id);
          return json({ id, nome, tipo, tam: up.tam }, 200, h);
        }
        await env.DB.put("fileup:" + id, JSON.stringify(up), { expirationTtl: 86400 });
        return json({ id, n: up.n }, 200, h);
      }
      /* adm abre a loja de um cliente (atender solicitação): usa as mesmas rotas da área do cliente, só da loja */
      let comoAdm = null;
      if (sess.r === "adm" && body.comoCli && ["/cliente/loja", "/cliente/loja/salvar", "/cliente/banco", "/cliente/atividade"].includes(p)) { comoAdm = sess.nome || sess.id; sess = { r: "cli", id: str(body.comoCli, 40), nome: "" }; }

      if (p === "/logout") {
        const t = (req.headers.get("Authorization") || "").split(" ")[1];
        if (t) await env.DB.delete("sess:" + t);
        return json({ ok: true }, 200, h);
      }

      /* ===== Natal (cliente do Natal ou adm) ===== */
      if (p === "/natal/modelos") {
        if (sess.r !== "natal" && sess.r !== "adm") return fail("forbidden", "Acesso negado", 403, h);
        const n = await natalGet(env);
        if (sess.r === "natal" && !n.emails.some(y => y.e === sess.id)) return fail("no_session", "Seu acesso foi encerrado", 401, h);
        return json({ modelos: n.modelos, titulo: n.titulo, nome: sess.nome || "" }, 200, h);
      }
      if (p === "/natal/gerou") {
        if (sess.r !== "natal") return json({ ok: true }, 200, h);
        const n = await natalGet(env), x = n.emails.find(y => y.e === sess.id);
        if (x) { x.g = (+x.g || 0) + 1; await env.DB.put("natal", JSON.stringify(n)); }
        return json({ ok: true }, 200, h);
      }
      if (sess.r === "natal") return fail("forbidden", "Acesso negado", 403, h);

      /* ===== PDV (frente de caixa): só o lojista logado, e só se o PDV estiver liberado para ele ===== */
      if (p.startsWith("/pdv/")) {
        /* adm abre o PDV de um cliente como "Suporte Cinevegas" (body.comoCli) */
        const sup = sess.r === "adm" && !!body.comoCli;
        if (sess.r !== "cli" && !sup) return fail("forbidden", "Acesso negado", 403, h);
        const c = await env.DB.get("cli:" + (sup ? str(body.comoCli, 40) : sess.id), "json");
        if (!c) return fail("no_session", "Faça login novamente", 401, h);
        const r = await pdvRota(p.slice(5), body, c.id, !!c.pdv, env, c.loja ? { em: c.loja.em, dados: c.loja.dados, slug: c.loja.ativo ? c.loja.slug : "" } : null, sup);
        return json(r.b, r.s, h);
      }

      /* envio de arquivo (administrador ou cliente) */
      if (p === "/upload") {
        let bytes;
        try { bytes = b64ToBytes(String(body.data || "")); } catch { return fail("bad_request", "Arquivo inválido", 400, h); }
        if (!bytes.length) return fail("bad_request", "Arquivo vazio", 400, h);
        if (bytes.length > MAX_FILE) return fail("too_large", "Arquivo grande demais (máx. 15 MB)", 413, h);
        const id = rid(16), nome = str(body.nome, 160) || "arquivo", tipo = str(body.tipo, 100) || "application/octet-stream";
        await env.DB.put("file:" + id, bytes, { metadata: { n: nome, t: tipo, by: sess.r + ":" + sess.id } });
        return json({ id, nome, tipo, tam: bytes.length }, 200, h);
      }

      /* baixa uma imagem pelo link (planilha com coluna de foto): o navegador reduz e depois envia por /upload */
      if (p === "/img-link") {
        const r = await imgDoLink(String(body.url || ""));
        if (r.erro) return fail("bad_request", r.erro, 400, h);
        return json({ tipo: r.tipo, data: bytesToB64(r.bytes) }, 200, h);
      }

      /* ===== área do cliente ===== */
      /* ===== vendedor: pedidos do catálogo (todos), separação e avisos ===== */
      if (sess.r === "ven") {
        const va = await env.DB.get("vacc:" + sess.u, "json");
        if (!va || va.cid !== sess.id || va.t8 !== sess.t8) return fail("no_session", "Seu acesso foi removido. Fale com a loja", 401, h);
        const c = await env.DB.get("cli:" + sess.id, "json");
        if (!c || c.ativo === false) return fail("no_session", "Loja indisponível", 401, h);
        if (p === "/vend/me") return json({ vendedor: { nome: va.nome, usuario: sess.u }, cliente: { id: c.id, nome: c.nome, foto: c.foto || "" }, loja: c.loja && c.loja.slug ? { slug: c.loja.slug, ativo: !!c.loja.ativo } : null, pdv: !!c.pdv }, 200, h);
        if (p === "/vend/vendas") return json({ pedidos: env.PDV ? await pedidosCliente(env, c.id, c.loja && c.loja.dados, { q: body.q, pagos: !!body.pagos }) : [] }, 200, h);
        if (p === "/vend/venda/etapa") { if (!env.PDV) return fail("bad_request", "Indisponível", 400, h); const r = await etapaPedido(env, c.id, body); return json(r.b, r.s, h); }
        if (/^\/vend\/push\/(chave|inscrever|sair|teste)$/.test(p)) return rotaPush(env, h, p.split("/")[3], "push:" + c.id + ":" + va.t8, body);
        return fail("forbidden", "Acesso negado", 403, h);
      }
      if (p.startsWith("/cliente/")) {
        if (sess.r !== "cli") return fail("forbidden", "Acesso negado", 403, h);
        /* sinal de uso da área do cliente (a cada 5 min com a tela aberta): tempo de uso do dia e cidade aproximada (a Cloudflare informa pela conexão; o IP não é guardado) */
        if (p === "/cliente/ping") {
          const k = "uso:" + diaBR() + ":" + sess.id, { metadata: a } = await env.DB.getWithMetadata(k), cf = req.cf || {}, a0 = a || {};
          const m = { min: Math.min(1440, (+a0.min || 0) + Math.max(0, Math.min(6, +body.min || 0))), ini: a0.ini || Date.now(), ult: Date.now(), nome: str(sess.nome, 50), cid: str(cf.city, 40) || a0.cid || "", uf: str(cf.regionCode, 4) || a0.uf || "", pais: str(cf.country, 3) || a0.pais || "", disp: str(body.disp, 12) || a0.disp || "",
            /* posição aproximada da cidade (2 casas = ~1 km), para o ponto no mapa */
            la: isFinite(parseFloat(cf.latitude)) ? Math.round(parseFloat(cf.latitude) * 100) / 100 : (a0.la ?? null), lo: isFinite(parseFloat(cf.longitude)) ? Math.round(parseFloat(cf.longitude) * 100) / 100 : (a0.lo ?? null) };
          await env.DB.put(k, "", { metadata: m, expirationTtl: 90 * 864e2 });
          return json({ ok: true }, 200, h);
        }
        /* chat do cliente com a equipe (guardado à parte, em chat:<id>) */
        if (p === "/cliente/chat" || p === "/cliente/chat/enviar") {
          const ch = await chatGet(env, sess.id);
          if (p === "/cliente/chat/enviar") {
            const txt = str(body.txt, 2000);
            if (!txt) return fail("bad_request", "Escreva uma mensagem", 400, h);
            ch.m.push({ id: rid(8), de: "cli", txt, t: Date.now() }); ch.m = ch.m.slice(-500);
            await chatPut(env, sess.id, ch, { nome: sess.nome, de: "cli", txt });
          } else if (body.lido && ch.m.some(x => x.de === "adm" && x.t > (ch.lidoCli || 0))) {
            ch.lidoCli = Date.now(); await chatPut(env, sess.id, ch, { lidoCli: true });
          }
          return json({ m: ch.m, lidoAdm: ch.lidoAdm || 0, lidoCli: ch.lidoCli || 0 }, 200, h);
        }
        const db = await getDB(env, sess.id), c = db.clientes.find(x => x.id === sess.id);
        if (!c) return fail("no_session", "Cliente não encontrado", 401, h);

        /* avisos no celular: o aparelho se inscreve, sai ou pede um teste */
        if (/^\/cliente\/push\/(chave|inscrever|sair|teste)$/.test(p)) return rotaPush(env, h, p.split("/")[3], "push:" + c.id, body);
        /* vendedores: os mesmos do catálogo; o dono cria o usuário e a senha de cada um (todos veem todos os pedidos) */
        if (p === "/cliente/vendedores") {
          const V = (c.loja && c.loja.dados && c.loja.dados.loja && c.loja.dados.loja.vend) || [], A = c.vacc || {};
          return json({ vendedores: V.filter(v => fim8(v.tel).length === 8).map(v => ({ nome: v.nome || "Atendimento", tel: String(v.tel || ""), foto: v.foto || "", usuario: A[fim8(v.tel)] || "" })), endereco: "https://painel.cinevegas.com.br/cliente.html" }, 200, h);
        }
        if (p === "/cliente/vendedor/acesso" || p === "/cliente/vendedor/remover") {
          const t8 = fim8(body.tel), V = (c.loja && c.loja.dados && c.loja.dados.loja && c.loja.dados.loja.vend) || [], v = V.find(x => fim8(x.tel) === t8);
          c.vacc = c.vacc || {};
          const antigo = c.vacc[t8];
          if (p === "/cliente/vendedor/remover") {
            if (antigo) { await env.DB.delete("vacc:" + antigo); delete c.vacc[t8]; await putDB(env, db); }
            return json({ ok: true }, 200, h);
          }
          if (!v || t8.length !== 8) return fail("bad_request", "Vendedor não encontrado no catálogo", 400, h);
          const u = str(body.usuario, 40).toLowerCase(), senha = String(body.senha || "");
          if (!USU_OK.test(u)) return fail("bad_request", "Usuário: de 3 a 40 letras minúsculas, números, ponto, hífen ou _", 400, h);
          if (senha.length < 6 || senha.length > 100) return fail("bad_request", "A senha precisa ter pelo menos 6 caracteres", 400, h);
          if (u !== antigo) {
            const ja = await env.DB.get("vacc:" + u, "json"), todos = await getDB(env);
            if (ja || todos.clientes.some(x => x.usuario === u)) return fail("bad_request", "Esse usuário já existe. Escolha outro", 400, h);
            if (antigo) await env.DB.delete("vacc:" + antigo);
          }
          await env.DB.put("vacc:" + u, JSON.stringify({ cid: c.id, t8, nome: str(v.nome, 60) || "Vendedor", h: await sha("bf-ven|" + c.id + "|" + u + "|" + senha), em: Date.now() }));
          c.vacc[t8] = u; await putDB(env, db);
          return json({ ok: true, usuario: u }, 200, h);
        }
        /* pedidos que os compradores fizeram pelo catálogo: conferência e separação */
        if (p === "/cliente/vendas") {
          if (!env.PDV) return json({ pedidos: [] }, 200, h);
          return json({ pedidos: await pedidosCliente(env, c.id, c.loja && c.loja.dados, { q: body.q, pagos: !!body.pagos }) }, 200, h);
        }
        if (p === "/cliente/venda/etapa") {
          if (!env.PDV) return fail("bad_request", "Indisponível", 400, h);
          const r = await etapaPedido(env, c.id, body); return json(r.b, r.s, h);
        }
        if (p === "/cliente/me") {
          return json({
            cliente: { id: c.id, nome: c.nome, valor: valorDe(c, db.config), plano: (planoDe(c, db.config) || {}).nome || "", planoId: (planoDe(c, db.config) || {}).id || "", dia: c.dia, banner: c.banner || "", foto: c.foto || "", encartes: c.encartes || [], pagamentos: c.pagamentos || {}, lojaAviso: c.lojaAviso || null },
            sit: situacao(c, db.config),
            podePedir: podePedir(c, db.config),
            planos: (db.config.planos || []).map(planoPub),
            motion: motCota(c, db.config),
            oferta: !!(planoDe(c, db.config) || {}).com,
            avisos: avisosDe(c, db.config),
            loja: c.loja && c.loja.tema ? { slug: c.loja.slug || "", ativo: !!c.loja.ativo } : null,
            pdv: !!c.pdv,
            pedidos: db.pedidos.filter(x => x.clienteId === c.id).slice(0, 50),
            pix: db.config.pix,
          }, 200, h);
        }
        if (p === "/cliente/pedido") {
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Envio bloqueado por mensalidade em atraso. Pague para liberar.", 403, h);
          if (body.tipo !== "banco" && !podePedir(c, db.config)) return fail("sem_plano", "Pedir alteração para a equipe está disponível no plano Master.", 403, h);
          const arquivos = cleanFiles(body.arquivos), obs = str(body.obs, 3000);
          if (!arquivos.length && !obs) return fail("bad_request", "Anexe a planilha ou escreva uma observação", 400, h);
          const e = (c.encartes || []).find(x => x.id === body.encarteId);
          const ped = { id: rid(8), tipo: body.tipo === "banco" ? "banco" : "", clienteId: c.id, clienteNome: c.nome, encarteId: e ? e.id : "", encarteNome: e ? e.nome : "Todos os encartes", obs, arquivos, status: "novo", criado: Date.now() };
          db.pedidos.unshift(ped); db.pedidos = db.pedidos.slice(0, 1000);
          await putDB(env, db);
          return json({ ok: true, pedido: ped }, 200, h);
        }
        /* pedir um motion: formato, produtos do catálogo, ideia e anexos; desconta da cota da semana */
        if (p === "/cliente/motion") {
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Pedidos bloqueados por mensalidade em atraso. Pague para liberar.", 403, h);
          const k = motCota(c, db.config);
          if (!k.q) return fail("sem_plano", "Seu plano não inclui motions. Fale com a gente para mudar de plano.", 403, h);
          if (!k.resta) return fail("sem_cota", "Você já usou os motions desta semana. Eles voltam em " + new Date(k.renova - 3 * 36e5).toISOString().slice(8, 10) + "/" + new Date(k.renova - 3 * 36e5).toISOString().slice(5, 7) + ".", 403, h);
          const arquivos = cleanFiles(body.arquivos), obs = str(body.obs, 2000), formato = body.formato === "feed" ? "feed" : "story";
          const prods = (Array.isArray(body.prods) ? body.prods : []).slice(0, 12).map(x => ({ id: str(x && x.id, 40), nome: str(x && x.nome, 120), preco: num(x && x.preco), img: /^[a-z0-9]{6,40}$/.test(x && x.img || "") ? x.img : "" })).filter(x => x.nome);
          /* estilo: "produtos" (animação com os produtos da loja) ou "video" (o cliente manda um vídeo do celular, até 30 s, e a gente edita com legenda e chamadas) */
          const estilo = body.estilo === "video" ? "video" : "produtos";
          const video = estilo === "video" ? cleanFiles([body.video])[0] : null, audio = cleanFiles([body.audio])[0] || null;
          const dur = Math.round((+(body.video && body.video.dur) || 0) * 10) / 10;
          if (estilo === "video") {
            if (!video || !/^video\//.test(video.tipo)) return fail("bad_request", "Envie o vídeo que vamos editar", 400, h);
            if (!(dur > 0) || dur > 31) return fail("bad_request", "O vídeo pode ter até 30 segundos", 400, h);
            video.dur = dur;
          } else if (!prods.length && !obs && !arquivos.length && !audio) return fail("bad_request", "Escolha um produto ou conte a ideia do vídeo", 400, h);
          const q = body.quer || {}, quer = { destaques: str(q.destaques, 300), clima: ["animado", "elegante", "urgente", "divertido"].includes(q.clima) ? q.clima : "animado", contato: str(q.contato, 160), musica: q.musica !== false, legenda: q.legenda !== false };
          const agora = Date.now();
          if (!c.motc || !c.motc.ini || agora - c.motc.ini >= 7 * DAY) c.motc = { ini: agora, n: 0 };
          c.motc.n = (c.motc.n || 0) + 1;
          const ped = { id: rid(8), tipo: "motion", estilo, formato, prods: estilo === "video" ? [] : prods, video, audio, fala: str(body.fala, 2000), quer, clienteId: c.id, clienteNome: c.nome, encarteId: "", encarteNome: "Motion · " + (estilo === "video" ? "Vídeo editado" : formato === "feed" ? "Feed" : "Story/Reels"), obs, arquivos, status: "novo", criado: agora, prazo: prazoUtil(agora, MOT_PRAZO[estilo]) };
          db.pedidos.unshift(ped); db.pedidos = db.pedidos.slice(0, 1000);
          await putDB(env, db);
          return json({ ok: true, pedido: ped, motion: motCota(c, db.config) }, 200, h);
        }
        /* oferta temática (Natal, Dia das Mães, Black Friday...): artes comemorativas dos planos Pro e Master */
        if (p === "/cliente/oferta") {
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Pedidos bloqueados por mensalidade em atraso. Pague para liberar.", 403, h);
          if (!(planoDe(c, db.config) || {}).com) return fail("sem_plano", "Ofertas temáticas fazem parte dos planos Pro e Master.", 403, h);
          const tema = str(body.tema, 60), obs = str(body.obs, 2000), arquivos = cleanFiles(body.arquivos);
          const onde = (Array.isArray(body.onde) ? body.onde : []).filter(x => ["feed", "stories", "whatsapp"].includes(x));
          const prods = (Array.isArray(body.prods) ? body.prods : []).slice(0, 12).map(x => ({ id: str(x && x.id, 40), nome: str(x && x.nome, 120), preco: num(x && x.preco), img: /^[a-z0-9]{6,40}$/.test(x && x.img || "") ? x.img : "" })).filter(x => x.nome);
          if (!tema) return fail("bad_request", "Escolha o tema da oferta", 400, h);
          const ped = { id: rid(8), tipo: "oferta", tema, onde, prods, clienteId: c.id, clienteNome: c.nome, encarteId: "", encarteNome: "Oferta temática · " + tema, obs, arquivos, status: "novo", criado: Date.now() };
          db.pedidos.unshift(ped); db.pedidos = db.pedidos.slice(0, 1000);
          await putDB(env, db);
          return json({ ok: true, pedido: ped }, 200, h);
        }
        /* produtos da loja para escolher no pedido de motion (leve: só nome, preço e foto) */
        if (p === "/cliente/motion/produtos") {
          const L = [];
          ((c.loja && c.loja.dados && c.loja.dados.categorias) || []).forEach(cat => (cat.produtos || []).forEach(x => { if (x && x.nome && L.length < 800) L.push({ id: String(x.id || ""), nome: String(x.nome).slice(0, 120), preco: +x.preco || 0, img: x.img || "", cat: String(cat.nome || "").slice(0, 60) }); }));
          return json({ produtos: L }, 200, h);
        }
        /* pedir para mudar de plano: chega para o adm, que aplica */
        if (p === "/cliente/plano") {
          const pl = (db.config.planos || []).find(x => x.id === body.plano);
          if (!pl) return fail("bad_request", "Plano não encontrado", 400, h);
          if ((planoDe(c, db.config) || {}).id === pl.id) return fail("bad_request", "Você já está nesse plano", 400, h);
          if (db.pedidos.some(x => x.clienteId === c.id && x.tipo === "plano" && x.status !== "concluido")) return fail("bad_request", "Você já tem um pedido de mudança de plano em análise", 400, h);
          const ped = { id: rid(8), tipo: "plano", planoNovo: pl.id, clienteId: c.id, clienteNome: c.nome, encarteId: "", encarteNome: "Mudar para o plano " + pl.nome, obs: "Plano atual: " + ((planoDe(c, db.config) || {}).nome || "personalizado") + " · Novo: " + pl.nome + " (R$ " + (+pl.preco || 0).toFixed(2).replace(".", ",") + "/mês)", arquivos: [], status: "novo", criado: Date.now() };
          db.pedidos.unshift(ped); db.pedidos = db.pedidos.slice(0, 1000);
          await putDB(env, db);
          return json({ ok: true, pedido: ped }, 200, h);
        }
        if (p === "/cliente/comprovante") {
          const mes = str(body.mes, 7), arq = cleanFiles([body.arquivo])[0];
          if (!/^\d{4}-\d{2}$/.test(mes) || !arq) return fail("bad_request", "Anexe o comprovante", 400, h);
          c.pagamentos = c.pagamentos || {};
          if (c.pagamentos[mes] && c.pagamentos[mes].status === "pago") return fail("bad_request", "Esse mês já está pago", 400, h);
          c.pagamentos[mes] = { status: "comprovante", arquivo: arq, em: Date.now(), valor: valorDe(c, db.config) };
          await putDB(env, db);
          return json({ ok: true, sit: situacao(c, db.config) }, 200, h);
        }
        if (p === "/cliente/pix") {
          const mes = str(body.mes, 7);
          if (!/^\d{4}-\d{2}$/.test(mes)) return fail("bad_request", "Mês inválido", 400, h);
          c.pix = [{ mes, valor: valorDe(c, db.config), em: Date.now(), por: "cliente" }, ...(c.pix || [])].slice(0, 36);
          await putDB(env, db);
          return json({ ok: true }, 200, h);
        }
        /* artes de redes sociais: o cliente salva a leitura e gera as artes dele (só encartes de imagem dele) */
        if (p === "/cliente/arte") {
          const e = (c.encartes || []).find(x => x.id === body.encarteId && x.tipo !== "virtual");
          if (!e) return fail("not_found", "Encarte não encontrado", 404, h);
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Edição bloqueada por mensalidade em atraso. Pague para liberar.", 403, h);
          /* o HTML editável é só do adm: o cliente não troca o HTML nem coloca arquivo que não seja imagem */
          const antes = e.ar || {}, novo = limpaAr(body.ar);
          novo.html = antes.html || (e.modelo && e.mhtml && body.ar && body.ar.html === e.mhtml ? e.mhtml : "");
          novo.orig = antes.html ? cleanFiles(antes.orig) : novo.orig.filter(f => /^image\//.test(f.tipo) || (e.arquivos || []).some(x => x.id === f.id));
          e.ar = novo;
          if (body.arquivos !== undefined) {
            const ja = new Set([...(e.arquivos || []), ...(antes.orig || [])].map(f => f.id));
            e.arquivos = cleanFiles(body.arquivos).filter(f => ja.has(f.id) || /^image\//.test(f.tipo)); e.atualizado = Date.now();
          }
          await putDB(env, db);
          return json({ ok: true, encartes: c.encartes || [], sit: situacao(c, db.config) }, 200, h);
        }
        /* temas: o cliente vê todos (os não liberados com o plano necessário) e edita a loja dele */
        if (p === "/cliente/loja") {
          const T = await temasGet(env), pl = id => ((db.config.planos || []).find(x => x.id === id) || {}).nome || "";
          return json({ cats: T.cats, temas: T.itens.map(t => ({ id: t.id, nome: t.nome, cat: t.cat, desc: t.desc, capa: t.capa, caminho: t.caminho, arquivo: t.cat === CAT_REDES.id && !temaLiberado(t, c) ? "" : t.arquivo, formato: t.formato || "instagram", usando: t.cat === CAT_REDES.id ? ((c.encartes || []).find(e => e.modelo === t.id) || {}).id || "" : "", liberado: temaLiberado(t, c), planos: (t.planos || []).map(pl).filter(Boolean) })), loja: c.loja || null, plano: pl(c.plano) }, 200, h);
        }
        if (p === "/cliente/modelo/usar") {
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Edição bloqueada por mensalidade em atraso. Pague para liberar.", 403, h);
          const T = await temasGet(env), t = T.itens.find(x => x.id === body.tema && x.cat === CAT_REDES.id);
          if (!t || !t.arquivo) return fail("not_found", "Modelo não encontrado", 404, h);
          if (!temaLiberado(t, c)) return fail("bloqueado", "Este modelo ainda não foi liberado para você. Toque em Solicitar o meu.", 403, h);
          c.encartes = c.encartes || [];
          let e = c.encartes.find(x => x.modelo === t.id);
          if (!e) { e = { id: rid(8), nome: t.nome, tipo: t.formato || "instagram", modelo: t.id, mhtml: t.arquivo, arquivos: [{ id: t.arquivo, nome: t.nome.replace(/[^\wÀ-ú -]+/g, "").trim() + ".html", tipo: "text/html", tam: 0 }], criado: Date.now(), atualizado: Date.now() }; c.encartes.push(e); await putDB(env, db); }
          return json({ ok: true, encarteId: e.id, encartes: c.encartes, sit: situacao(c, db.config) }, 200, h);
        }
        if (p === "/cliente/modelo/solicitar") {
          const T = await temasGet(env), t = T.itens.find(x => x.id === body.tema && x.cat === CAT_REDES.id);
          if (!t) return fail("not_found", "Modelo não encontrado", 404, h);
          if (db.pedidos.some(x => x.clienteId === c.id && x.tipo === "modelo" && x.modelo === t.id && x.status !== "concluido")) return fail("bad_request", "Você já solicitou este modelo. A equipe vai falar com você.", 400, h);
          const ped = { id: rid(8), tipo: "modelo", modelo: t.id, clienteId: c.id, clienteNome: c.nome, encarteId: "", encarteNome: "Modelo de redes sociais: " + t.nome, obs: str(body.obs, 1000) || "Quero um modelo exclusivo como este para a minha loja.", arquivos: [], status: "novo", criado: Date.now() };
          db.pedidos.unshift(ped); db.pedidos = db.pedidos.slice(0, 1000);
          await putDB(env, db);
          return json({ ok: true, pedido: ped }, 200, h);
        }
        if (p === "/cliente/loja/salvar") {
          if (!comoAdm && situacao(c, db.config).bloqueado) return fail("bloqueado", "Edição bloqueada por mensalidade em atraso. Pague para liberar.", 403, h);
          const T = await temasGet(env), b = body.loja || {}, t = T.itens.find(x => x.id === b.tema);
          if (!t) return fail("bad_request", "Escolha um tema", 400, h);
          if (!comoAdm && !temaLiberado(t, c)) return fail("forbidden", "Este tema não está liberado no seu plano", 403, h);
          const slug = str(b.slug, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
          if (slug && slug.length < 3) return fail("bad_request", "O link precisa de pelo menos 3 letras ou números", 400, h);
          if (slug) { const o = await env.DB.get("pubt:" + slug, "json"); if (o && o._c !== c.id) return fail("bad_request", "Esse link já é usado por outra loja", 400, h); }
          const antes = c.loja || {}, pend0 = pendDe(antes.dados); c.loja = { tema: t.id, slug, ativo: !!b.ativo && !!slug, dados: limpaLoja(b.dados), em: Date.now() };
          if (pendDe(c.loja.dados) !== pend0) avisoFotos(db, c);
          /* feito pela equipe: aviso no início da área do cliente e a solicitação atendida fica concluída */
          if (comoAdm) {
            c.lojaAviso = { t: Date.now(), txt: str(body.aviso, 200) || "A equipe atualizou a sua loja" };
            const ped = body.pedidoId && db.pedidos.find(x => x.id === body.pedidoId && x.clienteId === c.id);
            if (ped) { ped.status = "concluido"; ped.atualizado = Date.now(); }
          }
          if (antes.slug && antes.slug !== slug) await env.DB.delete("pubt:" + antes.slug);
          if (slug) { if (c.loja.ativo) await env.DB.put("pubt:" + slug, JSON.stringify(lojaPublica(c, t, new URL(req.url).origin))); else await env.DB.put("pubt:" + slug, JSON.stringify({ ativo: false, motivo: "desligado", nome: c.nome, _c: c.id })); }
          await putDB(env, db);
          /* PDV: o cadastro do caixa acompanha o catálogo (se falhar, o PDV acerta ao abrir) */
          if (c.pdv && env.PDV) await sincronizaLoja(env, c.id, c.loja.dados).catch(() => { });
          return json({ ok: true, loja: c.loja }, 200, h);
        }
        /* atividade da loja online (visitas, vistos, pedidos, campeões) */
        if (p === "/cliente/atividade") return json(await atividadeLoja(env, c, body.dias), 200, h);
        /* banco de imagens: só as categorias liberadas para este cliente (só leitura) */
        if (p === '/cliente/banco') return json(bancoDoCliente(await bancoGet(env), c), 200, h);
        /* encarte virtual: o próprio cliente edita, publica, descarta, liga/desliga (só os encartes dele) */
        if (p.startsWith("/cliente/ev")) {
          const e = (c.encartes || []).find(x => x.id === body.encarteId && x.tipo === "virtual");
          if (!e) return fail("not_found", "Encarte não encontrado", 404, h);
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Edição bloqueada por mensalidade em atraso. Pague para liberar.", 403, h);
          const ev = e.ev = e.ev || { slug: "", ativo: false, html: "", pags: [], rascunho: { prod: [], info: [] }, pub: null };
          const fid = v => /^[a-z0-9]{6,40}$/.test(v || "") ? v : "";
          const hex = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
          if (p === "/cliente/ev") {
            if (body.slug !== undefined) {
              const s = str(body.slug, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
              if (s.length < 3) return fail("bad_request", "O link precisa de pelo menos 3 letras ou números", 400, h);
              const outro = await env.DB.get("pubv:" + s, "json");
              const usado = db.clientes.some(k => (k.encartes || []).some(x => x !== e && x.ev && x.ev.slug === s)) || (outro && !(outro._c === c.id && outro._e === e.id));
              if (usado) return fail("bad_request", "Esse link já é usado por outro encarte", 400, h);
              ev.slug = s;
            }
            if (body.ativo !== undefined) ev.ativo = !!body.ativo;
            if (body.html !== undefined) {
              if (!fid(body.html)) return fail("bad_request", "Arquivo do encarte inválido", 400, h);
              ev.html = body.html;
              ev.pags = (Array.isArray(body.pags) ? body.pags : []).slice(0, 80).map(g => ({ w: +g.w || 0, h: +g.h || 0, img: fid(g.img) }));
            }
            if (body.rascunho) {
              const r = body.rascunho;
              ev.rascunho = {
                prod: (Array.isArray(r.prod) ? r.prod : []).slice(0, 1500).map(x => ({
                  id: str(x && x.id, 40), pg: parseInt(x && x.pg) || 1, nome: str(x && x.nome, 160), emb: str(x && x.emb, 80),
                  preco: Math.max(0, Math.round((parseFloat(x && x.preco) || 0) * 100) / 100), un: str(x && x.un, 6),
                  esg: !!(x && x.esg), img: fid(x && x.img),
                  cb: hex(x && x.cb), ct: hex(x && x.ct), cf: hex(x && x.cf),
                  x: +(x && x.x) || 0, y: +(x && x.y) || 0, w: +(x && x.w) || 0, h: +(x && x.h) || 0,
                })).filter(x => x.id),
                info: (Array.isArray(r.info) ? r.info : []).slice(0, 40).map(x => ({ r: str(x && x.r, 60), v: str(x && x.v, 400) })).filter(x => x.r || x.v),
              };
            }
            /* vendedores do WhatsApp do encarte (valem na hora, sem publicar) */
            if (body.vend !== undefined) ev.vend = (Array.isArray(body.vend) ? body.vend : []).slice(0, 12).map(v => ({ nome: str(v && v.nome, 40), tel: String((v && v.tel) || "").replace(/\D/g, "").slice(0, 15), foto: fid(v && v.foto) })).filter(v => v.tel.length >= 10);
            ev.editado = Date.now(); ev.editadoPor = "cliente";
          } else if (p === "/cliente/ev/publicar") {
            if (!ev.html) return fail("bad_request", "Suba o HTML do encarte primeiro", 400, h);
            if (!ev.slug) return fail("bad_request", "Defina o link do encarte", 400, h);
            await histGuarda(env, c.id, e.id, ev.pub);
            ev.pub = { html: ev.html, pags: ev.pags, prod: ev.rascunho.prod, info: ev.rascunho.info, v: Date.now(), por: "cliente" };
          } else if (p === "/cliente/ev/historico") {
            return json({ hist: histResumo(await histGet(env, c.id, e.id), ev.pub), atual: ev.pub ? { v: ev.pub.v, por: ev.pub.por || "adm", rest: ev.pub.rest || 0 } : null }, 200, h);
          } else if (p === "/cliente/ev/restaurar") {
            if (!(await histRestaura(env, c, e, ev, body.v, "cliente"))) return fail("not_found", "Essa versão não existe mais", 404, h);
          } else if (p === "/cliente/ev/descartar") {
            if (!ev.pub) return fail("bad_request", "Ainda não há versão publicada", 400, h);
            ev.html = ev.pub.html; ev.pags = ev.pub.pags || ev.pags;
            ev.rascunho = { prod: ev.pub.prod, info: ev.pub.info };
          } else return fail("not_found", "Rota inexistente", 404, h);
          await putDB(env, db);
          return json({ ok: true, encartes: c.encartes || [], sit: situacao(c, db.config) }, 200, h);
        }
        return fail("not_found", "Rota inexistente", 404, h);
      }

      /* ===== administrador ===== */
      if (p.startsWith("/admin/")) {
        if (sess.r !== "adm") return fail("forbidden", "Acesso negado", 403, h);
        const db = await getDB(env);
        const out = () => json({
          clientes: db.clientes.map(c => ({ ...pub(c), valorAtual: valorDe(c, db.config), sit: situacao(c, db.config) })),
          pedidos: db.pedidos, config: { pix: db.config.pix, diasBloqueio: db.config.diasBloqueio, planos: db.config.planos, avisos: avisosCfg(db.config) },
          eu: { usuario: sess.id, nome: sess.nome, foto: "", tema: "dark", ...(db.config.perfis[sess.id] || {}) }, agora: Date.now(),
        }, 200, h);
        const cli = id => db.clientes.find(x => x.id === id);

        if (p === "/admin/db") return out();

        if (p === "/admin/cliente") {
          const usuario = str(body.usuario, 60).toLowerCase().replace(/\s+/g, "");
          if (!str(body.nome)) return fail("bad_request", "Informe o nome do cliente", 400, h);
          if (!/^[a-z0-9._-]{3,60}$/.test(usuario)) return fail("bad_request", "Usuário: mínimo 3 letras ou números, sem espaços", 400, h);
          if (db.clientes.some(x => x.usuario === usuario && x.id !== body.id)) return fail("bad_request", "Esse usuário já existe", 400, h);
          let c = body.id ? cli(body.id) : null;
          if (body.id && !c) return fail("not_found", "Cliente não encontrado", 404, h);
          if (!c) {
            if (!body.senha) return fail("bad_request", "Defina uma senha para o cliente", 400, h);
            c = { id: rid(8), criado: Date.now(), encartes: [], pagamentos: {}, inicio: ymOf(nowBR()) };
            db.clientes.push(c);
          }
          const plano = (db.config.planos || []).some(x => x.id === body.plano) ? body.plano : "";
          const banner = /^[a-z0-9]{6,40}$/.test(body.banner || "") ? body.banner : "";
          /* foto de perfil (redonda, ao lado do nome); sem foto enviada, mantém a que já tinha */
          const foto = body.foto === "" ? "" : /^[a-z0-9]{6,40}$/.test(body.foto || "") ? body.foto : (c.foto || "");
          Object.assign(c, { nome: str(body.nome, 120), usuario, plano, banner, foto, tel: str(body.tel, 20).replace(/\D/g, ""), valor: plano ? 0 : num(body.valor), dia: Math.min(28, Math.max(1, parseInt(body.dia) || 10)), obs: str(body.obs, 1000), bloqueioManual: !!body.bloqueioManual });
          if ("pedir" in body) c.pedir = ["sim", "nao"].includes(body.pedir) ? body.pedir : "";
          if ("pdv" in body) c.pdv = !!body.pdv; /* PDV liberado para este cliente */
          if (/^\d{4}-\d{2}$/.test(body.inicio || "")) c.inicio = body.inicio;
          // cliente novo: se o vencimento deste mês já passou, a primeira cobrança é no mês seguinte
          if (!body.id) { const n = nowBR(); if (c.inicio === ymOf(n) && n.getUTCDate() > c.dia) c.inicio = nextYm(c.inicio); }
          if (body.senha) c.senhaHash = await sha("bf-cli|" + c.id + "|" + String(body.senha));
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/cliente/excluir") {
          db.clientes = db.clientes.filter(x => x.id !== body.id);
          db.pedidos = db.pedidos.filter(x => x.clienteId !== body.id);
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/encarte") {
          const c = cli(body.clienteId), e0 = body.encarte || {};
          if (!c) return fail("not_found", "Cliente não encontrado", 404, h);
          if (!str(e0.nome)) return fail("bad_request", "Dê um nome ao encarte", 400, h);
          c.encartes = c.encartes || [];
          let e = e0.id && c.encartes.find(x => x.id === e0.id);
          if (!e) { e = { id: rid(8), criado: Date.now() }; c.encartes.push(e); }
          const link = str(e0.link, 500);
          Object.assign(e, { nome: str(e0.nome, 120), tipo: ["instagram", "stories", "whatsapp", "virtual", "outro"].includes(e0.tipo) ? e0.tipo : "outro", arquivos: cleanFiles(e0.arquivos), link: /^https:\/\//.test(link) ? link : "", atualizado: Date.now() });
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/encarte/excluir") {
          const c = cli(body.clienteId);
          if (c) c.encartes = (c.encartes || []).filter(x => x.id !== body.id);
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/pedido") {
          const x = db.pedidos.find(q => q.id === body.id);
          if (!x) return fail("not_found", "Pedido não encontrado", 404, h);
          if (["novo", "andamento", "concluido"].includes(body.status)) x.status = body.status;
          if (body.resposta !== undefined) x.resposta = str(body.resposta, 1000);
          if (Array.isArray(body.entrega)) { x.entrega = cleanFiles(body.entrega); if (x.entrega.length) x.status = "concluido"; }
          if (body.aplicaPlano && x.tipo === "plano") {
            const c = cli(x.clienteId), pl = (db.config.planos || []).find(q => q.id === x.planoNovo);
            if (!c || !pl) return fail("bad_request", "Cliente ou plano não encontrado", 400, h);
            c.plano = pl.id; c.valor = 0; x.status = "concluido"; x.resposta = "Pronto! Seu plano agora é o " + pl.nome + ".";
          }
          x.atualizado = Date.now();
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/pedido/excluir") {
          db.pedidos = db.pedidos.filter(q => q.id !== body.id);
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/pagamento") {
          const c = cli(body.clienteId), mes = str(body.mes, 7);
          if (!c || !/^\d{4}-\d{2}$/.test(mes)) return fail("bad_request", "Dados inválidos", 400, h);
          c.pagamentos = c.pagamentos || {};
          const cur = c.pagamentos[mes] || {};
          if (body.acao === "confirmar") c.pagamentos[mes] = { ...cur, status: "pago", valor: cur.valor || valorDe(c, db.config), pagoEm: Date.now() };
          else if (body.acao === "rejeitar") c.pagamentos[mes] = { ...cur, status: "rejeitado", rejeitadoEm: Date.now() };
          else if (body.acao === "limpar") delete c.pagamentos[mes];
          else return fail("bad_request", "Ação inválida", 400, h);
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/pix") {
          const c = cli(body.clienteId), mes = str(body.mes, 7);
          if (!c || !/^\d{4}-\d{2}$/.test(mes)) return fail("bad_request", "Dados inválidos", 400, h);
          c.pix = [{ mes, valor: valorDe(c, db.config), em: Date.now(), por: "admin" }, ...(c.pix || [])].slice(0, 36);
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/planos") {
          const L = (Array.isArray(body.planos) ? body.planos : []).slice(0, 12).map(x => ({
            id: /^[a-z0-9]{3,24}$/.test(x && x.id || "") ? x.id : rid(8), nome: str(x && x.nome, 40), para: str(x && x.para, 80),
            preco: num(x && x.preco), lay: Math.min(20, Math.max(0, parseInt(x && x.lay) || 0)), mot: Math.min(999, Math.max(0, parseInt(x && x.mot) || 0)), motp: x && x.motp === "mês" ? "mês" : "semana",
            pdv: !!(x && x.pdv), cat: !!(x && x.cat), com: !!(x && x.com), pai: !!(x && x.pai), dest: !!(x && x.dest),
          })).filter(x => x.nome);
          if (!L.length) return fail("bad_request", "Mantenha pelo menos um plano", 400, h);
          const usados = new Set(db.clientes.map(c => c.plano).filter(Boolean));
          const sumiu = [...usados].find(id => !L.some(x => x.id === id));
          if (sumiu) return fail("bad_request", "Há clientes nesse plano. Troque o plano deles antes de excluir", 400, h);
          db.config.planos = L;
          await putDB(env, db);
          return out();
        }
        /* artes de redes sociais: leitura dos produtos e artes geradas (o adm pelo perfil do cliente) */
        if (p === "/admin/arte") {
          const c = cli(body.clienteId), e = c && (c.encartes || []).find(x => x.id === body.encarteId && x.tipo !== "virtual");
          if (!e) return fail("not_found", "Encarte não encontrado", 404, h);
          e.ar = limpaAr(body.ar);
          if (body.arquivos !== undefined) { e.arquivos = cleanFiles(body.arquivos); e.atualizado = Date.now(); }
          await putDB(env, db);
          return out();
        }
        /* temas: catálogo, categorias, quem pode usar */
        if (p === "/admin/temas") return json(await temasGet(env), 200, h);
        if (p === "/admin/loja/fotos") {
          const c = cli(body.clienteId); if (!c || !c.loja || !c.loja.dados) return fail("not_found", "Loja não encontrada", 404, h);
          const muda = Array.isArray(body.muda) ? body.muda.slice(0, 500) : [], porId = {};
          (c.loja.dados.categorias || []).forEach(cat => (cat.produtos || []).forEach(x => { porId[x.id] = x; }));
          muda.forEach(m => { const x = m && porId[m.id]; if (!x) return; if ("img" in m) x.img = fidT(m.img); if (m.pub) delete x.pend; });
          if (body.todos) Object.values(porId).forEach(x => { delete x.pend; });
          c.loja.em = Date.now(); avisoFotos(db, c);
          if (c.loja.ativo && c.loja.slug) { const T = await temasGet(env), t = T.itens.find(x => x.id === c.loja.tema); if (t) await env.DB.put("pubt:" + c.loja.slug, JSON.stringify(lojaPublica(c, t, new URL(req.url).origin))); }
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/temas/salvar") {
          const T = await temasGet(env);
          if (Array.isArray(body.cats)) T.cats = body.cats.slice(0, 40).map(c => ({ id: okIdT(c && c.id) ? c.id : rid(6), nome: str(c && c.nome, 40) })).filter(c => c.nome);
          comRedes(T);
          const del = new Set((Array.isArray(body.del) ? body.del : []).map(String));
          T.itens = T.itens.filter(x => !del.has(x.id)).map(x => T.cats.some(c => c.id === x.cat) ? x : { ...x, cat: (T.cats[0] || {}).id || "" });
          (Array.isArray(body.add) ? body.add : []).slice(0, 50).map(x => limpaTema(x, T.cats)).filter(x => x.nome && (x.caminho || x.arquivo)).forEach(x => { const i = T.itens.findIndex(o => o.id === x.id); if (i >= 0) T.itens[i] = x; else T.itens.push(x); });
          await env.DB.put("temas", JSON.stringify(T)); return json(T, 200, h);
        }
        /* banco de imagens de produtos */
        if (p === "/admin/natal") return json(await natalGet(env), 200, h);
        if (p === "/admin/natal/salvar") return json(await natalSalvar(env, body), 200, h);
        if (p === '/admin/banco') return json(await bancoGet(env), 200, h);
        if (p === '/admin/banco/salvar') return json(await bancoSalvar(env, body, db), 200, h);
        /* categorias do banco liberadas para um cliente */
        if (p === '/admin/cliente/cats') {
          const c = cli(body.clienteId); if (!c) return fail('not_found', 'Cliente não encontrado', 404, h);
          c.cats = (Array.isArray(body.cats) ? body.cats : []).map(String).filter(okId).slice(0, 60);
          await putDB(env, db); return out();
        }
        /* encarte virtual: rascunho, publicar, descartar, liga/desliga */
        if (p.startsWith("/admin/ev")) {
          const c = cli(body.clienteId), e = c && (c.encartes || []).find(x => x.id === body.encarteId);
          if (!e) return fail("not_found", "Encarte não encontrado", 404, h);
          const ev = e.ev = e.ev || { slug: "", ativo: false, html: "", pags: [], rascunho: { prod: [], info: [] }, pub: null };
          const fid = v => /^[a-z0-9]{6,40}$/.test(v || "") ? v : "";
          const hex = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : "";
          if (p === "/admin/ev") {
            if (body.slug !== undefined) {
              const s = str(body.slug, 60).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
              if (s.length < 3) return fail("bad_request", "O link precisa de pelo menos 3 letras ou números", 400, h);
              const usado = db.clientes.some(k => (k.encartes || []).some(x => x !== e && x.ev && x.ev.slug === s));
              if (usado) return fail("bad_request", "Esse link já é usado por outro encarte", 400, h);
              ev.slug = s;
            }
            if (body.ativo !== undefined) ev.ativo = !!body.ativo;
            if (body.html !== undefined) {
              if (!fid(body.html)) return fail("bad_request", "Arquivo do encarte inválido", 400, h);
              ev.html = body.html;
              ev.pags = (Array.isArray(body.pags) ? body.pags : []).slice(0, 80).map(g => ({ w: +g.w || 0, h: +g.h || 0, img: fid(g.img) }));
            }
            if (body.rascunho) {
              const r = body.rascunho;
              ev.rascunho = {
                prod: (Array.isArray(r.prod) ? r.prod : []).slice(0, 1500).map(x => ({
                  id: str(x && x.id, 40), pg: parseInt(x && x.pg) || 1, nome: str(x && x.nome, 160), emb: str(x && x.emb, 80),
                  preco: Math.max(0, Math.round((parseFloat(x && x.preco) || 0) * 100) / 100), un: str(x && x.un, 6),
                  esg: !!(x && x.esg), img: fid(x && x.img),
                  cb: hex(x && x.cb), ct: hex(x && x.ct), cf: hex(x && x.cf),
                  x: +(x && x.x) || 0, y: +(x && x.y) || 0, w: +(x && x.w) || 0, h: +(x && x.h) || 0,
                })).filter(x => x.id),
                info: (Array.isArray(r.info) ? r.info : []).slice(0, 40).map(x => ({ r: str(x && x.r, 60), v: str(x && x.v, 400) })).filter(x => x.r || x.v),
              };
            }
            ev.editado = Date.now();
          } else if (p === "/admin/ev/publicar") {
            if (!ev.html) return fail("bad_request", "Suba o HTML do encarte primeiro", 400, h);
            if (!ev.slug) return fail("bad_request", "Defina o link do encarte", 400, h);
            await histGuarda(env, c.id, e.id, ev.pub);
            ev.pub = { html: ev.html, pags: ev.pags, prod: ev.rascunho.prod, info: ev.rascunho.info, v: Date.now(), por: "adm" };
          } else if (p === "/admin/ev/historico") {
            return json({ hist: histResumo(await histGet(env, c.id, e.id), ev.pub), atual: ev.pub ? { v: ev.pub.v, por: ev.pub.por || "adm", rest: ev.pub.rest || 0 } : null }, 200, h);
          } else if (p === "/admin/ev/restaurar") {
            if (!(await histRestaura(env, c, e, ev, body.v, "adm"))) return fail("not_found", "Essa versão não existe mais", 404, h);
          } else if (p === "/admin/ev/descartar") {
            if (!ev.pub) return fail("bad_request", "Ainda não há versão publicada", 400, h);
            ev.html = ev.pub.html; ev.pags = ev.pub.pags || ev.pags;
            ev.rascunho = { prod: ev.pub.prod, info: ev.pub.info };
          } else return fail("not_found", "Rota inexistente", 404, h);
          await putDB(env, db);
          return out();
        }
        /* atividade dos clientes: últimos N dias (um registro por cliente por dia) */
        /* rastreio ao vivo: códigos (cria na primeira vez), trocar um código, e quem está online agora */
        if (p === "/admin/rastreio" || p === "/admin/rastreio/novo") {
          if (!env.AOVIVO) return fail("indisponivel", "Rastreio ainda não ativado no servidor", 503, h);
          const D0 = aoVivo(env); let tk = await (await D0.fetch("https://do/tk")).json();
          const troca = p.endsWith("/novo") ? (body.k === "c" ? "c" : "p") : "";
          if (!tk.p || !tk.c || troca) { tk = { p: tk.p, c: tk.c }; if (!tk.p || troca === "p") tk.p = "p" + rid(15); if (!tk.c || troca === "c") tk.c = "c" + rid(15); tk = await (await D0.fetch("https://do/tk", { method: "POST", body: JSON.stringify({ set: tk }) })).json(); }
          const rc = (await env.DB.get("rast", "json")) || {}, a = rc.api || null;
          return json({ p: tk.p, c: tk.c, js: new URL(req.url).origin + "/r.js", paginas: rc.paginas || [], api: a ? { plat: a.plat, id: a.id, em: a.em, secret: !!a.secret, wh: !!(a.wh && a.wh.secret), whUrl: new URL(req.url).origin + "/wh/cakto" } : null }, 200, h);
        }
        /* minhas páginas: lista de URLs e conferência se o código está instalado */
        if (p === "/admin/rastreio/paginas") {
          const rc = (await env.DB.get("rast", "json")) || {};
          rc.paginas = (Array.isArray(body.paginas) ? body.paginas : []).slice(0, 50).map(x => ({ url: str(x && x.url, 300), st: str(x && x.st, 10), em: +(x && x.em) || 0 })).filter(x => okUrl(x.url));
          await env.DB.put("rast", JSON.stringify(rc)); return json({ ok: true, paginas: rc.paginas }, 200, h);
        }
        if (p === "/admin/rastreio/verificar") {
          const u = str(body.url, 300); if (!okUrl(u)) return fail("bad_request", "URL inválida", 400, h);
          const tk = await (await aoVivo(env).fetch("https://do/tk")).json();
          let st = "erro", http = 0;
          try { const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (verificador Cinevegas)" }, redirect: "follow", signal: AbortSignal.timeout(8000) }); http = r.status; const t = (await r.text()).slice(0, 3e6); st = (tk.p && t.includes(tk.p)) || t.includes('data-t="site"') ? "p" : tk.c && t.includes(tk.c) ? "c" : t.includes("/r.js") ? "velho" : "sem"; } catch (x) { st = "erro"; }
          return json({ st, http }, 200, h);
        }
        /* API do checkout: o secret fica só aqui no servidor (nunca volta para a tela) */
        if (p === "/admin/rastreio/api") {
          const rc = (await env.DB.get("rast", "json")) || {};
          if (body.apagar) delete rc.api;
          else { const id = str(body.id, 300), sec = str(body.secret, 600), plat = str(body.plat, 40); if (!id || (!sec && !(rc.api && rc.api.secret))) return fail("bad_request", "Preencha o Client ID e o Client Secret", 400, h); rc.api = { plat, id, secret: sec || rc.api.secret, em: Date.now() }; }
          let aviso = "";
          if (rc.api && !body.apagar) {
            delete rc.tok;
            try { await caktoToken(env, rc, true); } catch (x) { return fail("cakto", x.message, 400, h); }
            try { rc.api.wh = await caktoWebhook(env, rc, new URL(req.url).origin); } catch (x) { aviso = x.message; rc.api.wh = null; }
          }
          await env.DB.put("rast", JSON.stringify(rc)); const a = rc.api;
          return json({ ok: true, aviso, api: a ? { plat: a.plat, id: a.id, em: a.em, secret: true, wh: !!(a.wh && a.wh.secret), whUrl: new URL(req.url).origin + "/wh/cakto" } : null }, 200, h);
        }
        /* Facebook Ads: conectar (conta + token, guardados só aqui), desconectar e ler as campanhas */
        if (p === "/admin/fb") {
          const rc = (await env.DB.get("rast", "json")) || {}, f = rc.fb;
          return json({ fb: f ? { conta: f.conta, nome: f.nome, moeda: f.moeda, em: f.em } : null, cakto: !!(rc.api && rc.api.secret) }, 200, h);
        }
        if (p === "/admin/fb/salvar") {
          const rc = (await env.DB.get("rast", "json")) || {};
          if (body.apagar) { delete rc.fb; await env.DB.put("rast", JSON.stringify(rc)); return json({ ok: true, fb: null }, 200, h); }
          let conta = str(body.conta, 40).replace(/[^0-9]/g, ""), token = str(body.token, 600);
          if (!conta || !token) return fail("bad_request", "Preencha o ID da conta de anúncios e o token", 400, h);
          conta = "act_" + conta;
          let d; try { d = await fbGet(token, conta, { fields: "name,currency,account_status" }); } catch (x) { return fail("facebook", x.message + await fbDiag(token, conta), 400, h); }
          rc.fb = { conta, token, nome: str(d.name, 80), moeda: str(d.currency, 5), em: Date.now() };
          await env.DB.put("rast", JSON.stringify(rc));
          return json({ ok: true, fb: { conta, nome: rc.fb.nome, moeda: rc.fb.moeda, em: rc.fb.em } }, 200, h);
        }
        /* mudar uma campanha na mão: pausar/ativar ou orçamento diário */
        if (p === "/admin/fb/campanha") {
          const rc = (await env.DB.get("rast", "json")) || {}; if (!rc.fb) return fail("bad_request", "Facebook Ads não conectado", 400, h);
          const id = str(body.id, 40); if (!/^[0-9]+$/.test(id)) return fail("bad_request", "Campanha inválida", 400, h);
          try {
            let r = {};
            if (body.status) { await fbPost(rc.fb.token, id, { status: body.status === "ACTIVE" ? "ACTIVE" : "PAUSED" }); }
            if (body.orc != null) { const novo = parseFloat(String(body.orc).replace(",", ".")); if (!(novo >= 1)) return fail("bad_request", "Orçamento inválido", 400, h); const c = await fbGet(rc.fb.token, id, { fields: "daily_budget" }); let atual = (+c.daily_budget || 0) / 100;
              if (!atual) { /* orçamento nos conjuntos: o valor atual é a soma deles */ const as = await fbGet(rc.fb.token, id + "/adsets", { fields: "daily_budget", limit: "100" }); atual = (as.data || []).reduce((a, x) => a + (+x.daily_budget || 0), 0) / 100; }
              if (!atual) return fail("bad_request", "Essa campanha não tem orçamento diário (só total). Ajuste pelo Gerenciador.", 400, h);
              r = await fbMudaOrcamento(rc.fb.token, id, novo / atual, 0); }
            rc.cv = (rc.cv || 0) + 1; await env.DB.put("rast", JSON.stringify(rc));
            return json({ ok: true, ...r }, 200, h);
          } catch (x) { return fail("facebook", x.message || "Não consegui alterar", 400, h); }
        }
        /* regras automáticas: ler, salvar, testar (simular), conferir agora e aplicar sugestão */
        if (p === "/admin/fb/regras") {
          const rc = (await env.DB.get("rast", "json")) || {}, log = (await env.DB.get("regras:log", "json")) || { itens: [], sug: [] };
          return json({ regras: rc.regras || [], log: log.itens || [], sug: log.sug || [], ult: log.ult || 0 }, 200, h);
        }
        if (p === "/admin/fb/regras/salvar") {
          const rc = (await env.DB.get("rast", "json")) || {}; rc.regras = (Array.isArray(body.regras) ? body.regras : []).slice(0, 30).map(limpaRegra);
          await env.DB.put("rast", JSON.stringify(rc)); return json({ ok: true, regras: rc.regras }, 200, h);
        }
        if (p === "/admin/fb/regras/rodar") { try { return json(await rodarRegras(env, !!body.simular), 200, h); } catch (x) { return fail("erro", x.message || "Falhou", 400, h); } }
        if (p === "/admin/fb/regras/sugestao") {
          const rc = (await env.DB.get("rast", "json")) || {}, log = (await env.DB.get("regras:log", "json")) || { itens: [], sug: [] };
          const i = (log.sug || []).findIndex(x => x.id === body.id); if (i < 0) return fail("not_found", "Sugestão não encontrada", 404, h);
          const a = log.sug.splice(i, 1)[0];
          if (body.aplicar) { const r = (rc.regras || []).find(x => x.id === a.regraId) || {}; try { Object.assign(a, await aplicaAcao(rc.fb.token, a.camp, a.acao, a.pct, r.teto || 0)); a.ok = true; } catch (x) { a.ok = false; a.erro = x.message; } a.t = Date.now(); a.modo = "aprovada"; log.itens.unshift(a); }
          await env.DB.put("regras:log", JSON.stringify(log)); return json({ ok: true, acao: a }, 200, h);
        }
        if (p === "/admin/fb/campanhas") {
          const rc = (await env.DB.get("rast", "json")) || {}; if (!rc.fb) return json({ ok: false, conectar: true }, 200, h);
          try { return json(await fbCampanhas(env, rc, str(body.per, 6) || "hoje", !!body.novo), 200, h); } catch (x) { return json({ ok: false, erro: (x.message || "Não consegui falar com o Facebook") + (/acesso|permiss|Facebook:/.test(x.message || "") ? await fbDiag(rc.fb.token, rc.fb.conta) : "") }, 200, h); }
        }
        if (p === "/admin/aovivo") {
          if (!env.AOVIVO) return fail("indisponivel", "Rastreio ainda não ativado no servidor", 503, h);
          const rc = (await env.DB.get("rast", "json")) || {};
          const [e, vendas] = await Promise.all([aoVivo(env).fetch("https://do/estado", { method: "POST", body: JSON.stringify({ dia: diaBR() }) }).then(r => r.json()), caktoVendas(env, rc)]);
          return json({ ...e, vendas }, 200, h);
        }
        if (p === "/admin/uso") {
          const n = Math.min(31, Math.max(1, parseInt(body.dias) || 7)), dias = [];
          for (let i = 0; i < n; i++) {
            const dia = diaBR(-i), itens = []; let cur;
            do { const r = await env.DB.list({ prefix: "uso:" + dia + ":", cursor: cur }); r.keys.forEach(k => itens.push({ id: k.name.split(":")[2], ...(k.metadata || {}) })); cur = r.list_complete ? null : r.cursor; } while (cur);
            dias.push({ dia, itens });
          }
          return json({ agora: Date.now(), dias }, 200, h);
        }
        /* backups: lista, baixar agora, restaurar um dia */
        if (p === "/admin/backup/lista") { const r = await env.DB.list({ prefix: "backup:" }); return json({ dias: r.keys.map(k => ({ dia: k.name.slice(7), em: (k.metadata || {}).em || 0, clientes: (k.metadata || {}).clientes || 0 })).sort((a, b) => b.dia.localeCompare(a.dia)) }, 200, h); }
        if (p === "/admin/backup/agora") { const dia = await fazBackup(env); const b = await env.DB.get("backup:" + dia, "json"); return json(b, 200, h); }
        if (p === "/admin/backup/baixar") { const b = await env.DB.get("backup:" + str(body.dia, 10), "json"); if (!b) return fail("not_found", "Backup não encontrado", 404, h); return json(b, 200, h); }
        if (p === "/admin/backup/restaurar") {
          const b = await env.DB.get("backup:" + str(body.dia, 10), "json"); if (!b || !b.db || !Array.isArray(b.db.clientes)) return fail("not_found", "Backup não encontrado", 404, h);
          await fazBackup(env); /* guarda o estado de agora antes de voltar (dá para desfazer) */
          await gravarTudo(env, b.db); if (b.banco) await env.DB.put("banco", JSON.stringify(b.banco));
          const db2 = await getDB(env); Object.assign(db, db2); return out();
        }
        if (p === "/admin/perfil") {
          const foto = /^[a-z0-9]{6,40}$/.test(body.foto || "") ? body.foto : "";
          db.config.perfis[sess.id] = { nome: str(body.nome, 60) || sess.nome, foto, tema: body.tema === "light" ? "light" : "dark" };
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/aviso") {
          const lista = (Array.isArray(body.avisos) ? body.avisos : body.aviso ? [body.aviso] : []).slice(0, AV_MAX).map(avisoOk);
          const { aviso, ...resto } = db.config; db.config = { ...resto, avisos: lista };
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/config") {
          const px = body.pix || {};
          db.config = {
            ...db.config,
            pix: { tipo: ["cpf", "cnpj", "telefone", "email", "aleatoria"].includes(px.tipo) ? px.tipo : "cpf", chave: str(px.chave, 77), nome: str(px.nome, 60), cidade: str(px.cidade, 40) },
            diasBloqueio: Math.min(90, Math.max(1, parseInt(body.diasBloqueio) || 15)),
          };
          await putDB(env, db);
          return out();
        }
        /* chat com os clientes (rotas novas, para a tela de conversas do administrador) */
        if (p === "/admin/chats") {
          const ix = (await env.DB.get("chats", "json")) || {};
          return json({ chats: Object.entries(ix).map(([id, x]) => ({ clienteId: id, ...x })).sort((a, b) => (b.ult || 0) - (a.ult || 0)) }, 200, h);
        }
        if (p === "/admin/chat" || p === "/admin/chat/enviar") {
          const id = str(body.clienteId, 40);
          if (!cli(id)) return fail("not_found", "Cliente não encontrado", 404, h);
          const ch = await chatGet(env, id);
          if (p === "/admin/chat/enviar") {
            const txt = str(body.txt, 2000);
            if (!txt) return fail("bad_request", "Escreva uma mensagem", 400, h);
            ch.m.push({ id: rid(8), de: "adm", nome: sess.nome, txt, t: Date.now() }); ch.m = ch.m.slice(-500);
            await chatPut(env, id, ch, { nome: cli(id).nome, de: "adm", txt });
          } else if (body.lido && ch.m.some(x => x.de === "cli" && x.t > (ch.lidoAdm || 0))) {
            ch.lidoAdm = Date.now(); await chatPut(env, id, ch, { lidoAdm: true });
          }
          return json({ m: ch.m, lidoAdm: ch.lidoAdm || 0, lidoCli: ch.lidoCli || 0 }, 200, h);
        }
        return fail("not_found", "Rota inexistente", 404, h);
      }

      return fail("not_found", "Rota inexistente", 404, h);
    } catch (e) {
      return fail("server", "Erro no servidor. Tente de novo", 500, h);
    }
  },
};
