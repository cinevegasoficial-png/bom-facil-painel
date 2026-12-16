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
/* ícones de linha no mesmo traço da marca */
const _i = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  bell: _i('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
  user: _i('<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-3.8 4-6 8-6s7.2 2.2 8 6"/>'),
  users: _i('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.2 6.5-5.2s5.9 1.8 6.5 5.2"/><path d="M16.5 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.9c1.7.6 2.8 2.2 3 4.6"/>'),
  chart: _i('<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="5" width="3" height="12" rx="1"/>'),
  crown: _i('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>'),
  gear: _i('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  logout: _i('<path d="M9 21H5.5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3H9"/><path d="M16 17l5-5-5-5M21 12H9"/>'),
  camera: _i('<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.3"/>'),
  image: _i('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.8"/><path d="M21 16l-5-5-9 9"/>'),
  edit: _i('<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  sheet: _i('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>'),
  pdf: _i('<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M8.5 16.5v-4h1.2a1.2 1.2 0 0 1 0 2.4H8.5"/>'),
  globe: _i('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  clip: _i('<path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>'),
  pix: _i('<path d="M12 2.8l4.2 4.2-4.2 4.2L7.8 7z"/><path d="M12 12.8l4.2 4.2-4.2 4.2L7.8 17z"/><path d="M2.8 12L7 7.8l4.2 4.2L7 16.2z"/><path d="M12.8 12L17 7.8l4.2 4.2-4.2 4.2z"/>'),
  plus: _i('<path d="M12 5v14M5 12h14"/>'),
  close: _i('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: _i('<path d="M15 18l-6-6 6-6"/>'),
  sun: _i('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  moon: _i('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  activity: _i('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  mega: _i('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6"/><path d="M18 6a7 7 0 0 1 0 12"/>'),
  clock: _i('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  history: _i('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
  shield: _i('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  download: _i('<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>'),
  refresh: _i('<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>'),
};
const ico = f => isImg(f) ? ICON.image : /sheet|excel|csv/.test(f.tipo) || /\.(xlsx?|csv|ods)$/i.test(f.nome) ? ICON.sheet : /pdf/.test(f.tipo) ? ICON.pdf : /html/.test(f.tipo) || /\.html?$/i.test(f.nome) ? ICON.globe : ICON.clip;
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

/* foto de perfil: recorta o meio em quadrado e reduz (WebP leve, fica nítida no círculo) */
async function fotoPerfil(f, tam = 360) {
  const bm = await createImageBitmap(f), w = bm.width, h = bm.height, s = Math.min(w, h), c = document.createElement("canvas"); c.width = c.height = tam;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(bm, (w - s) / 2, (h - s) / 2, s, s, 0, 0, tam, tam); if (bm.close) bm.close();
  const b = await new Promise(ok => c.toBlob(ok, "image/webp", .88)); return new File([b], "perfil.webp", { type: "image/webp" });
}
/* avatar redondo do cliente: foto ou a inicial em cor */
const avatarCli = (c, cls = "") => `<span class="avc ${cls}"${c && c.foto ? ` style="background-image:url(${fileUrl(c.foto)})"` : ""}>${c && c.foto ? "" : esc((String((c && c.nome) || "?").trim()[0] || "?").toUpperCase())}</span>`;

/* ===== encarte virtual: proteção ao publicar e histórico ===== */
const _brl = v => "R$ " + (+v || 0).toFixed(2).replace(".", ",");
/* mudança grande em relação ao que está no ar (preço caiu mais da metade, subiu mais que o dobro, muitos nomes trocados) */
function evAlerta(r, pub) {
  if (!pub || !pub.prod || !r) return null;
  const m = {}; pub.prod.forEach(p => { m[p.id] = p; }); let cai = 0, sobe = 0, nm = 0; const ex = [];
  (r.prod || []).forEach(p => {
    const a = m[p.id]; if (!a) return;
    if (a.preco > 0 && p.preco > 0) { if (p.preco < a.preco * .5) { cai++; if (ex.length < 4) ex.push(`${p.nome}: ${_brl(a.preco)} → ${_brl(p.preco)}`); } else if (p.preco > a.preco * 2) sobe++; }
    if ((a.nome || "") !== (p.nome || "")) nm++;
  });
  if (cai + sobe < 2 && nm < 8) return null;
  return { cai, sobe, nm, ex };
}
function evAlertaHtml(a, acao, fecha = "mclose") {
  const L = [a.cai ? `<b>${a.cai}</b> preço${a.cai > 1 ? "s" : ""} ${a.cai > 1 ? "caíram" : "caiu"} mais da metade` : "", a.sobe ? `<b>${a.sobe}</b> preço${a.sobe > 1 ? "s" : ""} ${a.sobe > 1 ? "subiram" : "subiu"} mais que o dobro` : "", a.nm >= 8 ? `<b>${a.nm}</b> nomes mudaram` : ""].filter(Boolean);
  return `<h3>Confira antes de publicar</h3><div class="sb" style="margin-bottom:12px">Comparado com o que está no ar: ${L.join(", ")}. Pode ser a planilha com o preço da unidade no lugar do preço da caixa.</div>
    ${a.ex.length ? `<div class="files" style="margin-bottom:12px">${a.ex.map(t => `<div class="file"><span class="nm" style="white-space:normal">${esc(t)}</span></div>`).join("")}</div>` : ""}
    <div class="row"><span class="sp"></span><button class="b g" data-a="${fecha}">Voltar e conferir</button><button class="b" data-a="${acao}">Publicar mesmo assim</button></div>`;
}
/* lista do histórico: as últimas 10 versões publicadas, com o que muda em relação à que está no ar */
function evHistHtml(d, quem, acao, fecha = "mclose") {
  const por = v => v == "cliente" ? quem.cliente : quem.adm;
  const L = (d.hist || []).map(x => {
    const dif = [x.pr ? `${x.pr} preço${x.pr > 1 ? "s" : ""}` : "", x.nm ? `${x.nm} nome${x.nm > 1 ? "s" : ""}` : "", x.es ? `${x.es} esgotado${x.es > 1 ? "s" : ""}` : ""].filter(Boolean);
    return `<div class="file"><span class="ic">${ICON.clock}</span><span class="nm" style="white-space:normal"><b>${quando(x.v)}</b> · ${esc(por(x.por))}${x.rest ? " (voltou uma versão)" : ""}<br><small class="sb">${dif.length ? dif.join(", ") + " diferentes do que está no ar" : "Igual ao que está no ar"}</small></span><button class="b g sm" data-a="${acao}" data-v="${x.v}">Voltar para esta</button></div>`;
  }).join("");
  return `<h3>Histórico de publicações</h3><div class="sb" style="margin-bottom:14px">As últimas 10 versões publicadas. Ao voltar para uma delas, ela vai ao ar na hora, e a de agora fica guardada aqui (dá para desfazer).</div>
    <div class="files">${d.atual ? `<div class="file"><span class="ic">${ICON.globe}</span><span class="nm" style="white-space:normal"><b>No ar agora</b> · publicada ${quando(d.atual.v)} · ${esc(por(d.atual.por))}${d.atual.rest ? ` (voltou à versão de ${quando(d.atual.rest)})` : ""}</span><span class="chip ok">No ar</span></div>` : ""}${L || `<div class="sb" style="padding:10px 0">Ainda não há versões anteriores. Elas aparecem aqui a partir da próxima publicação.</div>`}</div>
    <div class="row" style="margin-top:14px"><span class="sp"></span><button class="b g" data-a="${fecha}">Fechar</button></div>`;
}

/* ===== atividade da loja online (área do cliente e painel do adm) ===== */
const atvPer = d => `<div class="atv-per">${[7, 30, 90].map(x => `<button class="${d == x ? "on" : ""}" data-a="atvd" data-t="${x}">${x} dias</button>`).join("")}</div>`;
let ATV_FURL = id => id;
const nfmt = n => (+n || 0).toLocaleString("pt-BR");
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const dCurto = s => s.slice(8, 10) + "/" + s.slice(5, 7);
/* barras verticais de uma série (uma cor: a da marca); dica ao passar o dedo/mouse */
function atvBarras(L, alt = 120) {
  const mx = Math.max(1, ...L.map(x => x.n)), w = 100 / L.length, gap = L.length > 40 ? .25 : .5;
  return `<div class="atv-ch" style="height:${alt}px">${L.map((x, i) => `<div class="atv-b" style="left:${i * w}%;width:${w}%" data-tip="${esc(x.tip)}"><i style="height:${x.n ? Math.max(3, x.n / mx * 100) : 0}%;margin:0 ${gap}px"></i></div>`).join("")}</div>
  <div class="atv-ax">${L.map((x, i) => `<span style="left:${(i + .5) * w}%">${x.r || ""}</span>`).join("")}</div>`;
}
function atvLista(L, tot, rot) {
  if (!L.length) return `<div class="sb" style="padding:6px 0">Ainda sem dados neste período.</div>`;
  const mx = Math.max(1, ...L.map(x => x.n));
  return `<div class="atv-ls">${L.map((x, i) => `<div class="atv-li">${x.img !== undefined ? `<span class="atv-th"${x.img ? ` style="background-image:url(${ATV_FURL(x.img)})"` : ""}></span>` : `<span class="atv-rk">${i + 1}</span>`}<span class="atv-nm"><b>${esc(x.t)}</b><span class="atv-tr"><i style="width:${x.n / mx * 100}%"></i></span></span><span class="atv-vl"><b>${nfmt(x.n)}</b>${rot(x, tot)}</span></div>`).join("")}</div>`;
}
function atvCorpo(R, furl) {
  if (furl) ATV_FURL = furl;
  const T = R.tot, vis = T.visitas || 0, ped = T.pedidos || 0, val = (T.valor || 0) / 100;
  const passo = R.dias <= 7 ? 1 : R.dias <= 30 ? 5 : 15;
  const dias = R.porDia.map((x, i) => ({ n: x.v, r: i % passo == 0 || i == R.porDia.length - 1 ? dCurto(x.dia) : "", tip: `${dCurto(x.dia)}: ${nfmt(x.v)} visita${x.v == 1 ? "" : "s"} · ${nfmt(x.o)} pedido${x.o == 1 ? "" : "s"}${x.ov ? " · " + R$(x.ov / 100) : ""}` }));
  const horas = R.h.map((n, h) => ({ n, r: h % 3 == 0 ? h + "h" : "", tip: `${h}h às ${h + 1}h: ${nfmt(n)} visita${n == 1 ? "" : "s"}` }));
  const pico = R.h.indexOf(Math.max(...R.h)), dv = (R.dev.m || 0) + (R.dev.d || 0);
  const vazio = !vis && !ped;
  return `${vazio ? `<div class="banner pe" style="margin-bottom:12px"><div><b>Os números começam a contar agora</b>A loja passou a registrar visitas, produtos vistos e pedidos em 14/12/2026. Compartilhe o link da sua loja e acompanhe por aqui.</div></div>` : ""}
  <div class="st2 atv-k" style="margin-top:0">
    <div class="stat"><b>${nfmt(vis)}</b><span>visitas na loja</span></div>
    <div class="stat"><b>${nfmt(ped)}</b><span>pedidos enviados no WhatsApp</span></div>
    <div class="stat"><b>${R$(val)}</b><span>valor dos pedidos</span></div>
    <div class="stat"><b>${ped ? R$(val / ped) : "—"}</b><span>valor médio por pedido</span></div>
  </div>
  <div class="card atv-cv"><div><b>${vis ? pct(ped, vis).toLocaleString("pt-BR") + "%" : "—"}</b><span>das visitas viraram pedido</span></div><div><b>${dv ? pct(R.dev.m || 0, dv).toLocaleString("pt-BR") + "%" : "—"}</b><span>pelo celular</span></div><div><b>${vis ? pico + "h" : "—"}</b><span>horário de mais movimento</span></div></div>
  <div class="card"><h2>Visitas por dia</h2><div class="sb" style="margin:2px 0 12px">Passe o dedo ou o mouse nas barras para ver o dia</div>${atvBarras(dias)}</div>
  <div class="atv-2">
    <div class="card"><h2>De onde vêm</h2><div class="sb" style="margin:2px 0 10px">Estados</div>${atvLista(R.uf.map(x => ({ t: x.uf, n: x.n })), vis, (x, t) => `<small>${pct(x.n, t).toLocaleString("pt-BR")}%</small>`)}
      <div class="sb" style="margin:14px 0 10px">Cidades</div>${atvLista(R.cid.map(x => ({ t: x.cid + (x.uf ? " · " + x.uf : ""), n: x.n })), vis, (x, t) => `<small>${pct(x.n, t).toLocaleString("pt-BR")}%</small>`)}</div>
    <div class="card"><h2>Horários das visitas</h2><div class="sb" style="margin:2px 0 12px">Hora de Brasília</div>${atvBarras(horas, 110)}</div>
  </div>
  <div class="atv-2">
    <div class="card"><h2>Produtos mais vistos</h2><div class="sb" style="margin:2px 0 10px">Quantas vezes cada produto foi aberto</div>${atvLista(R.vistos.map(x => ({ t: x.nome, n: x.n, img: x.img })), 0, () => `<small>vezes</small>`)}</div>
    <div class="card"><h2>Campeões de pedidos</h2><div class="sb" style="margin:2px 0 10px">Mais pedidos pelo WhatsApp (unidades)</div>${atvLista(R.pedidos.map(x => ({ t: x.nome, n: x.n, img: x.img, v: x.v })), 0, x => `<small>${R$(x.v / 100)}</small>`)}</div>
  </div>
  ${R.pdv ? `<div class="card"><h2>Campeões de vendas no PDV</h2><div class="sb" style="margin:2px 0 10px">Vendas confirmadas no caixa (balcão e catálogo)</div>${atvLista(R.pdv.map(x => ({ t: x.nome, n: x.n, v: x.v })), 0, x => `<small>${R$(x.v / 100)}</small>`)}</div>` : ""}
  <div class="sb" style="margin:4px 2px 20px">Pedido enviado no WhatsApp é contado quando o cliente toca em enviar; a venda é fechada na conversa. Cada visita conta uma vez por aparelho a cada abertura da loja. Nenhum dado pessoal é guardado.</div>`;
}

/* ===== planos: os mesmos recursos da landing (conheca/), no painel do adm e na área do cliente ===== */
function planoRec(p) {
  const L = +p.lay || 0, M = +p.mot || 0;
  return [
    ["Tema de catálogo virtual do seu nicho", true],
    [L ? `Artes de promoções com a cara da sua empresa em <b>${L} ${L == 1 ? "layout" : "layouts"}</b>${L > 1 ? " diferentes, editáveis" : ", editável"} pelo painel` : "Artes de promoções", L > 0],
    [M ? `<b>${M} ${M == 1 ? "vídeo" : "vídeos"}</b> em motion por ${p.motp == "mês" ? "mês" : "semana"}` : "Vídeos em motion", M > 0],
    ["Opção de ativar o PDV · frente de caixa", !!p.pdv],
    ["Criamos o seu catálogo com a sua cara: logo, cores e produtos, sem custo", !!p.cat],
    ["Artes comemorativas: São João, Natal, Ano Novo e outras datas", !!p.com],
    ["Painel personalizado com a sua marca", !!p.pai]
  ];
}
const PL_OK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const PL_NAO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>`;
function planoLista(p) { return `<ul class="prl">${planoRec(p).map(([t, ok]) => `<li class="${ok ? "" : "no"}"><i>${ok ? PL_OK : PL_NAO}</i><span>${t}</span></li>`).join("")}</ul>`; }

/* ===== aviso para todos os clientes (banner abaixo do cabeçalho) — usado na área do cliente e na prévia do adm ===== */
const AV_ICO = _i('<path d="M20 12v8.5H4V12"/><path d="M2.5 7.5h19V12h-19z"/><path d="M12 20.5v-13"/><path d="M12 7.5H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zM12 7.5h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z"/>');
function avisoHtml(a) {
  if (!a || !(a.titulo || a.img)) return "";
  const ac = a.tipo ? ` data-a="avabre" role="button" tabindex="0"` : "";
  /* banner em imagem: a arte inteira é o aviso */
  if (a.img) return `<div class="avb avb-im${a.tipo ? " clk" : ""}"${ac}><img src="${fileUrl(a.img)}" alt="${esc(a.titulo || "Aviso da Cinevegas")}"><button class="avb-x" type="button" data-a="avx" aria-label="Fechar aviso">${ICON.close}</button></div>`;
  return `<div class="avb avb-${esc(a.cor || "ouro")}${a.tipo ? " clk" : ""}"${ac}><span class="avb-ic">${AV_ICO}</span><div class="avb-tx"><b>${esc(a.titulo)}</b>${a.texto ? `<small>${esc(a.texto)}</small>` : ""}</div>${a.tipo ? `<span class="avb-cta">${esc(a.cta || (a.tipo == "pix" ? "Quero" : "Ver"))}</span>` : ""}<button class="avb-x" type="button" data-a="avx" aria-label="Fechar aviso">${ICON.close}</button></div>`;
}

/* janela do Pix da promoção (a mesma que o cliente vê) */
function avPixHtml(a, px, txid) {
  const code = px && px.chave && a.valor > 0 ? pixCopiaCola(px, a.valor, txid) : "";
  return { code, html: `<div class="avp"><div class="avp-top"><img src="logos-cinevegas/cinevegas-lateral-fundo-escuro.png" alt="Cinevegas"><h3>${esc(a.titulo)}</h3></div>
  ${a.info ? `<p class="avp-info">${esc(a.info)}</p>` : ""}
  ${a.valor > 0 ? `<div class="avp-v"><small>Valor</small>${R$(a.valor)}</div>` : ""}
  ${code ? `<div class="avp-qr" id="avqr"></div><div class="avp-cc">${code}</div><div class="row" style="justify-content:center;margin-top:12px"><button class="b" data-a="avcopia">Copiar código Pix</button></div>` : `<div class="sb">${px && px.chave ? "Coloque o valor para gerar o QR code." : "Cadastre a chave Pix em Ajustes."}</div>`}</div>` };
}
