// PDV (frente de caixa) · dados no D1 (binding PDV), separados por loja (= id do cliente do painel).
// Entrada em duas etapas: o lojista já está logado (sessão "cli"); cada pessoa entra no caixa com o próprio PIN
// e recebe um "op" (token do operador, guardado no KV por 14 h). Dinheiro sempre em centavos.

const OP_TTL = 14 * 3600, BLOQ_ERROS = 5, BLOQ_MS = 5 * 60e3, AUT_MAX = 8, AUT_TTL = 15 * 60;
const FORMAS = ["dinheiro", "pix", "debito", "credito", "fiado"];
const PERM0 = { desconto: 1, vend: 1, estoque: 1, sangria: 0, fiado: 1 };
const NICHOS = ["roupas", "sexshop", "eletronicos", "outro"];
const CFG0 = () => ({ nome: "", nicho: "roupas", zap: "", larg: 80, rod: "Obrigado pela preferência!", perm: { ...PERM0 }, formas: Object.fromEntries(FORMAS.map(f => [f, { on: 1, taxa_bp: 0, dias: f === "credito" ? 30 : f === "debito" ? 1 : f === "fiado" ? 30 : 0 }])) });

/* ---------- utilidades ---------- */
const ok = b => ({ s: 200, b }), erro = (s, code, message, x) => ({ s, b: { code, message, ...(x || {}) } });
class Pare extends Error { constructor(r) { super(r.b.message); this.r = r; } }
const pare = (s, code, msg, x) => { throw new Pare(erro(s, code, msg, x)); };
async function sha(s) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join(""); }
function rid(n = 12) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join(""); }
const txt = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const int = (v, min = 0, max = 1e9) => { const n = Math.round(+v); return isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };
const cent = v => int(v, 0, 1e10);
const SUP_ID = loja => ("cvsup" + String(loja).toLowerCase().replace(/[^a-z0-9]/g, "")).slice(0, 40);
const idOk = v => typeof v === "string" && /^[a-z0-9]{4,40}$/.test(v);
const pinOk = v => typeof v === "string" && /^\d{4}$/.test(v);
const pinHash = (sal, pin) => sha("bf-pin|" + sal + "|" + pin);
const J = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
const MES = 30 * 864e5;
/* o D1 aceita no máximo 100 valores por consulta: listas grandes vão em lotes de 90 */
async function emLotes(ids, fn) { const R = []; for (let i = 0; i < ids.length; i += 90) R.push(...await fn(ids.slice(i, i + 90))); return R; }
const marcas = L => L.map(() => "?").join(",");

/* ---------- configuração da loja ---------- */
async function cfgDe(env, loja) {
  const r = await env.PDV.prepare("SELECT json FROM config WHERE loja=?").bind(loja).first();
  const c = { ...CFG0(), ...J(r && r.json, {}) }, z = CFG0();
  c.perm = { ...z.perm, ...(c.perm || {}) };
  c.formas = Object.fromEntries(FORMAS.map(f => [f, { ...z.formas[f], ...((c.formas || {})[f] || {}) }]));
  return c;
}
function limpaCfg(b, atual) {
  const c = { ...atual }; /* sinc (versão do catálogo já copiada) passa direto */
  if (b.nome !== undefined) c.nome = txt(b.nome, 60);
  if (b.larg !== undefined) c.larg = +b.larg === 58 ? 58 : 80;
  if (b.nicho !== undefined) c.nicho = NICHOS.includes(b.nicho) ? b.nicho : "outro";
  if (b.zap !== undefined) c.zap = txt(b.zap, 20).replace(/\D/g, "");
  if (b.rod !== undefined) c.rod = txt(b.rod, 120);
  if (b.perm && typeof b.perm === "object") Object.keys(PERM0).forEach(k => { if (k in b.perm) c.perm[k] = b.perm[k] ? 1 : 0; });
  if (b.formas && typeof b.formas === "object") FORMAS.forEach(f => { const x = b.formas[f]; if (x && typeof x === "object") c.formas[f] = { on: x.on ? 1 : 0, taxa_bp: int(x.taxa_bp, 0, 3000), dias: int(x.dias, 0, 120) }; });
  if (!FORMAS.some(f => f !== "fiado" && c.formas[f].on)) c.formas.dinheiro.on = 1; /* sempre sobra uma forma */
  return c;
}

/* ---------- PIN ---------- */
const usuarioPub = u => ({ ...(String(u.id).startsWith("cvsup") ? { sup: 1 } : {}), id: u.id, nome: u.nome, pap: u.pap, com_bp: u.com_bp, meta_c: u.meta_c, ativo: !!u.ativo, tel: u.tel || "" });
/* telefone comparável: os 8 últimos dígitos (com ou sem 55, com ou sem o 9) */
export const fim8 = t => String(t || "").replace(/\D/g, "").slice(-8);
/* código do vendedor no link da loja (?v=ana): nome sem acento; nomes iguais ganham -2, -3 */
export function codVendedores(V) {
  const vistos = {};
  return (V || []).map(v => { let c = String(v.nome || "vendedor").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "vendedor";
    vistos[c] = (vistos[c] || 0) + 1; return vistos[c] > 1 ? c + "-" + vistos[c] : c; });
}
async function usuarios(env, loja) { return (await env.PDV.prepare("SELECT * FROM usuarios WHERE loja=? ORDER BY criado").bind(loja).all()).results; }
async function pinEmUso(env, loja, pin, exceto) {
  for (const u of await usuarios(env, loja)) if (u.id !== exceto && u.pin_hash === await pinHash(u.pin_sal, pin)) return true;
  return false;
}
/* PIN de um gerente ativo para liberar uma ação: devolve o id do gerente (8 erros seguidos na loja = espera 15 min) */
async function gerente(env, loja, pin) {
  const k = "pdvaut:" + loja, n = +(await env.DB.get(k)) || 0;
  if (n >= AUT_MAX) pare(429, "bloqueado", "Muitos PINs errados. Espere 15 minutos.");
  if (!pinOk(pin)) pare(403, "pin_gerente", "Digite o PIN de um gerente.");
  for (const u of await usuarios(env, loja)) if (u.ativo && u.pap === "gerente" && u.pin_hash === await pinHash(u.pin_sal, pin)) { if (n) await env.DB.delete(k); return u.id; }
  await env.DB.put(k, String(n + 1), { expirationTtl: AUT_TTL });
  pare(403, "pin_gerente", "PIN da gerência incorreto.");
}
/* pede o PIN só quando a permissão está ligada na loja */
const autSe = async (env, loja, cfg, perm, pin) => cfg.perm[perm] ? gerente(env, loja, pin) : "";

/* ---------- produtos ---------- */
async function opcoesDe(env, loja, ids) {
  const R = await emLotes(ids, async L => (await env.PDV.prepare(`SELECT o.*, p.nome AS pnome, p.preco_c, p.extra, p.ativo AS pativo FROM opcoes o JOIN produtos p ON p.id=o.prod AND p.loja=o.loja WHERE o.loja=? AND o.id IN (${marcas(L)})`).bind(loja, ...L).all()).results);
  return new Map(R.map(r => [r.id, r]));
}
/* itens do carrinho conferidos no servidor: preço sempre o do cadastro */
async function itensDe(env, loja, L) {
  if (!Array.isArray(L) || !L.length) pare(400, "vazio", "Adicione pelo menos um produto.");
  if (L.length > 200) pare(400, "itens", "Itens demais numa venda.");
  const its = L.map(x => ({ opcao: txt(x && x.opcao, 40), qtd: int(x && x.qtd, 0, 9999), serie: txt(x && x.serie, 60) }));
  if (its.some(i => !idOk(i.opcao) || i.qtd < 1)) pare(400, "itens", "Item inválido.");
  const M = await opcoesDe(env, loja, [...new Set(its.map(i => i.opcao))]);
  return its.map(i => {
    const o = M.get(i.opcao);
    if (!o || !o.ativo || !o.pativo) pare(409, "produto", "Um produto do carrinho não existe mais. Tire e adicione de novo.");
    const ex = J(o.extra, {});
    if (ex.serie && !i.serie) pare(400, "serie", `Informe o número de série de ${o.pnome}.`);
    return { ...i, prod: o.prod, nome: o.pnome + (o.nome ? " · " + o.nome : ""), preco_c: o.preco_c, estoque: o.estoque, reservado: o.reservado };
  });
}

