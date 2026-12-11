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
  const c = { ...atual };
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
const usuarioPub = u => ({ id: u.id, nome: u.nome, pap: u.pap, com_bp: u.com_bp, meta_c: u.meta_c, ativo: !!u.ativo });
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
    return { ...i, prod: o.prod, nome: o.pnome + (o.nome ? " · " + o.nome : ""), preco_c: o.preco_c, estoque: o.estoque };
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
export async function pdvRota(p, b, loja, lib, env) {
  try { return await rota(p, b || {}, loja, lib, env); }
  catch (e) { if (e instanceof Pare) return e.r; throw e; }
}

async function rota(p, b, loja, lib, env) {
  if (!env.PDV) return erro(503, "sem_pdv", "PDV ainda não está disponível.");
  if (!lib) return erro(403, "nao_liberado", "O PDV não está liberado para a sua loja. Fale com a Cinevegas.");
  const D = env.PDV, agora = Date.now();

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
  const op = os && os.loja === loja ? await D.prepare("SELECT * FROM usuarios WHERE id=? AND loja=?").bind(os.uid, loja).first() : null;
  if (!op || !op.ativo) return erro(401, "sem_operador", "Entre com o seu PIN.");
  if (p === "sair") { await env.DB.delete("pdvop:" + b.op); return ok({ ok: true }); }
  const cfg = await cfgDe(env, loja);
  const ehGer = () => { if (op.pap !== "gerente") pare(403, "so_gerente", "Só um gerente pode fazer isso."); };

  /* tudo que a tela precisa para abrir */
  if (p === "dados") {
    const [U, P, O, C, F, cx] = await Promise.all([
      usuarios(env, loja),
      D.prepare("SELECT id,nome,cat,preco_c,ncm,extra,ativo FROM produtos WHERE loja=? AND ativo=1 ORDER BY nome").bind(loja).all(),
      D.prepare("SELECT id,prod,nome,cod,estoque,reservado,conferir FROM opcoes WHERE loja=? AND ativo=1").bind(loja).all(),
      D.prepare("SELECT c.*, (SELECT MAX(t) FROM vendas v WHERE v.loja=c.loja AND v.cli=c.id AND v.st='ok') AS ult FROM clientes c WHERE c.loja=? ORDER BY nome").bind(loja).all(),
      D.prepare("SELECT cli, SUM(CASE WHEN tipo='compra' THEN valor_c ELSE -valor_c END) AS s FROM fiado_movs WHERE loja=? GROUP BY cli").bind(loja).all(),
      caixaAberto(env, loja)]);
    const fi = Object.fromEntries(F.results.map(r => [r.cli, r.s]));
    return ok({
      eu: usuarioPub(op), cfg, usuarios: U.map(usuarioPub),
      produtos: P.results.map(x => ({ ...x, extra: J(x.extra, {}), opcoes: O.results.filter(o => o.prod === x.id).map(({ prod, ...o }) => o) })),
      clientes: C.results.map(({ loja, ...c }) => ({ ...c, fiado_c: fi[c.id] || 0 })), caixa: cx
    });
  }

  /* ----- usuários (só gerente cria e edita, com PIN) ----- */
  if (p === "usuario/salvar") {
    const por = await gerente(env, loja, b.aut);
    const nome = txt(b.nome, 40), pap = b.pap === "gerente" ? "gerente" : "vendedor", com = int(b.com_bp, 0, 5000), meta = cent(b.meta_c), ativo = b.ativo === false ? 0 : 1;
    if (nome.length < 2) pare(400, "nome", "Digite o nome.");
    const U = await usuarios(env, loja), u = b.id ? U.find(x => x.id === b.id) : null;
    if (b.id && !u) pare(404, "usuario", "Usuário não encontrado.");
    if (!u && !pinOk(b.pin)) pare(400, "pin", "O PIN precisa ter 4 números.");
    if (b.pin && !pinOk(b.pin)) pare(400, "pin", "O PIN precisa ter 4 números.");
    if (b.pin && await pinEmUso(env, loja, b.pin, u && u.id)) pare(409, "pin_repetido", "Esse PIN já é de outra pessoa.");
    if (u && u.pap === "gerente" && (pap !== "gerente" || !ativo) && !U.some(x => x.id !== u.id && x.ativo && x.pap === "gerente")) pare(409, "ultimo_gerente", "A loja precisa de pelo menos um gerente ativo.");
    if (!u && U.length >= 50) pare(409, "limite", "Limite de 50 usuários.");
    const id = u ? u.id : rid(10), sal = b.pin ? rid(16) : u.pin_sal, hash = b.pin ? await pinHash(sal, b.pin) : u.pin_hash;
    if (u) await D.prepare("UPDATE usuarios SET nome=?,pap=?,pin_sal=?,pin_hash=?,com_bp=?,meta_c=?,ativo=?,erros=0,bloq_ate=0 WHERE id=? AND loja=?").bind(nome, pap, sal, hash, com, meta, ativo, id, loja).run();
    else await D.prepare("INSERT INTO usuarios (id,loja,nome,pap,pin_sal,pin_hash,com_bp,meta_c,ativo,criado) VALUES (?,?,?,?,?,?,?,?,1,?)").bind(id, loja, nome, pap, sal, hash, com, meta, agora).run();
    return ok({ usuario: usuarioPub({ id, nome, pap, com_bp: com, meta_c: meta, ativo }), por });
  }

  /* ----- configuração (gerente) ----- */
  if (p === "config/salvar") { /* dados da loja e notinha: gerente · formas: gerente · regras do PIN: gerente com PIN */
    ehGer(); const x = b.cfg || {};
    if (x.perm) await gerente(env, loja, b.aut);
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
    const existe = b.id ? await D.prepare("SELECT id FROM produtos WHERE id=? AND loja=?").bind(pid, loja).first() : null;
    if (b.id && !existe) pare(404, "produto", "Produto não encontrado.");
    if (cods.length > 80) pare(400, "cod", "Códigos demais num produto.");
    if (cods.length) {
      const R = (await D.prepare(`SELECT o.cod, p.nome FROM opcoes o JOIN produtos p ON p.id=o.prod WHERE o.loja=? AND o.ativo=1 AND o.prod<>? AND o.cod IN (${marcas(cods)})`).bind(loja, pid, ...cods).all()).results;
      if (R.length) pare(409, "cod", `O código ${R[0].cod} já é de ${R[0].nome}.`);
    }
    const atuais = existe ? (await D.prepare("SELECT * FROM opcoes WHERE loja=? AND prod=?").bind(loja, pid).all()).results : [];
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
    await D.prepare("UPDATE produtos SET ativo=0, atualizado=? WHERE id=? AND loja=?").bind(agora, b.id, loja).run();
    return ok({ ok: true });
  }

  /* ----- estoque ----- */
  if (p === "estoque/mov") {
    const o = idOk(b.opcao) && await D.prepare("SELECT * FROM opcoes WHERE id=? AND loja=? AND ativo=1").bind(b.opcao, loja).first();
    if (!o) pare(404, "opcao", "Produto não encontrado.");
    const tipo = b.tipo === "correcao" ? "correcao" : "entrada", qtd = int(b.qtd, 0, 1e6);
    const por = tipo === "correcao" ? await autSe(env, loja, cfg, "estoque", b.aut) : ""; /* entrada é livre; correção segue a regra "Corrigir estoque" */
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
    if (tel && await D.prepare("SELECT 1 FROM clientes WHERE loja=? AND tel=? AND id<>?").bind(loja, tel, (c && c.id) || "").first()) pare(409, "tel", "Já existe cliente com esse telefone.");
    let vend = b.vend === undefined ? (c ? c.vend : null) : (b.vend || null), lim = b.lim_c === undefined ? (c ? c.lim_c : 0) : cent(b.lim_c);
    if (vend && !(await usuarios(env, loja)).some(u => u.id === vend && u.ativo)) pare(400, "vend", "Vendedor inválido.");
    if (c && c.vend && vend !== c.vend) await autSe(env, loja, cfg, "vend", b.aut);
    if (lim !== (c ? c.lim_c : 0)) await autSe(env, loja, cfg, "fiado", b.aut);
    const id = c ? c.id : rid(10);
    if (c) await D.prepare("UPDATE clientes SET nome=?,tel=?,vend=?,lim_c=?,obs=? WHERE id=? AND loja=?").bind(nome, tel, vend, lim, txt(b.obs, 300), id, loja).run();
    else await D.prepare("INSERT INTO clientes (id,loja,nome,tel,vend,lim_c,obs,criado) VALUES (?,?,?,?,?,?,?,?)").bind(id, loja, nome, tel, vend, lim, txt(b.obs, 300), agora).run();
    return ok({ cliente: { id, nome, tel, vend, lim_c: lim } });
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
    const aut = desc ? await autSe(env, loja, cfg, "desconto", b.aut) : "";
    const tot = sub - desc;
    /* quem leva a venda: o escolhido no caixa, senão o vendedor da cliente, senão quem está no caixa */
    const U = await usuarios(env, loja), vend = b.vend || (cli && cli.vend) || op.id;
    if (!U.some(u => u.id === vend && u.ativo)) pare(400, "vend", "Vendedor inválido.");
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
      if (saldo + fiado > cli.lim_c) pare(403, "fiado_limite", `Passa do limite do fiado. Disponível: ${((cli.lim_c - saldo) / 100).toFixed(2).replace(".", ",")}.`);
    }
    /* estoque: vende com aviso (a tela confirma e manda forca) */
    const falta = [], pedido = {};
    its.forEach(i => { if (i.estoque !== null) pedido[i.opcao] = (pedido[i.opcao] || 0) + i.qtd; });
    its.forEach(i => { if (i.estoque !== null && pedido[i.opcao] > i.estoque && !falta.some(f => f.opcao === i.opcao)) falta.push({ opcao: i.opcao, nome: i.nome, tem: i.estoque, pede: pedido[i.opcao] }); });
    if (falta.length && !b.forca) pare(409, "estoque", "Sem estoque suficiente.", { falta });
    const orc = b.orc && idOk(b.orc) ? await D.prepare("SELECT id FROM orcamentos WHERE id=? AND loja=? AND st='aberto'").bind(b.orc, loja).first() : null;

    const id = rid(12), S = [
      D.prepare("INSERT INTO vendas (id,loja,num,t,cli,vend,op,canal,caixa,sub_c,desc_c,tot_c,aut,orc) SELECT ?,?,COALESCE(MAX(num),0)+1,?,?,?,?,'balcao',?,?,?,?,?,? FROM vendas WHERE loja=?").bind(id, loja, agora, cli ? cli.id : null, vend, op.id, cx.id, sub, desc, tot, aut || "", orc ? orc.id : null, loja)];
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
    const por = await gerente(env, loja, b.aut);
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
    if (tipo === "sangria") await autSe(env, loja, cfg, "sangria", b.aut);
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
    await gerente(env, loja, b.aut);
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
    if (desc) await autSe(env, loja, cfg, "desconto", b.aut);
    const cli = b.cli ? await D.prepare("SELECT * FROM clientes WHERE id=? AND loja=?").bind(b.cli, loja).first() : null;
    if (b.cli && !cli) pare(404, "cliente", "Cliente não encontrada.");
    const vend = b.vend || (cli && cli.vend) || op.id;
    if (!(await usuarios(env, loja)).some(u => u.id === vend && u.ativo)) pare(400, "vend", "Vendedor inválido.");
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

  return erro(404, "rota", "Rota do PDV inexistente.");
}

async function novoOp(env, loja, uid, nome, pap) {
  const op = rid(32);
  await env.DB.put("pdvop:" + op, JSON.stringify({ loja, uid }), { expirationTtl: OP_TTL });
  return { op, usuario: { id: uid, nome, pap } };
}
