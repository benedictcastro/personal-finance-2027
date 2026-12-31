import { contractSchema } from './loanSchema'
import { loanState, validateContracts } from './loans'
import { frequencies, frequencyOf, occurrence } from './dates'
export { addDays, addMonths } from './dates'
import { z } from 'zod'

export const uid = () => crypto.randomUUID() as string
export const stamp = () => new Date().toISOString()
export const manila = (time = Date.now()) => new Date(time + 8 * 3600000).toISOString().slice(0, 10)
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
export function cents(s: string, signed = false) {
  const v = s.trim()
  check(
    /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v),
    'Enter pesos with up to two decimal places.'
  )
  const [whole, part = ''] = v.replace(/[-,]/g, '').split('.')
  const n = Number(whole + part.padEnd(2, '0')) * (v.startsWith('-') ? -1 : 1)
  check(Number.isSafeInteger(n) && (signed || n > 0), 'Enter a positive amount within range.')
  return n
}
export const total = (values: number[]) =>
  values.reduce((sum, v) => {
    check(Number.isSafeInteger(sum + v), 'Total exceeds safe precision.')
    return sum + v
  }, 0)
export const decimal = (n: number) =>
  (n < 0 ? '-' : '') + Math.floor(Math.abs(n) / 100) + '.' + String(Math.abs(n) % 100).padStart(2, '0')
export const money = (n: number) =>
  (n < 0 ? '−' : '') +
  '₱' +
  Math.floor(Math.abs(n) / 100).toLocaleString('en-US') +
  '.' +
  decimal(n).slice(-2)
const date = z.iso.date(),
  str = z.string(),
  id = str.min(1),
  number = z.number().int(),
  amount = number.positive()
