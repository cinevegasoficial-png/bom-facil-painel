/* Área do cliente: avisos de pedido novo no catálogo (Web Push). Não guarda nada offline. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { }
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    L.forEach(c => c.postMessage({ tipo: "aviso", d }));
    await self.registration.showNotification(d.t || "Novo pedido no catálogo", {
      body: d.b || "Abra o painel para ver", icon: "favicon.png", badge: "favicon.png",
      tag: d.tag || "pedido", renotify: true, vibrate: [140, 70, 140], data: { u: d.u || "cliente.html" }
    });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = new URL(e.notification.data && e.notification.data.u || "cliente.html", self.registration.scope).href;
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const c = L.find(x => x.url.includes("cliente.html"));
    if (c) { await c.focus(); const aba = new URL(u).searchParams.get("aba"); if (aba) c.postMessage({ tipo: "abrir", aba }); return; }
    await self.clients.openWindow(u);
  })());
});
