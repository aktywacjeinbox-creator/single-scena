// Service worker: aplikacja otwiera się szybko i działa przy słabym internecie.
// Zawsze najpierw próbuje pobrać najnowszą wersję (aktualizacje przychodzą same).
const CACHE = 'singlescena-prod-v1';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.json', 'logo.png', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'icon-www.png', 'supabase.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // baza danych – zawsze na żywo
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});

// ---- powiadomienia push ----
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { title: 'Single Scena', body: e.data ? e.data.text() : '' }; }
  // rezerwacja ze strony: inna ikona, dłuższa wibracja, zostaje na ekranie do kliknięcia
  const urgent = d.urgent === true;
  e.waitUntil(self.registration.showNotification(d.title || 'Single Scena', {
    body: d.body || '', icon: urgent ? 'icon-www.png' : 'icon-192.png', badge: 'icon-192.png', tag: d.tag, renotify: !!d.tag,
    requireInteraction: urgent, vibrate: urgent ? [500, 150, 500, 150, 900] : [200], data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const url = e.notification.data && e.notification.data.url || './';
    for (const c of list) { if ('focus' in c) { c.postMessage({ open: url }); return c.focus(); } }
    return clients.openWindow(url);
  }));
});
