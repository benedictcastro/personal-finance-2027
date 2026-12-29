const version="9d3321980f37f6d4286f2e9456729c9d87b17cd3fb7714da914b9b775188f5bd", paths=["./assets/files.worker-sFoaood1.js","./assets/index-ZgYcP_kU.css","./assets/index-fGJSfLYj.js","./assets/pdf-CZ00bket.js","./assets/pdf.worker.min-CIqJB0yW.mjs","./assets/records.worker-DHuftyDF.js","./icon-180.png","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest","./terraces.webp"];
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