export const kinds = [
  'Expense',
  'Income',
  'Transfer',
  'Refund',
  'Cashback',
  'Loan received',
  'Principal repayment',
  'Lend',
  'Collection',
  'Invest',
  'Divest',
  'Adjustment in',
  'Adjustment out',
  'Card purchase',
  'Card payment',
  'In transit',
  'From transit',
  'Accrual',
  'Bill clearance',
  'Opening',
  'Loan opening',
] as const
export type Kind = (typeof kinds)[number]
export const inflows: Kind[] = [
  'Income',
  'Refund',
  'Cashback',
  'Loan received',
  'Collection',
  'Divest',
  'Adjustment in',
  'From transit',
  'Opening',
]
const wallet = z.strictObject({
  id,
  name: id,
  type: id,
  theme: z.enum(['GCASH', 'MARIBANK', 'GOTYME', 'METROBANK', 'CASH']).optional(),
  icon: str
    .max(350000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/)
    .optional(),
  label: str.optional(),
  group: str.optional(),
  rate: str.optional(),
  effective: date.optional(),
  parent: str.optional(),
  archived: z.boolean().optional(),
})
const entry = z.strictObject({
  id,
  kind: z.enum(kinds),
  wallet: id,
  to: str.optional(),
  amount: number,
  date,
  posting: date.optional(),
  category: id,
  merchant: str,
  reference: str,
  notes: str.optional(),
  bill: str.optional(),
  created: id,
  reversed: str.optional(),
  operation: id.optional(),
  debt: id.optional(),
  refundOf: id.optional(),
  categoryId: id.optional(),
  previous: id.optional(),
  split: z.strictObject({ category: id, amount }).optional(),
  receipt: str.optional(),
  batch: str.optional(),
})
export const source = z.strictObject({
  id,
  type: id,
  wallet: str,
  date: str,
  posting: str.optional(),
  time: str.optional(),
  amount: number.optional(),
  direction: str,
  description: str,
  reference: str,
  currency: str,
  status: z.enum(['review', 'rejected', 'linked']),
  reason: str,
  tx: str.optional(),
  observedAt: id,
  hash: id,
  batch: id,
  version: number,
  institution: str,
})
const plan = z.strictObject({
  id,
  name: id,
  amount: number.nonnegative(),
  date,
  end: date,
  category: str,
  wallet: str,
  period: str,
  target: number.optional(),
  accrual: z.boolean().optional(),
  skipped: z.boolean().optional(),
  coveredBy: id.optional(),
  archived: z.boolean().optional(),
  series: id.optional(),
  rollover: z.boolean().optional(),
  transfer: id.optional(),
})
const statement = z.strictObject({
  id,
  wallet: id,
  start: date,
  end: date,
  closing: number.optional(),
  opened: str.optional(),
  batch: str.optional(),
  created: id,
})
const recurrence = {
  frequency: z.enum(frequencies).optional(),
  daysOfMonth: z.tuple([amount.max(31), amount.max(31)]).optional(),
  notes: str.optional(),
  reminders: z.boolean().optional(),
}
const series = z.strictObject({
  ...recurrence,
  firstDue: date.optional(),
  rolling: z.boolean().optional(),
  resumeFrom: date.optional(),
  conflict: date.optional(),
  id,
  name: id,
  category: str,
  wallet: str,
  amount,
  start: date,
  until: date,
  step: amount,
  unit: z.enum(['days', 'months']),
  target: amount.optional(),
  kind: z.enum(['bills', 'pay']),
  paused: date.optional(),
})
const debtTerms = z.strictObject({
  review: z.boolean().optional(),
  ...recurrence,
  start: date.optional(),
  wallet: str.optional(),
  category: str.optional(),
  paused: date.optional(),
  id,
  name: id,
  kind: z.enum(['Loan', 'Card', 'Receivable']),
  due: date,
  limit: amount.optional(),
  statement: number.nonnegative().optional(),
  closing: date.optional(),
  count: amount.max(600),
  installment: amount.optional(),
  interest: number.nonnegative(),
  fee: number.nonnegative(),
})
const debt = debtTerms.extend({ contract: contractSchema.optional(), legacyTerms: debtTerms.optional() })
const schema = z.strictObject({
  version: z.literal(5),
  series: series.array(),
  debts: debt.array(),
  notes: z.array(z.strictObject({ id, text: id, date })),
  categories: z.array(z.strictObject({ id, name: id, parent: str, archived: z.boolean() })),
  templates: z.array(z.strictObject({ id, entry: id, name: id })),
  wallets: wallet.array(),
  entries: entry.array(),
  sources: source.array(),
  statements: statement.array(),
  batches: z.array(z.strictObject({ id, name: id, date: id, undone: str.optional() })),
  bills: plan.array(),
  budgets: plan.array(),
  goals: plan.array(),
  pay: plan.array(),
  rules: z.array(z.strictObject({ id, pattern: id, kind: z.enum(kinds), category: id, wallet: str })),
  settings: z.strictObject({
    theme: z.enum(['system', 'dark', 'light']),
    days: number.min(0).max(30),
    timeout: amount.max(60),
    extra: z.array(z.strictObject({ sender: id, wallet: id, label: str })).optional(),
    client: str,
    sender: str,
    label: str,
    wallet: str,
    view: z.enum(['grid', 'list']).optional(),
    grouped: z.boolean().optional(),
    order: str.array().optional(),
    widgets: str.array().optional(),
    attempt: str.optional(),
    synced: str,
    backup: str,
  }),
  audit: z.array(z.strictObject({ at: id, event: id })),
})
export type DB = z.infer<typeof schema>
export type Entry = z.infer<typeof entry>
export type Source = z.infer<typeof source>
export type Wallet = z.infer<typeof wallet>
export type Plan = z.infer<typeof plan>
export const names = ['MariBank', 'GCash', 'GoTyme', 'Metrobank', 'Cash']
export function blank(): DB {
  return {
    version: 5,
    series: [],
    debts: [],
    categories: [],
    notes: [],
    templates: [],
    wallets: names.map((name) => ({
      id: name.toUpperCase(),
      name,
      type: name === 'Cash' ? 'Cash' : name === 'GCash' ? 'E-wallet' : 'Bank',
    })),
    entries: [],
    statements: [],
    sources: [],
    batches: [],
    rules: [],
    bills: [],
    goals: [],
    budgets: [],
    pay: [],
    audit: [],
    settings: {
      theme: 'system',
      days: 3,
      timeout: 5,
      client: '',
      sender: '',
      label: '',
      wallet: '',
      synced: '',
      backup: '',
    },
  }
}
export function migrate(value: unknown): DB {
  if (value && typeof value === 'object' && 'version' in value && value.version === 1) {
    value = { statements: [], batches: [], ...value, version: 2 }
  }
  if (value && typeof value === 'object' && 'version' in value && value.version === 2) {
    value = { series: [], debts: [], categories: [], notes: [], templates: [], ...value, version: 3 }
  }
  if (value && typeof value === 'object' && 'version' in value && value.version === 3) {
    const old = schema.extend({ version: z.literal(3) }).parse(value)
    value = {
      ...old,
      version: 4,
      series: old.series.map((s) => ({ ...s, frequency: frequencyOf(s) })),
      debts: old.debts.map((b) => ({ ...b, frequency: 'monthly' })),
    }
  }
  if (value && typeof value === 'object' && 'version' in value && value.version === 4) {
    const old = schema.extend({ version: z.literal(4) }).parse(value)
    value = {
      ...old,
      version: 5,
      debts: old.debts.map((b) => (b.kind === 'Loan' && !b.contract ? { ...b, review: true } : b)),
    }
  }
  const d = schema.parse(value)
  validate(d)
  return d
}
export const active = (d: DB) => d.entries.filter((x) => !x.reversed)
export const entriesFor = (d: DB, w: string) =>
  active(d).filter((t) => t.kind !== 'Loan opening' && (t.wallet === w || t.to === w))
