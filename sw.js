// Service worker: precache the app shell, cache-first; Google Fonts cached at runtime.
// Bump VERSION on every deploy so installed copies pick up new files.
const VERSION = 'v2';
const CACHE = `akshar-${VERSION}`;
const FONTS = 'akshar-fonts';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/parent.js', './js/games.js', './js/trace.js', './js/audio.js', './js/recorder.js',
  './js/store.js', './js/ui.js', './js/akshara.js', './js/curriculum.js', './js/catalog.js', './js/vocab.js', './js/wordedit.js', './js/db.js', './js/photos.js',
  './js/i18n/index.js', './js/i18n/ne.js', './js/content/letters.js', './js/content/words.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).catch(() => caches.match('./index.html'))));
});
