// Servidor do BOM FÁCIL (Cloudflare Worker), sem IA.
// Guarda clientes, pedidos de alteração, arquivos e mensalidades no KV (binding DB).
// O painel do administrador (index.html) e a área do cliente (cliente.html) no GitHub Pages usam esta API.

const MAX_BODY = 21 * 1024 * 1024; // ~15 MB de arquivo em base64
const MAX_FILE = 15 * 1024 * 1024;
const DAY = 864e5;
const SESSION_TTL = 30 * 24 * 3600;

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
const planoDe = (c, cfg) => (c.plano && (cfg.planos || []).find(x => x.id === c.plano)) || null;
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
const PL0 = () => [
  { id: "essencial", nome: "Essencial", para: "Mercadinhos e lojas pequenas", preco: 49, cred: 60, mem: 2 },
  { id: "pro", nome: "Pro", para: "Mercados e lojas de eletrônicos", preco: 99, cred: 200, mem: 5, dest: true },
  { id: "atacado", nome: "Atacado", para: "Distribuidoras e atacadistas", preco: 199, cred: 600, mem: 10 },
  { id: "rede", nome: "Rede", para: "Redes e grandes distribuidoras", preco: 349, cred: 1500, mem: 20 },
];
const DB0 = () => ({ clientes: [], pedidos: [], config: { pix: { tipo: "cpf", chave: "", nome: "", cidade: "" }, diasBloqueio: 15, planos: PL0(), perfis: {} } });
async function getDB(env) {
  const d = await env.DB.get("db", "json");
  if (!d) return DB0();
  const config = { ...DB0().config, ...(d.config || {}) };
  if (!Array.isArray(config.planos)) config.planos = PL0();
  if (!config.perfis) config.perfis = {};
  return { ...DB0(), ...d, config };
}
const putDB = (env, db) => env.DB.put("db", JSON.stringify(db));
const pub = c => { const { senhaHash, ...r } = c; return r; };