export const day = (e: Entry) => e.posting || e.date
export const walletName = (d: DB, w: string) =>
  d.wallets.find((x) => x.id === w)?.label || d.wallets.find((x) => x.id === w)?.name || 'Unknown wallet'
export const asset = (id: string) => 'Wallet/' + id
export const delta = (e: Entry, w: string) =>
  e.to === w
    ? e.amount
    : e.wallet !== w || ['Card purchase', 'Accrual', 'Loan opening'].includes(e.kind)
      ? 0
      : inflows.includes(e.kind)
        ? e.amount
        : -e.amount
export const balance = (d: DB, w: string, end = '9999-12-31') =>
  total(
    entriesFor(d, w)
      .filter((e) => day(e) <= end)
      .map((e) => delta(e, w))
  )
export const opening = (d: DB, w: string) =>
  active(d).find((e) => e.kind === 'Opening' && e.wallet === w)
export const reserved = (d: DB, w?: string) =>
  total(d.goals.filter((x) => !x.archived && (!w || x.wallet === w)).map((x) => x.amount))
export const paid = (d: DB, id: string, end = '9999-12-31') =>
  total(
    active(d)
      .filter((e) => day(e) <= end && e.bill === id && ['Bill clearance', 'Expense'].includes(e.kind))
      .map((x) => x.amount)
  )
export function difference(d: DB, s: DB['statements'][number]) {
  return s.closing === undefined ? undefined : s.closing - balance(d, s.wallet, s.end)
}
export const locked = (d: DB, e: Entry) =>
  e.kind !== 'Loan opening' &&
  d.statements.some(
    (s) =>
      !s.opened &&
      s.closing !== undefined &&
      [e.wallet, e.to].includes(s.wallet) &&
      day(e) <= s.end &&
      difference(d, s) === 0
  )
