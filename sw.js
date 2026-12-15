// Nur die App-Oberfläche wird zwischengespeichert. Prüfungen laufen immer live gegen den Server.
const V = 'vc-v3', OK = u => u.origin === location.origin || /gstatic\.com|cdn\.jsdelivr\.net/.test(u.hostname);
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !OK(u) || /firestore|identitytoolkit|googleapis/.test(u.hostname)) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
