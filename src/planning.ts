import {
  addDays,
  addMonths,
  check,
  day,
  dueBills,
  installments,
  report,
  reserved,
  total,
  type DB,
  type Plan,
  type Series,
  type Entry,
  lines,
} from './domain'

export const endMonth = (month: string) => addDays(addMonths(month + '-01', 1), -1)
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
export const countdown = (a: string, b: string) => {
  const n = daysBetween(a, b)
  return n === 0 ? 'Today' : n < 0 ? Math.abs(n) + 'd overdue' : n + 'd away'
}

// Always compute from the original anchor. A short month must not move later dates.
export function generate(d: DB, s: Series) {
  check(
    Number.isSafeInteger(s.step) && s.step > 0 && s.step <= 365 && s.start <= s.until,
    'Check interval and end date.'
  )
  const list = d[s.kind],
    ids = new Set(list.map((b) => b.id))
  for (let i = 0; ; i++) {
    const date = s.unit === 'months' ? addMonths(s.start, s.step * i) : addDays(s.start, s.step * i)
    if (date > s.until || (s.paused && date >= s.paused)) break
    check(i < 600, 'Use a shorter schedule (up to 600 dates).')
    const id = s.id + '@' + date
    if (ids.has(id)) continue
    const plan: Plan = {
      id,
      series: s.id,
      date,
      end: date,
      category: s.category,
      name: s.name,
      wallet: s.wallet,
      period: date.slice(0, 7),
      amount: s.amount,
      target: s.target,
    }
    addPlan(d, s.kind, plan)
  }
}
export function addPlan(d: DB, key: 'pay' | 'bills', b: Plan) {
  const conflict = d[key].some(
    (p) =>
      !p.skipped &&
      p.date <= b.end &&
      p.end >= b.date &&
      (key === 'pay'
        ? p.wallet === b.wallet && p.category === b.category
        : p.name.toLowerCase() === b.name.toLowerCase())
  )
  check(!conflict, 'This overlaps an existing bill or pay window. Check provider, dates and category.')
  d[key].push(b)
}
export function salary(d: DB, p: Plan, asOf = '9999-12-31') {
  return total(
    d.entries
      .filter(
        (e) =>
          !e.reversed &&
          e.kind === 'Income' &&
          e.wallet === p.wallet &&
          e.category === p.category &&
          day(e) >= p.date &&
          day(e) <= p.end &&
          day(e) <= asOf
      )
      .map((e) => e.amount)
  )
}
export const nextPay = (d: DB, today: string) =>
  d.pay
    .filter((p) => !p.skipped && p.end >= today && p.amount > salary(d, p, today))
    .sort((a, b) => a.date.localeCompare(b.date))[0]
export function projection(d: DB, today: string, end: string) {
  check(today <= end, 'Choose today or a later date.')
  const cash = report(d, '', today).cash
  const payments = [
    ...dueBills(d, end, today).map(({ bill, left }) => ({
      name: bill.name,
      date: bill.end,
      amount: left,
      route: 'Bills',
    })),
    ...d.debts
      .filter((b) => b.kind !== 'Receivable')
      .flatMap((b) =>
        installments(d, b, today)
          .filter((i) => i.date <= end)
          .map((i) => ({ name: b.name, date: i.date, amount: i.amount, route: 'Debts & cards' }))
      ),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const due = total(payments.map((p) => p.amount)),
    held = reserved(d)
  const expected = total(
    d.pay
      .filter((p) => !p.skipped && p.date <= end && p.end >= today)
      .map((p) => Math.max(0, p.amount - salary(d, p, today)))
  )
  return {
    cash,
    due,
    held,
    expected,
    payments,
    safe: total([cash, -held, -due]),
    forecast: total([cash, expected, -due]),
  }
}
export function budgetStatus(d: DB, b: Plan) {
  const calc = (p: Plan) => {
    const values = report(d, p.date, p.end)
    if (!p.category) return values.expense
    const included = new Set([
      p.category,
      ...d.categories.filter((c) => c.parent === p.category).map((c) => c.name),
    ])
    return total([...included].map((name) => values.spending[name] || 0))
  }
  const spent = calc(b)
  let carry = 0,
    previous = b
  const chain: Plan[] = []
  while (previous.rollover) {
    const prior = d.budgets.filter(
      (p) => p.category === b.category && p.end === addDays(previous.date, -1)
    )
    if (prior.length !== 1) break
    previous = prior[0]
    chain.push(previous)
  }
  for (const p of chain.reverse()) carry = Math.max(0, total([carry, p.amount, -calc(p)]))
  const limit = total([b.amount, carry])
  return {
    spent,
    carry,
    limit,
    remaining: total([limit, -spent]),
    percent: Math.round((spent / limit) * 100),
  }
}
export function summarize(entries: Entry[], wallet = '', category = '') {
  let income = 0,
    expense = 0,
    flow = 0,
    operating = 0,
    financing = 0,
    investing = 0,
    other = 0
  const categories = new Map<string, number>()
  for (const e of entries) {
    if (e.reversed || (wallet && wallet !== e.wallet && wallet !== e.to)) continue
    for (const [a, n] of lines(e)) {
      const match = !category || a.slice(a.indexOf('/') + 1) === category
      if (a.startsWith('Income/') && match) income = total([income, -n])
      if (a.startsWith('Expense/') && match) {
        expense = total([expense, n])
        categories.set(a.slice(8), total([categories.get(a.slice(8)) || 0, n]))
      }
      if (
        !category &&
        a.startsWith('Wallet/') &&
        (!wallet || a === 'Wallet/' + wallet) &&
        e.kind !== 'Opening'
      ) {
        flow = total([flow, n])
        if (['Invest', 'Divest', 'Lend', 'Collection'].includes(e.kind))
          investing = total([investing, n])
        else if (['Loan received', 'Principal repayment', 'Card payment'].includes(e.kind))
          financing = total([financing, n])
        else if (
          ['In transit', 'From transit', 'Transfer', 'Adjustment in', 'Adjustment out'].includes(e.kind)
        )
          other = total([other, n])
        else operating = total([operating, n])
      }
    }
  }
  return {
    income,
    expense,
    flow,
    operating,
    financing,
    investing,
    other,
    categories,
    surplus: total([income, -expense]),
  }
}
