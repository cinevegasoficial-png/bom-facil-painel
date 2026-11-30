/* BOM FÁCIL · funções comuns do painel do administrador e da área do cliente */
const API_URL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? "http://127.0.0.1:8787" : "https://bom-facil-ia.bom-facil-ia.workers.dev";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const R$ = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesNome = ym => { const [y, m] = String(ym).split("-"); return (MESES[+m - 1] || "") + "/" + y; };
const dataBR = v => { if (!v) return ""; const d = typeof v == "number" ? new Date(v) : new Date(v + "T12:00:00"); return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }); };
const quando = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fileUrl = (id, dl) => API_URL + "/f/" + id + (dl ? "?dl=1" : "");
const isImg = f => /^image\//.test(f.tipo || "");
const ico = f => isImg(f) ? "🖼" : /sheet|excel|csv/.test(f.tipo) || /\.(xlsx?|csv|ods)$/i.test(f.nome) ? "📊" : /pdf/.test(f.tipo) ? "📄" : /html/.test(f.tipo) || /\.html?$/i.test(f.nome) ? "🌐" : "📎";
const tam = n => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2800); }

const SVG = {
  palm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 21.5c.7-4.2.4-8-1-11.2"/><path d="M11.5 10.3C9.2 7.6 6.2 7.4 3.6 9.3"/><path d="M11.5 10.3C10.4 6.8 7.6 5.2 4.6 5.6"/><path d="M11.5 10.3c.8-3.6 3.4-5.6 7-5.3"/><path d="M11.5 10.3c2.6-2 5.8-1.8 8.4.6"/><path d="M8 21.5h9"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-3.8 4-6 8-6s7.2 2.2 8 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
const brandHtml = sub => `<div class="brand"><div class="hx">${SVG.palm}</div><div><div class="wm">Cine<i>vegas</i></div>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;

/* sessão e chamadas à API */
function Sessao(chave) {
  const get = () => { try { return JSON.parse(localStorage.getItem(chave) || sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
  const set = (v, manter) => { try { localStorage.removeItem(chave); sessionStorage.removeItem(chave); if (v) (manter ? localStorage : sessionStorage).setItem(chave, JSON.stringify(v)); } catch (e) { } };
  return { get, set };
}
async function api(path, body, token) {
  let r;
  try {
    r = await fetch(API_URL + path, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body || {}) });
  } catch (e) { throw { code: "offline", message: "Sem conexão com o servidor. Verifique a internet" }; }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: d.code || "erro", message: d.message || "Erro inesperado", status: r.status };
  return d;
}
const b64 = f => new Promise((ok, no) => { const x = new FileReader(); x.onload = () => ok(String(x.result).split(",")[1] || ""); x.onerror = no; x.readAsDataURL(f); });
async function enviarArquivo(f, token) {
  if (f.size > 15 * 1048576) throw { message: `"${f.name}" passa de 15 MB` };
  return api("/upload", { nome: f.name, tipo: f.type || "application/octet-stream", data: await b64(f) }, token);
}

/* tela de login */
function montarLogin({ sub, titulo, texto, rodape, onLogin }) {
  const el = document.createElement("div");
  el.id = "lgn";
  el.innerHTML = `<div class="lgc"><div class="lgb"><div class="hx">${SVG.palm}</div><div class="wm">Cine<i>vegas</i></div><small>${esc(sub)}</small></div>
  <form class="lgf" novalidate><h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
  <label class="fl">Usuário<div class="lgi">${SVG.user}<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Seu usuário"></div></label>
  <label class="fl">Senha<div class="lgi">${SVG.lock}<input name="password" type="password" autocomplete="current-password" placeholder="Sua senha"><button type="button" class="lgv" aria-label="Mostrar senha">${SVG.eye}</button></div></label>
  <label class="ck"><input type="checkbox" checked>Manter conectado neste aparelho</label>
  <div class="lge" role="alert"></div><button class="b" type="submit">Entrar</button></form>
  <div class="lgx">${esc(rodape)}</div></div>`;
  document.body.appendChild(el);
  const f = el.querySelector("form"), [u, p] = f.querySelectorAll(".lgi input"), er = f.querySelector(".lge"), bt = f.querySelector("button[type=submit]"), keep = f.querySelector(".ck input");
  f.querySelector(".lgv").onclick = () => { p.type = p.type == "password" ? "text" : "password"; p.focus(); };
  f.onsubmit = async ev => {
    ev.preventDefault(); er.textContent = "";
    if (!u.value.trim() || !p.value) { er.textContent = "Preencha usuário e senha"; return; }
    bt.disabled = true; bt.textContent = "Entrando…";
    try { const r = await api("/login", { usuario: u.value.trim(), senha: p.value }); p.value = ""; await onLogin(r, keep.checked); }
    catch (x) { er.textContent = x.message || "Não foi possível entrar"; f.classList.remove("shk"); void f.offsetWidth; f.classList.add("shk"); p.select(); }
    bt.disabled = false; bt.textContent = "Entrar";
  };
  return { mostrar() { el.hidden = false; setTimeout(() => u.focus(), 60); }, esconder() { el.hidden = true; }, erro(t) { er.textContent = t; } };
}

/* Pix copia e cola (BR Code estático) */
function semAcento(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().toUpperCase(); }
function chavePix(tipo, chave) {
  chave = String(chave || "").trim();
  if (tipo == "cpf" || tipo == "cnpj") return chave.replace(/\D/g, "");
  if (tipo == "telefone") { const d = chave.replace(/\D/g, ""); return "+" + (d.length <= 11 ? "55" + d : d); }
  if (tipo == "email") return chave.toLowerCase();
  return chave;
}
function crc16(s) {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
  return c.toString(16).toUpperCase().padStart(4, "0");
}
function pixCopiaCola({ tipo, chave, nome, cidade }, valor, txid) {
  const f = (id, v) => id + String(v.length).padStart(2, "0") + v;
  const k = chavePix(tipo, chave), n = semAcento(nome).slice(0, 25) || "RECEBEDOR", c = semAcento(cidade).slice(0, 15) || "BRASIL";
  const t = String(txid || "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  let s = f("00", "01") + f("26", f("00", "br.gov.bcb.pix") + f("01", k)) + f("52", "0000") + f("53", "986") + (valor > 0 ? f("54", (+valor).toFixed(2)) : "") + f("58", "BR") + f("59", n) + f("60", c) + f("62", f("05", t)) + "6304";
  return s + crc16(s);
}
function desenharQR(el, texto) {
  el.innerHTML = "";
  if (window.QRCode) new QRCode(el, { text: texto, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
  else el.textContent = "QR code indisponível. Use o copia e cola.";
}
async function copiar(t) { try { await navigator.clipboard.writeText(t); toast("Copiado ✓"); } catch (e) { toast("Não consegui copiar. Selecione e copie à mão"); } }
