import { test, expect } from 'vitest'
import { occurrence, type Rhythm } from '../src/dates'
import {
  blank,
  installments,
  migrate,
  post,
  validate,
  report,
  type Series,
  type Debt,
  type DB,
} from '../src/domain'
import { generate, projection, addPlan } from '../src/planning'
import { create, seal, unlock } from '../src/vault'

const schedule: Series = {
  id: 'utility',
  name: 'Sample power',
  kind: 'bills',
  category: 'Utilities',
  wallet: 'CASH',
  start: '2027-01-01',
  firstDue: '2027-01-20',
  until: '2027-03-30',
  step: 1,
  unit: 'months',
  frequency: 'twice_monthly',
  daysOfMonth: [15, 30],
  notes: 'Fictional',
  amount: 3000,
}
const loan: Debt = {
  id: 'loan',
  kind: 'Loan',
  name: 'Bike',
  count: 4,
  due: '2027-01-21',
  fee: 5,
  interest: 10,
}
function dates(r: Rhythm, anchor: string, n: number) {
  return Array.from({ length: n }, (_, i) => occurrence(r, anchor, i))
}

test('daily, weekly, monthly and arbitrary legacy intervals retain calendar anchors', () => {
  expect(dates({ frequency: 'daily' }, '2028-02-28', 3)).toEqual([
    '2028-02-28',
    '2028-02-29',
    '2028-03-01',
  ])
  expect(dates({ frequency: 'weekly' }, '2026-12-27', 3)).toEqual([
    '2026-12-27',
    '2027-01-03',
    '2027-01-10',
  ])
  expect(dates({ frequency: 'monthly' }, '2027-01-31', 3)).toEqual([
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
  ])
  expect(occurrence({ unit: 'days', step: 17 }, '2027-01-01', 2)).toBe('2027-02-04')
  expect(occurrence({ unit: 'months', step: 3 }, '2027-01-31', 1)).toBe('2027-04-30')
})
test('two selected days stay distinct and recover in March', () => {
  const r: Rhythm = { frequency: 'twice_monthly', daysOfMonth: [30, 31] }
  expect(dates(r, '2027-01-31', 5)).toEqual([
    '2027-01-31',
    '2027-02-27',
    '2027-02-28',
    '2027-03-30',
    '2027-03-31',
  ])
  expect(dates(r, '2028-02-01', 2)).toEqual(['2028-02-28', '2028-02-29'])
  expect(dates(schedule, '2027-01-31', 2)).toEqual(['2027-02-15', '2027-02-28'])
  for (const pair of [
    [0, 14],
    [20, 10],
    [2, 2],
    [5, 32],
    [1.5, 8],
  ] as [number, number][])
    expect(() => occurrence({ ...r, daysOfMonth: pair }, '2027-01-01', 0)).toThrow()
})
test('bill dates, skips, amount, pauses and reminder visibility do not create transactions', () => {
  const d = blank()
  const s = { ...schedule, reminders: false }
  d.series.push(s)
  generate(d, s)
  expect(d.bills.map((b) => b.date)).toEqual([
    '2027-01-30',
    '2027-02-15',
    '2027-02-28',
    '2027-03-15',
    '2027-03-30',
  ])
  d.bills[1].skipped = true
  generate(d, s)
  expect(projection(d, s.start, s.until).due).toBe(12000)
  expect(projection(d, s.start, s.until).payments.every((p) => !p.remind)).toBe(true)
  expect(d.entries).toHaveLength(0)
  expect(() => generate(d, { ...s, id: 'duplicate' })).toThrow(/overlaps/)
  const paused: Series = { ...schedule, id: 'hold', name: 'Water', paused: '2027-02-01' }
  d.series.push(paused)
  generate(d, paused)
  delete paused.paused
  paused.resumeFrom = '2027-03-01'
  generate(d, paused)
  expect(d.bills.filter((b) => b.series === 'hold').map((b) => b.date)).toEqual([
    '2027-01-30',
    '2027-03-15',
    '2027-03-30',
  ])
  validate(d)
})
test('debt principal and fees remain exact as payment dates change', () => {
  const d = blank()
  const b: Debt = { ...loan, frequency: 'twice_monthly', daysOfMonth: [15, 30] }
  d.debts.push(b)
  const props = {
    date: '2027-01-20',
    wallet: 'CASH',
    merchant: 'Sample',
    category: 'Test',
    reference: '',
    debt: b.id,
  }
  post(d, { ...props, kind: 'Loan received', amount: 10001 })
  post(d, { ...props, kind: 'Principal repayment', amount: 3100 })
  validate(d)
  const rows = installments(d, b)
  expect(rows.map((p) => p.date)).toEqual(['2027-02-15', '2027-02-28', '2027-03-15'])
  expect(rows.reduce((n, r) => n + r.principal, 0)).toBe(6901)
  expect(report(d, '', '2027-03-30').due).toBe(6946)
  b.paused = '2027-01-20'
  expect(projection(d, '2027-01-21', '2027-03-30').payments.every((p) => !p.remind)).toBe(true)
  expect(projection(d, '2027-01-21', '2027-03-30').due).toBe(6946)
  b.frequency = 'weekly'
  expect(installments(d, b)[0].date).toBe('2027-01-28')
  b.frequency = 'daily'
  expect(installments(d, b)[0].date).toBe('2027-01-22')
})
test('schema 3 restore retains custom intervals, skips and monthly loan terms', async () => {
  const d = blank()
  const s: Series = {
    id: 'v2',
    name: 'Coffee',
    amount: 4500,
    category: 'Food',
    kind: 'bills',
    unit: 'days',
    step: 14,
    start: '2027-01-01',
    until: '2027-01-31',
    wallet: '',
  }
  d.series.push(s)
  d.debts.push(loan)
  generate(d, s)
  d.bills[1].skipped = true
  const secret = 'Sample test password only'
  const { session } = await create(secret)
  const v2 = await seal(session, { ...d, version: 3 } as unknown as DB)
  const restored = await unlock(secret, v2)
  expect(restored.migrated).toBe(true)
  expect(restored.data.version).toBe(4)
  expect(restored.data.series[0].frequency).toBe('interval')
  expect(restored.data.debts[0].frequency).toBe('monthly')
  expect(restored.data.bills).toEqual(d.bills)
  expect(migrate(restored.data)).toEqual(restored.data)
  expect((await unlock(secret, await seal(session, restored.data))).migrated).toBe(false)
}, 30000)
test('automatically extending a schedule pauses before a future overlap', () => {
  const d = blank(),
    s = { ...schedule, rolling: true }
  d.series.push(s)
  generate(d, s)
  addPlan(d, 'bills', {
    ...d.bills[0],
    series: undefined,
    date: '2027-04-15',
    end: '2027-04-15',
    id: 'manual',
  })
  generate(d, s, '2027-02-01', true)
  expect(d.series[0].conflict).toBe('2027-04-15')
  generate(d, s, '2027-03-01', true)
  expect(d.bills.filter((b) => b.date === '2027-04-15')).toHaveLength(1)
  validate(d)
})
