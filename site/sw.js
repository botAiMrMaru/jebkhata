const CACHE = 'jebkhata-v2.0.1';
const ASSETS = [
  './', './index.html', './styles.css', './finance.js', './store.js',
  './icons.js', './i18n.js', './parsers.js', './app.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png',
  './fonts/Nunito.ttf', './fonts/Sora.ttf',
  './fonts/Hind-Regular.ttf', './fonts/Hind-Medium.ttf', './fonts/Hind-SemiBold.ttf'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