/* ---------- fiado ---------- */
async function saldoFiado(env, loja, cli) {
  const r = await env.PDV.prepare("SELECT COALESCE(SUM(CASE WHEN tipo='compra' THEN valor_c ELSE -valor_c END),0) AS s FROM fiado_movs WHERE loja=? AND cli=?").bind(loja, cli).first();
  return r ? r.s : 0;
}
const caixaAberto = (env, loja) => env.PDV.prepare("SELECT * FROM caixas WHERE loja=? AND fechado_t IS NULL").bind(loja).first();
async function resumoCaixa(env, loja, cx) {
  const [P, M] = await Promise.all([
    env.PDV.prepare("SELECT p.forma, SUM(p.valor_c) AS v, COUNT(DISTINCT p.venda) AS n FROM pagamentos p JOIN vendas v ON v.id=p.venda WHERE v.loja=? AND v.caixa=? AND v.st='ok' GROUP BY p.forma").bind(loja, cx.id).all(),
    env.PDV.prepare("SELECT * FROM caixa_movs WHERE loja=? AND caixa=? ORDER BY t").bind(loja, cx.id).all()]);
  const formas = Object.fromEntries(P.results.map(r => [r.forma, r.v])), movs = M.results;
  const soma = (t, f) => movs.filter(m => m.tipo === t && (!f || m.forma === f)).reduce((a, m) => a + m.valor_c, 0);
  const dinheiro = cx.inicial_c + (formas.dinheiro || 0) + soma("reforco") + soma("receb", "dinheiro") - soma("sangria");
  return { caixa: cx, formas, movs, esperado_dinheiro_c: dinheiro, vendas: (await env.PDV.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(tot_c),0) AS t FROM vendas WHERE loja=? AND caixa=? AND st='ok'").bind(loja, cx.id).first()) };
}

/* venda completa (itens e pagamentos) */
async function vendasCompletas(env, loja, V) {
  if (!V.length) return [];
  const ids = V.map(v => v.id), busca = t => emLotes(ids, async L => (await env.PDV.prepare(`SELECT * FROM ${t} WHERE loja=? AND venda IN (${marcas(L)})`).bind(loja, ...L).all()).results);
  const [I, P] = await Promise.all([busca("venda_itens"), busca("pagamentos")]), gi = {}, gp = {};
  I.forEach(({ venda, loja, ...i }) => (gi[venda] = gi[venda] || []).push(i));
  P.forEach(({ venda, loja, ...x }) => (gp[venda] = gp[venda] || []).push(x));
  return V.map(v => ({ ...v, itens: gi[v.id] || [], pags: gp[v.id] || [] }));
}

/* ===================== rotas ===================== */
/* p = caminho depois de /pdv/ · b = corpo · loja = id do cliente logado · lib = PDV liberado para esta loja */
/* cat = { em, dados } da Minha loja (para manter o cadastro igual ao catálogo) */
/* operações que o PDV guarda na fila quando está sem internet */
const FILA = new Set(["venda/finalizar", "cliente/salvar", "fiado/receber", "caixa/abrir", "caixa/mov", "caixa/fechar"]);
const chaveOk = v => typeof v === "string" && /^[a-z0-9]{12,40}$/.test(v);
export async function pdvRota(p, b, loja, lib, env, cat, sup) {
  b = b || {};
  const ch = env.PDV && lib && FILA.has(p) && chaveOk(b.chave) ? b.chave : "";
  if (ch) { const f = await env.PDV.prepare("SELECT resp FROM feitos WHERE loja=? AND chave=?").bind(loja, ch).first(); if (f) return { s: 200, b: J(f.resp, {}) }; }
  let r;
  try { r = await rota(p, b, loja, lib, env, cat, !!sup); }
  catch (e) { if (e instanceof Pare) return e.r; throw e; }
  if (ch && r.s === 200) await env.PDV.prepare("INSERT OR IGNORE INTO feitos (loja,chave,t,resp) VALUES (?,?,?,?)").bind(loja, ch, Date.now(), JSON.stringify(r.b)).run();
  return r;
}

async function rota(p, b, loja, lib, env, cat, sup) {
  if (!env.PDV) return erro(503, "sem_pdv", "PDV ainda não está disponível.");
  if (!lib) return erro(403, "nao_liberado", "O PDV não está liberado para a sua loja. Fale com a Cinevegas.");
  /* operação feita sem internet: vale a hora em que foi feita (até 7 dias atrás) */
  const D = env.PDV, ja = Date.now(), fora = !!b.fora && FILA.has(p);
  const agora = fora && +b.quando > ja - 7 * 864e5 && +b.quando <= ja ? Math.round(+b.quando) : ja;

  /* ----- entrada ----- */
  if (p === "inicio") {
    const U = await usuarios(env, loja), cfg = await cfgDe(env, loja);
    return ok({ loja: { nome: cfg.nome }, primeiro: !U.length, usuarios: U.filter(u => u.ativo).map(u => ({ id: u.id, nome: u.nome, pap: u.pap })) });
  }
  if (p === "primeiro") { /* a loja ainda não tem ninguém: o dono cria o primeiro gerente (já está logado com a senha da loja) */
    const nome = txt(b.nome, 40);
    if (nome.length < 2) pare(400, "nome", "Digite o nome.");
    if (!pinOk(b.pin)) pare(400, "pin", "O PIN precisa ter 4 números.");
    const id = rid(10), sal = rid(16);
    const r = await D.prepare("INSERT INTO usuarios (id,loja,nome,pap,pin_sal,pin_hash,com_bp,meta_c,criado) SELECT ?,?,?,'gerente',?,?,0,0,? WHERE NOT EXISTS (SELECT 1 FROM usuarios WHERE loja=?)").bind(id, loja, nome, sal, await pinHash(sal, b.pin), agora, loja).run();
    if (!r.meta.changes) pare(409, "ja_tem", "A loja já tem usuários. Entre com o seu PIN.");
    return ok(await novoOp(env, loja, id, nome, "gerente"));
  }
  /* suporte da Cinevegas (painel do adm): entra sem PIN, com poder de gerente; fica registrado como "Suporte Cinevegas" (usuário oculto, fora das listas) */
  if (p === "suporte") {
    if (!sup) pare(403, "so_suporte", "Acesso negado.");
    const id = SUP_ID(loja);
    await D.prepare("INSERT OR IGNORE INTO usuarios (id,loja,nome,pap,pin_sal,pin_hash,com_bp,meta_c,ativo,criado) VALUES (?,?,?,'gerente',?,?,0,0,0,?)").bind(id, loja, "Suporte Cinevegas", rid(16), "x" + rid(40), agora).run();
    const op = rid(32);
    await env.DB.put("pdvop:" + op, JSON.stringify({ loja, uid: id, sup: 1 }), { expirationTtl: OP_TTL });
    return ok({ op, usuario: { id, nome: "Suporte Cinevegas", pap: "gerente" } });
  }
  if (p === "entrar") {
    const u = idOk(b.uid) && await D.prepare("SELECT * FROM usuarios WHERE id=? AND loja=?").bind(b.uid, loja).first();
    if (!u || !u.ativo) pare(404, "usuario", "Usuário não encontrado.");
    if (u.bloq_ate > agora) pare(429, "bloqueado", `PIN bloqueado por erros. Tente em ${Math.ceil((u.bloq_ate - agora) / 60e3)} min ou peça a um gerente.`);
    if (!pinOk(b.pin) || u.pin_hash !== await pinHash(u.pin_sal, b.pin)) {
      const e = u.erros + 1, bloq = e >= BLOQ_ERROS;
      await D.prepare("UPDATE usuarios SET erros=?, bloq_ate=? WHERE id=?").bind(bloq ? 0 : e, bloq ? agora + BLOQ_MS : 0, u.id).run();
      pare(401, "pin", bloq ? "PIN bloqueado por 5 minutos." : `PIN incorreto. ${BLOQ_ERROS - e} tentativa(s) antes de bloquear.`);
    }
    if (u.erros || u.bloq_ate) await D.prepare("UPDATE usuarios SET erros=0, bloq_ate=0 WHERE id=?").bind(u.id).run();
    return ok(await novoOp(env, loja, u.id, u.nome, u.pap));
  }

  /* ----- daqui para baixo: precisa do operador ----- */
  const os = typeof b.op === "string" && /^[a-z0-9]{32}$/.test(b.op) ? await env.DB.get("pdvop:" + b.op, "json") : null;
  let op = os && os.loja === loja && !!os.sup === sup ? await D.prepare("SELECT * FROM usuarios WHERE id=? AND loja=?").bind(os.uid, loja).first() : null;
  if (op && sup) op.sup = 1;
  if (!op || (!op.ativo && !op.sup)) return erro(401, "sem_operador", "Entre com o seu PIN.");
  /* quem fez sem internet (precisa ser da loja e estar ativo) */
  if (fora && idOk(b.por) && b.por !== op.id) { const u2 = await D.prepare("SELECT * FROM usuarios WHERE id=? AND loja=? AND ativo=1").bind(b.por, loja).first(); if (u2) op = u2; }
  if (p === "sair") { await env.DB.delete("pdvop:" + b.op); return ok({ ok: true }); }
  const cfg = await cfgDe(env, loja);
  /* PIN da gerência: o suporte não precisa */
  const G = pin => op.sup ? op.id : gerente(env, loja, pin), AS = (perm, pin) => cfg.perm[perm] ? G(pin) : "";
  const vendOk = (U, v) => U.some(u => u.id === v && (u.ativo || (op.sup && u.id === op.id)));
  const ehGer = () => { if (op.pap !== "gerente") pare(403, "so_gerente", "Só um gerente pode fazer isso."); };

  /* tudo que a tela precisa para abrir */
  if (p === "dados") {
    /* catálogo mudou desde a última vez: atualiza o cadastro antes de abrir */
    if (cat && cat.em && cfg.sinc !== cat.em) {
      await sincronizaLoja(env, loja, cat.dados);
      cfg.sinc = cat.em;
      await D.prepare("INSERT INTO config (loja,json) VALUES (?,?) ON CONFLICT(loja) DO UPDATE SET json=excluded.json").bind(loja, JSON.stringify(cfg)).run();
    }
    const [U, P, O, C, F, cx] = await Promise.all([
      usuarios(env, loja),
      D.prepare("SELECT id,nome,cat,preco_c,ncm,extra,ativo,origem FROM produtos WHERE loja=? AND ativo=1 ORDER BY nome").bind(loja).all(),
      D.prepare("SELECT id,prod,nome,cod,estoque,reservado,conferir FROM opcoes WHERE loja=? AND ativo=1").bind(loja).all(),
      D.prepare("SELECT c.*, (SELECT MAX(t) FROM vendas v WHERE v.loja=c.loja AND v.cli=c.id AND v.st='ok') AS ult FROM clientes c WHERE c.loja=? ORDER BY nome").bind(loja).all(),
      D.prepare("SELECT cli, SUM(CASE WHEN tipo='compra' THEN valor_c ELSE -valor_c END) AS s FROM fiado_movs WHERE loja=? GROUP BY cli").bind(loja).all(),
      caixaAberto(env, loja)]);
    const fi = Object.fromEntries(F.results.map(r => [r.cli, r.s]));
    return ok({
      eu: usuarioPub(op), cfg, usuarios: U.map(usuarioPub),
      /* vendedores da Minha loja (nome, WhatsApp, código do link) e o link da loja */
      loja_online: cat && cat.slug ? { slug: cat.slug, vend: (() => { const V = ((cat.dados && cat.dados.loja && cat.dados.loja.vend) || []), C = codVendedores(V); return V.map((v, i) => ({ nome: v.nome, tel: v.tel, cod: C[i] })); })() } : null,
      produtos: P.results.map(x => ({ ...x, extra: J(x.extra, {}), opcoes: O.results.filter(o => o.prod === x.id).map(({ prod, ...o }) => o) })),
      clientes: C.results.map(({ loja, ...c }) => ({ ...c, fiado_c: fi[c.id] || 0 })), caixa: cx
    });
  }

  /* ----- usuários (só gerente cria e edita, com PIN) ----- */
  if (p === "usuario/salvar") {
    const por = await G(b.aut);
    const tel = txt(b.tel, 20).replace(/\D/g, "");
    if (tel && tel.length < 10) pare(400, "tel", "WhatsApp incompleto: use DDD + número.");
    const nome = txt(b.nome, 40), pap = b.pap === "gerente" ? "gerente" : "vendedor", com = int(b.com_bp, 0, 5000), meta = cent(b.meta_c), ativo = b.ativo === false ? 0 : 1;
    if (nome.length < 2) pare(400, "nome", "Digite o nome.");
    if (String(b.id || "").startsWith("cvsup")) pare(403, "suporte", "O usuário do suporte não pode ser editado.");
    const U = await usuarios(env, loja), u = b.id ? U.find(x => x.id === b.id) : null;
    if (b.id && !u) pare(404, "usuario", "Usuário não encontrado.");
    if (!u && !pinOk(b.pin)) pare(400, "pin", "O PIN precisa ter 4 números.");
    if (b.pin && !pinOk(b.pin)) pare(400, "pin", "O PIN precisa ter 4 números.");
    if (b.pin && await pinEmUso(env, loja, b.pin, u && u.id)) pare(409, "pin_repetido", "Esse PIN já é de outra pessoa.");
    if (u && u.pap === "gerente" && (pap !== "gerente" || !ativo) && !U.some(x => x.id !== u.id && x.ativo && x.pap === "gerente")) pare(409, "ultimo_gerente", "A loja precisa de pelo menos um gerente ativo.");
    if (!u && U.length >= 50) pare(409, "limite", "Limite de 50 usuários.");
    if (tel && U.some(x => x.id !== (u && u.id) && x.tel && fim8(x.tel) === fim8(tel))) pare(409, "tel_repetido", "Esse WhatsApp já é de outro usuário.");
    const id = u ? u.id : rid(10), sal = b.pin ? rid(16) : u.pin_sal, hash = b.pin ? await pinHash(sal, b.pin) : u.pin_hash;
    if (u) await D.prepare("UPDATE usuarios SET nome=?,pap=?,pin_sal=?,pin_hash=?,com_bp=?,meta_c=?,ativo=?,tel=?,erros=0,bloq_ate=0 WHERE id=? AND loja=?").bind(nome, pap, sal, hash, com, meta, ativo, tel, id, loja).run();
    else await D.prepare("INSERT INTO usuarios (id,loja,nome,pap,pin_sal,pin_hash,com_bp,meta_c,ativo,tel,criado) VALUES (?,?,?,?,?,?,?,?,1,?,?)").bind(id, loja, nome, pap, sal, hash, com, meta, tel, agora).run();
    return ok({ usuario: usuarioPub({ id, nome, pap, com_bp: com, meta_c: meta, ativo, tel }), por });
  }

  /* ----- configuração (gerente) ----- */
  if (p === "config/salvar") { /* dados da loja e notinha: gerente · formas: gerente · regras do PIN: gerente com PIN */
    ehGer(); const x = b.cfg || {};
    if (x.perm) await G(b.aut);
    const c = limpaCfg(x, cfg);
    await D.prepare("INSERT INTO config (loja,json) VALUES (?,?) ON CONFLICT(loja) DO UPDATE SET json=excluded.json").bind(loja, JSON.stringify(c)).run();
    return ok({ cfg: c });
  }

  /* ----- produtos ----- */
  if (p === "produto/salvar") {
    const nome = txt(b.nome, 120), preco = cent(b.preco_c);
    if (nome.length < 2) pare(400, "nome", "Digite o nome do produto.");
    if (!preco) pare(400, "preco", "Digite o preço.");
    const ex = b.extra && typeof b.extra === "object" ? b.extra : {};
    const extra = JSON.stringify({ ...(ex.serie ? { serie: 1 } : {}), ...(txt(ex.garantia, 40) ? { garantia: txt(ex.garantia, 40) } : {}), ...(txt(ex.discreto, 60) ? { discreto: txt(ex.discreto, 60) } : {}) });
    let L = (Array.isArray(b.opcoes) ? b.opcoes : []).slice(0, 80).map(o => ({ id: idOk(o && o.id) ? o.id : "", nome: txt(o && o.nome, 60), cod: txt(o && o.cod, 40).replace(/\s/g, ""), controla: !(o && o.controla === false), ini: int(o && o.estoque, 0, 1e6) }));
    if (!L.length) L = [{ id: "", nome: "", cod: txt(b.cod, 40).replace(/\s/g, ""), controla: b.controla !== false, ini: int(b.estoque, 0, 1e6) }];
    if (new Set(L.map(o => o.nome.toLowerCase())).size !== L.length) pare(400, "opcoes", "Há opções repetidas.");
    const cods = L.map(o => o.cod).filter(Boolean);
    if (new Set(cods).size !== cods.length) pare(400, "cod", "Código de barras repetido nas opções.");
    const pid = b.id ? (idOk(b.id) ? b.id : pare(400, "id", "Produto inválido.")) : rid(10);
    const existe = b.id ? await D.prepare("SELECT id,origem FROM produtos WHERE id=? AND loja=?").bind(pid, loja).first() : null;
    if (b.id && !existe) pare(404, "produto", "Produto não encontrado.");
    if (cods.length > 80) pare(400, "cod", "Códigos demais num produto.");
    if (cods.length) {
      const R = (await D.prepare(`SELECT o.cod, p.nome FROM opcoes o JOIN produtos p ON p.id=o.prod WHERE o.loja=? AND o.ativo=1 AND o.prod<>? AND o.cod IN (${marcas(cods)})`).bind(loja, pid, ...cods).all()).results;
      if (R.length) pare(409, "cod", `O código ${R[0].cod} já é de ${R[0].nome}.`);
    }
    const atuais = existe ? (await D.prepare("SELECT * FROM opcoes WHERE loja=? AND prod=?").bind(loja, pid).all()).results : [];
    if (existe && existe.origem) { /* veio da Minha loja: nome, preço e opções são editados lá */
      const S2 = [D.prepare("UPDATE produtos SET ncm=?,extra=?,atualizado=? WHERE id=? AND loja=?").bind(txt(b.ncm, 10).replace(/\D/g, ""), extra, agora, pid, loja)];
      L.forEach(o => { const a = atuais.find(x => x.id === o.id) || atuais.find(x => x.nome.toLowerCase() === o.nome.toLowerCase()); if (a) S2.push(D.prepare("UPDATE opcoes SET cod=? WHERE id=? AND loja=?").bind(o.cod, a.id, loja)); });
      await D.batch(S2);
      return ok({ id: pid, catalogo: true });
    }
    const S = [existe
      ? D.prepare("UPDATE produtos SET nome=?,cat=?,preco_c=?,ncm=?,extra=?,atualizado=? WHERE id=? AND loja=?").bind(nome, txt(b.cat, 40), preco, txt(b.ncm, 10).replace(/\D/g, ""), extra, agora, pid, loja)
      : D.prepare("INSERT INTO produtos (id,loja,nome,cat,preco_c,ncm,extra,atualizado) VALUES (?,?,?,?,?,?,?,?)").bind(pid, loja, nome, txt(b.cat, 40), preco, txt(b.ncm, 10).replace(/\D/g, ""), extra, agora)];
    const fica = new Set();
    for (const o of L) {
      /* opção antiga: pelo id, ou pelo mesmo nome (reativa a que foi tirada antes) */
      const a = atuais.find(x => x.id === o.id) || atuais.find(x => x.nome.toLowerCase() === o.nome.toLowerCase());
      if (a) {
        fica.add(a.id);
        /* ligar o controle começa do zero; desligar apaga a quantidade (estoque só muda por entrada/correção) */
        const est = o.controla ? (a.estoque === null ? 0 : a.estoque) : null;
        S.push(D.prepare("UPDATE opcoes SET nome=?,cod=?,estoque=?,ativo=1 WHERE id=? AND loja=?").bind(o.nome, o.cod, est, a.id, loja));
      } else {
        const oid = rid(10); fica.add(oid);
        S.push(D.prepare("INSERT INTO opcoes (id,loja,prod,nome,cod,estoque) VALUES (?,?,?,?,?,?)").bind(oid, loja, pid, o.nome, o.cod, o.controla ? o.ini : null));
        if (o.controla && o.ini) S.push(D.prepare("INSERT INTO est_movs (id,loja,opcao,tipo,qtd,usuario,t) VALUES (?,?,?,'entrada',?,?,?)").bind(rid(12), loja, oid, o.ini, op.id, agora));
      }
    }
    atuais.filter(a => !fica.has(a.id) && a.ativo).forEach(a => S.push(D.prepare("UPDATE opcoes SET ativo=0 WHERE id=? AND loja=?").bind(a.id, loja)));
    await D.batch(S);
    return ok({ id: pid });
  }
  if (p === "produto/excluir") { /* some do PDV, mas fica no histórico das vendas */
    if (!idOk(b.id)) pare(400, "id", "Produto inválido.");
    if (await D.prepare("SELECT 1 FROM produtos WHERE id=? AND loja=? AND origem IS NOT NULL").bind(b.id, loja).first()) pare(409, "catalogo", "Esse produto é do catálogo. Tire ele pela Minha loja.");
    await D.prepare("UPDATE produtos SET ativo=0, atualizado=? WHERE id=? AND loja=?").bind(agora, b.id, loja).run();
    return ok({ ok: true });
  }

  /* ----- estoque ----- */
  if (p === "estoque/mov") {
    const o = idOk(b.opcao) && await D.prepare("SELECT * FROM opcoes WHERE id=? AND loja=? AND ativo=1").bind(b.opcao, loja).first();
    if (!o) pare(404, "opcao", "Produto não encontrado.");
    const tipo = b.tipo === "correcao" ? "correcao" : "entrada", qtd = int(b.qtd, 0, 1e6);
    const por = tipo === "correcao" ? await AS("estoque", b.aut) : ""; /* entrada é livre; correção segue a regra "Corrigir estoque" */
    if (tipo === "entrada" && qtd < 1) pare(400, "qtd", "Digite a quantidade.");
    const atual = o.estoque ?? 0, delta = tipo === "entrada" ? qtd : qtd - atual;
    await D.batch([
      D.prepare(tipo === "entrada" ? "UPDATE opcoes SET estoque=COALESCE(estoque,0)+? WHERE id=? AND loja=?" : "UPDATE opcoes SET estoque=?, conferir=0 WHERE id=? AND loja=?").bind(tipo === "entrada" ? qtd : qtd, o.id, loja),
      D.prepare("INSERT INTO est_movs (id,loja,opcao,tipo,qtd,obs,usuario,t) VALUES (?,?,?,?,?,?,?,?)").bind(rid(12), loja, o.id, tipo, delta, txt(b.obs, 120) + (por && por !== op.id ? ` (liberado por ${por})` : ""), op.id, agora)]);
    return ok({ estoque: tipo === "entrada" ? atual + qtd : qtd });
  }
  if (p === "estoque/movs") {
    const R = idOk(b.opcao)
      ? await D.prepare("SELECT * FROM est_movs WHERE loja=? AND opcao=? ORDER BY t DESC LIMIT 100").bind(loja, b.opcao).all()
      : await D.prepare("SELECT * FROM est_movs WHERE loja=? ORDER BY t DESC LIMIT 200").bind(loja).all();
    return ok({ movs: R.results.map(({ loja, ...m }) => m) });
  }

  /* ----- clientes ----- */
  if (p === "cliente/salvar") {
    const nome = txt(b.nome, 60), tel = txt(b.tel, 20).replace(/\D/g, "");
    if (nome.length < 2) pare(400, "nome", "Digite o nome da cliente.");
    const c = b.id ? await D.prepare("SELECT * FROM clientes WHERE id=? AND loja=?").bind(b.id, loja).first() : null;
    if (b.id && !c) pare(404, "cliente", "Cliente não encontrada.");
    const dup = tel ? await D.prepare("SELECT * FROM clientes WHERE loja=? AND tel=? AND id<>?").bind(loja, tel, (c && c.id) || "").first() : null;
    /* cadastrada sem internet, mas já existia: usa a que existe (a tela troca o id nas vendas da fila) */
    if (dup && fora && !c) return ok({ cliente: { id: dup.id, nome: dup.nome, tel: dup.tel, vend: dup.vend, lim_c: dup.lim_c }, existia: true });
    if (dup) pare(409, "tel", "Já existe cliente com esse telefone.");
    let doc = b.doc === undefined ? (c ? c.doc : null) : (String(b.doc || "").replace(/\D/g, "") ? docOk(b.doc) : null);
    if (doc === "") pare(400, "doc", "CPF ou CNPJ inválido.");
    if (doc && await D.prepare("SELECT 1 FROM clientes WHERE loja=? AND doc=? AND id<>?").bind(loja, doc, (c && c.id) || "").first()) pare(409, "doc", "Já existe cliente com esse CPF/CNPJ.");
    const nasc = b.nasc === undefined ? (c ? c.nasc : "") : nascOk(b.nasc), email = b.email === undefined ? (c ? c.email : "") : emailOk(b.email), ender = b.ender === undefined ? (c ? c.ender : "") : txt(b.ender, 200);
    let vend = b.vend === undefined ? (c ? c.vend : null) : (b.vend || null), lim = b.lim_c === undefined ? (c ? c.lim_c : 0) : cent(b.lim_c);
    if (vend && !(await usuarios(env, loja)).some(u => u.id === vend && u.ativo)) pare(400, "vend", "Vendedor inválido.");
    if (c && c.vend && vend !== c.vend) await AS("vend", b.aut);
    if (lim !== (c ? c.lim_c : 0)) await AS("fiado", b.aut);
    const id = c ? c.id : idOk(b.novo_id) && b.novo_id.length >= 10 && !(await D.prepare("SELECT 1 FROM clientes WHERE id=?").bind(b.novo_id).first()) ? b.novo_id : rid(10);
    if (c) await D.prepare("UPDATE clientes SET nome=?,tel=?,vend=?,lim_c=?,obs=?,doc=?,nasc=?,email=?,ender=? WHERE id=? AND loja=?").bind(nome, tel, vend, lim, txt(b.obs, 300), doc || null, nasc || "", email || "", ender || "", id, loja).run();
    else await D.prepare("INSERT INTO clientes (id,loja,nome,tel,vend,lim_c,obs,criado,doc,nasc,email,ender) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, loja, nome, tel, vend, lim, txt(b.obs, 300), agora, doc || null, nasc || "", email || "", ender || "").run();
    return ok({ cliente: { id, nome, tel, vend, lim_c: lim, doc: doc || null, nasc: nasc || "", email: email || "", ender: ender || "" } });
  }
  if (p === "cliente/historico") {
    const V = (await D.prepare("SELECT * FROM vendas WHERE loja=? AND cli=? ORDER BY t DESC LIMIT 50").bind(loja, txt(b.id, 40)).all()).results;
    return ok({ vendas: await vendasCompletas(env, loja, V) });
  }

  /* ----- venda ----- */
  if (p === "venda/finalizar") {
    const cx = await caixaAberto(env, loja);
    if (!cx) pare(409, "caixa_fechado", "Abra o caixa para vender.");
    const its = await itensDe(env, loja, b.itens);
    const cli = b.cli ? await D.prepare("SELECT * FROM clientes WHERE id=? AND loja=?").bind(b.cli, loja).first() : null;
    if (b.cli && !cli) pare(404, "cliente", "Cliente não encontrada.");
    const sub = its.reduce((a, i) => a + i.preco_c * i.qtd, 0), desc = cent(b.desc_c);
    if (desc > sub) pare(400, "desc", "O desconto é maior que a venda.");
    const aut = desc ? await AS("desconto", b.aut) : "";
    const tot = sub - desc;
    /* quem leva a venda: o escolhido no caixa, senão o vendedor da cliente, senão quem está no caixa */
    const U = await usuarios(env, loja), vend = b.vend || (cli && cli.vend) || op.id;
    if (!vendOk(U, vend)) pare(400, "vend", "Vendedor inválido.");
    /* pagamentos */
    const pags = (Array.isArray(b.pags) ? b.pags : []).slice(0, 6).map(x => ({ forma: txt(x && x.forma, 12), valor_c: cent(x && x.valor_c), parc: int(x && x.parc, 1, 12), rec_c: cent(x && x.rec_c) }));
    if (!pags.length || pags.some(x => !FORMAS.includes(x.forma) || !cfg.formas[x.forma].on || !x.valor_c)) pare(400, "pag", "Forma de pagamento inválida.");
    pags.forEach(x => { if (x.forma !== "credito") x.parc = 1; if (x.forma !== "dinheiro") x.rec_c = 0; else if (x.rec_c < x.valor_c) x.rec_c = x.valor_c; });
    if (pags.reduce((a, x) => a + x.valor_c, 0) !== tot) pare(400, "pag_total", "Os pagamentos não fecham com o total.");
    const fiado = pags.filter(x => x.forma === "fiado").reduce((a, x) => a + x.valor_c, 0);
    if (fiado) {
      if (!cli) pare(400, "fiado", "Escolha a cliente para vender fiado.");
      if (!cli.lim_c) pare(403, "fiado", "Essa cliente não tem fiado liberado.");
      const saldo = await saldoFiado(env, loja, cli.id);
      if (saldo + fiado > cli.lim_c && !fora) pare(403, "fiado_limite", `Passa do limite do fiado. Disponível: ${((cli.lim_c - saldo) / 100).toFixed(2).replace(".", ",")}.`);
    }
    /* estoque: vende com aviso (a tela confirma e manda forca) */
    const falta = [], pedido = {};
    its.forEach(i => { if (i.estoque !== null) pedido[i.opcao] = (pedido[i.opcao] || 0) + i.qtd; });
    const meu = {}; if (b.pedido) { const px = await D.prepare("SELECT itens FROM pedidos WHERE id=? AND loja=?").bind(txt(b.pedido, 40), loja).first(); J(px && px.itens, []).forEach(i => meu[i.opcao] = (meu[i.opcao] || 0) + i.qtd); }
    its.forEach(i => { const livre = i.estoque === null ? 0 : i.estoque - Math.max(0, i.reservado - (meu[i.opcao] || 0)); if (i.estoque !== null && pedido[i.opcao] > livre && !falta.some(f => f.opcao === i.opcao)) falta.push({ opcao: i.opcao, nome: i.nome, tem: livre, pede: pedido[i.opcao], ...(i.reservado - (meu[i.opcao] || 0) > 0 ? { reservado: i.reservado - (meu[i.opcao] || 0) } : {}) }); });
    if (falta.length && !b.forca && !fora) pare(409, "estoque", "Sem estoque suficiente.", { falta });
    const ped = b.pedido && idOk(b.pedido) ? await D.prepare("SELECT * FROM pedidos WHERE id=? AND loja=? AND st IN ('novo','separando')").bind(b.pedido, loja).first() : null;
    if (b.pedido && !ped) pare(409, "pedido", "Esse pedido já foi fechado.");
    const orc = b.orc && idOk(b.orc) ? await D.prepare("SELECT id FROM orcamentos WHERE id=? AND loja=? AND st='aberto'").bind(b.orc, loja).first() : null;

    const id = fora && idOk(b.novo_id) && b.novo_id.length >= 12 && !(await D.prepare("SELECT 1 FROM vendas WHERE id=?").bind(b.novo_id).first()) ? b.novo_id : rid(12), S = [
      D.prepare("INSERT INTO vendas (id,loja,num,t,cli,vend,op,canal,caixa,sub_c,desc_c,tot_c,aut,orc) SELECT ?,?,COALESCE(MAX(num),0)+1,?,?,?,?,?,?,?,?,?,?,? FROM vendas WHERE loja=?").bind(id, loja, agora, cli ? cli.id : null, vend, op.id, ped ? "catalogo" : "balcao", cx.id, sub, desc, tot, aut || "", orc ? orc.id : null, loja)];
    if (ped) { S.push(...soltaReserva(D, loja, J(ped.itens, []))); S.push(D.prepare("UPDATE pedidos SET st='ok', venda=?, cli=? WHERE id=? AND loja=?").bind(id, cli ? cli.id : null, ped.id, loja)); }
    its.forEach(i => S.push(D.prepare("INSERT INTO venda_itens (venda,loja,opcao,prod,nome,qtd,preco_c,serie) VALUES (?,?,?,?,?,?,?,?)").bind(id, loja, i.opcao, i.prod, i.nome, i.qtd, i.preco_c, i.serie)));
    pags.forEach(x => S.push(D.prepare("INSERT INTO pagamentos (venda,loja,forma,valor_c,parc,rec_c) VALUES (?,?,?,?,?,?)").bind(id, loja, x.forma, x.valor_c, x.parc, x.rec_c)));
    Object.entries(pedido).forEach(([o, q]) => {
      /* nunca fica negativo; se faltou, marca "conferir estoque" */
      S.push(D.prepare("UPDATE opcoes SET conferir=CASE WHEN estoque<? THEN 1 ELSE conferir END, estoque=MAX(estoque-?,0) WHERE id=? AND loja=? AND estoque IS NOT NULL").bind(q, q, o, loja));
      S.push(D.prepare("INSERT INTO est_movs (id,loja,opcao,tipo,qtd,ref,usuario,t) VALUES (?,?,?,'venda',?,?,?,?)").bind(rid(12), loja, o, -q, id, op.id, agora));
    });
    if (fiado) S.push(D.prepare("INSERT INTO fiado_movs (id,loja,cli,tipo,valor_c,venda,venc,usuario,t) VALUES (?,?,?,'compra',?,?,?,?,?)").bind(rid(12), loja, cli.id, fiado, id, agora + cfg.formas.fiado.dias * 864e5, op.id, agora));
    if (cli && !cli.vend) S.push(D.prepare("UPDATE clientes SET vend=? WHERE id=? AND loja=? AND vend IS NULL").bind(vend, cli.id, loja)); /* auto-vínculo */
    if (orc) S.push(D.prepare("UPDATE orcamentos SET st='convertido', venda=? WHERE id=? AND loja=?").bind(id, orc.id, loja));
    await D.batch(S);
    const [v] = await vendasCompletas(env, loja, [await D.prepare("SELECT * FROM vendas WHERE id=?").bind(id).first()]);
    return ok({ venda: v, vinculou: !!(cli && !cli.vend) });
  }
  if (p === "venda/cancelar") { /* gerente, com PIN: devolve o estoque e tira do fiado */
    const por = await G(b.aut);
    const v = idOk(b.id) && await D.prepare("SELECT * FROM vendas WHERE id=? AND loja=?").bind(b.id, loja).first();
    if (!v) pare(404, "venda", "Venda não encontrada.");
    if (v.st !== "ok") pare(409, "ja_cancelada", "Essa venda já foi cancelada.");
    const [vc] = await vendasCompletas(env, loja, [v]), dev = {};
    vc.itens.forEach(i => dev[i.opcao] = (dev[i.opcao] || 0) + i.qtd);
    const S = [D.prepare("UPDATE vendas SET st='cancelada', cancel_t=?, cancel_por=?, cancel_motivo=? WHERE id=? AND loja=? AND st='ok'").bind(agora, por, txt(b.motivo, 120), v.id, loja)];
    Object.entries(dev).forEach(([o, q]) => {
      S.push(D.prepare("UPDATE opcoes SET estoque=estoque+? WHERE id=? AND loja=? AND estoque IS NOT NULL").bind(q, o, loja));
      S.push(D.prepare("INSERT INTO est_movs (id,loja,opcao,tipo,qtd,ref,usuario,t) VALUES (?,?,?,'cancelamento',?,?,?,?)").bind(rid(12), loja, o, q, v.id, por, agora));
    });
    const fi = vc.pags.filter(x => x.forma === "fiado").reduce((a, x) => a + x.valor_c, 0);
    if (fi && v.cli) S.push(D.prepare("INSERT INTO fiado_movs (id,loja,cli,tipo,valor_c,venda,usuario,t) VALUES (?,?,?,'estorno',?,?,?,?)").bind(rid(12), loja, v.cli, fi, v.id, por, agora));
    if (v.orc) S.push(D.prepare("UPDATE orcamentos SET st='aberto', venda=NULL WHERE id=? AND loja=?").bind(v.orc, loja));
    await D.batch(S);
    return ok({ ok: true });
  }
  if (p === "vendas") { /* período (até 62 dias) */
    const ate = int(b.ate || agora, 0, 4e12), de = Math.max(int(b.de, 0, 4e12), ate - 62 * 864e5);
    const V = (await D.prepare("SELECT * FROM vendas WHERE loja=? AND t>=? AND t<=? ORDER BY t DESC LIMIT 3000").bind(loja, de, ate).all()).results;
    return ok({ vendas: await vendasCompletas(env, loja, V) });
  }

  /* ----- relatório de qualquer período (até 1 ano). Dias e horas no horário de Brasília. ----- */
  if (p === "relatorio") {
    const ate = Math.min(int(b.ate || agora, 0, 4e12), agora + 864e5), de = Math.max(int(b.de, 0, 4e12), ate - 367 * 864e5), dur = Math.max(1, ate - de);
    const W = "v.loja=? AND v.st='ok' AND v.t>=? AND v.t<?", P = [loja, de, ate], BR = 3 * 3600e3;
    const q = (sql, ...a) => D.prepare(sql).bind(...a).all().then(r => r.results);
    const [tot, ant, dias, horas, formas, canais, prods, vends, canc, novos] = await Promise.all([
      q(`SELECT COUNT(*) n, COALESCE(SUM(tot_c),0) f, COALESCE(SUM(desc_c),0) d, COUNT(DISTINCT cli) c FROM vendas v WHERE ${W}`, ...P),
      q(`SELECT COUNT(*) n, COALESCE(SUM(tot_c),0) f, COUNT(DISTINCT cli) c FROM vendas v WHERE ${W}`, loja, de - dur, de),
      q(`SELECT CAST((v.t-?)/86400000 AS INT) d, COUNT(*) n, SUM(tot_c) f FROM vendas v WHERE ${W} GROUP BY d ORDER BY d`, BR, ...P),
      q(`SELECT CAST(((v.t-?)%86400000)/3600000 AS INT) h, COUNT(*) n, SUM(tot_c) f FROM vendas v WHERE ${W} GROUP BY h`, BR, ...P),
      q(`SELECT p.forma, SUM(p.valor_c) f, COUNT(*) n FROM pagamentos p JOIN vendas v ON v.id=p.venda WHERE ${W} GROUP BY p.forma`, ...P),
      q(`SELECT canal, COUNT(*) n, SUM(tot_c) f FROM vendas v WHERE ${W} GROUP BY canal`, ...P),
      q(`SELECT i.prod, MAX(i.nome) nome, SUM(i.qtd) q, SUM(i.qtd*i.preco_c) f FROM venda_itens i JOIN vendas v ON v.id=i.venda WHERE ${W} GROUP BY i.prod ORDER BY f DESC LIMIT 20`, ...P),
      q(`SELECT vend, COUNT(*) n, SUM(tot_c) f, SUM(desc_c) d FROM vendas v WHERE ${W} GROUP BY vend`, ...P),
      q(`SELECT COUNT(*) n, COALESCE(SUM(tot_c),0) f FROM vendas v WHERE v.loja=? AND v.st='cancelada' AND v.t>=? AND v.t<?`, ...P),
      q(`SELECT COUNT(*) n FROM clientes WHERE loja=? AND criado>=? AND criado<?`, ...P)]);
    /* valor líquido: o que sobra depois da taxa de cada forma */
    const F = formas.map(x => ({ ...x, liq: Math.round(x.f * (1 - ((cfg.formas[x.forma] || {}).taxa_bp || 0) / 10000)) }));
    return ok({ de, ate, tot: tot[0], ant: ant[0], dias: dias.map(x => ({ ...x, t: x.d * 864e5 + BR })), horas, formas: F, canais, prods, vends, canc: canc[0], clientes_novos: novos[0].n });
  }

  /* ----- caixa ----- */
  if (p === "caixa/atual") { const cx = await caixaAberto(env, loja); return ok(cx ? await resumoCaixa(env, loja, cx) : { caixa: null }); }
  if (p === "caixa/abrir") {
    if (await caixaAberto(env, loja)) pare(409, "ja_aberto", "O caixa já está aberto.");
    const cx = { id: rid(10), loja, aberto_t: agora, op_abre: op.id, inicial_c: cent(b.inicial_c) };
    try { await D.prepare("INSERT INTO caixas (id,loja,aberto_t,op_abre,inicial_c) VALUES (?,?,?,?,?)").bind(cx.id, loja, agora, op.id, cx.inicial_c).run(); }
    catch (e) { pare(409, "ja_aberto", "O caixa já está aberto."); } /* duas telas abrindo juntas */
    return ok({ caixa: { ...cx, fechado_t: null } });
  }
  if (p === "caixa/mov") {
    const cx = await caixaAberto(env, loja);
    if (!cx) pare(409, "caixa_fechado", "O caixa está fechado.");
    const tipo = b.tipo === "reforco" ? "reforco" : "sangria", v = cent(b.valor_c);
    if (!v) pare(400, "valor", "Digite o valor.");
    if (tipo === "sangria") await AS("sangria", b.aut);
    await D.prepare("INSERT INTO caixa_movs (id,loja,caixa,tipo,valor_c,obs,usuario,t) VALUES (?,?,?,?,?,?,?,?)").bind(rid(12), loja, cx.id, tipo, v, txt(b.obs, 120), op.id, agora).run();
    return ok(await resumoCaixa(env, loja, cx));
  }
  if (p === "caixa/fechar") {
    const cx = await caixaAberto(env, loja);
    if (!cx) pare(409, "caixa_fechado", "O caixa já está fechado.");
    const r = await resumoCaixa(env, loja, cx);
    await D.prepare("UPDATE caixas SET fechado_t=?, op_fecha=?, contado_c=? WHERE id=? AND loja=? AND fechado_t IS NULL").bind(agora, op.id, cent(b.contado_c), cx.id, loja).run();
    return ok({ ...r, caixa: { ...cx, fechado_t: agora, op_fecha: op.id, contado_c: cent(b.contado_c) }, diferenca_c: cent(b.contado_c) - r.esperado_dinheiro_c });
  }

  /* ----- fiado ----- */
  if (p === "fiado/receber") {
    const cx = await caixaAberto(env, loja);
    if (!cx) pare(409, "caixa_fechado", "Abra o caixa para receber.");
    const cli = idOk(b.cli) && await D.prepare("SELECT * FROM clientes WHERE id=? AND loja=?").bind(b.cli, loja).first();
    if (!cli) pare(404, "cliente", "Cliente não encontrada.");
    const v = cent(b.valor_c), forma = ["dinheiro", "pix", "debito", "credito"].includes(b.forma) ? b.forma : "dinheiro", saldo = await saldoFiado(env, loja, cli.id);
    if (!v) pare(400, "valor", "Digite o valor.");
    if (v > saldo) pare(400, "valor", "O valor é maior que o que ela deve.");
    await D.batch([
      D.prepare("INSERT INTO fiado_movs (id,loja,cli,tipo,valor_c,usuario,t) VALUES (?,?,?,'pag',?,?,?)").bind(rid(12), loja, cli.id, v, op.id, agora),
      D.prepare("INSERT INTO caixa_movs (id,loja,caixa,tipo,forma,valor_c,obs,usuario,t) VALUES (?,?,?,'receb',?,?,?,?,?)").bind(rid(12), loja, cx.id, forma, v, "Fiado · " + cli.nome, op.id, agora)]);
    return ok({ saldo_c: saldo - v });
  }
  if (p === "fiado/movs") { /* movimentos do último ano, para a tela de Fiado */
    const R = (await D.prepare("SELECT f.*, v.num AS vnum FROM fiado_movs f LEFT JOIN vendas v ON v.id=f.venda WHERE f.loja=? AND f.t>? ORDER BY f.t LIMIT 5000").bind(loja, agora - 400 * 864e5).all()).results;
    return ok({ movs: R.map(({ loja, ...m }) => m) });
  }
  if (p === "fiado/extrato") {
    const R = (await D.prepare("SELECT f.*, v.num AS vnum FROM fiado_movs f LEFT JOIN vendas v ON v.id=f.venda WHERE f.loja=? AND f.cli=? ORDER BY f.t DESC LIMIT 200").bind(loja, txt(b.cli, 40)).all()).results;
    return ok({ movs: R.map(({ loja, ...m }) => m), saldo_c: await saldoFiado(env, loja, txt(b.cli, 40)) });
  }

  /* ----- contas a pagar ----- */
  if (p === "contas") {
    const R = (await D.prepare("SELECT * FROM contas WHERE loja=? AND (pago_t IS NULL OR venc>=?) ORDER BY venc").bind(loja, new Date(agora - 90 * 864e5).toISOString().slice(0, 10)).all()).results;
    return ok({ contas: R.map(({ loja, ...c }) => c) });
  }
  if (p === "conta/salvar") {
    const descr = txt(b.descr, 80), v = cent(b.valor_c), venc = /^\d{4}-\d{2}-\d{2}$/.test(b.venc || "") ? b.venc : "";
    if (descr.length < 2 || !v || !venc) pare(400, "conta", "Preencha descrição, valor e vencimento.");
    if (b.id) {
      const r = await D.prepare("UPDATE contas SET descr=?,fo=?,cat=?,valor_c=?,venc=?,rep=? WHERE id=? AND loja=?").bind(descr, txt(b.fo, 60), txt(b.cat, 30), v, venc, b.rep ? 1 : 0, txt(b.id, 40), loja).run();
      if (!r.meta.changes) pare(404, "conta", "Conta não encontrada.");
      return ok({ id: b.id });
    }
    const id = rid(10);
    await D.prepare("INSERT INTO contas (id,loja,descr,fo,cat,valor_c,venc,rep,criado) VALUES (?,?,?,?,?,?,?,?,?)").bind(id, loja, descr, txt(b.fo, 60), txt(b.cat, 30), v, venc, b.rep ? 1 : 0, agora).run();
    return ok({ id });
  }
  if (p === "conta/pagar") {
    const c = idOk(b.id) && await D.prepare("SELECT * FROM contas WHERE id=? AND loja=?").bind(b.id, loja).first();
    if (!c) pare(404, "conta", "Conta não encontrada.");
    if (c.pago_t) pare(409, "ja_paga", "Essa conta já foi paga.");
    const S = [D.prepare("UPDATE contas SET pago_t=? WHERE id=? AND loja=? AND pago_t IS NULL").bind(agora, c.id, loja)];
    if (c.rep) { /* próxima do mês seguinte (dia 31 vira o último dia do mês) */
      const [y, m, d] = c.venc.split("-").map(Number), ult = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const nv = new Date(Date.UTC(y, m, Math.min(d, ult))).toISOString().slice(0, 10);
      S.push(D.prepare("INSERT INTO contas (id,loja,descr,fo,cat,valor_c,venc,rep,criado) VALUES (?,?,?,?,?,?,?,1,?)").bind(rid(10), loja, c.descr, c.fo, c.cat, c.valor_c, nv, agora));
    }
    await D.batch(S);
    return ok({ ok: true });
  }
  if (p === "conta/excluir") {
    await G(b.aut);
    await D.prepare("DELETE FROM contas WHERE id=? AND loja=?").bind(txt(b.id, 40), loja).run();
    return ok({ ok: true });
  }

  /* ----- orçamentos (não mexem no estoque) ----- */
  if (p === "orcamentos") {
    const R = b.cli
      ? await D.prepare("SELECT * FROM orcamentos WHERE loja=? AND cli=? ORDER BY t DESC LIMIT 50").bind(loja, txt(b.cli, 40)).all()
      : await D.prepare("SELECT * FROM orcamentos WHERE loja=? AND (st='aberto' OR t>?) ORDER BY t DESC LIMIT 300").bind(loja, agora - MES).all();
    return ok({ orcamentos: R.results.map(({ loja, itens, ...o }) => ({ ...o, itens: J(itens, []) })) });
  }
  if (p === "orcamento/salvar") {
    const its = await itensDe(env, loja, b.itens), sub = its.reduce((a, i) => a + i.preco_c * i.qtd, 0), desc = cent(b.desc_c);
    if (desc > sub) pare(400, "desc", "O desconto é maior que o total.");
    if (desc) await AS("desconto", b.aut);
    const cli = b.cli ? await D.prepare("SELECT * FROM clientes WHERE id=? AND loja=?").bind(b.cli, loja).first() : null;
    if (b.cli && !cli) pare(404, "cliente", "Cliente não encontrada.");
    const vend = b.vend || (cli && cli.vend) || op.id;
    if (!vendOk(await usuarios(env, loja), vend)) pare(400, "vend", "Vendedor inválido.");
    const id = rid(10), itens = JSON.stringify(its.map(i => ({ opcao: i.opcao, prod: i.prod, nome: i.nome, qtd: i.qtd, preco_c: i.preco_c })));
    await D.prepare("INSERT INTO orcamentos (id,loja,num,t,cli,vend,por,itens,sub_c,desc_c,tot_c,val_dias) SELECT ?,?,COALESCE(MAX(num),0)+1,?,?,?,?,?,?,?,?,? FROM orcamentos WHERE loja=?").bind(id, loja, agora, cli ? cli.id : null, vend, op.id, itens, sub, desc, sub - desc, int(b.val_dias || 7, 1, 60), loja).run();
    const o = await D.prepare("SELECT * FROM orcamentos WHERE id=?").bind(id).first();
    return ok({ orcamento: { ...o, itens: J(o.itens, []) } });
  }
  if (p === "orcamento/cancelar") {
    const r = await D.prepare("UPDATE orcamentos SET st='cancelado' WHERE id=? AND loja=? AND st='aberto'").bind(txt(b.id, 40), loja).run();
    if (!r.meta.changes) pare(409, "orcamento", "Esse orçamento não está mais em aberto.");
    return ok({ ok: true });
  }

  /* ----- pedidos do catálogo ----- */
  if (p === "pedidos") {
    const R = (await D.prepare("SELECT * FROM pedidos WHERE loja=? AND (st IN ('novo','separando') OR t>?) ORDER BY t DESC LIMIT 300").bind(loja, agora - 2 * 864e5).all()).results;
    return ok({ pedidos: R.map(({ loja, itens, entrega, ...x }) => ({ ...x, itens: J(itens, []), entrega: J(entrega, {}) })) });
  }
  if (p === "pedido/separar" || p === "pedido/recusar") {
    const x = idOk(b.id) && await D.prepare("SELECT * FROM pedidos WHERE id=? AND loja=?").bind(b.id, loja).first();
    if (!x) pare(404, "pedido", "Pedido não encontrado.");
    if (!["novo", "separando"].includes(x.st)) pare(409, "pedido", "Esse pedido já foi fechado.");
    if (p === "pedido/separar") { await D.prepare("UPDATE pedidos SET st='separando' WHERE id=? AND loja=?").bind(x.id, loja).run(); return ok({ ok: true }); }
    await D.batch([D.prepare("UPDATE pedidos SET st='recusado' WHERE id=? AND loja=? AND st IN ('novo','separando')").bind(x.id, loja), ...soltaReserva(D, loja, J(x.itens, []))]);
    return ok({ ok: true });
  }

  return erro(404, "rota", "Rota do PDV inexistente.");
}

async function novoOp(env, loja, uid, nome, pap) {
  const op = rid(32);
  await env.DB.put("pdvop:" + op, JSON.stringify({ loja, uid }), { expirationTtl: OP_TTL });
  return { op, usuario: { id: uid, nome, pap } };
}

/* ===================== ligação com a Minha loja (catálogo online) ===================== */
/* opções do produto do catálogo: tamanhos × cores ("P · Preta"), só tamanhos, só cores, ou nenhuma ('') */
const lista = s => [...new Set(String(s || "").split(",").map(x => x.trim()).filter(Boolean))].slice(0, 30);
export function opcoesCatalogo(p) {
  const T = lista(p.tams), Cr = lista(p.cores);
  if (T.length && Cr.length) return T.flatMap(t => Cr.map(c => t + " · " + c)).slice(0, 80);
  return T.length ? T : Cr.length ? Cr : [""];
}
/* produtos vendáveis do catálogo (pizzaria e adicionais ficam de fora: o PDV é para lojas) */
function produtosCatalogo(dados) {
  const vistos = new Set(), L = [];
  ((dados && dados.categorias) || []).forEach(c => {
    if (c.tipo === "pizza" || c.tipo === "extras") return;
    (c.produtos || []).forEach(p => { if (!p || !p.id || !p.nome || vistos.has(p.id)) return; vistos.add(p.id); L.push({ origem: String(p.id).slice(0, 40), nome: txt(p.nome, 120), cat: txt(c.nome, 40), preco_c: Math.round((+p.preco || 0) * 100), opcoes: opcoesCatalogo(p) }); });
  });
  return L;
}
/* deixa o cadastro do PDV igual ao catálogo. Estoque nunca é mexido aqui:
   opção nova começa "sem controle" até a primeira entrada ou contagem. Só grava o que mudou. */
export async function sincronizaLoja(env, loja, dados) {
  if (!env.PDV) return { mudou: 0 };
  const D = env.PDV, agora = Date.now(), cat = produtosCatalogo(dados);
  const [P, O] = await Promise.all([
    D.prepare("SELECT id,origem,nome,cat,preco_c,ativo FROM produtos WHERE loja=? AND origem IS NOT NULL").bind(loja).all(),
    D.prepare("SELECT o.id,o.prod,o.nome,o.ativo FROM opcoes o JOIN produtos p ON p.id=o.prod AND p.loja=o.loja WHERE o.loja=? AND p.origem IS NOT NULL").bind(loja).all()]);
  const porOrigem = new Map(P.results.map(p => [p.origem, p])), S = [], noCat = new Set();
  for (const c of cat) {
    noCat.add(c.origem);
    let p = porOrigem.get(c.origem);
    if (!p) {
      const id = rid(10); p = { id };
      S.push(D.prepare("INSERT INTO produtos (id,loja,nome,cat,preco_c,origem,atualizado) VALUES (?,?,?,?,?,?,?)").bind(id, loja, c.nome, c.cat, c.preco_c, c.origem, agora));
    } else if (p.nome !== c.nome || p.cat !== c.cat || p.preco_c !== c.preco_c || !p.ativo) {
      S.push(D.prepare("UPDATE produtos SET nome=?,cat=?,preco_c=?,ativo=1,atualizado=? WHERE id=? AND loja=?").bind(c.nome, c.cat, c.preco_c, agora, p.id, loja));
    }
    const atuais = O.results.filter(o => o.prod === p.id), fica = new Set();
    for (const nome of c.opcoes) {
      const a = atuais.find(o => o.nome.toLowerCase() === nome.toLowerCase());
      if (a) { fica.add(a.id); if (!a.ativo || a.nome !== nome) S.push(D.prepare("UPDATE opcoes SET nome=?,ativo=1 WHERE id=? AND loja=?").bind(nome, a.id, loja)); }
      else S.push(D.prepare("INSERT INTO opcoes (id,loja,prod,nome,estoque) VALUES (?,?,?,?,NULL)").bind(rid(10), loja, p.id, nome));
    }
    atuais.filter(o => o.ativo && !fica.has(o.id)).forEach(o => S.push(D.prepare("UPDATE opcoes SET ativo=0 WHERE id=? AND loja=?").bind(o.id, loja)));
  }
  /* saiu do catálogo: sai do PDV, mas fica no histórico das vendas */
  P.results.filter(p => p.ativo && !noCat.has(p.origem)).forEach(p => S.push(D.prepare("UPDATE produtos SET ativo=0,atualizado=? WHERE id=? AND loja=?").bind(agora, p.id, loja)));
  for (let i = 0; i < S.length; i += 400) await D.batch(S.slice(i, i + 400));
  return { mudou: S.length };
}

/* estoque ao vivo na loja pública: esgota o produto e tira tamanho/cor sem estoque.
   "disp" leva as combinações que têm estoque, para os temas que quiserem ser exatos. Guarda 15 s em cache. */
export async function estoquePublico(env, loja) {
  if (!env.PDV || !loja) return null;
  const chave = "https://pdv-estoque.local/" + encodeURIComponent(loja), cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) { const r = await cache.match(chave); if (r) return r.json(); }
  const R = (await env.PDV.prepare("SELECT p.origem, o.nome, o.estoque, o.reservado FROM opcoes o JOIN produtos p ON p.id=o.prod AND p.loja=o.loja WHERE o.loja=? AND p.origem IS NOT NULL AND p.ativo=1 AND o.ativo=1").bind(loja).all()).results;
  const m = {};
  R.forEach(r => { (m[r.origem] = m[r.origem] || []).push([r.nome, r.estoque === null ? 1 : r.estoque - r.reservado > 0 ? 1 : 0]); });
  if (cache) await cache.put(chave, new Response(JSON.stringify(m), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=15" } }));
  return m;
}
export function aplicaEstoque(dados, m) {
  if (!m || !Object.keys(m).length || !dados || !dados.categorias) return dados;
  const prod = p => {
    const L = m[p.id]; if (!L) return p;
    const tem = L.filter(x => x[1]).map(x => x[0]), q = { ...p };
    if (!tem.length) { q.esg = true; return q; }
    if (tem.length === L.length) return q;
    const T = lista(p.tams), Cr = lista(p.cores);
    if (T.length) q.tams = T.filter(t => tem.some(n => n === t || n.startsWith(t + " · "))).join(", ");
    if (Cr.length) q.cores = Cr.filter(c => tem.some(n => n === c || n.endsWith(" · " + c))).join(", ");
    q.disp = tem;
    return q;
  };
  return { ...dados, categorias: dados.categorias.map(c => ({ ...c, produtos: (c.produtos || []).map(prod) })) };
}

/* ===================== pedidos do catálogo ===================== */
/* nome da opção como o PDV guarda: "P · Preta", "P", "Preta" ou '' */
const nomeOpcao = (tam, cor) => [txt(tam, 30), txt(cor, 30)].filter(Boolean).join(" · ");
/* pedido feito na loja online: fica salvo e reserva o estoque (o WhatsApp abre do mesmo jeito) */
/* CPF (11) ou CNPJ (14) com dígitos verificadores; devolve só os números ou "" */
export function docOk(v) {
  const d = String(v || "").replace(/\D/g, "");
  if (!/^(\d{11}|\d{14})$/.test(d) || /^(\d)\1+$/.test(d)) return "";
  if (d.length === 11) {
    const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === +d[9] && dv(10) === +d[10] ? d : "";
  }
  const dv = n => { const P = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < n; i++) s += +d[i] * P[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +d[12] && dv(13) === +d[13] ? d : "";
}
const nascOk = v => { const s = txt(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ""; const t = Date.parse(s + "T12:00:00Z"), a = +s.slice(0, 4); return t && a >= 1900 && t < Date.now() ? s : ""; };
const emailOk = v => { const s = txt(v, 120).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : ""; };
/* cadastro feito pela cliente na loja online: o CPF/CNPJ não se repete; se já existe, não muda nada (ninguém troca dados de outra pessoa) */
export async function cadastroSite(env, loja, b) {
  const D = env.PDV, doc = docOk(b.doc), nome = txt(b.nome, 60), tel = txt(b.tel, 20).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (nome.length < 2) return { erro: "Digite seu nome." };
  if (!doc) return { erro: "CPF ou CNPJ inválido." };
  if (tel.length < 10 || tel.length > 11) return { erro: "Digite o WhatsApp com DDD." };
  const ja = await D.prepare("SELECT id FROM clientes WHERE loja=? AND doc=?").bind(loja, doc).first();
  if (ja) return { ok: true, existia: true };
  const nasc = nascOk(b.nasc), email = emailOk(b.email), ender = txt(b.ender, 200);
  /* já comprava no balcão com esse WhatsApp e sem CPF: completa o cadastro dela */
  const mt = await D.prepare("SELECT id FROM clientes WHERE loja=? AND substr(tel,-8)=? AND doc IS NULL").bind(loja, tel.slice(-8)).first();
  if (mt) { await D.prepare("UPDATE clientes SET doc=?, nasc=CASE WHEN nasc='' THEN ? ELSE nasc END, email=CASE WHEN email='' THEN ? ELSE email END, ender=CASE WHEN ender='' THEN ? ELSE ender END, site=1 WHERE id=? AND loja=? AND doc IS NULL").bind(doc, nasc, email, ender, mt.id, loja).run(); return { ok: true }; }
  const cnt = await D.prepare("SELECT COUNT(*) AS n FROM clientes WHERE loja=? AND site=1 AND criado>?").bind(loja, Date.now() - 864e5).first();
  if (cnt && cnt.n >= 300) return { erro: "Tente de novo mais tarde." };
  try { await D.prepare("INSERT INTO clientes (id,loja,nome,tel,vend,lim_c,obs,criado,doc,nasc,email,ender,site) VALUES (?,?,?,?,NULL,0,'',?,?,?,?,?,1)").bind(rid(10), loja, nome, tel, Date.now(), doc, nasc, email, ender).run(); }
  catch (e) { return { ok: true, existia: true }; }
  return { ok: true };
}
export async function novoPedido(env, loja, b) {
  const D = env.PDV, agora = Date.now();
  const L = (Array.isArray(b.itens) ? b.itens : []).slice(0, 50).map(x => ({ id: txt(x && x.id, 40), op: nomeOpcao(x && x.tam, x && x.cor).toLowerCase(), qtd: int(x && x.n, 0, 99) })).filter(x => x.id && x.qtd > 0);
  if (!L.length) return erro(400, "vazio", "Pedido vazio.");
  const abertos = await D.prepare("SELECT COUNT(*) AS n FROM pedidos WHERE loja=? AND st IN ('novo','separando')").bind(loja).first();
  if (abertos && abertos.n >= 300) return erro(429, "muitos", "A loja tem pedidos demais em aberto.");
  const ids = [...new Set(L.map(x => x.id))];
  const R = await emLotes(ids, async Q => (await D.prepare(`SELECT p.origem, p.id AS prod, p.nome AS pnome, p.preco_c, o.id, o.nome, o.estoque, o.reservado FROM opcoes o JOIN produtos p ON p.id=o.prod AND p.loja=o.loja WHERE o.loja=? AND p.ativo=1 AND o.ativo=1 AND p.origem IN (${marcas(Q)})`).bind(loja, ...Q).all()).results);
  const itens = [], S = [], pede = {};
  for (const x of L) {
    const o = R.find(r => r.origem === x.id && r.nome.toLowerCase() === x.op) || R.find(r => r.origem === x.id && R.filter(z => z.origem === x.id).length === 1);
    if (!o) continue; /* produto que não está no PDV (ex.: oferta solta): fica só na mensagem do WhatsApp */
    pede[o.id] = (pede[o.id] || 0) + x.qtd;
    const livre = o.estoque === null ? Infinity : o.estoque - o.reservado - (pede[o.id] - x.qtd);
    itens.push({ opcao: o.id, prod: o.prod, orig: String(x.id).slice(0, 40), nome: o.pnome, v: o.nome, qtd: x.qtd, preco_c: o.preco_c, ...(livre < x.qtd ? { falta: 1 } : {}) });
  }
  if (!itens.length) return erro(400, "vazio", "Nenhum produto do pedido está no PDV.");
  Object.entries(pede).forEach(([o, q]) => S.push(D.prepare("UPDATE opcoes SET reservado=reservado+? WHERE id=? AND loja=? AND estoque IS NOT NULL").bind(q, o, loja)));
  const id = rid(12), tot = itens.reduce((a, i) => a + i.preco_c * i.qtd, 0);
  const vt = fim8(b.vtel), vend = vt.length === 8 ? await D.prepare("SELECT id FROM usuarios WHERE loja=? AND ativo=1 AND substr(tel,-8)=?").bind(loja, vt).first() : null;
  const dc = docOk(b.doc), cl = dc ? await D.prepare("SELECT id, nome, tel FROM clientes WHERE loja=? AND doc=?").bind(loja, dc).first() : null;
  S.unshift(D.prepare("INSERT INTO pedidos (id,loja,num,t,nome,tel,cli,itens,tot_c,entrega,vend,vtel) SELECT ?,?,COALESCE(MAX(num),0)+1,?,?,?,?,?,?,?,?,? FROM pedidos WHERE loja=?")
    .bind(id, loja, agora, txt(b.nome, 60) || (cl ? cl.nome : ""), txt(b.tel, 20).replace(/\D/g, "") || (cl ? cl.tel : ""), cl ? cl.id : null, JSON.stringify(itens), tot, JSON.stringify({ end: txt(b.end, 160) }), vend ? vend.id : null, vt, loja));
  await D.batch(S);
  const p = await D.prepare("SELECT num FROM pedidos WHERE id=?").bind(id).first();
  return ok({ ok: true, num: p.num });
}
/* devolve a reserva dos itens do pedido */
const soltaReserva = (D, loja, itens) => itens.filter(i => i.opcao).map(i => D.prepare("UPDATE opcoes SET reservado=MAX(reservado-?,0) WHERE id=? AND loja=?").bind(i.qtd, i.opcao, loja));

/* ===================== pedidos do catálogo na área do cliente (lojas com ou sem PDV) ===================== */
const mapaProds = dados => { const M = new Map(), N = new Map(); ((dados && dados.categorias) || []).forEach(c => (c.produtos || []).forEach(p => { if (!p) return; M.set(String(p.id), p); if (p.nome) N.set(String(p.nome).toLowerCase(), p); })); return { M, N }; };
/* loja sem PDV: guarda o que veio do catálogo, com o preço do catálogo */
export async function pedidoCatalogo(env, loja, b, dados) {
  const D = env.PDV, { M } = mapaProds(dados);
  const itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, 50).map(x => {
    const p = x && M.get(String(x.id)); if (!p) return null;
    const qtd = int(x.n, 1, 99), preco_c = +x.v > 0 ? int(x.v, 0, 1e7) : Math.round((+p.preco || 0) * 100);
    const d = txt(x.d, 200);
    return { orig: String(p.id).slice(0, 40), nome: txt(p.nome, 120), v: nomeOpcao(x.tam, x.cor), ...(d && d !== txt(p.nome, 120) ? { d } : {}), qtd, preco_c };
  }).filter(Boolean);
  if (!itens.length) return null;
  const ab = await D.prepare("SELECT COUNT(*) AS n FROM pedidos WHERE loja=? AND st IN ('novo','separando') AND etp<3").bind(loja).first();
  if (ab && ab.n >= 300) return null;
  const id = rid(12), tot = itens.reduce((a, i) => a + i.preco_c * i.qtd, 0);
  const vt = fim8(b.vtel);
  await D.prepare("INSERT INTO pedidos (id,loja,num,t,nome,tel,cli,itens,tot_c,entrega,vend,vtel) SELECT ?,?,COALESCE(MAX(num),0)+1,?,?,'',NULL,?,?,?,NULL,? FROM pedidos WHERE loja=?")
    .bind(id, loja, Date.now(), txt(b.nome, 60), JSON.stringify(itens), tot, JSON.stringify({ end: txt(b.end, 160) }), vt.length === 8 ? vt : "", loja).run();
  return { id };
}
/* etapa vista pelo cliente: o PDV também move o pedido (separando / vendido) */
const etapaDe = x => x.st === "recusado" ? -1 : Math.max(x.etp || 0, x.st === "separando" ? 2 : 0, x.st === "ok" ? 3 : 0);
/* lista: últimos 60 dias; op.pagos: todos os pagos (de qualquer data); op.q: busca pelo nome da cliente em todo o histórico */
export async function pedidosCliente(env, loja, dados, op = {}) {
  const { M, N } = mapaProds(dados), VN = new Map((((dados && dados.loja && dados.loja.vend) || [])).map(v => [fim8(v.tel), v.nome || ""]));
  const q = txt(op.q, 60).replace(/[%_]/g, "");
  const [onde, args, lim] = q.length >= 2 ? [" AND p.nome LIKE ?", ["%" + q + "%"], 100] : op.pagos ? [" AND p.pago>0", [], 500] : [" AND p.t>?", [Date.now() - 60 * 864e5], 300];
  const R = (await env.PDV.prepare("SELECT p.id,p.num,p.t,p.nome,p.itens,p.tot_c,p.entrega,p.st,p.etp,p.vtel,p.pago,u.nome AS vnome FROM pedidos p LEFT JOIN usuarios u ON u.id=p.vend AND u.loja=p.loja WHERE p.loja=?" + onde + " ORDER BY " + (op.pagos && !q ? "p.pago" : "p.t") + " DESC LIMIT " + lim).bind(loja, ...args).all()).results;
  return R.map(x => ({
    id: x.id, num: x.num, t: x.t, nome: x.nome || "", tot_c: x.tot_c, end: (J(x.entrega, {}) || {}).end || "", vend: x.vnome || VN.get(x.vtel) || "", etp: etapaDe(x), pago: x.pago || 0, pdv: x.st === "ok",
    itens: J(x.itens, []).map(i => { const p = (i.orig && M.get(String(i.orig))) || N.get(String(i.nome || "").toLowerCase()) || {}; return { nome: i.nome || p.nome || "Produto", v: i.v || "", d: i.d || "", qtd: i.qtd || 1, preco_c: i.preco_c || 0, img: p.img || "", ...(i.falta ? { falta: 1 } : {}) }; }),
  }));
}
export async function etapaPedido(env, loja, b, t8) {
  if (b && "pago" in b) return pagoPedido(env, loja, b);
  const D = env.PDV;
  const x = idOk(b.id) && await D.prepare("SELECT p.*, u.tel AS utel FROM pedidos p LEFT JOIN usuarios u ON u.id=p.vend AND u.loja=p.loja WHERE p.id=? AND p.loja=?").bind(b.id, loja).first();
  if (!x || (t8 && x.vtel !== t8 && fim8(x.utel) !== t8)) return erro(404, "pedido", "Pedido não encontrado.");
  if (b.cancelar) {
    if (x.pago) return erro(400, "pedido", "Esse pedido está marcado como pago. Desmarque antes de cancelar.");
    if (x.st === "ok") return erro(400, "pedido", "Esse pedido já foi vendido no PDV.");
    if (x.st !== "recusado") await D.batch([D.prepare("UPDATE pedidos SET st='recusado' WHERE id=? AND loja=? AND st IN ('novo','separando')").bind(x.id, loja), ...soltaReserva(D, loja, J(x.itens, []))]);
    return ok({ ok: true, etp: -1 });
  }
  if (x.st === "recusado") return erro(400, "pedido", "Esse pedido foi cancelado.");
  const e = int(b.etp, 0, 3);
  await D.prepare("UPDATE pedidos SET etp=?, st=CASE WHEN st='novo' AND ?>=2 THEN 'separando' ELSE st END WHERE id=? AND loja=?").bind(e, e, x.id, loja).run();
  return ok({ ok: true, etp: etapaDe({ ...x, etp: e, st: x.st === "novo" && e >= 2 ? "separando" : x.st }) });
}

/* marcar ou desmarcar como pago (não mexe na etapa) */
async function pagoPedido(env, loja, b) {
  const D = env.PDV, x = idOk(b.id) && await D.prepare("SELECT id,st FROM pedidos WHERE id=? AND loja=?").bind(b.id, loja).first();
  if (!x) return erro(404, "pedido", "Pedido não encontrado.");
  if (b.pago && x.st === "recusado") return erro(400, "pedido", "Esse pedido foi cancelado.");
  const v = b.pago ? Date.now() : 0;
  await D.prepare("UPDATE pedidos SET pago=? WHERE id=? AND loja=?").bind(v, x.id, loja).run();
  return ok({ ok: true, pago: v });
}
