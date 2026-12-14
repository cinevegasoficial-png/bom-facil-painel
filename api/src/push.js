/* Avisos no celular (Web Push) para a área do cliente: pedido novo no catálogo.
   A chave privada (VAPID) fica só no segredo VAPID_JWK do servidor; a pública vai no painel.
   Mensagem cifrada como pede o padrão (RFC 8291, aes128gcm) e assinada (RFC 8292, ES256). */
export const VAPID_PUB = "BEGvcwEgcKsKadVmp6mtm5GTB5nG7GrG3fk0yT1nes4ZFG6vK_bnJfWXW3H_sUp2AcFtqrUX_-x7qWTj6yrnIPI";

const enc = new TextEncoder();
const b64u = a => { let s = ""; const u = new Uint8Array(a); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const deB64u = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const junta = (...L) => { const t = new Uint8Array(L.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of L) { t.set(x, o); o += x.length; } return t; };
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}
let CHAVE = null;
async function chaveVapid(env) {
  if (CHAVE) return CHAVE;
  const jwk = JSON.parse(env.VAPID_JWK);
  CHAVE = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return CHAVE;
}
async function jwt(env, aud) {
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const p = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://painel.cinevegas.com.br" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await chaveVapid(env), enc.encode(h + "." + p));
  return h + "." + p + "." + b64u(sig);
}
async function cifra(sub, texto) {
  const ua = deB64u(sub.keys.p256dh), auth = deB64u(sub.keys.auth);
  const par = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const uaK = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const seg = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaK }, par.privateKey, 256));
  const ikm = await hkdf(auth, seg, junta(enc.encode("WebPush: info\0"), ua, as), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, junta(enc.encode(texto), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); /* 4096 */
  return junta(salt, rs, new Uint8Array([as.length]), as, ct);
}
/* envia para um aparelho; devolve false quando o aparelho saiu (a inscrição deve ser apagada) */
export async function enviaPush(env, sub, dados) {
  const u = new URL(sub.endpoint);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high", Authorization: "vapid t=" + (await jwt(env, u.origin)) + ", k=" + VAPID_PUB },
    body: await cifra(sub, JSON.stringify(dados)),
  });
  return !(r.status === 404 || r.status === 410);
}
/* inscrição válida: endpoint https de um serviço de push e as duas chaves do aparelho */
export function inscricaoOk(s) {
  try {
    if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 600 || !s.keys) return null;
    const u = new URL(s.endpoint); if (u.protocol !== "https:") return null;
    const p = String(s.keys.p256dh || ""), a = String(s.keys.auth || "");
    if (deB64u(p).length !== 65 || deB64u(a).length !== 16) return null;
    return { endpoint: s.endpoint, keys: { p256dh: p, auth: a } };
  } catch (e) { return null; }
}
/* avisa todos os aparelhos de uma chave (push:<cliente> ou push:<cliente>:<vendedor>); apaga os que não existem mais */
export const avisaCliente = (env, cid, dados) => avisa(env, "push:" + cid, dados);
export async function avisa(env, chave, dados) {
  if (!env.VAPID_JWK) return 0;
  const L = (await env.DB.get(chave, "json")) || []; if (!L.length) return 0;
  const vivos = [];
  await Promise.all(L.map(async s => { try { if (await enviaPush(env, s, dados)) vivos.push(s); } catch (e) { vivos.push(s); } }));
  if (vivos.length !== L.length) await env.DB.put(chave, JSON.stringify(vivos));
  return vivos.length;
}