async function session(env, req) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get("Authorization") || "");
  return m ? await env.DB.get("sess:" + m[1], "json") : null;
}
function b64ToBytes(b64) {
  const bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
const cleanFiles = a => (Array.isArray(a) ? a : []).slice(0, 30)
  .map(f => ({ id: str(f && f.id, 40), nome: str(f && f.nome, 160), tipo: str(f && f.tipo, 100), tam: +(f && f.tam) || 0 }))
  .filter(f => /^[a-z0-9]{6,40}$/.test(f.id));

/* ---------- rotas ---------- */
export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    const url = new URL(req.url), p = url.pathname;

    try {
      if (req.method === "GET" && p === "/") return json({ ok: true }, 200, h);

      // arquivos por id aleatório
      if (req.method === "GET" && p.startsWith("/f/")) {
        const id = p.slice(3);
        if (!/^[a-z0-9]{6,40}$/.test(id)) return fail("not_found", "Arquivo não encontrado", 404, h);
        const { value, metadata } = await env.DB.getWithMetadata("file:" + id, "arrayBuffer");
        if (!value) return fail("not_found", "Arquivo não encontrado", 404, h);
        const nome = (metadata && metadata.n) || "arquivo";
        const disp = url.searchParams.has("dl") ? "attachment" : "inline";
        return new Response(value, { headers: { ...h, "Content-Type": (metadata && metadata.t) || "application/octet-stream", "Content-Disposition": `${disp}; filename*=UTF-8''${encodeURIComponent(nome)}`, "Cache-Control": "public, max-age=31536000, immutable" } });
      }

      if (req.method !== "POST") return fail("not_found", "Rota inexistente", 404, h);
      if ((+req.headers.get("Content-Length") || 0) > MAX_BODY) return fail("too_large", "Arquivo grande demais (máx. 15 MB)", 413, h);
      let body = {};
      try { body = await req.json(); } catch { return fail("bad_request", "Dados inválidos", 400, h); }

      /* login */
      if (p === "/login") {
        const u = str(body.usuario, 60).toLowerCase(), s = String(body.senha || "");
        if (!u || !s) return fail("bad_login", "Informe usuário e senha", 400, h);
        let sess = null;
        const ah = await sha("bf-admin|" + u + "|" + s);
        if (ADMINS[ah]) sess = { r: "adm", id: u, nome: ADMINS[ah] };
        else {
          const db = await getDB(env), c = db.clientes.find(x => x.usuario === u);
          if (c && c.senhaHash && c.senhaHash === await sha("bf-cli|" + c.id + "|" + s)) sess = { r: "cli", id: c.id, nome: c.nome };
        }
        if (!sess) { await new Promise(r => setTimeout(r, 700)); return fail("bad_login", "Usuário ou senha incorretos", 401, h); }
        const token = rid(32);
        await env.DB.put("sess:" + token, JSON.stringify(sess), { expirationTtl: SESSION_TTL });
        return json({ token, role: sess.r, nome: sess.nome }, 200, h);
      }

      const sess = await session(env, req);
      if (!sess) return fail("no_session", "Faça login novamente", 401, h);

      if (p === "/logout") {
        const t = (req.headers.get("Authorization") || "").split(" ")[1];
        if (t) await env.DB.delete("sess:" + t);
        return json({ ok: true }, 200, h);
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

      /* ===== área do cliente ===== */
      if (p.startsWith("/cliente/")) {
        if (sess.r !== "cli") return fail("forbidden", "Acesso negado", 403, h);
        const db = await getDB(env), c = db.clientes.find(x => x.id === sess.id);
        if (!c) return fail("no_session", "Cliente não encontrado", 401, h);

        if (p === "/cliente/me") {
          return json({
            cliente: { id: c.id, nome: c.nome, valor: valorDe(c, db.config), plano: (planoDe(c, db.config) || {}).nome || "", dia: c.dia, banner: c.banner || "", encartes: c.encartes || [], pagamentos: c.pagamentos || {} },
            sit: situacao(c, db.config),
            pedidos: db.pedidos.filter(x => x.clienteId === c.id).slice(0, 50),
            pix: db.config.pix,
          }, 200, h);
        }
        if (p === "/cliente/pedido") {
          if (situacao(c, db.config).bloqueado) return fail("bloqueado", "Envio bloqueado por mensalidade em atraso. Pague para liberar.", 403, h);
          const arquivos = cleanFiles(body.arquivos), obs = str(body.obs, 3000);
          if (!arquivos.length && !obs) return fail("bad_request", "Anexe a planilha ou escreva uma observação", 400, h);
          const e = (c.encartes || []).find(x => x.id === body.encarteId);
          const ped = { id: rid(8), clienteId: c.id, clienteNome: c.nome, encarteId: e ? e.id : "", encarteNome: e ? e.nome : "Todos os encartes", obs, arquivos, status: "novo", criado: Date.now() };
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
        return fail("not_found", "Rota inexistente", 404, h);
      }

      /* ===== administrador ===== */
      if (p.startsWith("/admin/")) {
        if (sess.r !== "adm") return fail("forbidden", "Acesso negado", 403, h);
        const db = await getDB(env);
        const out = () => json({
          clientes: db.clientes.map(c => ({ ...pub(c), valorAtual: valorDe(c, db.config), sit: situacao(c, db.config) })),
          pedidos: db.pedidos, config: { pix: db.config.pix, diasBloqueio: db.config.diasBloqueio, planos: db.config.planos },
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
          Object.assign(c, { nome: str(body.nome, 120), usuario, plano, banner, tel: str(body.tel, 20).replace(/\D/g, ""), valor: plano ? 0 : num(body.valor), dia: Math.min(28, Math.max(1, parseInt(body.dia) || 10)), obs: str(body.obs, 1000), bloqueioManual: !!body.bloqueioManual });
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
            preco: num(x && x.preco), cred: Math.max(0, parseInt(x && x.cred) || 0), mem: Math.max(0, parseInt(x && x.mem) || 0), dest: !!(x && x.dest),
          })).filter(x => x.nome);
          if (!L.length) return fail("bad_request", "Mantenha pelo menos um plano", 400, h);
          const usados = new Set(db.clientes.map(c => c.plano).filter(Boolean));
          const sumiu = [...usados].find(id => !L.some(x => x.id === id));
          if (sumiu) return fail("bad_request", "Há clientes nesse plano. Troque o plano deles antes de excluir", 400, h);
          db.config.planos = L;
          await putDB(env, db);
          return out();
        }
        if (p === "/admin/perfil") {
          const foto = /^[a-z0-9]{6,40}$/.test(body.foto || "") ? body.foto : "";
          db.config.perfis[sess.id] = { nome: str(body.nome, 60) || sess.nome, foto, tema: body.tema === "light" ? "light" : "dark" };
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
        return fail("not_found", "Rota inexistente", 404, h);
      }

      return fail("not_found", "Rota inexistente", 404, h);
    } catch (e) {
      return fail("server", "Erro no servidor. Tente de novo", 500, h);
    }
  },
};
