import { expect, test, type Page } from '@playwright/test'
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const field = (p: Page, label: string) => p.getByLabel(label, { exact: true })
async function setup(p: Page, pin: string) {
  await field(p, 'New 4-digit PIN').fill(pin)
  await field(p, 'Confirm PIN').fill(pin)
}
test('numeric PIN, mismatch, rotation, offline login, no passphrase on restart', async ({
  page: p,
}, info) => {
  test.setTimeout(90000)
  await p.goto('/')
  await click(p, '0')
  await p.keyboard.type('Ab-')
  await expect(p.locator('.pinDots .filled')).toHaveCount(1)
  await click(p, 'Delete digit')
  await expect(p.locator('.pinDots .filled')).toHaveCount(0)
  for (const key of '0034') await click(p, key)
  await expect(p.getByText('Confirm your PIN')).toBeVisible()
  await p.keyboard.type('0012')
  await expect(p.getByRole('alert')).toContainText('do not match')
  for (const key of '00120012') await click(p, key)
  await click(p, 'Settings')
  await click(p, 'Change PIN')
  await field(p, 'Current PIN').fill('8888')
  await setup(p, '3210')
  await click(p, 'Save PIN')
  await expect(p.getByRole('alert')).toContainText('Incorrect PIN')
  await field(p, 'Current PIN').fill('0012')
  await click(p, 'Save PIN')
  await expect(p.getByText('Enter your PIN')).toBeVisible()
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await p.context().setOffline(true)
  await p.reload()
  await expect(p.locator('.pinDots i')).toHaveCount(4)
  await expect(p.locator('input')).toHaveCount(0)
  await p.screenshot({ path: info.outputPath('unlock.png') })
  for (const key of '0012') await click(p, key)
  await expect(p.getByRole('alert')).toContainText('Incorrect PIN')
  for (const key of '3210') await click(p, key)
  await expect(p.locator('.hero')).toBeVisible()
})
test('wrong attempts survive reload and enforce a delay without erasing data', async ({ page: p }) => {
  await p.goto('/')
  for (const key of '01490149') await click(p, key)
  await click(p, 'Settings')
  await click(p, 'Lock now')
  for (let i = 0; i < 5; i++) {
    for (const key of '4444') await click(p, key)
    await expect(p.locator('.pinDots .filled')).toHaveCount(0)
  }
  await expect(p.getByRole('alert')).toContainText('30 seconds')
  await p.reload()
  for (const key of '0149') await click(p, key)
  await expect(p.getByRole('alert')).toContainText('Too many attempts')
  await expect(p.locator('.hero')).toHaveCount(0)
})
test('help, recovery and compact keypad on a touch screen', async ({ page: p }, info) => {
  await p.goto('/')
  await click(p, 'Need help?')
  await expect(p.getByRole('dialog')).toBeVisible()
  await click(p, 'Close')
  for (const key of '01230123') await click(p, key)
  await click(p, 'Settings')
  await click(p, 'Lock now')
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await expect(p.getByText('Enter your PIN')).toBeVisible()
    const size = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ])
    expect(size).toEqual([width, height])
    if (width === 320) await p.screenshot({ path: info.outputPath('compact.png') })
  }
  await p.setViewportSize({ width: 390, height: 844 })
  for (const digit of '01') await p.getByRole('button', { name: digit, exact: true }).tap()
  await expect(p.locator('.pinDots .filled')).toHaveCount(2)
  await p.screenshot({ path: info.outputPath('entry.png') })
  await click(p, 'Forgot PIN?')
  const download = p.waitForEvent('download')
  await click(p, 'Export encrypted vault')
  expect((await download).suggestedFilename()).toContain('backup')
  await click(p, 'Close')
  await expect(p.locator('.pinDots .filled')).toHaveCount(0)
  await p.keyboard.type('0123')
  await expect(p.locator('.hero')).toBeVisible()
})
