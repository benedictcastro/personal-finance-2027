import { expect, test } from 'vitest'
import {
  coverBill,
  reverseRecognition,
  amount,
  flatInterest,
  loanState,
  matchedInput,
  payment,
  recognize,
  register,
  restructure,
  reversePayment,
  schedule,
  suggest,
  sum,
  loanReview,
  type PaymentInput,
} from '../src/loans'
import {
  balance,
  blank,
  installments,
  lines,
  migrate,
  post,
  principal,
  report,
  total,
  validate,
  type Debt,
} from '../src/domain'
import { projection } from '../src/planning'
import { parseBatch } from '../src/LoanSetup'
import { create, seal, unlock } from '../src/vault'
const start = '2024-01-01',
  due = '2024-01-31',
  today = '2024-05-10',
  opening = '2024-03-01'
function fixture(existing = false) {
  const d = blank()
  const rows = schedule({ frequency: 'monthly' }, due, 4, {
    principal: 40000,
    interest: 4000,
    fees: 400,
  })
  const b: Debt = {
    name: 'Example',
    id: 'account',
    kind: 'Loan',
    due,
    start,
    count: 4,
    frequency: 'monthly',
    wallet: 'CASH',
    interest: 0,
    fee: 0,
    contract: {
      original: 40000,
      method: 'Fixed',
      mode: existing ? 'Existing' : 'New',
      receiving: 'GCASH',
      feeWallet: 'CASH',
      feeMode: 'Withheld',
      upfront: 0,
      matched: false,
      rows,
      payments: [],
      revisions: [],
    },
  }
  return { b, d, c: b.contract! }
}
const pay: PaymentInput = {
  date: today,
  mode: 'posted',
  wallet: 'CASH',
  total: 11100,
  principal: 10000,
  interest: 1000,
  fees: 100,
  reference: '',
  notes: '',
}
test.each([
  ['daily', '2024-02-01', '2024-02-02'],
  ['weekly', '2024-02-07', '2024-02-14'],
  ['monthly', '2024-02-29', '2024-03-31'],
  ['twice_monthly', '2024-02-15', '2024-02-29'],
] as const)('accurate %s, leap dates, unique IDs and residual centavos', (frequency, second, third) => {
  const rows = schedule({ frequency, daysOfMonth: [15, 31] }, due, 3, {
    principal: 10001,
    interest: 100,
    fees: 1,
  })
  expect(rows.map((r) => r.date)).toEqual([due, second, third])
  expect(new Set(rows.map((r) => r.id)).size).toBe(3)
  expect(rows.map(amount)).toEqual([3367, 3367, 3368])
  expect(sum(rows)).toEqual({ principal: 10001, interest: 100, fees: 1 })
})
test('custom amounts, month anchors, single-term and flat rates', () => {
  const rows = schedule(
    { frequency: 'monthly' },
    '2025-01-30',
    3,
    { principal: 10000, interest: 0, fees: 0 },
    3000
  )
  expect(rows.map((r) => r.date)).toEqual(['2025-01-30', '2025-02-28', '2025-03-30'])
  expect(rows.map(amount)).toEqual([3000, 3000, 4000])
  expect(flatInterest(10005, 1000)).toBe(1001)
  expect(() => schedule({}, due, 2, { principal: 100, interest: 0, fees: 0 }, 110)).toThrow()
})
test('opening liability with no history has no cash, income or operating effect', () => {
  const { d, b } = fixture(true)
  register(d, b, today, { opening })
  expect(report(d)).toMatchObject({
    cash: 0,
    flow: 0,
    expense: 0,
    income: 0,
    net: -40000,
    trial: { Loans: -40000, 'Opening equity': 40000 },
  })
  expect(balance(d, 'CASH')).toBe(0)
  expect(report(d, '', '2024-02-29').net).toBe(0)
  validate(d)
})
test('dated batch and unknown-date summary give equal balances, never fabricated entries', () => {
  const batch = parseBatch('2024-01-31,111,100,10,1,one,Sample\n2024-02-29,111,100,10,1,two')
  for (const history of [
    batch,
    [
      {
        ...pay,
        mode: 'summary' as const,
        date: undefined,
        total: 22200,
        principal: 20000,
        interest: 2000,
        fees: 200,
      },
    ],
  ]) {
    const { d, b, c } = fixture(true)
    register(d, b, today, { opening, history })
    expect(c.payments.map((p) => p.date)).toEqual(history.map((p) => p.date))
    expect(d.entries).toHaveLength(1)
    expect(d.entries[0].amount).toBe(20000)
    expect(report(d)).toMatchObject({ cash: 0, expense: 0, net: -20000 })
    expect(loanState(c, today)).toMatchObject({
      complete: 2,
      progress: 50,
      next: { date: '2024-03-31' },
      remaining: { principal: 20000, interest: 2000, fees: 200 },
    })
    validate(d)
  }
})
test('reject invented dates, bad allocations and duplicate historical payments', () => {
  for (const history of [
    [{ ...pay, mode: 'history' as const }],
    [{ ...pay, mode: 'summary' as const, date: undefined, total: 1 }],
    parseBatch('2024-01-12,111,100,10,1,REF\n2024-01-12,111,100,10,1,REF'),
  ]) {
    const { d, b } = fixture(true)
    expect(() => register(d, b, today, { opening, history })).toThrow()
  }
})
test('legacy conversion and matching leave ledger identity and balances unchanged', () => {
  const { d, b } = fixture(true)
  const old = { ...b }
  delete old.contract
  d.debts.push(old)
  const base = { wallet: 'CASH', reference: '', merchant: b.name, category: 'Loans', debt: b.id }
  const match = post(d, { ...base, date: start, amount: 40000, kind: 'Loan received' })
  post(d, { ...base, date: due, amount: 10000, kind: 'Principal repayment' })
  post(d, { ...base, debt: undefined, date: due, amount: 1000, kind: 'Expense', category: 'Interest' })
  const copy = migrate({ ...d, version: 4 })
  expect(loanReview(copy).count).toBe(1)
  expect(copy.debts[0].review).toBe(true)
  register(copy, b, today, { match, history: [matchedInput(copy.entries.slice(1))] })
  expect(copy.entries).toEqual(d.entries)
  expect(copy.debts[0].legacyTerms?.due).toBe(due)
  expect(principal(copy, b).open).toBe(30000)
  expect(report(copy).trial).toEqual(report(d).trial)
  expect(loanReview(copy).count).toBe(0)
  expect(migrate(copy)).toEqual(copy)
  expect(() => payment(copy, b, matchedInput(copy.entries.slice(1)), today)).toThrow()
})
test('unassigned repayment matched to opening balance is counted exactly once', () => {
  const { d, b } = fixture(true)
  post(d, {
    date: today,
    kind: 'Principal repayment',
    wallet: 'CASH',
    category: 'Principal',
    merchant: 'Firm',
    amount: 5000,
    reference: 'R',
  })
  expect(loanReview(d).loose).toHaveLength(1)
  register(d, b, today, { opening, history: [matchedInput([d.entries[0]])] })
  expect(balance(d, 'CASH')).toBe(-5000)
  expect(report(d).trial.Loans).toBe(-35000)
  expect(principal(d, b).open).toBe(35000)
  expect(loanReview(d).count).toBe(0)
  validate(d)
})
test.each(['Withheld', 'Separate'] as const)(
  'confirmed proceeds, %s fees and duplicate prevention',
  (mode) => {
    const { b, c, d } = fixture()
    c.upfront = 2500
    c.feeMode = mode
    register(d, b, today)
    expect(d.entries).toHaveLength(0)
    expect(projection(d, start, today).due).toBe(0)
    recognize(d, b, today)
    expect(() => recognize(d, b, today)).toThrow()
    expect(balance(d, 'GCASH')).toBe(mode === 'Withheld' ? 37500 : 40000)
    expect(balance(d, 'CASH')).toBe(mode === 'Separate' ? -2500 : 0)
    expect(report(d)).toMatchObject({
      income: 0,
      expense: 2500,
      cash: 37500,
      net: -2500,
      trial: { Loans: -40000 },
    })
    expect(projection(d, start, due)).toMatchObject({
      cash: 37500,
      due: 11100,
      safe: 26400,
      forecast: 26400,
    })
    validate(d)
  }
)
test('partial payments, future terms, overdue, component allocation, cancellation by reversal', () => {
  const { b, c, d } = fixture()
  register(d, b, today, { receive: true })
  expect(loanState(c, due).next?.status).toBe('Due today')
  expect(loanState(c, today).overdue).toHaveLength(4)
  const input = { ...pay, principal: 5000, total: 6100, date: '2024-01-02', reference: 'A' }
  const partial = payment(d, b, input, today)
  expect(loanState(c, today).rows[0]).toMatchObject({ left: 5000, status: 'Partially paid' })
  expect(() => payment(d, b, input, today)).toThrow()
  expect(projection(d, due, due)).toMatchObject({ cash: 33900, due: 5000, forecast: 28900 })
  const second = payment(d, b, { ...pay, from: 2, date: '2024-01-03' }, today)
  expect(loanState(c, today).rows.map((r) => r.left)).toEqual([5000, 11100, 0, 11100])
  expect(installments(d, b)).toHaveLength(3)
  expect(report(d).expense).toBe(2200)
  reversePayment(d, b, second.id)
  reversePayment(d, b, partial.id)
  expect(report(d).expense).toBe(0)
  expect(report(d).cash).toBe(40000)
  validate(d)
})
test('one payment across terms, early principal and separate charge payments through settlement', () => {
  const { b, c, d } = fixture()
  register(d, b, today, { receive: true })
  const input = { ...pay, ...suggest(loanState(c), 0, 22200), date: start, total: 22200 }
  expect(payment(d, b, input, today).allocations).toHaveLength(2)
  payment(d, b, { ...pay, date: start, principal: 20000, interest: 0, fees: 0, total: 20000 }, today)
  expect(principal(d, b).open).toBe(0)
  expect(projection(d, due, today).due).toBe(2200)
  payment(d, b, { ...pay, principal: 0, fees: 0, interest: 2000, total: 2000 }, today)
  payment(d, b, { ...pay, principal: 0, fees: 200, interest: 0, total: 200 }, today)
  expect(loanState(c)).toMatchObject({ progress: 100, complete: 4 })
  expect(report(d)).toMatchObject({ cash: -4400, net: -4400, expense: 4400 })
  expect(() => payment(d, b, pay, today)).toThrow()
  for (const t of d.entries) expect(total(lines(t).map((x) => x[1]))).toBe(0)
  validate(d)
})
test('future restructure preserves allocated IDs and journal, refuses principal change', () => {
  const { b, c, d } = fixture()
  register(d, b, today, { receive: true })
  payment(d, b, { ...pay, date: due }, today)
  const id = c.rows[0].id,
    entries = structuredClone(d.entries)
  const revised = schedule({ frequency: 'weekly' }, '2024-03-05', 2, {
    principal: 30000,
    interest: 0,
    fees: 0,
  })
  expect(() => restructure(b, 0, revised, 'R', start)).toThrow()
  expect(() => restructure(b, 2, revised, 'R', start)).toThrow()
  restructure(b, 1, revised, 'Agreement', due)
  expect(c.rows[0].id).toBe(id)
  expect(c.revisions[0].rows).toHaveLength(3)
  expect(loanState(c).remaining.principal).toBe(30000)
  expect(d.entries).toEqual(entries)
  validate(d)
})
test('encrypted loan round-trip, tamper detection, verified periods, interest-free manual dates', async () => {
  const { b, c, d } = fixture()
  c.method = 'Free'
  c.rows.forEach((r) => {
    r.interest = 0
    r.fees = 0
  })
  c.rows[0].date = '2024-01-20'
  b.due = c.rows[0].date
  register(d, b, today, { receive: true })
  payment(d, b, { ...pay, total: 10000, interest: 0, fees: 0 }, today)
  d.statements.push({
    id: 'verified',
    wallet: 'CASH',
    start,
    end: today,
    closing: -10000,
    created: start,
  })
  expect(() => reversePayment(d, b, c.payments[0].id)).toThrow()
  const secret = 'sample QA vault key'
  const { session } = await create(secret)
  const file = await seal(session, d)
  expect((await unlock(secret, file)).data).toEqual(d)
  c.payments[0].allocations[0].principal++
  expect(() => migrate(d)).toThrow()
}, 30000)
test('month-end, 5/20 cutoffs, interest-heavy rounding and manual date overrides', () => {
  const parts = { principal: 1, interest: 100, fees: 1 }
  const list = schedule({ frequency: 'monthly' }, '2024-02-29', 3, parts, undefined, true)
  expect(list.map((r) => r.date)).toEqual(['2024-02-29', '2024-03-31', '2024-04-30'])
  expect(sum(list)).toEqual(parts)
  expect(
    schedule({ frequency: 'twice_monthly', daysOfMonth: [5, 20] }, '2024-02-05', 3, parts).map(
      (r) => r.date
    )
  ).toEqual(['2024-02-05', '2024-02-20', '2024-03-05'])
})
test('a duplicate bill can be explicitly replaced, reversal restores it', () => {
  const { b, d } = fixture()
  d.bills.push({
    id: 'repeat',
    name: 'Example',
    date: due,
    end: due,
    amount: 11100,
    category: 'Payment',
    period: '2024-01',
    wallet: 'CASH',
  })
  register(d, b, today, { receive: true })
  coverBill(d, b, 'repeat')
  expect(projection(d, start, due).due).toBe(11100)
  reverseRecognition(d, b)
  expect(projection(d, start, due).due).toBe(11100)
  expect(report(d)).toMatchObject({ cash: 0, net: 0 })
  validate(d)
})
test('reverse and reclassify a combined debit, then match new statement evidence without another posting', async () => {
  const { b, d } = fixture()
  register(d, b, today, { receive: true })
  const replace = post(d, {
    date: today,
    kind: 'Expense',
    wallet: 'CASH',
    category: 'Other',
    merchant: 'Example',
    amount: 11100,
    reference: 'test',
  })
  const t = payment(d, b, { ...pay, replace }, today)
  expect(balance(d, 'CASH')).toBe(-11100)
  expect(report(d).expense).toBe(1100)
  expect(report(d).trial.Loans).toBe(-30000)
  const { ingest, candidates, normalize } = await import('../src/imports')
  const sources = await normalize(
    [[today, 'TRANSPORT', '-111.00', 'test2']],
    {
      type: 'STATEMENT',
      wallet: 'CASH',
      batch: 'b1',
      format: 'MDY',
      unit: 'Point',
      map: { date: 0, description: 1, amount: 2, reference: 3 },
    },
    d
  )
  ingest(d, sources, 'combined')
  expect(d.sources[0].reason).toContain('combined loan')
  expect(candidates(d, d.sources[0])[0].id).toBe(t.links[0])
  expect(balance(d, 'CASH')).toBe(-11100)
  validate(d)
})
test('same-day resubmission cannot silently spill into the next term', () => {
  const { b, d } = fixture()
  register(d, b, today, { receive: true })
  payment(d, b, pay, today)
  expect(() => payment(d, b, { ...pay, from: 1 }, today)).toThrow(/duplicate/)
  payment(d, b, { ...pay, from: 1, reference: 'Second receipt' }, today)
  validate(d)
})
