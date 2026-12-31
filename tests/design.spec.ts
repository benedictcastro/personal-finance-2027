import { expect, test, type Page } from '@playwright/test'
const click = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' }).click()
test('local wallet marks, privacy, no scenic requests, and small-screen grid', async ({
  page: p,
}, info) => {
  const urls: string[] = []
  p.on('request', (r) => urls.push(r.url()))
  await p.goto('/')
  await click(p, 'Explore demo')
  await click(p, 'Wallet')
  for (const width of [320, 375, 390, 430]) {
    await p.setViewportSize({ width, height: 844 })
    const faces = p.locator('.accounts .face')
    await expect(faces).toHaveCount(5)
    const badges = faces.locator('.bank img')
    await expect(badges).toHaveCount(5)
    await badges.evaluateAll(async (els) =>
      Promise.all(els.map((el) => (el as HTMLImageElement).decode()))
    )
    const cells = await faces.evaluateAll((items) =>
      items.map((el) => ({
        x: el.getBoundingClientRect().x,
        y: el.getBoundingClientRect().y,
        overflows: el.scrollWidth > el.clientWidth + 1,
      }))
    )
    const nameLines = await faces.locator('.identity').evaluateAll((nodes) =>
      nodes.map((el) => {
        const range = document.createRange()
        range.selectNodeContents(el.firstChild!)
        // Font fallback can produce several text fragments on a single line.
        return {
          name: el.firstChild?.textContent,
          width: window.innerWidth,
          height: range.getBoundingClientRect().height,
          lineHeight: parseFloat(getComputedStyle(el).lineHeight),
        }
      })
    )
    for (const item of nameLines)
      expect(item.height, JSON.stringify(item)).toBeLessThan(item.lineHeight * 1.5)
    expect(cells[0].y).toBe(cells[1].y)
    expect(cells[0].x).toBeLessThan(cells[1].x)
    expect(cells.some((c) => c.overflows)).toBe(false)
    if (width <= 375) await p.screenshot({ path: info.outputPath('grid-' + width + '.png') })
  }
  await click(p, 'Hide amounts')
  expect(await p.locator('body').innerText()).not.toContain('₱')
  await click(p, 'Show amounts')
  await click(p, 'List view')
  await expect(p.locator('.list .face img')).toHaveCount(5)
  await click(p, 'Home')
  expect(await p.locator('.hero').evaluate((el) => getComputedStyle(el).backgroundImage)).not.toContain(
    'url('
  )
  expect(urls.some((u) => u.includes('terrace'))).toBe(false)
})
test('bills and loans persist through encrypted offline unlock, pause and resume', async ({
  page: p,
}, info) => {
  test.setTimeout(120000)

  await p.goto('/')
  for (const key of '03810381') await click(p, key)
  await click(p, 'Bills')
  const field = (name: string) => p.getByRole('dialog').locator('[name="' + name + '"]')
  await field('name').fill('Practice utility')
  await field('amount').fill('39.50')
  await field('frequency').selectOption('twice_monthly')
  await expect(field('frequency').locator('option:checked')).toHaveText('Bi-monthly (twice a month)')
  await field('wallet').selectOption('GCASH')
  await field('start').fill('2032-01-01')
  await field('due').fill('2032-01-19')
  await field('day1').fill('10')
  await field('day2').fill('25')
  await field('until').fill('2032-04-30')
  await field('notes').fill('Practice reminder')
  await expect(p.getByText(/Next due 2032-01-25/)).toBeVisible()
  await p.screenshot({ path: info.outputPath('bill-days.png') })
  await click(p, 'Save plan')
  await click(p, 'Debts')
  await p.screenshot({ path: info.outputPath('debt-form.png') })
  await click(p, 'New loan')
  await field('name').fill('Practice loan')
  await field('original').fill('140')
  await p.getByLabel('Interest calculation').selectOption('Free')
  await field('frequency').selectOption('weekly')
  await field('count').fill('4')
  await field('installment').fill('35')
  await field('start').fill('2032-01-01')
  await field('due').fill('2032-01-05')
  await p.getByText('Notes & reminders').click()
  await field('pause').check()
  await field('reminders').uncheck()
  await click(p, 'Preview schedule')
  await click(p, 'Save plan only')
  await expect(p.getByText('Awaiting proceeds')).toBeVisible()
  await click(p, 'Close')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await p.context().setOffline(true)
  await p.reload()
  for (const key of '0381') await click(p, key)
  await expect(p.locator('.hero h1')).toHaveText('₱0.00')
  await click(p, 'Debts')
  await expect(p.getByText('Weekly · Paused · Reminders off')).toBeVisible()
  await click(p, 'View details')
  await expect(p.getByText('Payment schedule · 4')).toBeVisible()
  await click(p, 'Resume')
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await click(p, 'Loans')
  await expect(p.getByText('Weekly · Planned · Reminders off')).toBeVisible()
  await click(p, 'Close')
  await click(p, 'Plan')
  await click(p, /^Recurring/)
  await expect(p.getByText(/Twice monthly · 10 & 25/)).toBeVisible()
  await expect(p.getByText('Practice reminder')).toBeVisible()
  await expect(p.getByText(/Next due · 2032-01-25/)).toBeVisible()
  await click(p, 'Pause')
  await click(p, /^Recurring/)
  await expect(p.getByText(/Twice monthly · 10 & 25 · Paused/)).toBeVisible()
  await click(p, 'Resume')
  await click(p, /^Recurring/)
  await expect(p.getByText(/Next due · 2032-01-25/)).toBeVisible()
})
