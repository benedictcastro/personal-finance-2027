import {
  active,
  cents,
  check,
  delta,
  difference,
  paid,
  post,
  reverse,
  stamp,
  uid,
  walletName,
  type DB,
  type Source,
  type Kind,
  type Entry,
} from './domain'
import { digest } from './vault'
import { z } from 'zod'
export const fields = [
  'date',
  'posting',
  'amount',
  'debit',
  'credit',
  'direction',
  'description',
  'reference',
  'currency',
  'status',
  'source_id',
] as const
export type Mapping = Partial<Record<(typeof fields)[number], number>>
export function detect(headers: string[]): Mapping {
  return Object.fromEntries(
    fields.map((k) => [k, headers.findIndex((h) => h.trim().toLowerCase().replaceAll(' ', '_') === k)])
  )
}
export const sensitive =
  /\b(otp|passcode|password|verification code|one[- ]time|security code|authentication code|pin|promo|promotion|unsubscribe now)\b/i
export const failed = /failed|declined|unsuccessful|cancelled|canceled/i
export const adapters = ['MARIBANK', 'GOTYME', 'GCASH', 'METROBANK'].map((wallet) => ({
  wallet,
  validated: false,
  detect,
}))
export interface FutureBankAPI {
  enabled: false
  readOnly: true
  fetchStatements: (start: string, end: string) => Promise<File[]>
}
export function parseDate(s: string, format: string) {
  const bits = s.split(/[./-]/)
  if (bits[0]?.length !== 4 && bits.length === 3) {
    const [a, b, y] = bits
    s = [y, ...(format === 'DMY' ? [b, a] : [a, b]).map((x) => x.padStart(2, '0'))].join('-')
  }
  return z.iso.date().safeParse(s).success ? s : ''
}
export type Options = {
  wallet: string
  format: string
  unit: string
  type: string
  map: Mapping
  batch: string
}
export async function normalize(data: string[][], o: Options, d: DB) {
  const repeats = new Map<string, number>()
  const fileHash = await digest(JSON.stringify(data))
  const rows: Source[] = []
  for (let offset = 0; offset < data.length; offset += 256) {
    const slice = data.slice(offset, offset + 256)
    const hashes = await Promise.all(slice.map((row) => digest(JSON.stringify(row))))
    for (const [index, row] of slice.entries()) {
      const get = (k: keyof Mapping) => row[o.map[k] ?? -1]?.trim() || ''
      const text = row.join(' ')
      check(!sensitive.test(text), 'Remove sensitive or promotional rows before importing.')
      const description = get('description').slice(0, 180)
      const currency = get('currency').toUpperCase() || 'PHP'
      const date = parseDate(get('date'), o.format),
        posting = parseDate(get('posting'), o.format)
      let direction = get('direction').toUpperCase()
      if (['CR', 'CREDIT'].includes(direction)) direction = 'IN'
      if (['DR', 'DEBIT'].includes(direction)) direction = 'OUT'
      let amount
      const value = (s: string) =>
        o.unit === 'Centavos'
          ? /^-?\d+$/.test(s)
            ? Number(s)
            : NaN
          : cents(o.unit === 'Comma' ? s.replaceAll('.', '').replace(',', '.') : s, true)
      try {
        if (get('amount')) {
          const n = value(get('amount'))
          if (!direction) direction = n < 0 ? 'OUT' : 'IN'
          if (n < 0 && direction === 'IN') throw Error()
          amount = Math.abs(n)
        } else {
          const dr = value(get('debit') || '0'),
            cr = value(get('credit') || '0')
          if (Boolean(dr) === Boolean(cr) || !Number.isFinite(dr + cr)) throw Error()
          amount = Math.abs(dr || cr)
          direction = dr ? 'OUT' : 'IN'
        }
      } catch {
        amount = undefined
      }
      if (!Number.isSafeInteger(amount) || !amount) amount = undefined
      const hash = hashes[index]
      const count = (repeats.get(hash) || 0) + 1
      repeats.set(hash, count)
      const key = get('source_id') || (get('reference') ? '' : fileHash + '-') + hash + '-' + count
      const status = get('status')
      const reason = failed.test(status + ' ' + description)
        ? 'Failed'
        : !date || (!posting && get('posting'))
          ? 'Invalid date'
          : !amount
            ? 'Missing or invalid amount'
            : currency !== 'PHP'
              ? 'Unsupported currency'
              : !['IN', 'OUT'].includes(direction)
                ? 'Unknown direction'
                : (status && !/^(posted|success|completed|settled|confirmed)$/i.test(status)) ||
                    /reversed|reversal|pending/i.test(description)
                  ? 'Check status'
                  : ''
      rows.push({
        id:
          o.type === 'EMAIL' && /^gmail:[a-z0-9]+$/i.test(key)
            ? key
            : o.type + ':' + o.wallet + ':' + key,
        type: o.type,
        wallet: o.wallet,
        description,
        direction,
        amount,
        date,
        posting: posting || undefined,
        reference: get('reference'),
        currency,
        status: reason === 'Failed' ? 'rejected' : 'review',
        reason,
        hash,
        batch: o.batch,
        observedAt: stamp(),
        version: 1,
        institution: walletName(d, o.wallet),
      })
    }
  }
  return rows
}
const patterns: [RegExp, Kind, string][] = [
  [/^PAYROLL$/i, 'Income', 'Salary'],
  [/^INTEREST$/i, 'Income', 'Interest'],
  [/^TRANSFER_FEE$/i, 'Expense', 'Bank charges'],
  [/^RESTAURANT$/i, 'Expense', 'Dining'],
  [/^ELECTRICITY$/i, 'Expense', 'Electricity'],
  [/^TRANSPORT$/i, 'Expense', 'Transport'],
  [/^RESTAURANT_REFUND$/i, 'Refund', 'Dining'],
  [/^LOAN_PROCEEDS$/i, 'Loan received', 'Loan'],
  [/^LOAN_PRINCIPAL$/i, 'Principal repayment', 'Loan'],
  [/^LOAN_INTEREST$/i, 'Expense', 'Interest'],
]
export function classify(d: DB, s: Source) {
  const rules = d.rules.filter(
    (r) =>
      (!r.wallet || r.wallet === s.wallet) &&
      s.description.toLowerCase().includes(r.pattern.toLowerCase())
  )
  if (rules.length) return rules.length === 1 ? rules[0] : undefined
  if (s.type === 'EMAIL' && s.direction === 'OUT') {
    if (s.description === 'GCash bill payment') return { kind: 'Expense' as const, category: 'Bills' }
    if (s.description === 'GCash bank transfer' || s.description === 'Metrobank transfer')
      return { kind: 'Expense' as const, category: 'Money sent' }
  }
  const match = patterns.find(([re]) => re.test(s.description))
  return match ? { kind: match[1], category: match[2] } : undefined
}
const signed = (s: Source) => (s.direction === 'IN' ? 1 : -1) * (s.amount || 0)
const near = (a: string, b: string, n: number) => Math.abs(Date.parse(a) - Date.parse(b)) <= 86400000 * n
// Bank evidence may describe a net receipt or one debit for several journal lines.
function groupedLoans(d: DB) {
  const map = new Map<string, Entry[]>()
  const tx = new Map(active(d).map((t) => [t.id, t]))
  function add(id: string, n: number) {
    const t = tx.get(id)
    if (!t) return
    const key = t.wallet + ':' + n
    map.set(key, [...(map.get(key) ?? []), t])
  }
  for (const b of d.debts) {
    const c = b.contract
    if (!c || c.cancelled) continue
    if (c.receipt && c.feeMode === 'Withheld' && c.upfront) add(c.receipt, c.original - c.upfront)
    for (const p of c.payments) if (!p.reversed && p.links.length > 1) add(p.links[0], -p.total)
  }
  return map
}
export function candidates(d: DB, s: Source) {
  const grouped = (groupedLoans(d).get(s.wallet + ':' + signed(s)) ?? []).filter((e) =>
    near(e.date, s.date, d.settings.days)
  )
  return grouped.concat(
    active(d).filter(
      (e) =>
        e.kind !== 'Opening' && delta(e, s.wallet) === signed(s) && near(e.date, s.date, d.settings.days)
    )
  )
}
export function link(s: Source, id: string, reason: string) {
  s.status = 'linked'
  s.tx = id
  s.reason = reason
}
const own = (s: Source) =>
  /^(OWN_TRANSFER_(TO|FROM)_[A-Z0-9-]+|ATM_WITHDRAWAL|ATM_CASH_RECEIVED)$/i.test(s.description)
