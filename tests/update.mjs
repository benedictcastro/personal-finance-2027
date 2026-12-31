/* global navigator, process, console, caches, location, URL */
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
let files = process.argv[2]
assert(files, 'Pass the path to a previously built v1, v2.0, v2.1 or v2.2 dist folder.')
const server = createServer(async (req, res) => {
  try {
    assert(req.url.startsWith(base))
    const relative = req.url.slice(base.length) || 'index.html'
    assert(/^((?:assets|logos)\/)?[\w.-]+$/.test(relative))
    const data = await readFile(files + '/' + relative)
    res.writeHead(200, {
      'content-type': types[extname(relative)] || 'application/octet-stream',
      // Match the ten-minute browser cache lifetime on GitHub Pages.
      'cache-control': 'public, max-age=600',
    })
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
  const url = 'http://127.0.0.1:' + server.address().port + base
  const first = await context.newPage()
  context.setDefaultTimeout(12000)
  const pass = 'fictional same-scope update'
  await first.goto(url)
  await first.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  const legacy = (await first.getByLabel('Passphrase', { exact: true }).count()) > 0
  if (legacy) await first.getByLabel('Passphrase', { exact: true }).fill(pass)
  else {
    await first.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
    await first.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  }
  await first.getByRole('button', { name: 'Create vault' }).click()
  await first.getByRole('button', { name: 'Add', exact: true }).click()
  await first.getByLabel('Amount (PHP)').fill('12.34')
  await first.getByRole('button', { name: 'Save entry' }).click()
  await first.getByText('−₱12.34', { exact: true }).first().waitFor()
  files = 'dist'
  await first.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.update()
  })
  await first.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
  await first.close()
  const page = await context.newPage()
  await page.waitForTimeout(600)
  await page.goto(url)
  await page.getByRole('button', { name: legacy ? 'Export encrypted vault' : 'Forgot PIN?' }).waitFor()
  await page.waitForFunction(async () => (await caches.keys()).length === 1)
  assert(
    await page.evaluate(
      async () => !!(await caches.match(new URL('./logos/gcash.png', location.href).href))
    )
  )
  if (legacy) {
    await page.getByLabel('Current passphrase').fill(pass)
    await page.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
    await page.getByLabel('Confirm PIN', { exact: true }).fill('0381')
    await page.getByRole('button', { name: 'Set PIN and unlock' }).click()
  } else {
    for (const key of '0381') await page.getByRole('button', { name: key, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Plan', exact: true }).waitFor()
  assert.equal(await page.locator('.hero h1').innerText(), '−₱12.34')
  await context.setOffline(true)
  await page.reload()
  for (const key of '0381') await page.getByRole('button', { name: key, exact: true }).click()
  await page.locator('.hero h1').waitFor()
  assert.equal(await page.locator('.hero h1').innerText(), '−₱12.34')
  console.log('PASS same-scope upgrade to v2.3, logo cache and second offline unlock')
} finally {
  await browser?.close()
  server.close()
}
