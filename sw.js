// Saves every file on the phone, then answers from that copy. Your progress is in
// IndexedDB, which this file never opens, so updates cannot erase it.
const VERSION = '1.0-b482678';
const PREFIX = 'last-layer-files-';
const CACHE = PREFIX + VERSION;
// Every file with a fingerprint of its contents. Pictures have none, because sending
// them around can add harmless labels; they only have to be there.
const SUMS = {
  "./": "ea2e5cae112cd260",
  "algs.js": "a4c70c11289a5744",
  "app.css": "ff9a90931fa21b3d",
  "app.js": "350da0b24d095afe",
  "cases.js": "d764a6b35892dcf2",
  "chart.js": "e22e375446fe8bac",
  "clock.js": "953ffd4f8976e722",
  "cube.js": "e78ae01409284b92",
  "draw.js": "30ab497d14a6d5f1",
  "engine.js": "fded94dfff0407fe",
  "icon-180.png": "",
  "icon-192.png": "",
  "icon-512.png": "",
  "icon-maskable-512.png": "",
  "index.html": "ea2e5cae112cd260",
  "learn.js": "49915f798913a2d6",
  "manifest.webmanifest": "43c98e8a832166a8",
  "offline.js": "b3e0c7affbca6f58",
  "parts.js": "165865d757ac9dce",
  "practice.js": "b6a415e55cc66081",
  "rescue.js": "00e19e374010e5b4",
  "scramble.js": "9ba9ea223cfbf8e8",
  "settings.js": "1d801dd730d88f23",
  "solver.js": "bfd5668f34255543",
  "srs.js": "2b42de9d30cf0426",
  "stats.js": "e58b3840e610cb12",
  "store.js": "87a75a8a1b2b23c5",
  "timer.js": "c9aa07f1a2741f3e",
  "ui.js": "5ee9965bd74b223d",
  "worker.js": "d07300e78b589ca2"
};
const FILES = Object.keys(SUMS);
const url = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), updating = !!self.registration.active;
  try { // all or nothing: one missing or half-updated file and the old version stays
    await Promise.all(FILES.map(async (f) => {
      const r = await fetch(url(f) + '?v=' + VERSION, { cache: 'reload' });
      if (!r.ok) throw new Error(f + ' ' + r.status);
      const body = await r.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
      if (updating && SUMS[f] && sum !== SUMS[f]) throw new Error(f + ' is still the old copy');
      await cache.put(url(f), new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'text/plain' } }));
    }));
  } catch (err) { await caches.delete(CACHE); throw err; }
  if (!self.registration.active) await self.skipWaiting(); // first install only; updates wait for your tap
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(r, { ignoreSearch: true, ignoreVary: true }) || (r.mode === 'navigate' && await cache.match(url('./')));
    return hit || fetch(r);
  })());
});
self.addEventListener('message', (e) => {
  if (e.data === 'switch') self.skipWaiting();
  if (e.data === 'check') e.waitUntil((async () => {
    const cache = await caches.open(CACHE), missing = [];
    for (const f of FILES) if (!(await cache.match(url(f), { ignoreVary: true }))) missing.push(f);
    e.ports[0].postMessage({ version: VERSION, files: FILES.length, missing });
  })());
});
