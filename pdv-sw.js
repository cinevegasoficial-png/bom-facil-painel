/* PDV instalável: guarda a tela no aparelho para abrir sem internet.
   Sempre tenta a internet primeiro (assim as atualizações chegam sozinhas); sem internet, usa a cópia guardada.
   Só cuida das páginas do PDV (escopo "pdv"); os dados da loja ficam com o próprio PDV. */
const CACHE = "pdv-v1";
const BASE = ["pdv.html", "pdv-servidor.js", "app.css", "favicon.png", "apple-touch-icon.png", "pdv.webmanifest"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => { })))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url), meu = u.origin === location.origin, fonte = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!meu && !fonte) return; /* servidor da loja: o PDV cuida */
  e.respondWith(fetch(r).then(res => {
    if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match(r, { ignoreSearch: true })).then(m => m || (r.mode === "navigate" ? caches.match("pdv.html") : null)).then(m => m || Response.error())));
});
