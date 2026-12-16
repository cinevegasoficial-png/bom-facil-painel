// Testes do motion automático: envio em partes, vídeo de até 30 s, fila do robô e entrega.
// Rodar: cd api; node --test testes/motion.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import W from "../src/index.js";

function kv() {
  const m = new Map(), md = new Map();
  const val = (v, t) => t === "json" ? JSON.parse(v) : t === "arrayBuffer" ? (typeof v === "string" ? new TextEncoder().encode(v).buffer : v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)) : typeof v === "string" ? v : new TextDecoder().decode(v);
  return {
    _m: m,
    get: async (k, t) => m.has(k) ? val(m.get(k), t) : null,
    getWithMetadata: async (k, t) => ({ value: m.has(k) ? val(m.get(k), t) : null, metadata: md.get(k) || null }),
    put: async (k, v, o) => { m.set(k, v instanceof Uint8Array ? v : String(v)); if (o && o.metadata) md.set(k, o.metadata); },
    delete: async k => { m.delete(k); md.delete(k); },
    list: async () => ({ keys: [...m.keys()].map(name => ({ name })), list_complete: true }),
  };
}
const TOKEN = "teste-robo-1234567890-abcdef";
async function ambiente() {
  const env = { DB: kv(), ROBO_TOKEN: TOKEN, ALLOWED_ORIGINS: "" };
  const c = { id: "cli1", nome: "Loja Teste", plano: "pro", dia: 10, encartes: [], loja: { dados: { loja: { nome: "Loja Teste", instagram: "lojateste" }, cores: { pri: "#ff0000" }, categorias: [] } } };
  await env.DB.put("cli:cli1", JSON.stringify(c)); await env.DB.put("clis", JSON.stringify(["cli1"]));
  await env.DB.put("cfg", JSON.stringify({})); await env.DB.put("peds", "[]");
  await env.DB.put("sess:tkcli", JSON.stringify({ r: "cli", id: "cli1", nome: "Loja Teste" }));
  return env;
}
const call = async (env, p, body, auth = "Bearer tkcli") => { const r = await W.fetch(new Request("https://x" + p, { method: "POST", headers: { "Content-Type": "application/json", Authorization: auth }, body: JSON.stringify(body) }), env); return { s: r.status, b: await r.json() }; };
const b64 = a => Buffer.from(a).toString("base64");

async function sobe(env, bytes, nome, tipo, auth) {
  const P = 6 * 1024 * 1024; let id = "";
  for (let n = 0, i = 0; i < bytes.length; n++, i += P) {
    const fim = i + P >= bytes.length, r = await call(env, "/upload/parte", { id, n, data: b64(bytes.subarray(i, i + P)), nome, tipo, fim }, auth);
    assert.equal(r.s, 200, JSON.stringify(r.b)); id = r.b.id;
  }
  return id;
}

test("vídeo grande sobe em partes e volta inteiro, com pedaço (Range)", async () => {
  const env = await ambiente(), bytes = new Uint8Array(13 * 1024 * 1024).map((_, i) => i % 251);
  const id = await sobe(env, bytes, "v.mp4", "video/mp4");
  const r = await W.fetch(new Request("https://x/f/" + id), env);
  assert.equal(r.status, 200);
  const tudo = new Uint8Array(await r.arrayBuffer()); assert.equal(tudo.length, bytes.length); assert.equal(tudo[7 * 1024 * 1024], bytes[7 * 1024 * 1024]);
  const a = 6 * 1024 * 1024 - 5, rr = await W.fetch(new Request("https://x/f/" + id, { headers: { Range: `bytes=${a}-${a + 9}` } }), env);
  assert.equal(rr.status, 206); const pd = new Uint8Array(await rr.arrayBuffer());
  assert.deepEqual([...pd], [...bytes.subarray(a, a + 10)]);
});

