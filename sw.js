const version="c65f97d8c3ab311289b2b819c6f256cca801c7ba93d4df52b88636fdc0477085", paths=["./assets/files.worker-sFoaood1.js","./assets/index-CHoi4_aW.js","./assets/index-F-AZthZJ.css","./assets/pdf-CZ00bket.js","./assets/pdf.worker.min-CIqJB0yW.mjs","./assets/records.worker-DamejsR9.js","./icon-180.png","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./logos/cash.svg","./logos/gcash.png","./logos/gotyme.png","./logos/maribank.png","./logos/metrobank.png","./manifest.webmanifest"];
const prefix = 'finance:' + self.registration.scope
const bucket = prefix + version
const files = paths.map((p) => new URL(p, self.registration.scope).href)
self.addEventListener('install', (e) => {
  // Pages may still have a fresh HTTP cache entry for the previous index.html.
  const requests = files.map((url) => new Request(url, { cache: 'reload' }))
  e.waitUntil(caches.open(bucket).then((c) => c.addAll(requests)))
})
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== bucket) await caches.delete(key)
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  const url =
    e.request.url === self.registration.scope ? self.registration.scope + 'index.html' : e.request.url
  if (files.includes(url))
    e.respondWith(caches.open(bucket).then(async (c) => (await c.match(url)) || fetch(e.request)))
})
