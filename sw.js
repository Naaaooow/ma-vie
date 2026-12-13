/* Ma vie — service worker : l'appli s'ouvre même sans réseau (données : dernière copie de l'appareil) */
const CACHE = 'ma-vie-v67';
const FILES = ['./', 'index.html', 'designs.css', 'guard.js', 'stack.js', 'config.js', 'supabase.js', 'vendor/idiomorph/idiomorph.min.js', 'core.js', 'business.js', 'trading.js', 'tpl.js', 'tpl-a.js', 'tpl-b.js', 'invest.js', 'import.js', 'goals.js', 'flux.js', 'recur.js', 'fonts/plus-jakarta-sans.woff2', 'notifs.js', 'home.js', 'settings.js', 'store.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; /* Supabase et polices : jamais mis en cache ici */
  /* toujours redemander au serveur (réponse 304 si rien n'a changé) : les mises à jour arrivent tout de suite */
  const net = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' });
  e.respondWith(net.then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

/* notifications : affichage, puis ouverture de la bonne page quand on touche la notif */
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ma vie', { body: d.body || '', tag: d.tag || undefined, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || '' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || '', scope = self.registration.scope;
  const target = /^https?:/.test(u) ? u : scope + (u.startsWith('#') ? u : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => x.url.startsWith(scope));
    if (w && target.startsWith(scope)) return w.focus().then((f) => (f && f.navigate ? f.navigate(target) : f));
    return self.clients.openWindow(target);
  }));
});
