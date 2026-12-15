// Kansart — sekin internetda ham tez ochilishi uchun kesh.
// Sahifa: internet bo'lsa doim eng yangi versiya (4 soniya kutadi), bo'lmasa keshdan ochiladi.
const CACHE = 'kansart-v4';
const CORE = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-icon.png'];
const OK_HOSTS = [self.location.host, 'telegram.org', 'unpkg.com'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).catch(() => {})); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kansart-') && k !== CACHE) await caches.delete(k); // shu domendagi boshqa ilovalarga tegmaymiz
  await self.clients.claim();
})()); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || !OK_HOSTS.includes(url.host)) return; // API so'rovlari keshlanmaydi
  const isPage = req.mode === 'navigate' || (url.host === self.location.host && /\/(index\.html)?$/.test(url.pathname));
  const key = isPage ? new Request(new URL('./', self.location).href) : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key);
    const net = (isPage ? fetch(key.url, { cache: 'no-store', credentials: 'same-origin' }) : fetch(req))
      .then(async res => { if (res && res.ok) await cache.put(key, res.clone()); return res; }).catch(() => null);
    if (isPage && cached) {  // sahifa: avval tarmoq (4 soniya), sekin bo'lsa kesh
      const old = await cached.clone().text();
      const fast = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 4000))]);
      if (fast && fast.ok) return fast;
      e.waitUntil(net.then(async res => {  // keshdan ochildi: yangisi kelgach "Yangilash" tugmasi
        if (res && res.ok && (await res.clone().text()) !== old) for (const c of await self.clients.matchAll()) c.postMessage('updated');
      }));
      return cached;
    }
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || new Response("Internet yo'q", { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
