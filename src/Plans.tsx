import { useState } from 'react'
import { PiggyBank, CalendarDays, ChartPie, BookOpen, Banknote } from 'lucide-react'
import {
  active,
  check,
  cents,
  day,
  decimal,
  lines,
  paid,
  post,
  report,
  reserve,
  reserved,
  total,
  uid,
  walletName,
  type DB,
  type Plan,
} from './domain'
import { Choose, Empty, Field, form, Menu, Period, Select, useApp, type Panel } from './ui'
import { download } from './vault'
export const endMonth = (p: string) =>
  new Date(Date.UTC(+p.slice(0, 4), +p.slice(-2), 0)).toISOString().slice(0, 10)
function budget(d: DB, b: Plan) {
  const r = report(d, b.date, b.end)
  return b.category ? r.spending[b.category] || 0 : r.expense
}
function salary(d: DB, b: Plan) {
  return total(
    active(d)
      .filter(
        (e) =>
          e.kind === 'Income' &&
          e.wallet === b.wallet &&
          e.category === b.category &&
          day(e) >= b.date &&
          day(e) <= b.end
      )
      .map((t) => t.amount)
  )
}
export function csvCell(value: string) {
  const safe =
    /^[\s\p{Cc}]*[=+\-@＝＋－＠]/u.test(value) && !/^-\d+\.\d\d$/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function exportCSV(d: DB, name: string, period?: string) {
  if (!confirm('This export is unencrypted and may disclose your finances. Save privately?')) return
  const from = period ? period + '-01' : '',
    end = period ? endMonth(period) : '9999-12-31'
  const r = report(d, from, end)
  const rows: string[][] = []
  if (name === 'Journal') {
    rows.push([
      'ID',
      'Date',
      'Posting',
      'Kind',
      'Wallet',
      'Merchant',
      'Category',
      'Reference',
      'Account',
      'Debit PHP',
      'Credit PHP',
      'Status',
    ])
    for (const e of d.entries)
      if (day(e) >= from && day(e) <= end)
        for (const [a, n] of lines(e))
          for (const sign of e.reversed ? [1, -1] : [1]) {
            rows.push([
              e.id,
              e.date,
              day(e),
              e.kind,
              walletName(d, e.wallet),
              e.merchant,
              e.category,
              e.reference,
              a,
              decimal(Math.max(0, n * sign)),
              decimal(Math.max(0, -n * sign)),
              sign === -1 ? 'Reversal ' + e.reversed : 'Posted',
            ])
          }
  } else {
    rows.push(['Report', 'Item', 'Date or period', 'PHP'])
    for (const [k, n] of Object.entries(r.trial)) rows.push(['Trial balance', k, end, decimal(n)])
    for (const k of ['income', 'expense', 'surplus', 'net', 'flow', 'cash', 'due', 'safe'] as const)
      rows.push(['Summary', k, period || 'All', decimal(r[k])])
    for (const b of d.budgets)
      rows.push(['Budget remaining', b.name, b.end, decimal(b.amount - budget(d, b))])
    for (const g of d.goals) rows.push(['Savings', g.name, g.end, decimal(g.amount)])
    for (const b of d.bills) rows.push(['Outstanding', b.name, b.end, decimal(b.amount - paid(d, b.id))])
    for (const s of d.statements)
      rows.push([
        s.opened ? 'Reopened' : 'Statement balance',
        walletName(d, s.wallet),
        s.end,
        s.closing === undefined ? '' : decimal(s.closing),
      ])
  }
  download(
    name + '.csv',
    '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'),
    'text/csv;charset=utf-8'
  )
}
export function Insights() {
  const { d, period, show, fmt } = useApp()
  const r = report(d, period + '-01', endMonth(period))
  const spend = Object.entries(r.spending).sort((a, b) => b[1] - a[1])
  return (
    <>
      <header>
        <h1>Insights</h1>
        <Period />
      </header>
      <div className="hero">
        <strong>Surplus</strong>
        <h1>{fmt(r.surplus)}</h1>
        <div className="cols">
          <div>
            Money in<b>{fmt(r.income)}</b>
          </div>
          <div>
            Money out<b>{fmt(r.expense)}</b>
          </div>
        </div>
      </div>
      <h2>Spending</h2>
      <section className="card padded" aria-label="Expenses by category">
        {spend.length ? (
          spend.slice(0, 5).map(([c, n]) => (
            <div className="bar" key={c}>
              <div>
                {c}
                <b>{fmt(n)}</b>
              </div>
              <meter
                aria-label={c + ' ' + fmt(n)}
                min={0}
                max={Math.max(1, spend[0][1])}
                value={Math.max(0, n)}
              />
            </div>
          ))
        ) : (
          <Empty>No spending this month.</Empty>
        )}
      </section>
      <section className="card">
        <Menu
          title="Budgets"
          icon={<ChartPie />}
          action={() => show({ name: 'Budgets' })}
          sub={d.budgets.some((b) => budget(d, b) > b.amount) ? 'Over budget' : undefined}
        />
        <Menu
          title="Savings"
          icon={<PiggyBank />}
          action={() => show({ name: 'Savings' })}
          sub={fmt(reserved(d)) + ' reserved'}
        />
        <Menu
          title="Bills"
          icon={<CalendarDays />}
          action={() => show({ name: 'Bills' })}
          sub={fmt(r.due) + ' outstanding through ' + period}
        />
        <Menu title="Payday" icon={<Banknote />} action={() => show({ name: 'Payday' })} />
        <Menu title="Reports & exports" icon={<BookOpen />} action={() => show({ name: 'Reports' })} />
      </section>
    </>
  )
}
export function PlanPanel({ p }: { p: Panel }) {
  const { d, show, change, today, fmt, period, hidden } = useApp()
  const [cycle, setCycle] = useState('Monthly')
  const [date, setDate] = useState(period + '-01')
  const [editing, edit] = useState<Plan>()
  if (hidden) return <Empty>Show amounts in Insights to manage plans and reports.</Empty>
  const monthEnd = endMonth(period)
  const r = report(d, period + '-01', monthEnd)
  if (p.name === 'Reports') {
    const future = total(
      d.pay
        .filter((b) => b.date >= today && b.date <= monthEnd)
        .map((b) => Math.max(0, b.amount - salary(d, b)))
    )
    return (
      <>
        <h3>{period} · Income & expenses</h3>
        {Object.entries({
          Income: r.income,
          Expenses: r.expense,
          Surplus: r.surplus,
          'Net cash flow': r.flow,
          'Cash at month end': r.cash,
          'Net worth': r.net,
          'Loans owed': -(r.trial.Loans || 0),
          'Card balance': -(r.trial.Cards || 0),
          'In transit': r.trial.Clearing || 0,
          'Due through month end': r.due,
          'Safe to spend': r.safe,
          'Forecast after expected pay': total([r.safe, future]),
        }).map(([k, n]) => (
          <Menu key={k} title={k} end={fmt(n)} />
        ))}
        <p>
          Saving rate {r.rate === null ? 'N/A' : (r.rate * 100).toFixed(1) + '%'}. Safe to spend
          subtracts current reservations and unpaid bills due through month end. Keep bill money out of
          savings goals.
        </p>
        <details>
          <summary>Balance sheet & trial balance</summary>
          {Object.entries(r.trial).map(([a, n]) => (
            <Menu
              key={a}
              title={a.startsWith('Wallet/') ? walletName(d, a.slice(7)) : a}
              end={(n < 0 ? 'Cr ' : 'Dr ') + fmt(Math.abs(n))}
            />
          ))}
        </details>
        <details>
          <summary>All spending categories</summary>
          {Object.entries(r.spending).map(([k, n]) => (
            <Menu key={k} title={k} end={fmt(n)} />
          ))}
        </details>
        <button className="secondary" onClick={() => exportCSV(d, 'Summary', period)}>
          Export reports CSV
        </button>
        <button className="secondary" onClick={() => exportCSV(d, 'Journal', period)}>
          Export journal CSV
        </button>
        <button onClick={() => window.print()}>Print report</button>
      </>
    )
  }
  const bill = p.name === 'Bills',
    goal = p.name === 'Savings',
    pay = p.name === 'Payday'
  const key = bill ? 'bills' : goal ? 'goals' : pay ? 'pay' : 'budgets'
  const plans = d[key]
  const note = bill
    ? 'Add one bill per period. A due date alone never moves money.'
    : goal
      ? 'Reserve part of a wallet without moving it. Release funds before paying bills.'
      : pay
        ? 'Schedule a pay window. Compare net deposits by wallet and category. Gross pay is for reference only.'
        : 'Spending includes refunds. Leave category blank for all expenses.'
  return (
    <>
      <p>{note}</p>
      {plans.map((b) => {
        const n = bill ? paid(d, b.id) : pay ? salary(d, b) : goal ? b.amount : budget(d, b)
        const left = (goal ? b.target! : b.amount) - n
        const status = bill
          ? !left
            ? 'Paid'
            : (n ? 'Partial · ' : '') + (b.end < today ? 'Overdue' : 'Due')
          : goal
            ? 'Reserved'
            : pay
              ? 'Received'
              : left < 0
                ? 'Over budget'
                : 'Spent'
        return (
          <div key={b.id} className="plan">
            <Menu title={b.name} sub={b.date + ' – ' + b.end + ' · ' + status} end={fmt(n)} />
            <small>
              Remaining {fmt(left)} {b.wallet && ' · ' + walletName(d, b.wallet)}
            </small>
            {pay && (
              <p>
                {b.target ? 'Gross ' + fmt(b.target) + ' · ' : ''}Expected net {fmt(b.amount)} · Consider
                setting aside {fmt(Math.min(Math.max(n, 0), report(d, '', b.end).due))} for bills.
              </p>
            )}
            {bill && left > 0 && (
              <button onClick={() => show({ name: 'Record payment', bill: b.id })}>
                Record payment
              </button>
            )}
            {bill &&
              active(d)
                .filter((e) => e.bill === b.id)
                .map((e) => (
                  <button key={e.id} onClick={() => show({ name: 'Transaction', id: e.id })}>
                    {e.kind} · {fmt(e.amount)}
                  </button>
                ))}
            {goal && <button onClick={() => edit(b)}>Update reservation</button>}
            {(!bill || (!n && !b.accrual)) && (
              <button
                onClick={() => {
                  if (confirm('Remove this plan?'))
                    void change('Removed ' + b.name, (x) => {
                      if (b.accrual) {
                        const entry = x.entries.find((e) => e.bill === b.id && !e.reversed)
                        check(!entry, 'Accrued expenses stay in history.')
                      }
                      x[key] = x[key].filter((y) => y.id !== b.id)
                    })
                }}
              >
                {goal ? 'Release' : 'Remove'}
              </button>
            )}
          </div>
        )
      })}
      <details open={!!editing || !plans.length}>
        <summary>
          {editing ? 'Update' : 'New'} {bill ? 'bill' : goal ? 'goal' : pay ? 'pay window' : 'budget'}
        </summary>
        <form
          key={editing?.id}
          onSubmit={(e) => {
            e.preventDefault()
            const f = form(e.currentTarget)
            void change('Saved ' + p.name, (x) => {
              const start = goal ? today : f('date')
              const end =
                goal || pay || bill || cycle === 'Payday'
                  ? f('end')
                  : cycle === 'Weekly'
                    ? new Date(Date.parse(start) + 6 * 86400000).toISOString().slice(0, 10)
                    : endMonth(start.slice(0, 7))
              check(f('name') && end >= start, 'Check the name and dates.')
              const plan: Plan = {
                id: editing?.id || uid(),
                name: f('name'),
                date: start,
                end,
                wallet: f('wallet'),
                category: f('category'),
                period: bill ? f('period') : cycle,
                amount: cents(f('amount'), goal),
                target: f('target') ? cents(f('target')) : undefined,
                accrual: !!f('accrue'),
              }
              if (goal) {
                x.goals = x.goals.filter((y) => y.id !== plan.id)
                reserve(x, plan)
              } else {
                if (pay)
                  check(
                    !x.pay.some(
                      (y) =>
                        y.wallet === plan.wallet &&
                        y.category === plan.category &&
                        y.date <= end &&
                        y.end >= start
                    ),
                    'Avoid overlapping pay windows.'
                  )
                if (bill)
                  check(
                    !x.bills.some((y) => y.name === plan.name && y.period === plan.period),
                    'Bill already exists for this period.'
                  )
                x[key].push(plan)
                if (plan.accrual) {
                  check(start <= today, 'Cannot accrue a future bill.')
                  post(x, {
                    kind: 'Accrual',
                    wallet: 'CASH',
                    amount: plan.amount,
                    bill: plan.id,
                    category: plan.category || plan.name,
                    merchant: plan.name,
                    date: start,
                    reference: '',
                  })
                }
              }
            })
          }}
        >
          <Field name="name" label={bill ? 'Provider' : 'Name'} value={editing?.name} required />
          {bill && <Field name="period" type="month" label="Billing period" value={period} required />}
          {!bill && !goal && !pay && (
            <Select
              label="Cycle"
              name="cycle"
              items={['Monthly', 'Weekly', 'Payday']}
              onChange={setCycle}
            />
          )}
          {!goal && (
            <Field name="category" label="Category" value={pay ? 'Salary' : ''} required={pay} />
          )}
          {(goal || pay) && <Choose value={editing?.wallet || 'METROBANK'} />}
          {(goal || pay) && (
            <Field
              name="target"
              label={goal ? 'Target' : 'Gross pay (optional)'}
              type="money"
              value={editing?.target ? decimal(editing.target) : ''}
              required={goal}
            />
          )}
          <Field
            name="amount"
            type="money"
            label={goal ? 'Total reserved' : pay ? 'Expected net' : 'Amount'}
            value={editing ? decimal(editing.amount) : ''}
            required
          />
          {!goal && (
            <Field name="date" type="date" label="Start date" value={date} onChange={setDate} required />
          )}
          {(bill || goal || pay || cycle === 'Payday') && (
            <Field
              name="end"
              label={bill ? 'Due date' : goal ? 'Target date' : 'End date'}
              type="date"
              value={editing?.end || monthEnd}
              required
            />
          )}
          {bill && (
            <label className="check">
              <input type="checkbox" name="accrue" />
              Recognize expense at start date (accrual)
            </label>
          )}
          <button className="primary">Save plan</button>
        </form>
      </details>
    </>
  )
}