export type Line = [string, number]
export function lines(t: Entry): Line[] {
  const w = asset(t.wallet),
    exp = 'Expense/' + t.category,
    inc = 'Income/' + t.category
  const pair = (dr: string, cr: string): Line[] => [
    [dr, t.amount],
    [cr, -t.amount],
  ]
  switch (t.kind) {
    case 'Expense':
    case 'Card purchase':
    case 'Accrual': {
      const credit = t.kind === 'Expense' ? w : t.kind === 'Accrual' ? 'Payable' : 'Cards'
      return t.split
        ? [
            [exp, t.amount - t.split.amount],
            ['Expense/' + t.split.category, t.split.amount],
            [credit, -t.amount],
          ]
        : pair(exp, credit)
    }
    case 'Income':
    case 'Cashback':
      return pair(w, inc)
    case 'Refund':
      return pair(w, exp)
    case 'Transfer':
      return pair(asset(t.to!), w)
    case 'Loan opening':
      return pair('Opening equity', 'Loans')
    case 'Loan received':
      return pair(w, 'Loans')
    case 'Principal repayment':
      return pair('Loans', w)
    case 'Card payment':
      return pair('Cards', w)
    case 'Bill clearance':
      return pair('Payable', w)
    case 'Invest':
      return pair('Investments', w)
    case 'Divest':
      return pair(w, 'Investments')
    case 'Lend':
      return pair('Receivable', w)
    case 'Collection':
      return pair(w, 'Receivable')
    case 'In transit':
      return pair('Clearing', w)
    case 'From transit':
      return pair(w, 'Clearing')
    case 'Opening':
      return pair(w, 'Opening equity')
    case 'Adjustment in':
      return pair(w, 'Adjustments')
    case 'Adjustment out':
      return pair('Adjustments', w)
  }
}
export type Debt = DB['debts'][number]
export type Series = DB['series'][number]
export const principalKinds = {
  Loan: ['Loan received', 'Principal repayment'],
  Card: ['Card purchase', 'Card payment'],
  Receivable: ['Lend', 'Collection'],
} as const
export function principal(d: DB, debt: Debt, end = '9999-12-31') {
  if (debt.contract) {
    const state = loanState(debt.contract, end)
    return {
      issued: state.issued,
      repaid: state.paid.principal,
      open: state.issued - state.paid.principal,
    }
  }
  const [issue, payment] = principalKinds[debt.kind]
  let issued = 0,
    repaid = 0
  for (const t of d.entries)
    if (!t.reversed && t.debt === debt.id && day(t) <= end) {
      check(t.kind === issue || t.kind === payment, 'Choose a compatible account.')
      if (t.kind === issue) issued = total([issued, t.amount])
      else repaid = total([repaid, t.amount])
    }
  return { issued, repaid, open: issued - repaid }
}
export function installments(d: DB, b: Debt, asOf = '9999-12-31') {
  if (b.contract) {
    const s = loanState(b.contract, asOf)
    return s.issued
      ? s.rows
          .filter((r) => r.left)
          .map((r) => ({ date: r.date, principal: r.remaining.principal, amount: r.left, debt: b }))
      : []
  }
  const { issued, repaid } = principal(d, b, asOf)
  let left = issued,
    covered = repaid
  const rows = []
  for (let i = 0; i < b.count && left > 0; i++) {
    const scheduled =
      i === b.count - 1 ? left : Math.min(b.installment || Math.ceil(issued / b.count), left)
    left -= scheduled
    const remaining = scheduled - Math.min(scheduled, covered)
    covered = Math.max(0, covered - scheduled)
    if (remaining)
      rows.push({
        date: occurrence(b, b.due, i),
        principal: remaining,
        amount: total([remaining, b.fee, b.interest]),
        debt: b,
      })
  }
  return rows
}
export function dueBills(d: DB, end: string, asOf = end) {
  const payments = new Map<string, number>()
  for (const t of d.entries)
    if (!t.reversed && t.bill && day(t) <= asOf && ['Bill clearance', 'Expense'].includes(t.kind))
      payments.set(t.bill, total([payments.get(t.bill) || 0, t.amount]))
  return d.bills
    .filter((b) => !b.skipped && b.end <= end)
    .map((b) => ({ bill: b, left: b.amount - (payments.get(b.id) || 0) }))
    .filter((x) => x.left > 0)
}
export function report(d: DB, from = '', end = '9999-12-31') {
  const trial: Record<string, number> = {},
    spending: Record<string, number> = Object.create(null)
  let income = 0,
    expense = 0,
    cash = 0,
    flow = 0
  for (const e of d.entries) {
    if (e.reversed || day(e) > end) continue
    const period = day(e) >= from
    for (const [a, n] of lines(e)) {
      trial[a] = total([trial[a] || 0, n])
      if (a.startsWith('Wallet/')) {
        cash = total([cash, n])
        if (period && e.kind !== 'Opening') flow = total([flow, n])
      }
      if (!period) continue
      if (a.startsWith('Income/')) income = total([income, -n])
      if (a.startsWith('Expense/')) {
        expense = total([expense, n])
        spending[a.slice(8)] = total([spending[a.slice(8)] || 0, n])
      }
    }
  }
  const surplus = total([income, -expense])
  const net = total([
    cash,
    ...['Investments', 'Receivable', 'Clearing', 'Loans', 'Cards', 'Payable'].map((k) => trial[k] || 0),
  ])
  const due = total([
    ...dueBills(d, end).map((x) => x.left),
    ...d.debts
      .filter((b) => b.kind !== 'Receivable')
      .flatMap((b) =>
        installments(d, b, end)
          .filter((i) => i.date <= end)
          .map((i) => i.amount)
      ),
  ])
  return {
    trial,
    spending,
    cash,
    flow,
    income,
    expense,
    surplus,
    net,
    due,
    safe: total([cash, -reserved(d), -due]),
    rate: income > 0 ? surplus / income : null,
  }
}
export function validate(d: DB) {
  const wallets = new Set(d.wallets.map((w) => w.id)),
    ids = new Set<string>()
  for (const group of [
    d.series,
    d.categories,
    d.debts,
    d.notes,
    d.templates,
    d.wallets,
    d.entries,
    d.sources,
    d.batches,
    d.bills,
    d.pay,
    d.goals,
    d.budgets,
    d.rules,
    d.statements,
  ]) {
    ids.clear()
    for (const x of group) {
      check(!ids.has(x.id), 'Duplicate identifier.')
      ids.add(x.id)
    }
  }
  check(
    names.every((n) => wallets.has(n.toUpperCase())),
    'Missing default wallet.'
  )
  const batches = new Set(d.batches.map((b) => b.id))
  const starts = new Map<string, string>()
  for (const e of active(d))
    if (e.kind === 'Opening') {
      check(!starts.has(e.wallet), 'Opening already set.')
      starts.set(e.wallet, day(e))
    }
  for (const b of [...d.bills, ...d.budgets, ...d.pay])
    check(b.amount > 0 && b.end >= b.date, 'Check plan dates and amount.')
  for (const w of d.wallets)
    if (w.parent) check(w.parent !== w.id && wallets.has(w.parent), 'Invalid parent wallet.')
  for (const s of d.statements) if (s.batch) check(batches.has(s.batch), 'Missing coverage batch.')
  for (const s of d.rules) if (s.wallet) check(wallets.has(s.wallet), 'Missing rule wallet.')
  for (const s of [d.settings, ...(d.settings.extra || [])])
    if (s.wallet) check(wallets.has(s.wallet), 'Missing filter wallet.')
  const tx = new Set(d.entries.map((t) => t.id))
  const operations = new Set<string>()
  const billPayments = new Map<string, number>()
  const accruals = new Map<string, Entry[]>()
  const bills = new Map(d.bills.map((b) => [b.id, b]))
  const refunds = new Map<string, number>()
  for (const template of d.templates) check(tx.has(template.entry), 'Missing template entry.')
  for (const item of d.series) {
    const first = item.firstDue ?? item.start
    check(
      first >= item.start &&
        item.until >= occurrence(item, first, 0) &&
        (!item.wallet || wallets.has(item.wallet)),
      'Check the start, first due date, end and wallet.'
    )
  }
  validateContracts(d)
  for (const item of d.debts) {
    check(
      item.frequency !== 'interval' &&
        (!item.start || item.due >= item.start) &&
        (!item.wallet || wallets.has(item.wallet)),
      'Check the payment dates and wallet.'
    )
    occurrence(item, item.due, 0)
    if (item.contract) continue
    const sums = principal(d, item)
    check(sums.open >= 0, 'Payment exceeds linked principal. Check previous payments.')
    let current = 0
    for (const t of active(d)
      .filter((t) => t.debt === item.id)
      .sort(
        (a, b) =>
          day(a).localeCompare(day(b)) ||
          Number(a.kind !== principalKinds[item.kind][0]) -
            Number(b.kind !== principalKinds[item.kind][0])
      )) {
      current += t.kind === principalKinds[item.kind][0] ? t.amount : -t.amount
      check(current >= 0, 'Repayment predates the linked principal.')
    }
  }
  for (const p of [...d.bills, ...d.pay, ...d.goals, ...d.budgets]) {
    if (p.series)
      check(
        d.series.some((t) => t.id === p.series),
        'Missing schedule.'
      )
    if (p.transfer) check(tx.has(p.transfer), 'Missing goal transfer.')
  }
  for (const s of d.statements) check(s.start <= s.end, 'Invalid coverage.')
  for (const s of d.sources)
    check(wallets.has(s.wallet) && batches.has(s.batch), 'Missing source wallet or batch.')
  for (const s of d.sources)
    if (s.status === 'linked') check(s.tx && tx.has(s.tx), 'Missing source link.')
  for (const s of [...d.goals, ...d.pay, ...d.statements])
    check(wallets.has(s.wallet), 'Missing wallet.')
  for (const w of d.wallets)
    if (w.parent) check(!d.wallets.find((x) => x.id === w.parent)?.parent, 'Invalid pocket hierarchy.')
  for (const p of d.goals) check(p.target && p.target >= p.amount, 'Invalid reserve.')
  for (const e of d.entries) {
    if (e.batch) check(batches.has(e.batch), 'Missing entry batch.')
    check(
      !e.receipt || /^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(e.receipt),
      'Invalid receipt.'
    )
    check(e.kind !== 'Bill clearance' || !!e.bill, 'A bill is required.')
    check(
      wallets.has(e.wallet) &&
        (e.kind === 'Transfer' ? e.to && wallets.has(e.to) && e.to !== e.wallet : !e.to),
      'Choose valid, distinct wallets.'
    )
    check(
      Number.isSafeInteger(e.amount) &&
        (e.kind === 'Opening' || e.amount > 0) &&
        (!e.split || e.split.amount < e.amount),
      'Check amount or split.'
    )
    check(total(lines(e).map((x) => x[1])) === 0, 'Unbalanced entry.')
    if (e.operation) {
      check(!operations.has(e.operation), 'Already recorded.')
      operations.add(e.operation)
    }
    if (e.debt)
      check(
        d.debts.some((x) => x.id === e.debt),
        'Missing linked account.'
      )
    if (e.categoryId)
      check(
        d.categories.some((x) => x.id === e.categoryId),
        'Missing category.'
      )
    if (e.previous) check(tx.has(e.previous), 'Missing original record.')
    if (e.reversed) continue
    if (e.refundOf) {
      const original = d.entries.find((t) => t.id === e.refundOf)
      check(
        e.kind === 'Refund' &&
          original &&
          !original.reversed &&
          ['Expense', 'Card purchase'].includes(original.kind) &&
          day(original) <= day(e),
        'Choose an active original purchase before this refund.'
      )
      const n = total([refunds.get(original.id) || 0, e.amount])
      check(n <= original.amount, 'Refund exceeds original purchase.')
      refunds.set(original.id, n)
    }
    if (e.kind !== 'Loan opening')
      for (const w of [e.wallet, e.to])
        if (w) check(day(e) >= (starts.get(w) || ''), 'This predates the opening balance.')
    if (e.bill) {
      const bill = bills.get(e.bill)
      check(
        bill &&
          !bill.skipped &&
          (bill.accrual ? ['Bill clearance', 'Accrual'].includes(e.kind) : e.kind === 'Expense'),
        'Invalid bill link.'
      )
      if (e.kind === 'Accrual') accruals.set(e.bill, [...(accruals.get(e.bill) || []), e])
      else billPayments.set(e.bill, total([billPayments.get(e.bill) || 0, e.amount]))
    }
  }
  for (const b of d.bills) {
    check((billPayments.get(b.id) || 0) <= b.amount, 'Payment exceeds the bill.')
    if (b.accrual) {
      const items = accruals.get(b.id)
      check(
        items?.length === 1 && items[0].amount === b.amount,
        'Accrued bill requires its original expense.'
      )
    }
  }
  report(d)
}
export function post(d: DB, input: Omit<Entry, 'id' | 'created'>) {
  if (input.operation) check(!d.entries.some((t) => t.operation === input.operation), 'Already saved.')
  const e = entry.parse({ ...input, id: uid(), created: stamp() })
  check(!locked(d, e), 'Reopen the verified period in Wallet first.')
  check(
    !d.wallets.some((w) => w.archived && [e.wallet, e.to].includes(w.id)),
    'Unarchive the wallet first.'
  )
  d.entries.push(e)
  return e.id
}
export function reverse(d: DB, id: string) {
  const t = d.entries.find((e) => e.id === id)
  check(
    !t || t.kind !== 'Opening' || !entriesFor(d, t.wallet).some((y) => y.id !== id),
    'Use an explicit adjustment after activity.'
  )
  check(t && !t.reversed && !locked(d, t), 'Already reversed or in a verified period. Reopen first.')
  t.reversed = stamp()
  for (const s of d.sources)
    if (s.tx === id) {
      s.status = 'review'
      s.reason = 'Posting reversed'
      delete s.tx
    }
}
export function reserve(d: DB, g: Plan) {
  check(
    g.amount >= 0 &&
      g.amount <= (g.target || 0) &&
      g.amount <= Math.max(0, balance(d, g.wallet) - reserved(d, g.wallet)),
    'Check the goal and unreserved wallet balance.'
  )
  d.goals.push(g)
}
