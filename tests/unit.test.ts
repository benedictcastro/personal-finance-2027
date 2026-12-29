import { test, expect, vi, afterEach } from 'vitest'
import { demo } from '../src/demo'
import controls from '../fixtures/expected_results.json'
import {
  balance,
  blank,
  cents,
  day,
  difference,
  lines,
  manila,
  migrate,
  paid,
  post,
  report,
  reserve,
  reverse,
  stamp,
  total,
  validate,
  type DB,
} from '../src/domain'
import { create, seal, unlock } from '../src/vault'
import { cleanHTML, collect, request, shortcut } from '../src/gmail'
import { receipt, receiptSender } from '../src/receipts'
import { classify, ingest, normalize, undoBatch, parseDate } from '../src/imports'
import { csvCell } from '../src/Plans'
const base = {
  wallet: 'CASH',
  merchant: '',
  reference: '',
  category: 'Food',
  date: '2027-01-01',
  amount: 100,
}
const options = {
  wallet: 'CASH',
  type: 'STATEMENT',
  format: 'MDY',
  unit: 'Point',
  map: { date: 0, description: 1, amount: 2, reference: 3 },
  batch: 'synthetic',
}
test('all fixture controls, reimport and undo', async () => {
  const d = await demo(),
    r = report(d)
  expect(d.sources).toHaveLength(18)
  expect(paid(d, 'BILL001')).toBe(125000)
  expect(paid(d, 'BILL002')).toBe(0)
  expect(d.entries.every((e) => total(lines(e).map((x) => x[1])) === 0)).toBe(true)
  expect(ingest(d, d.sources, 'repeat')).toBe(0)
  expect({
    fictional: true,
    currency: 'PHP',
    closing_balance_minor: Object.fromEntries(d.wallets.map((w) => [w.id, balance(d, w.id)])),
    total_cash_minor: r.cash,
    income_minor: r.income,
    expenses_minor: r.expense,
    surplus_minor: r.surplus,
    loan_liability_minor: -r.trial.Loans,
    net_worth_minor: r.net,
    matched_transfers: d.entries.filter((t) => t.kind === 'Transfer').length,
    duplicate_evidence_records: d.sources.filter((s) => s.reason === 'Additional evidence').length,
    review_records: d.sources.filter((s) => s.status === 'review').length,
    rejected_records: d.sources.filter((s) => s.status === 'rejected').length,
    legitimate_identical_purchases: d.entries.filter((e) => e.merchant === 'RESTAURANT').length,
    reimport_change_minor: report(d).cash - r.cash,
  }).toEqual(controls)
  undoBatch(d, d.batches[0].id)
  validate(d)
  expect(report(d).expense).toBe(0)
})
test('exact centavos, bounds, dates and ratio', () => {
  expect(cents('12,345.09')).toBe(1234509)
  for (const s of ['1.232', '-1', '1e4', '9007199254740992', '1,2']) expect(() => cents(s)).toThrow()
  expect(manila(Date.parse('2026-12-31T16:00Z'))).toBe('2027-01-01')
  expect(parseDate('30/02/2027', 'DMY')).toBe('')
  expect(report(blank()).rate).toBeNull()
})
test('splits, reservations, transit, fees, loan principal, correction and verification lock', () => {
  const d = blank()
  post(d, { ...base, amount: 1000, kind: 'Opening' })
  const goal = { ...base, id: 'g', name: 'Trip', end: base.date, period: '', target: 2000, amount: 600 }
  reserve(d, goal)
  expect(() => reserve(d, { ...goal, id: 'g2' })).toThrow()
  post(d, { ...base, kind: 'In transit' })
  expect(report(d).net).toBe(1000)
  post(d, { ...base, wallet: 'GCASH', kind: 'From transit' })
  post(d, { ...base, kind: 'Expense', split: { category: 'Fees', amount: 20 } })
  expect(report(d).spending).toEqual({ Fees: 20, Food: 80 })
  const loan = post(d, { ...base, kind: 'Loan received' })
  expect(report(d).net).toBe(900)
  reverse(d, loan)
  d.statements.push({
    id: 's',
    wallet: 'CASH',
    start: base.date,
    end: base.date,
    closing: 800,
    created: stamp(),
  })
  expect(difference(d, d.statements[0])).toBe(0)
  expect(() => post(d, { ...base, kind: 'Expense' })).toThrow()
  d.statements[0].opened = stamp()
  post(d, { ...base, kind: 'Expense' })
  expect(report(d).safe).toBe(200)
})
test('accrual and partial clearance only expense once', () => {
  const d = blank()
  d.bills.push({ ...base, id: 'bill', name: 'Power', period: '2027-01', end: base.date, accrual: true })
  post(d, { ...base, bill: 'bill', kind: 'Accrual' })
  post(d, { ...base, bill: 'bill', kind: 'Bill clearance', amount: 30 })
  validate(d)
  expect(report(d)).toMatchObject({ cash: -30, expense: 100, due: 70, net: -100 })
})
test('same rows, overlap and missing values route to review', async () => {
  const d = blank()
  const a = ['2027-01-01', 'TRANSPORT', '-8.33', 'a']
  const rows = await normalize([a, [...a.slice(0, 3), 'b'], a.slice(0, 3), ['', '', '']], options, d)
  ingest(d, rows, 'file')
  expect(d.entries).toHaveLength(2)
  expect(d.sources.filter((x) => x.status === 'review')).toHaveLength(2)
  expect(ingest(d, rows, 'repeat')).toBe(0)
  const correction = await normalize([[a[0], a[1], '-10', 'a']], { ...options, batch: '2' }, d)
  ingest(d, correction, 'correction')
  expect(d.sources.at(-1)?.status).toBe('review')
  await expect(normalize([['OTP 123']], options, d)).rejects.toThrow()
})
test('migrate snapshot, reject invalid data, random IV, wrong password, tampering', async () => {
  const pass = 'a fictional test phrase',
    v = await create(pass)
  const d = migrate({ ...v.data, version: 1 })
  expect(() => migrate({ ...d, version: 3 })).toThrow()
  expect(() => migrate({ ...d, entries: [{}] })).toThrow()
  const a = await seal(v.session, d),
    b = await seal(v.session, d)
  expect(a.iv).not.toBe(b.iv)
  expect((await unlock(pass, b)).data).toEqual(d)
  await expect(unlock('different phrase', a)).rejects.toThrow()
  await expect(unlock(pass, { ...b, iv: a.iv })).rejects.toThrow()
}, 20000)
test('export neutralizes formulas, HTML is inert', () => {
  expect(csvCell('  =cmd()')).toContain("'")
  expect(cleanHTML('<img src=x><script>bad()</script><b>PAY</b>')).toBe('PAY')
})
afterEach(() => vi.unstubAllGlobals())
test('Gmail pagination, nested MIME, inline body and attachment', async () => {
  const d = blank()
  Object.assign(d.settings, {
    sender: 'bank@example.org',
    client: 'test.apps.googleusercontent.com',
    wallet: 'GCASH',
  })
  const headers = [
    { name: 'From', value: 'Bank <bank@example.org>' },
    { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass' },
  ]
  const json = (x: unknown) => new Response(JSON.stringify(x))
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json({ messages: [{ id: 'a' }], nextPageToken: 'b' }))
    .mockResolvedValueOnce(json({ payload: { headers } }))
    .mockResolvedValueOnce(
      json({
        internalDate: '1800000000000',
        payload: {
          parts: [
            { parts: [{ mimeType: 'text/plain', body: { data: btoa('paid PHP 75.01 ref: A123') } }] },
            { filename: 'x.pdf', body: { attachmentId: 'x' } },
          ],
        },
      })
    )
    .mockResolvedValueOnce(json({ data: btoa('pdf') }))
    .mockResolvedValueOnce(json({}))
  vi.stubGlobal('fetch', fetcher)
  const result = await collect(d, 'test', new AbortController().signal, () => {})
  expect(result.rows[0].amount).toBe(7501)
  expect(result.files[0].size).toBe(3)
  expect(fetcher.mock.calls[4][0]).toContain('pageToken=b')
})
test.each([401, 403, 429])('Gmail HTTP %s stops', async (status) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status }))
  )
  await expect(request('messages', 'test', new AbortController().signal)).rejects.toThrow()
})
test('network failures retry and stop', async () => {
  const f = vi.fn().mockRejectedValue(Error())
  vi.stubGlobal('fetch', f)
  await expect(request('messages', 'test', new AbortController().signal)).rejects.toThrow()
  expect(f).toHaveBeenCalledTimes(3)
})
test('synthetic capacity and search', () => {
  const d: DB = blank()
  for (let i = 0; i < 50000; i++)
    d.entries.push({
      ...base,
      id: String(i),
      created: stamp(),
      merchant: 'sample ' + i,
      kind: 'Expense',
    })
  const start = performance.now()
  const selected = d.entries
    .slice(0, 10000)
    .filter((e) =>
      [e.category, e.merchant, e.reference, e.notes, day(e)].join(' ').toLowerCase().includes('sample')
    )
  const ms = performance.now() - start
  validate(d)
  expect(selected).toHaveLength(10000)
  expect(ms).toBeLessThan(300)
  expect(report(d).expense).toBe(5000000)
  console.log('10k scan ms', ms, '50k ledger JSON bytes', JSON.stringify(d).length)
})
test('strict shortcut template and approved wallet rule', async () => {
  const d = blank(),
    capture = shortcut('PF2027|2025-01-02|OUT|20.55|Coffee|sample004')
  expect(capture?.amount).toBe(2055)
  expect(shortcut('PF2027|2025-01-02|OUT|20.55|OTP|sample004')).toBeUndefined()
  const [row] = await normalize([['2025-01-02', 'Coffee', '-20.55', 'sample004']], options, d)
  d.rules.push({ id: 'r1', pattern: 'Coffee', kind: 'Expense', category: 'Dining', wallet: 'CASH' })
  ingest(d, [{ ...row, ...capture }], 'Mail')
  expect(report(d).expense).toBe(2055)
})
test('unreferenced identical transactions across different files remain reviewable', async () => {
  const d = blank(),
    row = ['2025-01-01', 'TRANSPORT', '-22', '']
  ingest(d, await normalize([row], options, d), 'first')
  ingest(
    d,
    await normalize([row, ['2025-01-02', 'TRANSPORT', '-10', '']], { ...options, batch: 'overlap' }, d),
    'next'
  )
  expect(d.sources).toHaveLength(3)
  expect(d.sources[1].status).toBe('review')
  expect(report(d).expense).toBe(3200)
})

