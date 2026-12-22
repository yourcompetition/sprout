// Network first, cache fallback: updates arrive when online, the app still opens offline.
const CACHE = 'sprout-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './tree.js', './three.r170.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
// Caches are shared by every app on this domain, so only clear old Sprout ones.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sprout-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // The 3D library and the fonts don't change, so use the saved copies first and start fast on a weak signal.
  if (e.request.url.endsWith('/three.r170.min.js') || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(e.request).then(r => r || (e.request.mode === 'navigate' ? c.match('./index.html') : Response.error()))))
  );
});