test("pedido de vídeo: até 30 s; robô pega, entrega e apaga o bruto", async () => {
  const env = await ambiente();
  const id = await sobe(env, new Uint8Array(1000), "v.mp4", "video/mp4");
  const longo = await call(env, "/cliente/motion", { estilo: "video", video: { id, nome: "v.mp4", tipo: "video/mp4", tam: 1000, dur: 45 } });
  assert.equal(longo.s, 400);
  const ok = await call(env, "/cliente/motion", { estilo: "video", video: { id, nome: "v.mp4", tipo: "video/mp4", tam: 1000, dur: 28.4 }, obs: "Destacar frete grátis", quer: { clima: "urgente", destaques: "FRETE GRÁTIS" } });
  assert.equal(ok.s, 200, JSON.stringify(ok.b)); assert.equal(ok.b.pedido.estilo, "video");

  assert.equal((await call(env, "/robo/fila", {}, "Robo errado-1234567890-xxxxxx")).s, 401);
  assert.equal((await call(env, "/cliente/me", {}, "Robo " + TOKEN)).s, 403);
  const f = await call(env, "/robo/fila", {}, "Robo " + TOKEN);
  assert.equal(f.b.pedidos.length, 1); assert.equal(f.b.pedidos[0].marca.instagram, "lojateste");
  const pid = f.b.pedidos[0].id;
  await call(env, "/robo/pedido", { id: pid, status: "andamento" }, "Robo " + TOKEN);
  assert.equal((await call(env, "/robo/fila", {}, "Robo " + TOKEN)).b.pedidos.length, 0);
  const sai = await sobe(env, new Uint8Array(500), "motion.mp4", "video/mp4", "Robo " + TOKEN);
  const e = await call(env, "/robo/pedido", { id: pid, entrega: [{ id: sai, nome: "motion.mp4", tipo: "video/mp4", tam: 500 }] }, "Robo " + TOKEN);
  assert.equal(e.b.pedido.status, "concluido");
  assert.equal((await call(env, "/robo/apagar", { id: sai }, "Robo " + TOKEN)).s, 403);
  assert.equal((await call(env, "/robo/apagar", { id }, "Robo " + TOKEN)).s, 200);
  assert.equal((await W.fetch(new Request("https://x/f/" + id), env)).status, 404);
});

test("cliente não continua o envio de outra pessoa", async () => {
  const env = await ambiente();
  await env.DB.put("sess:tk2", JSON.stringify({ r: "cli", id: "cli2", nome: "Outro" }));
  const r0 = await call(env, "/upload/parte", { n: 0, data: b64(new Uint8Array(6 * 1024 * 1024)), nome: "a", tipo: "video/mp4" });
  const r1 = await call(env, "/upload/parte", { id: r0.b.id, n: 1, data: b64(new Uint8Array(10)), fim: true }, "Bearer tk2");
  assert.equal(r1.s, 400);
});

test("dois PCs: só um pega o pedido", async () => {
  const env = await ambiente(), R = "Robo " + TOKEN;
  await call(env, "/cliente/motion", { estilo: "produtos", obs: "Promo de sábado" });
  const pid = (await call(env, "/robo/fila", {}, R)).b.pedidos[0].id;
  assert.equal((await call(env, "/robo/pedido", { id: pid, status: "andamento", pc: "PC-1" }, R)).s, 200);
  assert.equal((await call(env, "/robo/pedido", { id: pid, status: "andamento", pc: "PC-2" }, R)).s, 409);
  assert.equal((await call(env, "/robo/ver", { id: pid }, R)).b.pedido.robo.pc, "PC-1");
  assert.equal((await call(env, "/robo/pedido", { id: pid, erro: "x", pc: "PC-2" }, R)).s, 409);
});

test("aviso aos clientes: só ligado, no plano e dentro da data; muda o id quando muda o conteúdo", async () => {
  const env = await ambiente();
  await env.DB.put("sess:tkadm", JSON.stringify({ r: "adm", id: "adm", nome: "Adm" }));
  const av = { on: true, titulo: "Natal", tipo: "pix", valor: 49.9, info: "x", planos: [] };
  const r1 = await call(env, "/admin/aviso", { aviso: av }, "Bearer tkadm"); assert.equal(r1.s, 200);
  const id1 = r1.b.config.aviso.id;
  assert.equal((await call(env, "/cliente/me", {})).b.aviso.titulo, "Natal");
  assert.equal((await call(env, "/admin/aviso", { aviso: { ...av, cor: "verm" } }, "Bearer tkadm")).b.config.aviso.id, id1);
  assert.notEqual((await call(env, "/admin/aviso", { aviso: { ...av, titulo: "Ano Novo" } }, "Bearer tkadm")).b.config.aviso.id, id1);
  await call(env, "/admin/aviso", { aviso: { ...av, planos: ["rede"] } }, "Bearer tkadm");
  assert.equal((await call(env, "/cliente/me", {})).b.aviso, null);
  await call(env, "/admin/aviso", { aviso: { ...av, fim: "2020-01-01" } }, "Bearer tkadm");
  assert.equal((await call(env, "/cliente/me", {})).b.aviso, null);
  assert.equal((await call(env, "/admin/aviso", { aviso: av }, "Bearer tkcli")).s, 403);
});
