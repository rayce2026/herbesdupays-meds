// Herbes du Pays : fonctionnement hors connexion
const V = "hdp-v80";
const CORE = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png", "/icons/favicon-64.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && (url.pathname.startsWith("/admin") || url.pathname.startsWith("/api/admin"))) return;
  const fresh = () => fetch(req).then(r => { if (r && r.ok && (url.origin === location.origin || r.type === "opaque" || r.type === "cors")) { const cp = r.clone(); caches.open(V).then(c => c.put(req, cp)); } return r; });
  if (req.mode === "navigate") { e.respondWith(fresh().catch(() => caches.match("/"))); return; }
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) { e.respondWith(fresh().catch(() => caches.match(req))); return; }
  e.respondWith(caches.match(req).then(hit => { const net = fresh().catch(() => hit); return hit || net; }));
});
