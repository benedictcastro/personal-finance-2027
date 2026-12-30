/* global navigator, caches, document, console */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const base = '/personal-finance-2027/'
const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
}
const server = createServer(async (req, res) => {
  try {
    assert(req.url.startsWith(base))
    const relative = req.url.slice(base.length) || 'index.html'
    assert(/^((?:assets|logos)\/)?[\w.-]+$/.test(relative))
    const data = await readFile('dist/' + relative)
    res.writeHead(200, { 'content-type': types[extname(relative)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 375, height: 750 } })
  const page = await context.newPage()
  const url = 'http://127.0.0.1:' + server.address().port + base
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  const urls = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((x) => x.url))
    )
  )
  assert(urls.flat().every((v) => v.startsWith(url)))
  assert(urls.flat().some((v) => v.includes('pdf.worker')))
  await context.setOffline(true)
  await page.reload()
  await page.getByText('Explore demo').click({ timeout: 6000 })
  await page.getByText('₱64,652.35').waitFor({ timeout: 6000 })
  assert(await page.evaluate(() => document.querySelector('.hero') !== null))
  console.log('PASS', base, urls.flat().length, 'offline shell files, scoped URLs, offline demo loaded')
} finally {
  await browser?.close()
  server.close()
}
