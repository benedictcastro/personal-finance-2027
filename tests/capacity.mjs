/* global Buffer, console */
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
  const url = 'http://127.0.0.1:' + server.address().port + base
  for (const size of [10000, 50000]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const p = await context.newPage()
    p.setDefaultTimeout(120000)
    p.on('pageerror', (err) => console.error(err))
    const button = (name) => p.getByRole('button', { name, exact: true })
    const tap = async (name) => button(name).click()

    const input = Buffer.from(
      'date,description,amount,reference\n' +
        Array.from({ length: size }, (_, i) =>
          ['2025-03-09', 'TRANSPORT', '-' + (i + 1) + '.01', 'test-row-' + i].join(',')
        ).join('\n')
    )
    await p.goto(url)
    await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
    await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
    await tap('Create vault')
    await tap('Settings')
    await p.getByText('Import statement').click()
    let start = Date.now()
    await p
      .locator('input[type=file]')
      .setInputFiles({ name: 'fake.csv', mimeType: 'text/csv', buffer: input })
    await tap('Preview')
    await button('Confirm import').or(p.getByRole('alert')).waitFor()
    if (await p.getByRole('alert').count()) throw Error(await p.getByRole('alert').innerText())
    const preview = Date.now() - start
    start = Date.now()
    await tap('Confirm import')
    await p.getByRole('dialog').waitFor({ state: 'hidden' })
    const save = Date.now() - start
    await p.reload()
    await p.getByLabel('4-digit PIN', { exact: true }).fill('0381')
    start = Date.now()
    await tap('Unlock')
    await p.locator('.hero h1').waitFor()
    const load = Date.now() - start
    assert.equal(
      await p.locator('.hero h1').textContent(),
      '−₱' + ((size * (size + 1)) / 2 + size / 100).toLocaleString('en-US') + '.00'
    )
    await tap('History')
    await p.locator('.row').first().waitFor()
    start = Date.now()
    await p.getByRole('searchbox').fill('test-row-' + (size - 1))
    await p.getByText('Net −₱' + size.toLocaleString('en-US') + '.01').waitFor()
    const search = Date.now() - start
    await tap('Add')
    await p.getByLabel('Amount (PHP)').fill('1')
    start = Date.now()
    await tap('Save entry')
    await p.getByRole('status').waitFor()
    console.log(
      'Performance in milliseconds',
      JSON.stringify({ size, preview, save, load, search, add: Date.now() - start })
    )
    await context.close()
  }
} finally {
  await browser?.close()
  server.close()
}
