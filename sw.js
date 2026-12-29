const version="9ba0e77e8b0a17d2e160b6ba349654d89cda515a37a610cd20ed252a5466aacc", paths=["./assets/files.worker-sFoaood1.js","./assets/index-Dp1dPt49.css","./assets/index-HD2OZRej.js","./assets/pdf-CZ00bket.js","./assets/pdf.worker.min-CIqJB0yW.mjs","./icon-180.png","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest","./terraces.webp"];
const prefix = 'finance:' + self.registration.scope
const bucket = prefix + version
const files = paths.map((p) => new URL(p, self.registration.scope).href)
self.addEventListener('install', (e) => e.waitUntil(caches.open(bucket).then((c) => c.addAll(files))))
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
