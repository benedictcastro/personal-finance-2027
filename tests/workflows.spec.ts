import { expect, test, type Page } from '@playwright/test'
import { blank, post } from '../src/domain'
import { create, seal, type Envelope } from '../src/vault'
const pass = 'synthetic-browser-upgrade'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const press = (p: Page, name: string) => button(p, name).click()
async function start(p: Page) {
  await p.goto('/')
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  await press(p, 'Create vault')
  await expect(p.locator('.hero')).toBeVisible()
}
async function stored(p: Page, file?: Envelope) {
  return p.evaluate(
    async (value) =>
      new Promise<Envelope>((resolve, reject) => {
        const open = indexedDB.open('personal-finance-2027')
        open.onsuccess = () => {
          const tx = open.result.transaction('sealed', 'readwrite'),
            store = tx.objectStore('sealed')
          if (value) store.put(value, 'owner')
          const read = store.get('owner')
          tx.oncomplete = () => {
            open.result.close()
            resolve(read.result)
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
    file
  )
}
test('migrate in place, fail atomically on storage error and reject tampered restore', async ({
  page: p,
}) => {
  test.setTimeout(90000)
  const d = blank()
  post(d, {
    date: '2025-01-01',
    kind: 'Expense',
    wallet: 'CASH',
    reference: '',
    merchant: 'synthetic only',
    amount: 1801,
    category: 'Food',
  })
  const session = (await create(pass)).session
  const value = JSON.parse(JSON.stringify(d))
  value.version = 2
  for (const k of ['series', 'templates', 'categories', 'debts', 'notes']) delete value[k]
  const old = await seal(session, value)
  await p.goto('/')
  await expect(button(p, 'Create vault')).toBeVisible()
  await stored(p, old)
  await p.reload()
  await expect(button(p, 'Export encrypted vault')).toBeVisible()
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      const result = put.apply(this, args)
      this.transaction.abort()
      return result
    }
  })
  await p.getByLabel('Current passphrase').fill(pass)
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  await press(p, 'Set PIN and unlock')
  await expect(p.getByRole('alert')).toBeVisible()
  expect(await stored(p)).toEqual(old)
  await p.reload()
  await p.getByLabel('Current passphrase').fill(pass)
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  await press(p, 'Set PIN and unlock')
  await expect(p.locator('.hero h1')).toHaveText('−₱18.01')
  const migrated = await stored(p)
  expect(migrated.iv).not.toEqual(old.iv)
  expect(JSON.stringify(migrated)).not.toContain('synthetic only')
  await press(p, 'Settings')
  await press(p, 'Lock now')
  await press(p, 'Restore backup')
  await p.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...old, cipher: old.cipher.slice(4) })),
  })
  await p.getByLabel('Recovery code or passphrase').fill(pass)
  await p.getByLabel('New 4-digit PIN', { exact: true }).fill('0381')
  await p.getByLabel('Confirm PIN', { exact: true }).fill('0381')
  await press(p, 'Restore vault')
  await expect(p.getByRole('alert')).toContainText('Nothing changed')
  expect(await stored(p)).toEqual(migrated)
  await press(p, 'Back')
  await p.getByLabel('4-digit PIN', { exact: true }).fill('0381')
  await press(p, 'Unlock')
  await expect(p.locator('.hero')).toBeVisible()
  expect(await stored(p)).toEqual(migrated)
})
test('failed write retries only once, keypad, template, privacy, undo and two submits', async ({
  page: p,
}) => {
  await start(p)
  const original = await stored(p)
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Synthetic quota failure', 'QuotaExceededError')
    }
  })
  await press(p, 'Add')
  for (const k of ['1', '2', '.', '3', '4']) await press(p, k)
  await press(p, 'Save entry')
  await expect(p.getByRole('alert')).toContainText('storage')
  expect(await stored(p)).toEqual(original)
  await p.getByText('Details & options').click()
  await p.getByLabel('Keep as a repeat template').check()
  await button(p, 'Save entry').evaluate((b: HTMLButtonElement) => {
    b.click()
    b.click()
  })
  await expect(p.locator('.hero h1')).toHaveText('−₱12.34')
  await press(p, 'Add')
  await p.getByText('Type a sentence or repeat').click()
  await p.locator('details[open]').getByRole('button', { name: 'Other', exact: true }).click()
  await expect(p.getByLabel('Amount (PHP)')).toHaveValue('12.34')
  await press(p, 'Close')
  await press(p, 'Undo')
  await expect(p.locator('.hero h1')).toHaveText('₱0.00')
})
test('long press wallet, keyboard reorder, persistent list and label', async ({ page: p }) => {
  await start(p)
  await press(p, 'Wallet')
  const first = p.locator('.face').first()
  await expect(first).toContainText('Not set')
  const box = (await first.boundingBox())!
  await p.mouse.move(box.x + 20, box.y + 18)
  await p.mouse.down()
  await p.waitForTimeout(520)
  await p.mouse.up()
  await expect(p.getByRole('dialog')).toHaveAccessibleName('Wallet options')
  await button(p, 'Move down').press('Enter')
  await expect(p.getByText('Position 2 of 5')).toBeVisible()
  await p.getByLabel('Display name').fill('Long fictional savings account')
  await press(p, 'Save wallet')
  await press(p, 'List view')
  await expect(p.locator('.accounts.list')).toBeVisible()
  await p.reload()
  await p.getByLabel('4-digit PIN', { exact: true }).fill('0381')
  await press(p, 'Unlock')
  await press(p, 'Wallet')
  await expect(p.locator('.accounts.list .face').nth(1)).toContainText('Long fictional savings account')
  await expect(first).toContainText('GCash')
  await first.click()
  await p.getByRole('button', { name: /^Opening balance/ }).click()
  await p.getByLabel('Amount (PHP)').fill('-9999999999.99')
  await press(p, 'Save entry')
  await expect(first).toContainText('−₱9,999,999,999.99')
  await press(p, 'Grid view')
  await p.setViewportSize({ width: 320, height: 690 })
  expect(await first.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
})
test('draft to history, day totals and retained filters, linked installment, recurring plans', async ({
  page: p,
}) => {
  await p.goto('/')
  await press(p, 'Explore demo')
  await press(p, 'Add')
  await p.getByText('Type a sentence or repeat').click()
  await p.getByLabel('Local draft').fill('Lunch 150 cash')
  await press(p, 'Preview draft')
  await expect(p.getByLabel('Amount (PHP)')).toHaveValue('150.00')
  await press(p, 'Save entry')
  await expect(p.locator('.hero h1')).toHaveText('₱64,502.35')
  await press(p, 'History')
  await p.getByText(/Filters ·/).click()
  await p.getByLabel('Source').selectOption('Manual')
  await p.getByRole('combobox', { name: 'Wallet', exact: true }).selectOption('CASH')
  await p.getByLabel('From', { exact: true }).fill('2027-01-23')
  await press(p, 'Calendar')
  await p.getByRole('button', { name: /2027-01-23 1 entries/ }).click()
  await expect(p.getByText('Net −₱150.00')).toBeVisible()
  await p.getByRole('button', { name: /Lunch/ }).click()
  await press(p, 'Edit')
  await p.getByLabel('Amount (PHP)').fill('175')
  await press(p, 'Save changes')
  await expect(p.getByText('Net −₱175.00')).toBeVisible()
  await press(p, 'Plan')
  await p.getByRole('button', { name: /^Recurring/ }).click()
  await p.getByLabel('Name', { exact: true }).fill('Cinema')
  await p.getByLabel('Amount', { exact: true }).fill('105')
  await p.getByLabel('First scheduled date').fill('2027-01-31')
  await press(p, 'Create schedule')
  await p.getByRole('button', { name: /^Bills Utilities/ }).click()
  await expect(p.getByRole('dialog').getByText('Cinema')).toBeVisible()
  await press(p, 'Close')
  await p.getByRole('button', { name: /^Debts & cards/ }).click()
  await p.getByLabel('Account type').selectOption('Card')
  await p.getByLabel('Counterparty or label').fill('Demo credit')
  await p.getByLabel('Monthly payments').fill('2')
  await press(p, 'Save schedule')
  await p.getByRole('button', { name: /^Debts & cards/ }).click()
  await press(p, 'Card purchase')
  await p.getByLabel('Amount (PHP)').fill('300')
  await press(p, 'Save entry')
  await p.getByRole('button', { name: /^Debts & cards/ }).click()
  await expect(p.getByText('Payment schedule · 2')).toBeVisible()
})

test('filtered summary agrees with category line export and report masking clears the sheet', async ({
  page: p,
}) => {
  await p.goto('/')
  await press(p, 'Explore demo')
  await press(p, 'View reports')
  await p.getByRole('combobox', { name: 'Wallet' }).selectOption('GCASH')
  await p.getByRole('combobox', { name: 'Category' }).selectOption('Dining')
  await expect(p.locator('dialog .bar').nth(1)).toContainText('₱250.00')
  const pending = p.waitForEvent('download')
  p.once('dialog', (dialog) => dialog.accept())
  await press(p, 'Export reports CSV')
  const file = await (await pending).path()
  const { readFile } = await import('node:fs/promises')
  const csv = await readFile(file, 'utf8')
  expect(csv).toContain('2027-01-01 – 2027-01-31 · PHP · GCash · Dining')
  expect(csv).toContain('"Summary","Expenses","250.00"')
  await p.getByRole('dialog').getByRole('button', { name: 'Hide amounts' }).click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  expect(await p.locator('body').innerHTML()).not.toContain('₱')
})
test.describe('restricted OAuth simulation', () => {
  test.use({ serviceWorkers: 'block' })
  test('partial sync and quota error preserve cursor, retry succeeds then revoke and forget', async ({
    page: p,
  }) => {
    let fail = true
    await p.route('https://accounts.google.com/gsi/client', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: "window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'fictional',scope:o.scope,expires_in:999})}),revoke:(t,f)=>{document.title='Revoked';f()}}}}",
      })
    )
    await p.route('https://gmail.googleapis.com/**', (route) => {
      const url = route.request().url()
      if (url.includes('pageToken=next') && fail) return route.fulfill({ status: 429, json: {} })
      const json = url.includes('pageToken=next')
        ? {}
        : url.includes('format=metadata')
          ? {
              payload: {
                headers: [
                  { name: 'From', value: 'fake@example.org' },
                  { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass' },
                ],
              },
            }
          : url.includes('format=full')
            ? {
                internalDate: String(Date.now()),
                payload: {
                  mimeType: 'text/plain',
                  body: { data: Buffer.from('Paid PHP 7.00 ref: abcde').toString('base64') },
                },
              }
            : { messages: [{ id: 'fakemail' }], nextPageToken: 'next' }
      return route.fulfill({ json })
    })
    await start(p)
    await press(p, 'Settings')
    await p.getByText('Sync now').click()
    await p.getByLabel('OAuth client ID').fill('example.apps.googleusercontent.com')
    await p.getByLabel('Exact sender').fill('fake@example.org')
    await press(p, 'Add or update sender & reset sync')
    await press(p, 'Load Google sign-in')
    await press(p, 'Connect Gmail')
    await expect(p.getByRole('status')).toContainText('quota')
    await expect(p.getByRole('dialog')).toContainText('Never synced')
    await expect(p.getByRole('dialog')).toContainText('0 to review')
    fail = false
    await press(p, 'Sync now')
    await expect(p.getByRole('status')).toContainText('1 new')
    await press(p, 'Disconnect & request revocation')
    await expect(p).toHaveTitle('Revoked')
    await press(p, 'Forget settings')
    await expect(p.getByRole('dialog')).toHaveCount(0)
    expect(JSON.stringify(await stored(p))).not.toMatch(/fictional|fake@example/)
  })
})

