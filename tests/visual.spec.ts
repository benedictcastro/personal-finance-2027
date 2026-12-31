import { expect, test, type Page } from '@playwright/test'
const press = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
test('fictional screen gallery, privacy, targets and safe areas', async ({ page: p }, info) => {
  test.setTimeout(180000)
  const unexpected: string[] = [],
    errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1')
      unexpected.push(request.url())
  })
  const check = async (name: string) => {
    const issues = await p.evaluate(() => {
      const modal = document.querySelector('dialog[open]')
      const root = modal || document.documentElement
      const out: string[] = []
      if (!modal && document.querySelector('nav')) {
        const r = document.querySelector('nav')!.getBoundingClientRect()
        if (r.bottom > window.innerHeight + 1 || r.top < 0) out.push('dock outside viewport')
      }
      if (root.scrollWidth > root.clientWidth + 1)
        out.push('horizontal overflow ' + root.scrollWidth + '/' + root.clientWidth)
      for (const el of root.querySelectorAll<HTMLElement>('button,summary,select,input,textarea')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        if (r.width < 43.9 || r.height < 43.9 || r.left < -1 || r.right > window.innerWidth + 1)
          out.push([el.textContent?.substring(0, 30) || el.tagName, r.width, r.height, r.left].join(' '))
      }
      return out
    })
    expect.soft(issues, name).toEqual([])
  }
  const open = async () => {
    await p.goto('/')
    await p.locator('.pinBrand .art').evaluate((el: HTMLImageElement) => el.decode())
  }
  for (const scheme of ['light', 'dark'] as const) {
    await p.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await open()
    const snap = async (name: string) => {
      await check(name)
      await p.screenshot({ path: info.outputPath(scheme + '-' + name + '.png'), animations: 'disabled' })
    }
    await snap('01-welcome')
    await press(p, 'Explore demo')
    await expect(p.locator('.hero h1')).toBeVisible()
    await snap('02-home')
    await press(p, 'Wallet')
    await snap('03-wallet')
    await press(p, 'List view')
    await snap('04-list')
    await p.getByRole('button', { name: /^GCash Unverified/ }).click()
    await snap('05-detail')
    await press(p, 'Close')
    await press(p, 'Add')
    await snap('06-add')
    await press(p, 'Close')
    await press(p, 'Plan')
    await snap('07-plan')
    await press(p, 'History')
    await snap('08-history')
    await press(p, 'Calendar')
    await snap('09-calendar')
    await press(p, 'Review 1')
    await snap('10-review')
    await press(p, 'Close')
    await press(p, 'Home')
    await press(p, 'View reports')
    await snap('11-reports')
    await press(p, 'Close')
    await press(p, 'Settings')
    await snap('12-settings')
  }
  await p.addStyleTag({ content: ':root{--safe:34px} .shell{padding-top:47px!important}' })
  for (const width of [320, 375, 390, 430]) {
    await p.setViewportSize({ width, height: 844 })
    for (const size of [100, 200]) {
      await p.evaluate((s) => (document.documentElement.style.fontSize = s + '%'), size)
      for (const tab of ['Home', 'Wallet', 'Plan', 'History', 'Add']) {
        await press(p, tab)
        if (tab === 'Wallet') await press(p, 'Grid view')
        if (tab === 'History') await press(p, 'Calendar')
        await check([width, size, tab].join(' '))
        if (tab === 'Add') await press(p, 'Close')
      }
    }
  }
  await press(p, 'Home')
  await press(p, 'Hide amounts')
  for (const tab of ['Home', 'Wallet', 'Plan', 'History']) {
    await press(p, tab)
    expect(await p.locator('body').innerHTML()).not.toMatch(/₱|64,652|₱25,002|data:image/)
  }
  expect(errors).toEqual([])
  expect(unexpected).toEqual([])
})
