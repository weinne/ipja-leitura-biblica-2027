const CACHE = 'ipja-leitura-2027-v18';
const PATHS = ['./','./index.html','./manifest.webmanifest','./assets/fonts.css?v=18','./assets/app.css?v=18','./assets/app.js?v=18','./assets/crimson-pro.woff','./assets/ipja-sans.woff','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./assets/plan.json?v=12'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PATHS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ipja-leitura-2027-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); const update = caches.open(CACHE).then(c => c.put(event.request, copy)).catch(() => {}); event.waitUntil(update); }
    return response;
  }).catch(async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    if (event.request.mode === 'navigate') { const page = await caches.match('./index.html'); if (page) return page; }
    return new Response('Sem conexão', {status:503});
  }));
});