test('GCash parses totals with fees once and rejects ambiguous receipts', () => {
  const transfer = (text: string) =>
    receipt('noreply-banktransfer@gcash.com', 'GCash Bank Transfer', text)
  const sample =
    'Successfully Transferred! Transfer Date 4 April 2024, 12:00 Transfer Amount 100.00 +Fee 2.00 Total 102.00 Ref No. 1000001 Ref No. 1000001'
  expect(transfer(sample)).toMatchObject({
    amount: 10200,
    date: '2024-04-04',
    direction: 'OUT',
    reference: '1000001',
  })
  expect(transfer(sample.replace('102.00', '100.00'))).toBeUndefined()
  expect(transfer(sample + ' Ref No. 1000002')).toBeUndefined()
  expect(transfer(sample + ' reversed')).toBeUndefined()
  const bill = receipt(
    'no-reply@gcash.com',
    'GCash Bills Pay Receipt',
    'Total Amount PHP 50.00 Amount Paid PHP 50.00 Fee PHP 0.00 Date/Time 2 January 2024 10:30 GCash Ref. No. 1000003'
  )
  expect(bill).toMatchObject({ amount: 5000, description: 'GCash bill payment', date: '2024-01-02' })
})

test('Metrobank filters pending mail, suggests a category and flags repeated references without posting', async () => {
  const d = blank()
  const sender = 'ebanking@metrobank.com.ph'
  const subject = 'Your Instapay transaction is successful'
  expect(receiptSender(sender, 'Your Instapay transaction is being processed')).toBe(false)
  Object.assign(d.settings, { sender, client: 'test.apps.googleusercontent.com', wallet: 'METROBANK' })
  const headers = [
    { name: 'From', value: sender },
    { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass header.from=metrobank.com.ph' },
    { name: 'Subject', value: subject },
  ]
  const body =
    subject + '. Reference Number: 9000001 Date and Time: 2024-02-29 12:00 Amount: PHP 1,000.50'
  const mock = vi.fn(async (url: string) => {
    if (url.includes('messages?'))
      return Response.json({ messages: [{ id: 'pending' }, { id: 'success' }, { id: 'copy' }] })
    if (url.includes('pending'))
      return Response.json({
        payload: {
          headers: [
            ...headers.slice(0, 2),
            { name: 'Subject', value: 'Your Instapay transaction is being processed' },
          ],
        },
      })
    return Response.json({
      internalDate: String(Date.now()),
      payload: { headers, mimeType: 'text/html', body: { data: btoa(body) } },
    })
  })
  vi.stubGlobal('fetch', mock)
  const result = await collect(d, 'mock', new AbortController().signal, () => {})
  expect(result.skipped).toBe(1)
  expect(mock.mock.calls.some(([url]) => url.includes('pending?format=full'))).toBe(false)
  expect(ingest(d, result.rows, 'Gmail')).toBe(2)
  expect(ingest(d, result.rows, 'Gmail')).toBe(0)
  expect(d.sources[0]).toMatchObject({
    amount: 100050,
    date: '2024-02-29',
    status: 'review',
    direction: 'OUT',
    reference: '9000001',
  })
  expect(classify(d, d.sources[0])?.category).toBe('Money sent')
  expect(d.sources[1].reason).toMatch(/duplicate/)
  expect(d.entries).toHaveLength(0)
})
