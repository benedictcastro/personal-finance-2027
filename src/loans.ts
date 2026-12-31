import { z } from 'zod'
import { occurrence, addDays, addMonths, type Rhythm } from './dates'
import {
  active,
  check,
  day,
  post,
  reverse,
  stamp,
  total,
  uid,
  type DB,
  type Debt,
  type Entry,
} from './domain'
import type { Contract, LoanRow, Parts, Payment } from './loanSchema'

export const keys = ['principal', 'interest', 'fees'] as const
export const zero = (): Parts => ({ principal: 0, interest: 0, fees: 0 })
export const amount = (p: Parts) => total(keys.map((k) => p[k]))
export function sum(items: Parts[]) {
  const result = zero()
  for (const item of items) for (const k of keys) result[k] = total([result[k], item[k]])
  return result
}
function validParts(p: Parts) {
  check(
    keys.every((k) => Number.isSafeInteger(p[k]) && p[k] >= 0) && amount(p) > 0,
    'Enter nonnegative components and a positive total.'
  )
}
export function flatInterest(original: number, basisPoints: number) {
  check(Number.isSafeInteger(basisPoints) && basisPoints >= 0, 'Enter a nonnegative whole-term rate.')
  const value = Number((BigInt(original) * BigInt(basisPoints) + 5000n) / 10000n)
  check(Number.isSafeInteger(value), 'Interest exceeds the supported range.')
  return value
}
export function schedule(
  r: Rhythm,
  first: string,
  count: number,
  parts: Parts,
  regular?: number,
  endOfMonth = false
) {
  check(Number.isInteger(count) && count > 0 && count <= 600, 'Use 1–600 installments.')
  check(z.iso.date().safeParse(first).success, 'Check the first due date.')
  validParts(parts)
  const monthly = Math.floor(amount(parts) / count)
  const target = regular ?? monthly
  check(
    target > 0 && target * (count - 1) < amount(parts),
    'Check the installment amount and number of terms.'
  )
  const rows: LoanRow[] = []
  let rest = { ...parts }
  for (let i = 0; i < count; i++) {
    const date =
      endOfMonth && r.frequency === 'monthly'
        ? addDays(addMonths(first.slice(0, 7) + '-01', i + 1), -1)
        : occurrence(r, first, i)
    if (!i && endOfMonth) check(date === first, 'Choose a month-end first due date.')
    const last = i === count - 1
    const value = last ? amount(rest) : target
    // Equal charge portions, with residual centavos on the final date. A custom
    // regular total can shift principal, but never exceed the contract.
    let interest = last ? rest.interest : Math.floor(parts.interest / count)
    let fees = last ? rest.fees : Math.floor(parts.fees / count)
    if (regular === undefined && value - interest - fees > rest.principal) {
      const shift = value - interest - fees - rest.principal
      const extra = Math.min(shift, rest.interest - interest)
      interest += extra
      fees += shift - extra
    }
    const principal = value - interest - fees
    check(
      principal >= 0 && principal <= rest.principal,
      'Regular installment conflicts with the charge split. Use manual terms.'
    )
    rows.push({ id: uid(), date, principal, interest, fees })
    rest = {
      principal: rest.principal - principal,
      interest: rest.interest - interest,
      fees: rest.fees - fees,
    }
  }
  return rows
}
export function checkRows(rows: LoanRow[], original: number, start: string) {
  check(rows.length > 0 && rows.length <= 600, 'Use 1–600 installments.')
  const ids = new Set<string>()
  for (const [i, row] of rows.entries()) {
    validParts(row)
    check(!ids.has(row.id), 'Duplicate installment.')
    ids.add(row.id)
    check(
      z.iso.date().safeParse(row.date).success &&
        row.date >= start &&
        (!i || row.date > rows[i - 1].date),
      'Use increasing due dates on or after receipt.'
    )
  }
  check(sum(rows).principal === original, 'Scheduled principal must equal original principal.')
  amount(sum(rows))
}
export function loanState(c: Contract, asOf = '9999-12-31') {
  const issued = c.effective && c.effective <= asOf && !c.cancelled ? c.original : 0
  const allocations = new Map<string, { values: Parts[]; payments: Payment[] }>()
  const included = c.payments.filter((p) => !p.reversed && issued && (!p.date || p.date <= asOf))
  for (const payment of included)
    for (const a of payment.allocations) {
      const item = allocations.get(a.row) ?? { values: [], payments: [] }
      item.values.push(a)
      item.payments.push(payment)
      allocations.set(a.row, item)
    }
  const rows = c.rows.map((row, index) => {
    const list = allocations.get(row.id)
    const paid = sum(list?.values ?? []),
      remaining = zero()
    for (const k of keys) {
      remaining[k] = row[k] - paid[k]
      check(remaining[k] >= 0, 'Allocated amount exceeds this installment.')
    }
    const left = amount(remaining)
    const status = c.cancelled
      ? 'Cancelled'
      : !issued
        ? 'Planned'
        : !left
          ? 'Paid'
          : amount(paid)
            ? 'Partially paid'
            : row.date < asOf
              ? 'Overdue'
              : row.date === asOf
                ? 'Due today'
                : 'Upcoming'
    return {
      ...row,
      number: index + 1,
      total: amount(row),
      paid,
      remaining,
      left,
      status,
      payments: list?.payments ?? [],
    }
  })
  const paid = sum(included),
    remaining = sum(rows.map((r) => r.remaining)),
    next = rows.find((r) => r.left)
  const complete = rows.filter((r) => !r.left).length
  const progress = Number((BigInt(amount(paid)) * 100n) / BigInt(amount(sum(c.rows))))
  return {
    issued,
    rows,
    paid,
    remaining,
    next,
    complete,
    progress,
    overdue: rows.filter((r) => issued && r.left && r.date < asOf),
  }
}
export type State = ReturnType<typeof loanState>
export function suggest(s: State, from: number, value: number) {
  const parts = zero()
  for (const row of s.rows.slice(from))
    for (const k of ['fees', 'interest', 'principal'] as const) {
      const n = Math.min(value, row.remaining[k])
      parts[k] += n
      value -= n
    }
  return parts
}
export type PaymentInput = Omit<Payment, 'allocations' | 'links' | 'reversed' | 'id'> & {
  links?: string[]
  wallet?: string
  from?: number
  replace?: string
}
function allocate(c: Contract, input: PaymentInput) {
  validParts(input)
  check(amount(input) === input.total, 'Principal, interest and fees must equal the total payment.')
  check(
    input.from === undefined ||
      (Number.isInteger(input.from) && input.from >= 0 && input.from < c.rows.length),
    'Select an installment.'
  )
  const s = loanState(c)
  const remaining = { ...input },
    allocations: Payment['allocations'] = []
  for (const row of s.rows.slice(input.from ?? 0)) {
    const take = { row: row.id, ...zero() }
    for (const k of keys) {
      take[k] = Math.min(remaining[k], row.remaining[k])
      remaining[k] -= take[k]
    }
    if (amount(take)) allocations.push(take)
  }
  check(
    !amount(remaining),
    'Excess payment. Review outstanding components or select an earlier installment.'
  )
  return allocations
}
export function ownerOf(d: DB, id: string) {
  return d.debts.find(
    (b) =>
      b.contract &&
      !b.contract.cancelled &&
      (b.contract.receipt === id ||
        b.contract.feeEntry === id ||
        b.contract.payments.some((p) => !p.reversed && p.links.includes(id)))
  )
}
export function loanReview(d: DB) {
  const loose = active(d).filter(
    (t) => !t.debt && ['Loan received', 'Principal repayment'].includes(t.kind) && !ownerOf(d, t.id)
  )
  const legacy = d.debts.filter((b) => b.kind === 'Loan' && !b.contract)
  return { loose, legacy, count: loose.length + legacy.length }
}
export function payment(d: DB, b: Debt, input: PaymentInput, today: string) {
  const c = b.contract!
  const { mode, date, reference, notes, principal, interest, fees, wallet, links = [] } = input
  check(c.effective && !c.cancelled, 'Confirm the loan receipt first.')
  check(
    !['summary', 'history'].includes(mode) || !c.receipt,
    'Opening history is frozen after recognition.'
  )
  const prior = mode === 'history' || mode === 'summary'
  check(
    !prior || (c.mode === 'Existing' && !c.matched),
    'Only opening balances accept pre-ledger history.'
  )
  if (mode === 'history')
    check(
      !active(d).some(
        (t) =>
          t.kind === 'Principal repayment' &&
          day(t) === date &&
          t.amount === principal &&
          (!t.debt || t.debt === b.id) &&
          !ownerOf(d, t.id)
      ),
      'This principal payment appears in the ledger. Adjust the opening date and match the entry.'
    )
  if (mode === 'summary')
    check(
      !date && !c.payments.some((p) => !p.reversed && ['summary', 'history'].includes(p.mode)),
      'Use one opening summary or dated history.'
    )
  else {
    check(
      date && date >= b.start! && date <= today && z.iso.date().safeParse(date).success,
      'Check the actual payment date.'
    )
    check(
      prior ? date < c.effective : date >= c.effective,
      'Before opening use history. From opening onward match or post a ledger payment.'
    )
    if (prior)
      check(
        !c.payments.some((p) => !p.reversed && p.mode === 'summary'),
        'Do not mix a summary with dated history.'
      )
  }
  const allocations = allocate(c, input)
  const id = uid()
  const p: Payment = {
    id,
    mode,
    date,
    principal,
    interest,
    fees,
    total: input.total,
    reference: reference.trim(),
    notes,
    links: [...links],
    allocations,
  }
  check(
    mode === 'matched' ||
      !c.payments.some(
        (old) =>
          !old.reversed &&
          ((p.reference && old.reference.toLowerCase() === p.reference.toLowerCase()) ||
            (!p.reference &&
              old.date === date &&
              old.total === p.total &&
              keys.every((k) => p[k] === old[k])))
      ),
    'Possible duplicate. Review the linked records or enter a distinct reference.'
  )
  if (mode === 'posted') {
    check(wallet && date && !links.length, 'Choose a payment wallet.')
    const source = input.replace ? active(d).find((t) => t.id === input.replace) : undefined
    if (input.replace) {
      check(
        source &&
          !source.bill &&
          !source.split &&
          !source.debt &&
          !ownerOf(d, source.id) &&
          source.wallet === wallet &&
          day(source) === date &&
          source.amount === input.total &&
          ['Expense', 'Principal repayment'].includes(source.kind),
        'Choose one unassigned debit for the same total, wallet and date.'
      )
      reverse(d, source.id)
    }
    const candidates = active(d).filter(
      (t) => t.wallet === wallet && day(t) === date && !ownerOf(d, t.id) && (!t.debt || t.debt === b.id)
    )
    check(
      source ||
        !candidates.some(
          (t) =>
            (t.kind === 'Principal repayment' && principal === t.amount) ||
            (t.kind === 'Expense' &&
              t.amount === input.total &&
              (t.merchant === b.name || (!!p.reference && p.reference === t.reference)))
        ),
      'Possible ledger duplicate. Review and match the existing payment first.'
    )
    for (const k of keys)
      if (input[k]) {
        const tx = post(d, {
          previous: source?.id,
          batch: source?.batch,
          date: source?.date ?? date,
          posting: source?.posting,
          wallet,
          amount: input[k],
          kind: k === 'principal' ? 'Principal repayment' : 'Expense',
          category:
            k === 'principal' ? 'Loan principal' : k === 'interest' ? 'Interest' : 'Bank charges',
          debt: k === 'principal' ? b.id : undefined,
          merchant: b.name,
          reference: p.reference,
          notes,
          operation: id + ':' + k,
        })
        p.links.push(tx)
      }
  }
  if (mode === 'matched') {
    check(
      links.length > 0 && new Set(links).size === links.length && links.every((key) => !ownerOf(d, key)),
      'Select unused ledger entries.'
    )
    const linked = matchedInput(
      links.map((key) => {
        const e = active(d).find((v) => v.id === key)
        check(e && (!e.debt || e.debt === b.id), 'Choose available ledger entries.')
        return e
      })
    )
    check(
      date === linked.date && keys.every((k) => input[k] === linked[k]),
      'Payment differs from the ledger.'
    )
  }
  c.payments.push(p)
  return p
}
export function recognize(d: DB, b: Debt, today: string, match?: string) {
  const c = b.contract!
  check(
    !c.cancelled && !c.effective && b.start && b.start <= today,
    'Receipt already confirmed, cancelled or dated in the future.'
  )
  const date = b.start
  if (match) {
    const t = active(d).find((t) => t.id === match)
    check(
      t &&
        t.kind === 'Loan received' &&
        t.amount === c.original &&
        day(t) === date &&
        (!t.debt || t.debt === b.id) &&
        !ownerOf(d, t.id),
      'Match the exact receipt, date and principal.'
    )
    check(!c.upfront, 'Record any charges on a matched receipt separately.')
    c.receiving = t.wallet
    c.receipt = t.id
    c.matched = true
  } else {
    check(c.mode === 'New', 'An existing loan needs an opening liability or matched receipt.')
    check(
      !active(d).some(
        (t) =>
          t.kind === 'Loan received' &&
          day(t) === date &&
          t.amount === c.original &&
          (t.wallet === c.receiving || t.merchant === b.name)
      ),
      'Possible duplicate loan receipt. Match the ledger entry instead.'
    )
    check(
      c.feeMode !== 'Withheld' || c.upfront < c.original,
      'Withheld fees must be smaller than principal.'
    )
    const common = { date, merchant: b.name, reference: '' }
    c.receipt = post(d, {
      ...common,
      kind: 'Loan received',
      amount: c.original,
      wallet: c.receiving,
      category: 'Loan principal',
      debt: b.id,
      operation: b.id + ':received',
    })
    if (c.upfront)
      c.feeEntry = post(d, {
        ...common,
        kind: 'Expense',
        category: 'Bank charges',
        wallet: c.feeMode === 'Withheld' ? c.receiving : c.feeWallet,
        amount: c.upfront,
        operation: b.id + ':fee',
      })
  }
  c.effective = date
}
export function register(
  d: DB,
  b: Debt,
  today: string,
  options: { opening?: string; match?: string; receive?: boolean; history?: PaymentInput[] } = {}
) {
  const c = b.contract!
  check(!c.effective && !c.payments.length && !c.receipt, 'Registration requires an unposted plan.')
  const old = d.debts.find((v) => v.id === b.id)
  check(!old || (old.kind === 'Loan' && !old.contract), 'This loan has already been saved.')
  check(
    b.name.trim() && b.start && b.wallet && b.due === c.rows[0]?.date,
    'Check the lender, dates and wallet.'
  )
  checkRows(c.rows, c.original, b.start)
  check(
    !d.debts.some(
      (v) =>
        v.id !== b.id &&
        v.contract &&
        !v.contract.cancelled &&
        v.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
        v.start === b.start &&
        v.contract.original === c.original
    ),
    'A loan with this name, date and principal exists. Add a unique account reference to distinguish it.'
  )
  if (old) {
    b.legacyTerms = old
    d.debts[d.debts.indexOf(old)] = b
  } else d.debts.push(b)
  const { opening, match, history = [] } = options
  if (c.mode === 'Existing' && !match) {
    check(
      opening && opening >= b.start && opening <= today,
      'Choose an opening date between receipt and today.'
    )
    check(
      !active(d).some(
        (t) =>
          t.kind === 'Loan received' &&
          (t.debt === b.id ||
            (!t.debt && !ownerOf(d, t.id) && day(t) === b.start && t.amount === c.original))
      ),
      'Match the original receipt already in the ledger.'
    )
    c.effective = opening
    for (const item of history
      .filter((p) => ['history', 'summary'].includes(p.mode))
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')))
      payment(d, b, item, today)
    const open = c.original - loanState(c).paid.principal
    if (open)
      c.receipt = post(d, {
        kind: 'Loan opening',
        debt: b.id,
        date: opening,
        merchant: b.name,
        reference: '',
        category: 'Opening liability',
        wallet: b.wallet,
        amount: open,
        operation: b.id + ':opening',
      })
  } else {
    check(
      history.every((p) => p.mode === 'matched'),
      'Matched receipts already include principal. Match historical entries in the ledger.'
    )
    if (match || options.receive) recognize(d, b, today, match)
  }
  for (const item of history
    .filter((p) => p.mode === 'matched')
    .sort((a, b) => a.date!.localeCompare(b.date!)))
    payment(d, b, item, today)
  validateContracts(d)
}
export function reversePayment(d: DB, b: Debt, id: string) {
  const p = b.contract!.payments.find((p) => p.id === id && !p.reversed)
  check(
    p && (p.mode === 'posted' || p.mode === 'matched'),
    'Only a live posting or match can be reversed here.'
  )
  if (p.mode === 'posted') for (const tx of p.links) reverse(d, tx)
  else
    check(
      !d.entries.some((t) => t.debt === b.id && p.links.includes(t.id)),
      'A legacy principal link must be preserved.'
    )
  p.reversed = stamp()
}
export function restructure(b: Debt, from: number, rows: LoanRow[], reason: string, today: string) {
  const c = b.contract!
  check(
    !c.cancelled && from >= 0 && from < c.rows.length && reason.trim(),
    'Select future installments and enter the agreement reference.'
  )
  const removed = c.rows.slice(from)
  check(
    removed.every(
      (r) =>
        r.date >= today &&
        !c.payments.some((p) => !p.reversed && p.allocations.some((a) => a.row === r.id))
    ),
    'Only untouched future installments can be replaced.'
  )
  check(
    rows.every((r) => r.date >= today && !c.rows.some((old) => old.id === r.id)),
    'Use new future dates and identifiers.'
  )
  const next = [...c.rows.slice(0, from), ...rows]
  checkRows(next, c.original, b.start!)
  c.revisions.push({ at: stamp(), reason, from, rows: removed })
  c.rows = next
  b.count = next.length
  b.due = next[0].date
}
export function classify(t: Entry) {
  if (t.kind === 'Principal repayment') return 'principal'
  if (t.kind === 'Expense' && !t.bill && !t.split) {
    if (/interest/i.test(t.category)) return 'interest'
    if (/fee|charge/i.test(t.category)) return 'fees'
  }
}
export function matchedInput(entries: Entry[]): PaymentInput {
  check(
    entries.length && entries.every((t) => day(t) === day(entries[0]) && t.wallet === entries[0].wallet),
    'Match entries from one wallet and posting date.'
  )
  const values = zero()
  for (const t of entries) {
    const key = classify(t)
    check(
      key,
      'Match principal, interest or fee entries. Correct other classifications in History first.'
    )
    values[key] = total([values[key], t.amount])
  }
  return {
    ...values,
    mode: 'matched',
    links: entries.map((t) => t.id),
    date: day(entries[0]),
    total: amount(values),
    reference: entries[0].reference,
    notes: entries[0].notes || '',
  }
}
export function reverseRecognition(d: DB, b: Debt) {
  const c = b.contract!
  check(
    c.effective &&
      !c.matched &&
      !c.cancelled &&
      c.payments.every((p) => p.reversed || p.mode === 'history' || p.mode === 'summary'),
    'Reverse or unlink ledger payments first. Existing matched receipts stay in the ledger.'
  )
  for (const id of [c.feeEntry, c.receipt]) if (id) reverse(d, id)
  for (const bill of d.bills)
    if (bill.coveredBy === b.id) {
      delete bill.coveredBy
      bill.skipped = false
    }
  c.cancelled = stamp()
}
export function coverBill(d: DB, b: Debt, billId: string) {
  const bill = d.bills.find((x) => x.id === billId)
  check(
    bill &&
      b.contract?.effective &&
      !b.contract.cancelled &&
      !bill.skipped &&
      !bill.accrual &&
      !active(d).some((t) => t.bill === billId) &&
      b.contract.rows.some((r) => r.date === bill.end && amount(r) === bill.amount),
    'Only matching, unpaid, unaccrued bills can be replaced.'
  )
  bill.skipped = true
  bill.coveredBy = b.id
}
export function validateContracts(d: DB) {
  const entries = new Map(active(d).map((t) => [t.id, t]))
  const claimed = new Set<string>(),
    ids = new Set<string>()
  function claim(id: string, b: Debt) {
    const e = entries.get(id)
    check(
      e && (!e.debt || e.debt === b.id) && !claimed.has(id),
      'Missing or reused loan entry. Reverse or unlink the payment from the loan first.'
    )
    claimed.add(id)
    return e
  }
  for (const bill of d.bills)
    if (bill.coveredBy)
      check(
        bill.skipped && d.debts.some((b) => b.id === bill.coveredBy && b.contract),
        'Invalid installment bill reference.'
      )
  for (const b of d.debts) {
    const c = b.contract
    if (!c) continue
    check(
      b.kind === 'Loan' &&
        b.start &&
        b.wallet &&
        b.count === c.rows.length &&
        b.due === c.rows[0]?.date &&
        [b.wallet, c.receiving, c.feeWallet].every((id) => d.wallets.some((w) => w.id === id)),
      'Invalid loan, term count or wallet.'
    )
    checkRows(c.rows, c.original, b.start)
    const originals = c.rows.slice()
    for (const rev of [...c.revisions].reverse()) {
      originals.splice(rev.from, originals.length, ...rev.rows)
      checkRows(originals, c.original, b.start)
    }
    const interest = sum(originals).interest
    if (c.method === 'Free') check(!interest, 'Interest-free loans cannot include scheduled interest.')
    if (c.method === 'Flat')
      check(
        c.rate !== undefined && flatInterest(c.original, c.rate) === interest,
        'Interest must equal the agreed whole-term rate.'
      )
    if (!c.effective) {
      check(
        c.mode === 'New' && !c.receipt && !c.feeEntry && !c.payments.length && !c.matched,
        'Unfunded loan contains payments.'
      )
      continue
    }
    if (c.cancelled) {
      check(
        !c.matched &&
          [c.receipt, c.feeEntry].every(
            (id) => !id || d.entries.some((t) => t.id === id && t.reversed)
          ) &&
          c.payments.every((p) => p.reversed || !p.links.length),
        'Cancelled loan has live ledger entries.'
      )
      continue
    }
    check(c.effective >= b.start, 'Check the loan activation date.')
    const opening = c.mode === 'Existing' && !c.matched
    const history = c.payments.filter(
      (p) => !p.reversed && (p.mode === 'summary' || p.mode === 'history')
    )
    check(
      !history.length ||
        (opening && (history.length === 1 || history.every((p) => p.mode === 'history'))),
      'Invalid opening history.'
    )
    const issued = c.original - sum(history).principal
    if (issued) {
      check(c.receipt, 'Missing loan recognition.')
      const e = claim(c.receipt, b)
      check(
        e.kind === (opening ? 'Loan opening' : 'Loan received') &&
          day(e) === c.effective &&
          e.amount === issued &&
          (opening || (e.wallet === c.receiving && b.start === c.effective)),
        'Loan recognition does not agree with the ledger.'
      )
    } else check(!c.receipt, 'Fully repaid opening cannot create principal.')
    if (c.upfront) {
      check(c.feeEntry && !opening, 'Missing upfront fee.')
      const e = claim(c.feeEntry, b)
      check(
        classify(e) === 'fees' &&
          e.amount === c.upfront &&
          day(e) === c.effective &&
          e.wallet === (c.feeMode === 'Withheld' ? c.receiving : c.feeWallet),
        'Upfront fee does not agree with the ledger.'
      )
    } else check(!c.feeEntry, 'Unexpected loan fee.')
    const rows = new Set(c.rows.map((r) => r.id))
    for (const p of c.payments) {
      check(
        !ids.has(p.id) && amount(p) === p.total,
        'Duplicate payment identifier or invalid payment amount.'
      )
      ids.add(p.id)
      if (p.reversed) {
        check(
          p.mode === 'posted'
            ? p.links.every((id) => d.entries.some((t) => t.id === id && t.reversed))
            : p.mode === 'matched',
          'Invalid reversal.'
        )
        continue
      }
      const allocated = sum(p.allocations)
      check(
        p.allocations.every((a) => rows.has(a.row) && amount(a) > 0) &&
          keys.every((k) => allocated[k] === p[k]),
        'Payment allocation mismatch.'
      )
      if (p.mode === 'history' || p.mode === 'summary') {
        check(
          !p.links.length &&
            (p.mode === 'summary' ? !p.date : p.date && p.date >= b.start && p.date < c.effective),
          'Check pre-opening payment dates.'
        )
      } else {
        const linked = matchedInput(p.links.map((id) => claim(id, b)))
        check(
          p.date &&
            p.date >= c.effective &&
            p.date === linked.date &&
            keys.every((k) => p[k] === linked[k]),
          'Linked transactions disagree with payment. Correct the loan first.'
        )
      }
    }
    loanState(c)
  }
  for (const e of entries.values())
    if (e.kind === 'Loan opening' || (e.debt && d.debts.some((b) => b.id === e.debt && b.contract)))
      check(
        claimed.has(e.id),
        'Unallocated loan posting. Match all linked principal entries or use Record payment.'
      )
}
