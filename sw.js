// Alles liegt lokal im Cache, die App startet also ohne Netz. Bei jeder Änderung an den Dateien VERSION erhöhen.
const VERSION = 'konsistenz-v4.0.0';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './css/app.css', './vendor/preact.js', './vendor/fredoka.woff2',
  ...['ai', 'app', 'catalog', 'dates', 'geo', 'migrate', 'native', 'plan', 'run', 'stats', 'store', 'ui', 'views-more', 'views-train'].map((f) => `./js/${f}.js`)];

self.addEventListener('install', (e) => {
  // Alle Dateien frisch und gemeinsam laden, damit nie zwei Versionen gemischt werden
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