test('wallet pocket, local icon, grouping, keyboard focus return and hidden Home section', async ({
  page: p,
}) => {
  const pressButton = (name: string) => press(p, name)
  await p.setViewportSize({ width: 320, height: 780 })
  await p.goto('/')
  await pressButton('Explore demo')
  await pressButton('Wallet')
  await pressButton('New wallet')
  await p.getByLabel('Name', { exact: true }).fill('Pocket sample')
  await p.locator('[name="type"]').selectOption('Savings pocket')
  await p.locator('[name="parent"]').selectOption('GOTYME')
  await pressButton('Add wallet')
  await expect(p.locator('.face')).toHaveCount(6)
  await pressButton('Pocket sample options')
  await p.locator('[name="icon"]').setInputFiles('public/icon-180.png')
  await p.locator('[name="group"]').fill('Sinking funds')
  await pressButton('Save wallet')
  await expect(p.locator('.face img[src^="data:image/"]')).toHaveCount(1)
  await pressButton('Group')
  await expect(p.getByRole('heading', { name: 'Sinking funds' })).toBeVisible()
  const pocket = p.getByRole('button', { name: /^Pocket sample Unverified/ })
  await pocket.focus()
  await p.keyboard.press('Enter')
  await expect(p.getByRole('dialog')).toContainText('Inside GoTyme')
  await p.keyboard.press('Escape')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await expect(pocket).toBeFocused()
  await pressButton('Add')
  await pressButton('Transfer')
  await p.locator('select[name=wallet]').selectOption('GOTYME')
  await p.locator('select[name=to]').selectOption({ label: 'Pocket sample' })
  await p.getByLabel('Amount (PHP)').fill('100')
  await pressButton('Save entry')
  await expect(pocket).toContainText('₱100.00')
  await expect(p.locator('.band')).toContainText('₱64,652.35')
  await pressButton('Home')
  await pressButton('Customize Home')
  await p.getByLabel('Spending', { exact: true }).uncheck()
  await pressButton('Close')
  await expect(p.getByRole('heading', { name: 'Spending' })).toHaveCount(0)
})
