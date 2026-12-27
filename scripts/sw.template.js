// Keeps the web app on the device. scripts/web-app.mjs fills in the three values below.
const CACHE = 'kinroot-' + '__VERSION__';
const FILES = ['__FILES__'];
const PUBLIC_PAGES = ['__PUBLIC_PAGES__'];

/** The home page, made to draw whichever page was asked for instead of expecting its own content. */
async function anyPage(home) {
  const headers = new Headers(home.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  const page = (await home.text())
    .replace('__EXPO_ROUTER_HYDRATE__=true', '__EXPO_ROUTER_HYDRATE__=false')
    // The home page's own title is for search results, and would show for a moment on every page.
    .replace(/<title>[^<]*<\/title>/, '<title>Kinroot</title>');
  return new Response(page, { headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // All or nothing: if one file fails, the version from before stays in use.
      .then(async (cache) => {
        await cache.addAll(FILES.map((path) => new Request(path, { cache: 'no-cache' })));
        await cache.put('/', await anyPage(await cache.match('/')));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('kinroot-') && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Household data comes from another address and always goes to the network.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // An address with a file name, such as /robots.txt, is a file and not a page of the app.
    if (/\.[a-z0-9]+$/i.test(url.pathname)) return;
    // The pages in landing/ aren't part of the app.
    if (PUBLIC_PAGES.includes(url.pathname.replace(/\/$/, ''))) return;
    event.respondWith(caches.match('/', { cacheName: CACHE }).then((page) => page ?? fetch(request)));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName: CACHE }).then((file) => file ?? fetch(request)));
  }
});
