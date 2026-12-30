import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const press = (p: Page, name: string) => btn(p, name).click()
const demo = async (p: Page) => {
  await p.goto('/')
  await press(p, 'Explore demo')
  await expect(p.getByText('₱64,652.35')).toBeVisible()
}
const overflow = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  ).toBeLessThanOrEqual(0)
test('onboarding, demo, activity, nav, clean rendering and responsive layout', async ({
  page: p,
}, info) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await p.goto('/')
  await expect(p).toHaveTitle('Personal Finance 2027')
  await expect(btn(p, 'Create vault')).toBeVisible()
  await p.locator('.art').evaluate((el: HTMLImageElement) => el.decode())
  await p.screenshot({ path: info.outputPath('welcome.png') })
  await demo(p)
  await expect(p.locator('nav button')).toHaveCount(5)
  await expect(p.locator('.recent .row')).toHaveCount(3)
  await p.screenshot({ path: info.outputPath('home.png') })
  for (const width of [320, 375, 390, 430, 1024]) {
    await p.setViewportSize({ width, height: 844 })
    for (const name of ['Home', 'Wallet', 'Plan', 'History', 'Home', 'Settings']) {
      await press(p, name)
      await overflow(p)
    }
  }
  await p.setViewportSize({ width: 320, height: 640 })
  await p.addStyleTag({ content: 'html{font-size:21px}' })
  await press(p, 'Home')
  await overflow(p)
  await press(p, 'Hide amounts')
  await expect(p.getByText('₱64,652.35')).toHaveCount(0)
  await press(p, 'Show amounts')
  await p.getByText('Needs review · 1').click()
  await p.getByText('UNKNOWN_COUNTERPARTY').click()
  await press(p, 'Skip')
  await expect(p.getByText('Needs review · 0')).toBeVisible()
  await p.getByText('Fictional demo · Exit').click()
  await expect(btn(p, 'Create vault')).toBeVisible()
  expect(errors).toEqual([])
})
test('cash, verification, lock, backup, restore and offline reload', async ({ page: p }, info) => {
  await p.goto('/')
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  await press(p, 'Create vault')
  await press(p, 'Add')
  await p.getByLabel('Amount (PHP)').fill('12.34')
  await press(p, 'Save entry')
  await expect(p.locator('.hero h1')).toHaveText('−₱12.34')
  await press(p, 'Wallet')
  await p.getByRole('button', { name: /^Cash Unverified/ }).click()
  await p.getByText('Record cash count').click()
  await p.getByLabel('Actual balance (PHP)').fill('-12.34')
  await press(p, 'Compare & record')
  await expect(p.getByText(/^Verified /)).toBeVisible()
  await press(p, 'Settings')
  await p.getByText('Sync now').click()
  await expect(p.getByText('Not configured', { exact: true })).toBeVisible()
  await press(p, 'Close')
  await p.getByText('Appearance & preferences').click()
  await p.getByLabel('Theme').selectOption('dark')
  await press(p, 'Save preferences')
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
  const pending = p.waitForEvent('download')
  await p.getByRole('button', { name: /^Encrypted backup/ }).click()
  const code = await p.locator('.recoveryCode').innerText()
  await press(p, 'Download encrypted backup')
  await press(p, 'Close')
  const file = info.outputPath('synthetic.json')
  await (await pending).saveAs(file)
  expect(await readFile(file, 'utf8')).not.toContain('Expense')
  expect(await readFile(file, 'utf8')).not.toContain(code)
  await press(p, 'Lock now')
  await press(p, 'Restore backup')
  await p.locator('input[type=file]').setInputFiles(file)
  await p.getByLabel('Recovery code or passphrase').fill(code)
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  p.once('dialog', (d) => d.accept())
  await press(p, 'Restore vault')
  await expect(p.locator('.hero h1')).toHaveText('−₱12.34')
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.context().setOffline(true)
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.getByLabel('4-digit PIN', { exact: true }).fill('0381')
  await press(p, 'Unlock')
  await expect(p.locator('.hero h1')).toHaveText('−₱12.34')
})
test('CSV, XLSX, review and safe repeat', async ({ page: p }) => {
  await demo(p)
  await press(p, 'Settings')
  for (const file of ['sample.csv', 'sample.xlsx']) {
    await p.getByText('Import statement').click()
    await p.locator('input[type=file]').setInputFiles('fixtures/' + file)
    await press(p, 'Preview')
    if (file.endsWith('csv')) {
      await expect(p.getByText(/2 new sources/)).toBeVisible()
      await press(p, 'Confirm import')
    } else {
      await expect(p.getByText(/0 new sources/)).toBeVisible()
      await press(p, 'Cancel')
    }
  }
  await press(p, 'Home')
  await expect(p.locator('.hero h1')).toHaveText('₱64,527.10')
})
test('unsupported and encrypted PDF text extraction', async ({ page: p }) => {
  await demo(p)
  await press(p, 'Settings')
  await p.getByText('Import statement').click()
  const input = p.locator('input[type=file]')
  await input.setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('invalid'),
  })
  await expect(p.getByRole('alert')).toBeVisible()
  p.once('dialog', (d) => d.accept('fictional'))
  await input.setInputFiles('fixtures/locked.pdf')
  await expect(p.getByLabel('Extracted PDF')).toHaveValue(/TRANSPORT/, { timeout: 12000 })
})
test('budget and report export', async ({ page: p }) => {
  await demo(p)
  await press(p, 'Plan')
  await p.getByRole('button', { name: /^Budgets/ }).click()
  await p.getByLabel('Name', { exact: true }).fill('Test')
  await p.getByLabel('Amount', { exact: true }).fill('300')
  await press(p, 'Save plan')
  await expect(p.getByText('Over budget')).toBeVisible()
  await p.getByText('Reports & exports').click()
  const pending = p.waitForEvent('download')
  p.once('dialog', (d) => d.accept())
  await press(p, 'Export reports CSV')
  expect((await pending).suggestedFilename()).toBe('Summary.csv')
})
test('transfer, fee, edit, undo and locked period rollback', async ({ page: p }) => {
  await demo(p)
  await press(p, 'Add')
  await press(p, 'Transfer')
  await p.getByLabel('Amount (PHP)').fill('125')
  await p.getByText('Details & options').click()
  await p.getByLabel('Separate fee').fill('5')
  await press(p, 'Save entry')
  await expect(p.locator('.hero h1')).toHaveText('₱64,647.35')
  await p.getByText('Bank charges').click()
  await press(p, 'Edit')
  await p.getByLabel('Amount (PHP)').fill('7')
  await press(p, 'Save changes')
  await expect(p.locator('.hero h1')).toHaveText('₱64,645.35')
  await p.getByText('Bank charges').click()
  p.once('dialog', (d) => d.accept())
  await press(p, 'Reverse entry')
  await expect(p.locator('.hero h1')).toHaveText('₱64,652.35')
  await press(p, 'Wallet')
  await p.getByRole('button', { name: /^Cash Unverified/ }).click()
  await p.getByText('Record cash count').click()
  await p.getByLabel('Actual balance (PHP)').fill('1790')
  await press(p, 'Compare & record')
  await expect(p.getByText(/^Verified /)).toBeVisible()
  await press(p, 'Add')
  await p.getByLabel('Amount (PHP)').fill('42')
  await press(p, 'Save entry')
  await expect(p.getByRole('alert')).toContainText('Reopen')
  await press(p, 'Close')
  await press(p, 'Home')
  await expect(p.locator('.hero h1')).toHaveText('₱64,652.35')
})
test.describe('Gmail simulation', () => {
  test.use({ serviceWorkers: 'block' })
  test('mock Google consent and read-only alert to review', async ({ page: p }) => {
    const requests: string[] = []
    await p.route('https://accounts.google.com/gsi/client', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: "window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'mock',scope:opts.scope,expires_in:3600})})}}}",
      })
    )
    await p.route('https://gmail.googleapis.com/**', (route) => {
      requests.push(route.request().method())
      const url = route.request().url()
      const json = url.includes('?format=metadata')
        ? {
            payload: {
              headers: [
                { name: 'From', value: 'alerts@example.org' },
                { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass' },
              ],
            },
          }
        : url.includes('?format=full')
          ? {
              internalDate: String(Date.now()),
              payload: {
                mimeType: 'text/plain',
                body: { data: Buffer.from('Paid PHP 10.00 ref: abcde').toString('base64') },
              },
            }
          : { messages: [{ id: 'mock1' }] }
      return route.fulfill({ json })
    })
    await p.goto('/')
    await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
    await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
    await press(p, 'Create vault')
    await press(p, 'Settings')
    await p.getByText('Sync now').click()
    await p.getByLabel('OAuth client ID').fill('example.apps.googleusercontent.com')
    await p.getByLabel('Exact sender').fill('alerts@example.org')
    await press(p, 'Add or update sender & reset sync')
    await press(p, 'Load Google sign-in')
    await press(p, 'Connect Gmail')
    await expect(p.getByRole('status')).toContainText('1 new', { timeout: 10000 })
    expect(requests).toEqual(['GET', 'GET', 'GET'])
    await press(p, 'Close')
    await press(p, 'Home')
    await expect(p.getByText('Needs review · 1')).toBeVisible()
    await expect(p.locator('.hero h1')).toHaveText('₱0.00')
  })
})
