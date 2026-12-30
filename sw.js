const version="71bdac08e2d8beb197ba08edeedca3903c718732bb00bda2565b428b12b14692", paths=["./assets/files.worker-sFoaood1.js","./assets/index-CwDnBqqJ.css","./assets/index-DX6tWhXN.js","./assets/pdf-CZ00bket.js","./assets/pdf.worker.min-CIqJB0yW.mjs","./assets/records.worker-Cui6AZFT.js","./icon-180.png","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./logos/cash.svg","./logos/gcash.png","./logos/gotyme.png","./logos/maribank.png","./logos/metrobank.png","./manifest.webmanifest"];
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
