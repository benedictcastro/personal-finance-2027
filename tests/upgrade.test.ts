import { test, expect } from 'vitest'
import {
  active,
  addMonths,
  balance,
  blank,
  check,
  day,
  installments,
  lines,
  locked,
  migrate,
  post,
  principal,
  report,
  reverse,
  total,
  validate,
  type DB,
  type Kind,
  type Plan,
  type Series,
} from '../src/domain'
import { generate, budgetStatus, projection, summarize } from '../src/planning'
import { demo } from '../src/demo'
import { ingest, normalize, newStatement } from '../src/imports'
import { parseDraft } from '../src/draft'
import { create, seal, unlock } from '../src/vault'
const jan = '2027-01-01',
  end = '2027-01-31'
const base = { date: jan, merchant: '', reference: '', category: 'Food', wallet: 'CASH', amount: 100 }
const plan: Plan = { ...base, id: 'food', period: 'Monthly', name: 'Food', end }
test('all upgrade controls in integer centavos, including a distinct liquidity forecast', () => {
  const d = blank()
  const add = (kind: Kind, wallet: string, amount: number, day: number, fields = {}) =>
    post(d, {
      ...base,
      kind,
      wallet,
      amount,
      date: '2027-01-' + String(day).padStart(2, '0'),
      ...fields,
    })
  const opening = { MARIBANK: 1000000, GCASH: 250000, GOTYME: 100000, METROBANK: 300000, CASH: 50000 }
  for (const [id, n] of Object.entries(opening)) add('Opening', id, n, 1)
  add('Income', 'METROBANK', 2500000, 5, { category: 'Salary' })
  add('Transfer', 'METROBANK', 50000, 5, { to: 'GCASH' })
  add('Expense', 'METROBANK', 1500, 5, { category: 'Bank charges' })
  add('Expense', 'GCASH', 15000, 6)
  add('Expense', 'CASH', 10000, 6, { category: 'Transport' })
  add('Loan received', 'MARIBANK', 800000, 7)
  add('Principal repayment', 'MARIBANK', 100000, 8)
  add('Expense', 'MARIBANK', 2000, 8, { category: 'Interest' })
  add('Lend', 'GCASH', 20000, 9)
  add('Collection', 'GCASH', 10000, 10)
  d.bills.push({ ...plan, amount: 245000 })
  d.goals.push({ ...plan, wallet: 'MARIBANK', target: 800000, amount: 500000 })
  d.pay.push({ ...plan, date: end, wallet: 'METROBANK', category: 'Salary', amount: 2500000 })
  validate(d)
  expect(d.entries.every((e) => total(lines(e).map(([, n]) => n)) === 0)).toBe(true)
  expect(Object.keys(opening).map((k) => balance(d, k))).toEqual([
    1698000, 275000, 100000, 2748500, 40000,
  ])
  expect(report(d, jan, end)).toMatchObject({
    cash: 4861500,
    income: 2500000,
    expense: 28500,
    surplus: 2471500,
    net: 4171500,
    safe: 4116500,
    trial: { Loans: -700000, Receivable: 10000 },
  })
  expect(projection(d, '2027-01-10', end)).toMatchObject({
    forecast: 7116500,
    safe: 4116500,
    expected: 2500000,
  })
  expect(summarize(d.entries)).toMatchObject({
    operating: 2471500,
    financing: 700000,
    investing: -10000,
    other: 0,
    flow: 3161500,
  })
})
test('populated legacy version, migration twice, evidence, audit, verified lock and encrypted restore', async () => {
  const before = await demo()
  newStatement(before, 'CASH', jan, end, balance(before, 'CASH'))
  before.audit.push({ event: 'Reconciled', at: end })
  const legacy: Partial<DB> = { ...before }
  for (const k of ['series', 'debts', 'templates', 'notes', 'categories'] as const) delete legacy[k]
  const data = { ...legacy, version: 2 }
  const modern = migrate(data)
  expect(modern).toEqual(before)
  expect(migrate(modern)).toEqual(before)
  expect(
    locked(
      modern,
      modern.entries.find((t) => t.wallet === 'CASH')!
    )
  ).toBe(true)
  const pass = 'long synthetic pass'
  const v = await create(pass)
  const file = await seal(v.session, data as DB)
  const restored = await unlock(pass, file)
  expect(restored.migrated).toBe(true)
  expect(restored.data).toEqual(before)
  expect(() => migrate({ ...data, wallets: [] })).toThrow()
  expect(() => migrate({ ...data, unknown: true })).toThrow()
}, 30000)
test('saved operation, correction and immutable opening after activity', () => {
  const d = blank()
  const id = post(d, { ...base, kind: 'Opening' })
  const input = { ...base, kind: 'Expense' as const, operation: 'once' }
  const first = post(d, input)
  expect(() => post(d, input)).toThrow()
  expect(() => reverse(d, id)).toThrow()
  reverse(d, first)
  post(d, { ...base, kind: 'Expense', previous: first, amount: 80 })
  expect(report(d).cash).toBe(20)
  expect(migrate(d).entries[1].reversed).toBeTruthy()
})
test('anchored monthly subscription and leap dates, skips do not repost', () => {
  const d = blank(),
    s: Series = {
      id: 'x',
      name: 'Internet',
      amount: 123,
      category: 'Utility',
      wallet: '',
      start: end,
      until: '2027-04-30',
      step: 1,
      unit: 'months',
      kind: 'bills',
    }
  d.series.push(s)
  generate(d, s)
  d.bills[1].skipped = true
  generate(d, s)
  expect(d.bills.map((b) => b.date)).toEqual([end, '2027-02-28', '2027-03-31', '2027-04-30'])
  expect(addMonths('2028-02-29', 12)).toBe('2029-02-28')
  validate(d)
  expect(active(d)).toHaveLength(0)
  expect(projection(d, end, '2027-04-30').due).toBe(369)
})
test('split expense, linked refund, opt-in carry and negative remaining budget', () => {
  const d = blank(),
    next = { ...plan, id: 'next', date: '2027-02-01', end: '2027-02-28' }
  d.budgets = [plan, next]
  const id = post(d, { ...base, amount: 90, kind: 'Expense' })
  post(d, { ...base, amount: 20, kind: 'Refund', refundOf: id })
  post(d, { ...base, amount: 900, kind: 'Transfer', to: 'GCASH' })
  post(d, {
    ...base,
    date: next.date,
    amount: 125,
    kind: 'Expense',
    split: { amount: 10, category: 'Shopping' },
  })
  expect(budgetStatus(d, next)).toMatchObject({ remaining: -15, spent: 115, carry: 0 })
  next.rollover = true
  expect(budgetStatus(d, next)).toMatchObject({ remaining: 15, spent: 115, carry: 30 })
  expect(summarize(d.entries, 'CASH', 'Food').expense).toBe(185)
  validate(d)
  post(d, { ...base, amount: 80, kind: 'Refund', refundOf: id })
  expect(() => validate(d)).toThrow()
})
test('card principal recognized once, partial payment and overpayment rejected', () => {
  const d = blank(),
    account = {
      id: 'c',
      kind: 'Card' as const,
      name: 'Example',
      due: end,
      count: 3,
      interest: 30,
      fee: 10,
    }
  d.debts.push(account)
  post(d, { ...base, kind: 'Card purchase', debt: 'c', amount: 900 })
  post(d, { ...base, kind: 'Card payment', debt: 'c', amount: 200 })
  validate(d)
  expect(principal(d, account).open).toBe(700)
  expect(installments(d, account).map((i) => i.amount)).toEqual([140, 340, 340])
  expect(report(d, jan, end)).toMatchObject({ expense: 900, cash: -200, net: -900, due: 140 })
  post(d, { ...base, kind: 'Card payment', debt: 'c', amount: 701 })
  expect(() => validate(d)).toThrow()
})
test('local draft grammar is conservative and has no posting side effects', () => {
  const d = blank()
  expect(parseDraft('Lunch 150 cash', d)).toMatchObject({
    category: 'Dining',
    amount: '150.00',
    wallet: 'CASH',
  })
  expect(parseDraft('Salary 25k Metrobank', d)).toMatchObject({
    kind: 'Income',
    amount: '25000.00',
    wallet: 'METROBANK',
  })
  expect(parseDraft('Transfer 500 GCash to MariBank fee 15', d)).toMatchObject({
    kind: 'Transfer',
    amount: '500.00',
    to: 'MARIBANK',
    fee: '15.00',
  })
  for (const input of [
    'today 500',
    'salary 0 cash',
    'dinner 2 gcash yesterday',
    'transfer 50 cash to cash',
    'otp 123 cash',
  ])
    expect(() => parseDraft(input, d)).toThrow()
  expect(d.entries).toEqual([])
})
test('opposite statement legs use clearing when delayed, separate fee, bill notices held', async () => {
  const d = blank()
  d.rules.push({ id: 'r', pattern: 'due', kind: 'Expense', wallet: 'CASH', category: 'Other' })
  async function rows(wallet: string, rows: string[][]) {
    const values = await normalize(
      rows,
      {
        batch: wallet,
        wallet,
        type: 'STATEMENT',
        format: 'MDY',
        unit: 'Point',
        map: { date: 0, description: 1, amount: 2, reference: 3 },
      },
      d
    )
    ingest(d, values, wallet)
    check(ingest(d, values, wallet) === 0, 'not idempotent')
  }
  await rows('CASH', [
    [jan, 'OWN_TRANSFER_TO_GCASH', '-500', 'A'],
    [jan, 'TRANSFER_FEE', '-15', 'B'],
    [jan, 'Bill due', '-500', 'C'],
  ])
  await rows('GCASH', [['2027-01-03', 'OWN_TRANSFER_FROM_CASH', '500', 'A']])
  validate(d)
  expect(report(d, jan, jan).trial.Clearing).toBe(50000)
  expect(report(d)).toMatchObject({ income: 0, expense: 1500, trial: { Clearing: 0 }, cash: -1500 })
  expect(d.sources.filter((x) => x.status === 'review')).toHaveLength(1)
  expect(day(d.entries.at(-1)!)).toBe('2027-01-03')
})
test('bad currency, dates, pending and failed statements cannot post', async () => {
  const d = blank()
  const rows = await normalize(
    [
      [jan, 'USD', 'posted'],
      ['2027-02-30', 'PHP', 'posted'],
      [jan, 'PHP', 'failed'],
      [jan, 'PHP', 'pending'],
    ].map((r) => [...r, 'TRANSPORT', '-12']),
    {
      type: 'STATEMENT',
      wallet: 'CASH',
      unit: 'Point',
      format: 'MDY',
      batch: 'bad',
      map: { date: 0, currency: 1, status: 2, description: 3, amount: 4 },
    },
    d
  )
  ingest(d, rows, 'invalid')
  expect(rows.every((r) => !!r.reason)).toBe(true)
  expect(d.entries).toHaveLength(0)
})
test('parent budget includes direct subcategories and net refunds', () => {
  const d = blank()
  d.categories.push({ id: 'child', name: 'Coffee', parent: 'Food', archived: false })
  const id = post(d, { ...base, category: 'Coffee', categoryId: 'child', kind: 'Expense' })
  post(d, { ...base, kind: 'Refund', refundOf: id, amount: 20, category: 'Coffee' })
  validate(d)
  expect(budgetStatus(d, plan).spent).toBe(80)
})
test('expected pay is reduced by actual deposits and partial bills by actual payments', () => {
  const d = blank()
  d.pay.push({ ...plan, amount: 10000, category: 'Salary' })
  d.bills.push({ ...plan, amount: 2500 })
  post(d, { ...base, kind: 'Income', category: 'Salary', amount: 4000 })
  post(d, { ...base, kind: 'Expense', bill: plan.id, amount: 500 })
  expect(projection(d, jan, end)).toMatchObject({
    expected: 6000,
    cash: 3500,
    due: 2000,
    safe: 1500,
    forecast: 7500,
  })
})
