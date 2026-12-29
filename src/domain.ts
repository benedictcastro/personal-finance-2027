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
const wallet = z.object({
  id,
  name: id,
  type: id,
  parent: str.optional(),
  archived: z.boolean().optional(),
})
const entry = z.object({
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
  split: z.object({ category: id, amount }).optional(),
  receipt: str.optional(),
  batch: str.optional(),
})
export const source = z.object({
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
const plan = z.object({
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
})
const statement = z.object({
  id,
  wallet: id,
  start: date,
  end: date,
  closing: number.optional(),
  opened: str.optional(),
  batch: str.optional(),
  created: id,
})
const schema = z.object({
  version: z.literal(2),
  wallets: wallet.array(),
  entries: entry.array(),
  sources: source.array(),
  statements: statement.array(),
  batches: z.array(z.object({ id, name: id, date: id, undone: str.optional() })),
  bills: plan.array(),
  budgets: plan.array(),
  goals: plan.array(),
  pay: plan.array(),
  rules: z.array(z.object({ id, pattern: id, kind: z.enum(kinds), category: id, wallet: str })),
  settings: z.object({
    theme: z.enum(['system', 'dark', 'light']),
    days: number.min(0).max(30),
    timeout: amount.max(60),
    extra: z.array(z.object({ sender: id, wallet: id, label: str })).optional(),
    client: str,
    sender: str,
    label: str,
    wallet: str,
    synced: str,
    backup: str,
  }),
  audit: z.array(z.object({ at: id, event: id })),
})
export type DB = z.infer<typeof schema>
export type Entry = z.infer<typeof entry>
export type Source = z.infer<typeof source>
export type Wallet = z.infer<typeof wallet>
export type Plan = z.infer<typeof plan>
export const names = ['MariBank', 'GCash', 'GoTyme', 'Metrobank', 'Cash']
export function blank(): DB {
  return {
    version: 2,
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
  const d = schema.parse(value)
  validate(d)
  return d
}
export const active = (d: DB) => d.entries.filter((x) => !x.reversed)
export const entriesFor = (d: DB, w: string) => active(d).filter((t) => t.wallet === w || t.to === w)
export const day = (e: Entry) => e.posting || e.date
export const walletName = (d: DB, w: string) =>
  d.wallets.find((x) => x.id === w)?.name || 'Unknown wallet'
export const asset = (id: string) => 'Wallet/' + id
export const delta = (e: Entry, w: string) =>
  e.to === w
    ? e.amount
    : e.wallet !== w || ['Card purchase', 'Accrual'].includes(e.kind)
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
  total(d.goals.filter((x) => !w || x.wallet === w).map((x) => x.amount))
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
  const due = total(d.bills.filter((b) => b.end <= end).map((b) => b.amount - paid(d, b.id, end)))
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
  const tx = new Set(d.entries.map((t) => t.id))
  for (const s of d.sources)
    if (s.status === 'linked') check(s.tx && tx.has(s.tx), 'Missing source link.')
  for (const s of [...d.goals, ...d.pay, ...d.statements])
    check(wallets.has(s.wallet), 'Missing wallet.')
  for (const e of d.entries) {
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
    if (e.reversed) continue
    for (const w of [e.wallet, e.to])
      if (w) check(day(e) >= (starts.get(w) || ''), 'This predates the opening balance.')
    if (e.bill)
      check(
        d.bills.some(
          (b) =>
            b.id === e.bill &&
            (b.accrual ? ['Bill clearance', 'Accrual'].includes(e.kind) : e.kind === 'Expense')
        ),
        'Invalid bill link.'
      )
  }
  for (const b of d.bills) {
    check(paid(d, b.id) <= b.amount, 'Payment exceeds the bill.')
    if (b.accrual)
      check(
        active(d).filter((x) => x.kind === 'Accrual' && x.bill === b.id && x.amount === b.amount)
          .length === 1,
        'Accrued bill requires its original expense.'
      )
  }
  report(d)
}
export function post(d: DB, input: Omit<Entry, 'id' | 'created'>) {
  const e = entry.parse({ ...input, id: uid(), created: stamp() })
  check(!locked(d, e), 'Reopen the verified period in Wallets first.')
  check(
    !d.wallets.some((w) => w.archived && [e.wallet, e.to].includes(w.id)),
    'Unarchive the wallet first.'
  )
  d.entries.push(e)
  return e.id
}
export function reverse(d: DB, id: string) {
  const t = d.entries.find((e) => e.id === id)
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
