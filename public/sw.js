// App startet auch ohne Netz. Neue Versionen kommen beim nächsten Öffnen mit Netz. Nummer bei Änderungen erhöhen.
const C = 'shelf-6', PICS = 'shelf-cover', FILES = ['./', 'app.js', 'core.js', 'konto.js', 'push.js', 'ruecken.js', 'wrapped.js', 'buch.js', 'schrift.woff2', 'style.css', 'manifest.webmanifest', 'holz.webp', 'brett.webp', 'icon.svg', 'icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== PICS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Cover im Regal ändern sich nie: einmal laden, dann auch ohne Netz da. app.js leert den Speicher beim Abmelden.
  if (u.pathname.startsWith('/api/cover/') && !u.search) return e.respondWith(caches.open(PICS).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()).catch(() => {}); return r; })));
  if (u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)).catch(() => {}); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
// Benachrichtigungen: anzeigen, beim Antippen die passende Seite öffnen.
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { /* leer */ } e.waitUntil(self.registration.showNotification(d.title || 'Shelf', { body: d.body || 'Zeit zum Lesen.', tag: d.tag, icon: 'icon-180.png', data: { go: d.go || 'lesen' } })); });
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = e.notification.data?.go || 'lesen';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const c = l[0]; if (!c) return self.clients.openWindow('/#' + go); c.postMessage({ go }); try { await c.focus(); } catch { /* manche Browser erlauben es nicht */ } }));
});
