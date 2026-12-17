// The build inserts the version and precache list from dist.
const VERSION = '__PAI_CACHE_VERSION__';
const PREFIX = 'pai-shell-' + encodeURIComponent(self.registration.scope) + '-';
const CACHE = PREFIX + VERSION;
const ROOT = new URL(self.registration.scope);
const HOME = new URL('index.html', ROOT).href;
const FILES = /* precache files */ [];
const SHELL = new Set(FILES.map(path => new URL(path, ROOT).href));

self.addEventListener('install', event => {
  // Keep the working cache when the new release cannot be fully downloaded.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    [...SHELL].map(url => new Request(url, { cache: 'reload' }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isHome = request.mode === 'navigate' && url.origin === ROOT.origin &&
    (url.pathname === ROOT.pathname || url.pathname === new URL(HOME).pathname);
  const key = isHome ? HOME : url.href;
  if (!SHELL.has(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(key)) ?? fetch(request);
  })());
});
