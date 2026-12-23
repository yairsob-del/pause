// Offline copy of the whole app. Raise VERSION with every release, or phones keep the old files.
// Raise the same number after the file names in index.html and install.html, so a browser never mixes two releases.
const VERSION = 'pause-22';
const FILES = ['./', 'style.css', 'rubik-hebrew.woff2', 'rubik-latin.woff2', 'content.js', 'logic.js', 'sea.js', 'ui.js', 'flow.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(VERSION);
  // GitHub serves old copies for up to ten minutes after a release. A new address skips them, or they would be kept for good.
  await cache.addAll(FILES.map(file => new Request(`${file}?${VERSION}`, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  // Other sites under the same github.io address share this cache storage, so only touch our own.
  const old = (await caches.keys()).filter(key => key.startsWith('pause-') && key !== VERSION);
  await Promise.all(old.map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    return await cache.match(event.request, { ignoreSearch: true }) || fetch(event.request);
  })());
});
