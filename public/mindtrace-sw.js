/*
 * MindTrace AI service worker: one worker for the whole app.
 *
 * Served from public/, so it is the file behind /mindtrace-sw.js (the URL the client
 * entry point registers). It keeps everything the earlier practice worker cached, so
 * /offline still opens without a connection, and adds the main application shell.
 *
 * - "/" and "/offline" are network-first, with the cached copy as the offline fallback.
 * - Hashed build assets, icons and the public practice bank are cache-first.
 * - Every other /api/* request goes straight to the network: lessons, answers, history
 *   and Groq results are never cached here.
 */
const CACHE = 'mindtrace-app-v4';
const PRACTICE = ['screen.css', 'lesson.mjs', 'screen.mjs', 'sync.mjs'].map((name) => '/api/practice/' + name);
const SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  '/brand/mindtrace-mark.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  ...PRACTICE,
];
const PAGES = ['/', '/offline'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Activate only after the document and its exact script/style set are available.
      // A failed upgrade leaves the previous worker and its complete cache in control.
      .then(async (cache) => {
        await Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' }))));
        const html = await (await cache.match('/')).text();
        const assets = new Set(Array.from(html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g),
          match => match[1].replaceAll('&amp;', '&')));
        if (!assets.size) throw Error('Missing app assets');
        await Promise.all([...assets].map(url => cache.add(new Request(url, { cache: 'reload' }))));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE && (k.startsWith('mindtrace-practice-') || k.startsWith('mindtrace-shell-') || k.startsWith('mindtrace-app-')))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// The page sends the build assets it already loaded, so one online visit is enough.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        data.urls
          .filter((u) => typeof u === 'string')
          .map((u) => new URL(u, self.location.origin))
          .filter((u) => u.origin === self.location.origin && u.pathname.startsWith('/_next/static/'))
          .map((u) => cache.match(u.href).then((hit) => hit || cache.add(u.href).catch(() => undefined))),
      ),
    ),
  );
});

function fromCacheFirst(request) {
  return caches.open(CACHE).then(cache => cache.match(request)).then(
    (hit) =>
      hit ||
      fetch(request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      }),
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (PRACTICE.includes(url.pathname)) {
    event.respondWith(fromCacheFirst(url.pathname));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    const page = PAGES.includes(url.pathname) ? url.pathname : null;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && page) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(page, copy));
          }
          return res;
        })
        .catch(() => caches.open(CACHE).then(cache => cache.match(page || '/')).then((hit) => hit || Response.error())),
    );
    return;
  }

  const isAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/brand/') ||
    url.pathname === '/icon.png' ||
    url.pathname === '/manifest.webmanifest';
  if (isAsset) event.respondWith(fromCacheFirst(req));
});