export function ingest(d: DB, rows: Source[], name: string) {
  const prior = new Map(d.sources.map((x) => [x.id, x]))
  const emailRefs = new Set<string>()
  const emailKey = (s: Source) => JSON.stringify([s.wallet, s.reference])
  for (const row of d.sources) if (row.type === 'EMAIL' && row.reference) emailRefs.add(emailKey(row))
  const fresh: Source[] = []
  for (const s of structuredClone(rows)) {
    const old = prior.get(s.id)
    if (old) {
      if (old.hash === s.hash || s.id.startsWith('gmail:')) continue
      s.id += ':' + s.hash
      if (prior.has(s.id)) continue
      s.reason = 'Source changed'
    }
    if (s.type === 'EMAIL' && s.reference) {
      if (emailRefs.has(emailKey(s))) s.reason = 'Possible duplicate or correction'
      emailRefs.add(emailKey(s))
    }
    prior.set(s.id, s)
    fresh.push(s)
  }
  if (!fresh.length) return 0
  const batch = fresh[0].batch
  d.batches.push({ id: batch, name, date: stamp() })
  for (const row of fresh) d.sources.push(row)
  // Index only in memory. Include each posting immediately so later rows see it.
  const refIndex = new Map<string, Entry[]>(),
    amountIndex = new Map<string, Entry[]>(),
    starts = new Map<string, string>()
  function indexPosting(t: Entry) {
    if (t.kind === 'Opening') {
      starts.set(t.wallet, t.date)
      return
    }
    for (const w of [t.wallet, t.to]) {
      if (!w) continue
      const byAmount = w + ':' + delta(t, w)
      if (!amountIndex.has(byAmount)) amountIndex.set(byAmount, [])
      amountIndex.get(byAmount)!.push(t)
      if (t.reference) {
        const key = w + ':' + t.reference
        if (!refIndex.has(key)) refIndex.set(key, [])
        refIndex.get(key)!.push(t)
      }
    }
  }
  for (const t of active(d)) indexPosting(t)
  const record = (t: Parameters<typeof post>[1]) => {
    const id = post(d, t)
    indexPosting(d.entries.at(-1)!)
    return id
  }
  const combined = groupedLoans(d)
  const pendingTransfers = new Map<string, Source[]>()
  for (const row of d.sources)
    if (own(row) && row.reference) {
      if (!pendingTransfers.has(row.reference)) pendingTransfers.set(row.reference, [])
      pendingTransfers.get(row.reference)!.push(row)
    }
  for (const s of fresh) {
    if (s.status !== 'review' || s.reason) continue
    const w = d.wallets.find((x) => x.id === s.wallet)
    if (
      !w ||
      w.archived ||
      !s.amount ||
      !s.date ||
      s.currency !== 'PHP' ||
      !['IN', 'OUT'].includes(s.direction)
    ) {
      s.reason = 'Check fields'
      continue
    }
    if ((starts.get(w.id) || '') > (s.posting || s.date)) {
      s.reason = 'Before opening'
      continue
    }
    if (
      /\b(amount due|bill due|bill notice|payment due|due date|statement ready)\b/i.test(s.description)
    ) {
      s.reason = 'Bill notice'
      continue
    }
    if (combined.get(w.id + ':' + signed(s))?.some((t) => near(t.date, s.date, d.settings.days))) {
      s.reason = 'Possible combined loan posting. Match the linked payment or net receipt.'
      continue
    }
    const possible = (amountIndex.get(w.id + ':' + signed(s)) || []).filter((e) =>
      near(e.date, s.date, d.settings.days)
    )
    const refs = refIndex.get(w.id + ':' + s.reference) || []
    if (
      refs.length === 1 &&
      possible.includes(refs[0]) &&
      refs[0].date === s.date &&
      (!s.posting || s.posting === (refs[0].posting || refs[0].date)) &&
      (refs[0].merchant === s.description ||
        s.description === 'Email alert' ||
        refs[0].kind === 'Transfer') &&
      d.sources.some((x) => x.tx === refs[0].id && x.type !== s.type)
    ) {
      link(s, refs[0].id, 'Additional evidence')
      continue
    }
    if (refs.length || possible.some((e) => !e.reference || !s.reference || s.type === 'SHORTCUT')) {
      s.reason = 'Possible duplicate or correction'
      continue
    }
    if (own(s) && ['STATEMENT', 'MANUAL'].includes(s.type)) {
      const pairs = (x: Source) =>
        (pendingTransfers.get(x.reference) || []).filter(
          (y) =>
            ['STATEMENT', 'MANUAL'].includes(y.type) &&
            y.status === 'review' &&
            (!y.reason || y.reason === 'Unmatched transfer') &&
            own(y) &&
            x.wallet !== y.wallet &&
            x.reference &&
            x.reference === y.reference &&
            x.amount === y.amount &&
            x.direction !== y.direction &&
            near(x.date, y.date, d.settings.days)
        )
      const matches = pairs(s)
      if (
        matches.length !== 1 ||
        pairs(matches[0]).length !== 1 ||
        candidates(d, matches[0]).some((e) => !e.reference || e.reference === s.reference)
      ) {
        s.reason = 'Unmatched transfer'
        continue
      }
      const a = s.direction === 'OUT' ? s : matches[0],
        b = a === s ? matches[0] : s
      if (
        (a.posting || a.date) > (b.posting || b.date) ||
        !near(a.posting || a.date, b.posting || b.date, d.settings.days) ||
        b.currency !== 'PHP' ||
        a.currency !== 'PHP' ||
        !['IN', 'OUT'].includes(b.direction) ||
        !['IN', 'OUT'].includes(a.direction) ||
        [a, b].some((row) =>
          d.statements.some(
            (p) =>
              p.wallet === row.wallet &&
              !p.opened &&
              p.end >= (row.posting || row.date) &&
              difference(d, p) === 0
          )
        ) ||
        !(
          (a.description === 'ATM_WITHDRAWAL' &&
            b.wallet === 'CASH' &&
            b.description === 'ATM_CASH_RECEIVED') ||
          (a.description === 'OWN_TRANSFER_TO_' + b.wallet &&
            b.description === 'OWN_TRANSFER_FROM_' + a.wallet)
        )
      ) {
        s.reason = 'Check transfer details'
        continue
      }
      if ((a.posting || a.date) !== (b.posting || b.date)) {
        for (const row of [a, b]) {
          const id = record({
            kind: row === a ? 'In transit' : 'From transit',
            wallet: row.wallet,
            amount: s.amount,
            date: row.date,
            posting: row.posting,
            category: 'Transfer',
            reference: s.reference,
            merchant: row.description,
            batch,
          })
          link(row, id, 'Transfer via clearing')
        }
        continue
      }
      const id = record({
        kind: 'Transfer',
        wallet: a.wallet,
        to: b.wallet,
        amount: s.amount,
        date: a.date,
        posting: a.posting,
        category: 'Transfer',
        reference: s.reference,
        merchant: a.description,
        batch,
      })
      link(a, id, 'Transfer')
      link(b, id, 'Transfer')
      continue
    }
    const rule = classify(d, s)
    if (
      !rule ||
      !(
        ['STATEMENT', 'MANUAL'].includes(s.type) ||
        (s.type === 'SHORTCUT' && 'pattern' in rule && rule.wallet === s.wallet)
      )
    ) {
      s.reason =
        s.type === 'EMAIL' && /^(GCash bank|Metrobank) transfer$/.test(s.description)
          ? 'Check destination and fees. Choose Transfer if both wallets are yours.'
          : /amount due|bill due/i.test(s.description)
            ? 'Bill notice'
            : 'Confirm alert or category'
      continue
    }
    const t: Omit<Entry, 'id' | 'created'> = {
      kind: rule.kind,
      category: rule.category,
      date: s.date,
      posting: s.posting,
      amount: s.amount,
      reference: s.reference,
      wallet: s.wallet,
      merchant: s.description,
      batch,
    }
    if (delta({ ...t, id: '', created: '' }, w.id) !== signed(s)) {
      s.reason = 'Direction conflicts with rule'
      continue
    }
    if (t.kind === 'Expense') {
      const bills = d.bills.filter(
        (b) =>
          !b.skipped &&
          b.period === s.date.slice(0, 7) &&
          b.name.toLowerCase() === s.description.toLowerCase() &&
          b.amount - paid(d, b.id) > 0
      )
      if (bills.length) {
        if (bills.length !== 1 || bills[0].amount - paid(d, bills[0].id) !== s.amount) {
          s.reason = 'Check bill payment'
          continue
        }
        t.bill = bills[0].id
        if (bills[0].accrual) t.kind = 'Bill clearance'
      }
    }
    if (
      d.statements.some(
        (period) =>
          !period.opened &&
          period.closing !== undefined &&
          period.wallet === s.wallet &&
          period.end >= (s.posting || s.date) &&
          difference(d, period) === 0
      )
    ) {
      s.reason = 'Verified period'
      continue
    }
    link(s, record(t), 'Rule')
  }
  return fresh.length
}
export function undoBatch(d: DB, id: string) {
  const b = d.batches.find((x) => x.id === id)
  check(b && !b.undone, 'Already undone.')
  b.undone = stamp()
  for (const s of d.statements) if (s.batch === id) s.opened = b.undone
  for (const e of active(d)) if (e.batch === id) reverse(d, e.id)
  for (const s of d.sources)
    if (s.batch === id) {
      s.status = 'rejected'
      s.reason = 'Batch undone'
      delete s.tx
    }
}
export function example(d: DB, rows: string[][], balances: Record<string, number>) {
  for (const [wallet, amount] of Object.entries(balances))
    post(d, {
      kind: 'Opening',
      wallet,
      date: '2027-01-01',
      category: 'Opening',
      amount,
      reference: '',
      merchant: '',
    })
  const batch = uid()
  return Promise.all(
    rows.map(async (row) => {
      const [s] = await normalize(
        [row],
        {
          batch,
          wallet: row[2],
          type: row[1],
          format: 'MDY',
          unit: 'Centavos',
          map: { date: 3, amount: 4, direction: 5, description: 6, reference: 7, source_id: 0 },
        },
        d
      )
      return s
    })
  )
}
export function newStatement(
  d: DB,
  wallet: string,
  start: string,
  end: string,
  closing?: number,
  batch?: string
) {
  check(start <= end, 'Check statement dates. Use a completed period.')
  d.statements.push({ id: uid(), start, end, wallet, closing, created: stamp(), batch })
}
