import { Loans } from './Loans'
import { Frequency, Timing, rule, saveSeries, rhythmLabel } from './Recurrence'
import { occurrence } from './dates'
import { useState } from 'react'
import {
  PiggyBank,
  CalendarDays,
  ChartPie,
  BookOpen,
  Banknote,
  CreditCard,
  HandCoins,
  Notebook,
  Repeat,
  ChartSpline,
} from 'lucide-react'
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
  total,
  reserve,
  reserved,
  principal,
  principalKinds,
  installments,
  uid,
  walletName,
  type DB,
  type Plan,
} from './domain'
import { Choose, Empty, Field, form, Menu, Period, Select, useApp, type Panel } from './ui'
import { download } from './vault'
import {
  endMonth,
  salary,
  projection,
  budgetStatus,
  generate,
  addPlan,
  countdown,
  nextPay,
} from './planning'
export function csvCell(value: string) {
  const safe =
    /^[\s\p{Cc}]*[=+\-@＝＋－＠]/u.test(value) && !/^-\d+\.\d\d$/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function exportCSV(d: DB, name: string, period?: string) {
  if (!confirm('This export is unencrypted and may disclose your finances. Save privately?')) return
  const from = period ? period + '-01' : '',
    end = period ? endMonth(period) : '9999-12-31'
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
              e.kind === 'Loan opening' ? 'Noncash' : walletName(d, e.wallet),
              e.merchant,
              e.category,
              e.reference,
              a,
              decimal(Math.max(0, n * sign)),
              decimal(Math.max(0, -n * sign)),
              sign === -1 ? 'Reversal ' + e.reversed : 'Posted',
            ])
          }
  }
  download(
    name + '.csv',
    '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'),
    'text/csv;charset=utf-8'
  )
}
export function Insights() {
  const { d, period, fmt, show, today } = useApp()
  const payday = nextPay(d, today, true),
    r = projection(d, today, endMonth(today.slice(0, 7)))
  const items = [
    [
      'Budgets',
      ChartPie,
      d.budgets.some(
        (b) => b.end >= period + '-01' && b.date <= endMonth(period) && budgetStatus(d, b).remaining < 0
      )
        ? 'Over budget'
        : d.budgets.length + ' allocations',
    ],
    ['Bills', CalendarDays, 'Utilities & subscriptions'],
    ['Savings', PiggyBank, fmt(reserved(d)) + ' reserved'],
    [
      'Payday',
      Banknote,
      payday ? payday.date + ' · ' + countdown(today, payday.date) : 'Set up expected pay',
    ],
    ['Recurring', Repeat, d.series.length + ' schedules'],
    ['Debts & cards', CreditCard, 'Loans, credit & installments'],
    ['Receivables', HandCoins, 'Lending & collections'],
    ['Forecast', ChartSpline, 'Expected income & obligations'],
    ['Notes', Notebook, 'Private reminders'],
    ['Reports', BookOpen, 'Statements & insights'],
  ] as const
  return (
    <>
      <header>
        <h1>Plan</h1>
        <Period />
      </header>
      <div className="hero">
        <strong>Safe to spend</strong>
        <h1>{d.entries.length ? fmt(r.safe) : 'Not set'}</h1>
        <div className="cols">
          <div>
            Due through month end<b>{fmt(r.due)}</b>
          </div>
          <div>
            Expected pay<b>{fmt(r.expected)}</b>
          </div>
        </div>
        <div className="health">
          <button onClick={() => show({ name: 'Forecast' })}>
            Through {endMonth(today.slice(0, 7))} · View forecast →
          </button>
        </div>
      </div>
      <h3>Coming up</h3>
      <div className="card">
        {payday && (
          <Menu
            title={payday.name}
            sub={'Expected · ' + payday.date}
            end={fmt(payday.amount - salary(d, payday))}
            action={() => show({ name: 'Payday' })}
          />
        )}
        {r.payments
          .filter((p) => p.remind)
          .slice(0, 3)
          .map((p, i) => (
            <Menu
              key={i}
              title={p.name}
              sub={p.date + ' · ' + countdown(today, p.date)}
              end={fmt(p.amount)}
              action={() => show({ name: p.route })}
            />
          ))}
        {!payday && !r.payments.some((p) => p.remind) && (
          <Empty>No upcoming reminders this month.</Empty>
        )}
      </div>
      <h3>Manage</h3>
      <section className="card">
        {items.map(([name, Icon, sub]) => (
          <Menu
            key={name}
            title={name === 'Reports' ? 'Reports & exports' : name}
            icon={
              <span className="badge positive">
                <Icon size={21} />
              </span>
            }
            sub={sub}
            action={() => show({ name })}
          />
        ))}
      </section>
    </>
  )
}
export function PlanPanel({ p }: { p: Panel }) {
  const { d, show, change, today, fmt, period, hidden } = useApp()
  const [frequency, setFrequency] = useState('once')
  const [cycle, setCycle] = useState('Monthly')
  const [date, setDate] = useState(period + '-01')
  const [editing, edit] = useState<Plan>()
  if (hidden) return <Empty>Show amounts on Home to manage plans and reports.</Empty>
  const monthEnd = endMonth(period)
  if (p.name === 'Forecast') return <Forecast />
  if (p.name === 'Notes') return <Notes />
  if (p.name === 'Recurring') return <Recurring template={p.id} />
  if (p.name === 'Debts & cards') return <Loans initial={p.id} cards={<Debts receivables={false} />} />
  if (p.name === 'Receivables') return <Debts receivables />
  const isBudget = p.name === 'Budgets'
  const bill = p.name === 'Bills',
    goal = p.name === 'Savings',
    pay = p.name === 'Payday'
  const key = bill ? 'bills' : goal ? 'goals' : pay ? 'pay' : 'budgets'
  const plans = d[key]
    .filter((b) => !b.archived && (!b.series || (b.end >= period + '-01' && b.date <= monthEnd)))
    .slice()
    .sort((a, b) => a.end.localeCompare(b.end))
  const note = bill
    ? 'Schedule bills, utilities or subscriptions. Record payments separately.'
    : goal
      ? 'Reserve part of a wallet without moving it. Release funds before paying bills.'
      : pay
        ? 'Schedule a pay window. Compare net deposits by wallet and category. Gross pay is for reference only.'
        : 'Spending includes refunds. Leave category blank for all expenses.'
  return (
    <>
      <p>{note}</p>
      {pay && <PaydayReserve />}
      <div className="spread">
        <Period />
        {(bill || pay) && <button onClick={() => show({ name: 'Recurring' })}>Recurring</button>}
      </div>
      {isBudget && (
        <p>
          Overlapping budgets are independent views. Do not add their limits together. Carry applies to
          unused funds from the preceding adjacent window for the same category.
        </p>
      )}
      {goal && d.goals.some((g) => g.archived) && (
        <details>
          <summary>Archived goals</summary>
          {d.goals
            .filter((g) => g.archived)
            .map((g) => (
              <Menu key={g.id} title={g.name} sub={'Last reservation ' + fmt(g.amount)} />
            ))}
        </details>
      )}

      {plans.map((b) => {
        const stats = isBudget ? budgetStatus(d, b) : undefined
        const n = bill ? paid(d, b.id) : pay ? salary(d, b) : goal ? b.amount : stats!.spent
        const months = Math.max(
          1,
          (+b.end.slice(0, 4) - +today.slice(0, 4)) * 12 + +b.end.slice(5, 7) - +today.slice(5, 7) + 1
        )
        if (b.skipped) return <Menu key={b.id} title={b.name} sub={b.end + ' · Skipped'} />

        const left = (goal ? b.target! : stats?.limit || b.amount) - n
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
              {stats && (
                <>
                  {stats.percent}% used · Carry {fmt(stats.carry)}
                  <meter
                    aria-label="Budget used"
                    min={0}
                    max={stats.limit}
                    value={Math.max(0, Math.min(stats.limit, n))}
                  />
                </>
              )}
              {goal && (
                <>
                  Target {fmt(b.target!)} · Suggested monthly {fmt(Math.ceil(left / months))}
                  <br />
                  {b.transfer && (
                    <button onClick={() => show({ name: 'Transaction', id: b.transfer })}>
                      Linked transfer
                    </button>
                  )}
                </>
              )}
              {left < 0 ? 'Above plan' : 'Remaining'} {fmt(Math.abs(left))}{' '}
              {b.wallet && ' · ' + walletName(d, b.wallet)}
            </small>
            {b.series && !n && b.end >= today && (
              <>
                <button
                  onClick={() =>
                    void change('Skipped occurrence', (x) => {
                      x[key].find((y) => y.id === b.id)!.skipped = true
                    })
                  }
                >
                  Skip date
                </button>
                <button
                  onClick={() => {
                    const value = prompt('New amount for this occurrence', decimal(b.amount))
                    if (value)
                      void change('Edited occurrence', (x) => {
                        x[key].find((y) => y.id === b.id)!.amount = cents(value)
                      })
                  }}
                >
                  Edit amount
                </button>
              </>
            )}
            {pay && (
              <p>
                {b.target ? 'Gross ' + fmt(b.target) + ' · ' : ''}Expected net {fmt(b.amount)} · Consider
                setting aside {fmt(Math.min(Math.max(n, 0), report(d, '', b.end).due))} for bills.
              </p>
            )}
            {bill && left > 0 && (
              <button onClick={() => show({ name: 'Record payment', bill: b.id, wallet: b.wallet })}>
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
            {!b.series && (!bill || (!n && !b.accrual)) && (
              <button
                onClick={() => {
                  if (confirm('Remove this plan?'))
                    void change('Removed ' + b.name, (x) => {
                      if (b.accrual) {
                        const entry = x.entries.find((e) => e.bill === b.id && !e.reversed)
                        check(!entry, 'Accrued expenses stay in history.')
                      }
                      if (goal) {
                        x.goals.find((y) => y.id === b.id)!.archived = true
                        return
                      }
                      x[key] = x[key].filter((y) => y.id !== b.id)
                    })
                }}
              >
                {goal ? 'Release & archive' : 'Remove'}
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
              if (bill && frequency !== 'once') return saveSeries(x, f, today)
              const start = goal ? today : f('date')
              const end =
                goal || pay || bill || cycle === 'Payday' || cycle === 'Custom'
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
                rollover: !!f('rollover'),
                transfer: f('transfer') || undefined,
              }
              if (goal) {
                if (plan.transfer)
                  check(
                    active(x).some((t) => t.id === plan.transfer && t.to === plan.wallet),
                    'Choose a transfer into this savings wallet.'
                  )
                x.goals = x.goals.filter((y) => y.id !== plan.id)
                reserve(x, plan)
              } else {
                if (bill || pay) addPlan(x, bill ? 'bills' : 'pay', plan)
                else {
                  check(
                    !x.budgets.some(
                      (b) => b.category === plan.category && b.end >= start && b.date <= end
                    ),
                    'Use distinct windows for the same category.'
                  )
                  x.budgets.push(plan)
                }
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
          {bill && <Frequency once value={frequency} onChange={setFrequency} />}
          {bill && frequency === 'once' && (
            <Field name="period" type="month" label="Billing period" value={period} required />
          )}
          {!bill && !goal && !pay && (
            <Select
              label="Cycle"
              name="cycle"
              items={['Monthly', 'Weekly', 'Payday', 'Custom']}
              onChange={setCycle}
            />
          )}
          {!goal && (
            <Field name="category" label="Category" value={pay ? 'Salary' : ''} required={pay} />
          )}
          {isBudget && (
            <label className="check">
              <input name="rollover" type="checkbox" />
              Carry unused balance into this window
            </label>
          )}
          {goal && (
            <Select
              name="transfer"
              label="Optional funding transfer"
              value={editing?.transfer}
              items={[
                ['', 'No transfer'],
                ...active(d)
                  .filter((t) => t.kind === 'Transfer')
                  .map(
                    (t) =>
                      [t.id, t.date + ' → ' + walletName(d, t.to!) + ' · ' + fmt(t.amount)] as [
                        string,
                        string,
                      ]
                  ),
              ]}
            />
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
          {bill && frequency !== 'once' ? (
            <>
              <Choose label="Pay from" optional value="" />
              <Timing frequency={frequency} today={today} />
            </>
          ) : (
            <>
              {!goal && (
                <Field
                  name="date"
                  type="date"
                  label="Start date"
                  value={date}
                  onChange={setDate}
                  required
                />
              )}
              {(bill || goal || pay || cycle === 'Payday' || cycle === 'Custom') && (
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
            </>
          )}
          <button className="primary">Save plan</button>
        </form>
      </details>
    </>
  )
}

function PaydayReserve() {
  const { d, fmt, today, show } = useApp()
  const next = nextPay(d, today),
    end = next && next.date > today ? next.date : endMonth(today.slice(0, 7))
  const plan = projection(d, today, end)
  const loans = plan.payments.filter((p) => p.route === 'Debts & cards')
  return loans.length ? (
    <div className="loanInline">
      <Menu
        title="Loans & cards"
        sub={'Set aside through ' + end + ' · included in obligations'}
        end={fmt(total(loans.map((p) => p.amount)))}
        action={() => show({ name: 'Debts & cards' })}
      />
      <small>Safe after all obligations · {fmt(plan.safe)}</small>
    </div>
  ) : null
}
function Forecast() {
  const { d, fmt, today } = useApp(),
    [horizon, set] = useState(endMonth(today.slice(0, 7)))
  const r = projection(d, today, horizon < today ? today : horizon)
  const next = nextPay(d, today)
  return (
    <>
      <label>
        Forecast through
        <input type="date" min={today} value={horizon} onChange={(e) => set(e.target.value)} />
      </label>
      {horizon < today ? (
        <Empty>Choose today or later.</Empty>
      ) : (
        <>
          {Object.entries({
            'Recorded funds': r.cash,
            'Active reservations': -r.held,
            'Unpaid obligations': -r.due,
            'Safe to spend': r.safe,
            'Unreceived pay': r.expected,
            'Forecast liquid funds': r.forecast,
          }).map(([title, n]) => (
            <Menu title={title} end={fmt(n)} key={title} />
          ))}
          <p>
            Available now excludes reserves and obligations. Forecast cash adds outstanding pay and
            subtracts scheduled payments. Savings stay in your wallet. Do not reserve an obligation
            twice. Uncertain collections are excluded.
          </p>
          {next && (
            <p>
              Set aside {fmt(projection(d, today, next.date > today ? next.date : today).due)} for
              payments through your next pay window.
            </p>
          )}
          <h3>Due by {horizon}</h3>
          {r.payments.map((p, i) => (
            <Menu
              key={i}
              title={p.name}
              sub={p.date + ' · ' + countdown(today, p.date)}
              end={fmt(p.amount)}
            />
          ))}
        </>
      )}
    </>
  )
}
function Notes() {
  const { d, change, today } = useApp()
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          void change('Added note', (x) => {
            check(f('text'), 'Write a note.')
            x.notes.unshift({ date: today, text: f('text'), id: uid() })
          })
        }}
      >
        <label>
          Private note
          <textarea name="text" required />
        </label>
        <button className="primary">Save note</button>
      </form>
      {d.notes.map((n) => (
        <Menu
          key={n.id}
          title={n.text}
          sub={n.date + ' · Tap to remove'}
          action={() => {
            if (confirm('Remove note?'))
              void change('Removed note', (x) => {
                x.notes = x.notes.filter((item) => item.id !== n.id)
              })
          }}
        />
      ))}
    </>
  )
}
function Recurring({ template }: { template?: string }) {
  const { d, change, today, fmt, show } = useApp()
  const [isPay, set] = useState(false),
    [repeat, cycle] = useState('monthly')
  const entry = d.entries.find((e) => e.id === template && e.kind === 'Expense')
  const [source, chooseSource] = useState(entry ? 'Recurring expense' : 'Bill or subscription')
  const templates = d.templates.filter((t) =>
    d.entries.some((e) => e.id === t.entry && e.kind === 'Expense' && !e.reversed)
  )
  const [selected, pick] = useState(entry?.id || '')
  const preset = d.entries.find((e) => e.id === selected)
  return (
    <>
      <p>Planned dates never move money. Manage individual dates in Bills or Payday.</p>
      {d.series.map((s) => (
        <section key={s.id} className="plan">
          <Menu
            title={s.name}
            sub={
              <>
                {rhythmLabel(s)} · {s.paused ? 'Paused' : 'Active'}
                <br />
                {s.start}
                {!s.rolling ? ' to ' + s.until : ' · Ongoing'}
                {s.wallet ? ' · ' + walletName(d, s.wallet) : ''}
                {!s.paused && (
                  <small>
                    Next due ·{' '}
                    {d[s.kind]
                      .filter(
                        (b) =>
                          b.series === s.id &&
                          !b.skipped &&
                          b.date >= today &&
                          (s.kind === 'pay' ? salary(d, b) : paid(d, b.id)) < b.amount
                      )
                      .map((b) => b.date)
                      .sort()[0] || 'None scheduled'}
                  </small>
                )}
                {s.conflict && <small>Overlap on {s.conflict}. Check that date before resuming.</small>}
                {s.notes && <small>{s.notes}</small>}
                {s.reminders === false && <small>Reminders off</small>}
              </>
            }
            end={fmt(s.amount)}
            action={() => show({ name: s.kind === 'pay' ? 'Payday' : 'Bills' })}
          />
          <div className="chips">
            <button
              onClick={() =>
                void change(s.paused ? 'Resumed schedule' : 'Paused schedule', (x) => {
                  const item = x.series.find((y) => y.id === s.id)!
                  if (s.paused) {
                    delete item.paused
                    delete item.conflict
                    item.resumeFrom = today
                    generate(x, item, today)
                  } else {
                    item.paused = today
                    x[s.kind] = x[s.kind].filter(
                      (p) =>
                        p.series !== s.id ||
                        p.end < today ||
                        p.skipped ||
                        !!(s.kind === 'pay' ? salary(x, p) : paid(x, p.id)) ||
                        x.entries.some((t) => t.bill === p.id)
                    )
                  }
                })
              }
            >
              {s.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              onClick={() => {
                const amount = prompt('Amount for future unpaid dates', decimal(s.amount))
                if (amount)
                  void change('Edited future schedule', (x) => {
                    const value = cents(amount)
                    x.series.find((y) => y.id === s.id)!.amount = value
                    for (const p of x[s.kind])
                      if (
                        p.series === s.id &&
                        p.date >= today &&
                        !p.skipped &&
                        !(s.kind === 'pay' ? salary(x, p) : paid(x, p.id))
                      )
                        p.amount = value
                  })
              }}
            >
              Edit future
            </button>
            <button
              onClick={() =>
                void change(
                  'Schedule reminders',
                  (x) => {
                    x.series.find((y) => y.id === s.id)!.reminders = s.reminders === false
                  },
                  true
                )
              }
            >
              {s.reminders === false ? 'Enable reminders' : 'Mute reminders'}
            </button>
          </div>
        </section>
      ))}
      <h3>New schedule</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          void change('Recurring plan', (x) => saveSeries(x, f, today, isPay))
        }}
      >
        <Select
          name="type"
          label="Schedule"
          items={['Bill or subscription', 'Utility', 'Recurring expense', 'Payday']}
          value={source}
          onChange={(v) => {
            set(v === 'Payday')
            chooseSource(v)
            pick('')
          }}
        />
        {!isPay && !!templates.length && (
          <Select
            name="template"
            label="Use expense template"
            value={selected}
            onChange={pick}
            items={[
              ['', 'Start with blank fields'],
              ...templates.map((t) => [t.entry, t.name] as [string, string]),
            ]}
          />
        )}
        <div key={source + selected}>
          <Field name="name" label="Name" value={preset?.merchant || preset?.category} required />
          <Field
            name="category"
            label="Category"
            value={
              preset?.category ||
              (isPay
                ? 'Salary'
                : source === 'Utility'
                  ? 'Utilities'
                  : source === 'Recurring expense'
                    ? 'Other'
                    : 'Subscriptions')
            }
            required
          />
          <Choose
            label={isPay ? 'Wallet' : 'Pay from'}
            value={preset?.wallet || (isPay ? 'METROBANK' : '')}
            optional={!isPay}
          />
          <Field
            name="amount"
            type="money"
            label={isPay ? 'Expected net' : 'Amount'}
            value={preset ? decimal(preset.amount) : ''}
            required
          />
        </div>
        <Frequency value={repeat} advanced onChange={cycle} />
        <Timing frequency={repeat} today={today} firstLabel="First scheduled date" />
        <button className="primary">Create schedule</button>
      </form>
    </>
  )
}
function Debts({ receivables }: { receivables: boolean }) {
  const { d, change, fmt, today, show } = useApp(),
    kind = receivables ? 'Receivable' : 'Card'
  const [frequency, setFrequency] = useState('monthly')
  const ledger = report(d, '', today)
  const records = d.debts.filter((b) => !b.contract && (b.kind === 'Receivable') === receivables)
  return (
    <>
      <div className="debtSummary">
        {Object.entries(
          receivables
            ? { Receivables: ledger.trial.Receivable || 0 }
            : { Loans: -(ledger.trial.Loans || 0), Cards: -(ledger.trial.Cards || 0) }
        ).map(([k, n]) => (
          <div key={k}>
            <small>{k} · all records</small>
            <strong>{fmt(n)}</strong>
          </div>
        ))}
      </div>
      <p className="hint">
        {receivables
          ? 'Collections reduce principal.'
          : 'Record purchases once. Pay principal separately from interest and fees.'}{' '}
        Schedules never move money.
      </p>
      {records.map((b) => {
        const [issue, pay] = principalKinds[b.kind],
          v = principal(d, b, today),
          rows = installments(d, b, today)
        return (
          <section className="plan" key={b.id}>
            <Menu
              title={b.name}
              sub={b.kind + ' · ' + fmt(v.repaid) + ' paid of ' + fmt(v.issued)}
              end={fmt(v.open)}
            />
            <small>
              {rhythmLabel(b)} · {b.paused ? 'Paused' : 'Active'} ·{' '}
              {b.reminders === false ? 'Reminders off' : 'Reminders on'}
            </small>
            <small>
              Next due · {rows[0]?.date || (v.issued ? 'Paid' : occurrence(b, b.due, 0))}{' '}
              {b.wallet ? ' · ' + walletName(d, b.wallet) : ''}
            </small>
            {b.notes && <small>{b.notes}</small>}
            {b.limit && (
              <small>
                Limit {fmt(b.limit)} · Available {fmt(b.limit - v.open)}
              </small>
            )}
            {b.statement !== undefined && (
              <small>
                Statement {b.closing} · {fmt(b.statement)} · Current ledger {fmt(v.open)}
              </small>
            )}
            <div className="chips">
              <button onClick={() => show({ name: 'Add', kind: issue, debt: b.id })}>{issue}</button>
              {!!v.open && (
                <button
                  onClick={() =>
                    show({
                      name: 'Add',
                      kind: pay,
                      debt: b.id,
                      wallet: b.wallet,
                      amount: rows[0]?.principal,
                    })
                  }
                >
                  {pay}
                </button>
              )}
            </div>
            <details>
              <summary>Payment schedule · {rows.length}</summary>
              <small>Pausing reminders keeps principal and payment estimates in your forecast.</small>
              <div className="chips">
                <button
                  onClick={() =>
                    void change(
                      'Schedule status',
                      (x) => {
                        x.debts.find((item) => item.id === b.id)!.paused = b.paused ? undefined : today
                      },
                      true
                    )
                  }
                >
                  {b.paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  onClick={() =>
                    void change(
                      'Debt reminders',
                      (x) => {
                        x.debts.find((item) => item.id === b.id)!.reminders = b.reminders === false
                      },
                      true
                    )
                  }
                >
                  {b.reminders === false ? 'Enable reminders' : 'Mute reminders'}
                </button>
              </div>
              {rows.map((row) => (
                <Menu
                  key={row.date}
                  title={row.date}
                  sub={
                    'Principal ' +
                    fmt(row.principal) +
                    ' · Interest ' +
                    fmt(b.interest) +
                    ' · Fees ' +
                    fmt(b.fee)
                  }
                  end={fmt(row.amount)}
                />
              ))}
            </details>
            <details>
              <summary>Linked records</summary>
              {active(d)
                .filter((t) => t.debt === b.id)
                .map((t) => (
                  <Menu
                    key={t.id}
                    title={t.kind}
                    sub={day(t)}
                    end={fmt(t.amount)}
                    action={() => show({ name: 'Transaction', id: t.id })}
                  />
                ))}
            </details>
          </section>
        )
      })}
      <details className="newDebt" open={!records.length}>
        <summary>New {receivables ? 'receivable' : 'credit card'}</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const f = form(e.currentTarget)
            void change('Added ' + kind, (x) => {
              const count = Number(f('count'))
              check(
                f('name') && Number.isInteger(count) && count >= 1 && count <= 360,
                'Use a name and 1–360 payments.'
              )
              check(!f('statement') || f('closing'), 'Enter the statement date.')
              const statement = f('statement') ? cents(f('statement'), true) : undefined
              check(statement === undefined || statement >= 0, 'Check statement amount.')
              x.debts.push({
                id: uid(),
                kind,
                name: f('name'),
                ...rule(f),
                start: f('start'),
                wallet: f('wallet'),
                category: f('category'),
                paused: f('status') === 'paused' ? today : undefined,
                due: f('due'),
                count,
                installment: f('installment') ? cents(f('installment')) : undefined,
                fee: f('fee') ? cents(f('fee')) : 0,
                interest: f('interest') ? cents(f('interest')) : 0,
                limit: f('limit') ? cents(f('limit')) : undefined,
                statement,
                closing: f('closing') || undefined,
              })
            })
          }}
        >
          <div className="pair">
            <Choose label={receivables ? 'Receive in' : 'Pay from'} optional value="" />
          </div>
          <div className="pair">
            <Field name="name" label="Counterparty or label" required />
            <Field
              name="category"
              label="Category"
              value={receivables ? 'Receivables' : 'Debt payment'}
            />
          </div>
          {kind === 'Card' && (
            <>
              <Field type="money" label="Credit limit" name="limit" />
              <Field type="date" name="closing" label="Statement date" />
              <Field type="money" name="statement" label="Statement balance" />
            </>
          )}
          <h3>Payment schedule</h3>
          <Frequency value={frequency} onChange={setFrequency} />
          <div className="pair">
            <Field
              type="number"
              label={frequency === 'monthly' ? 'Monthly payments' : 'Payment count'}
              name="count"
              value="1"
              required
            />
            <Field
              type="money"
              label="Principal per payment"
              placeholder="Equal parts"
              name="installment"
            />
          </div>
          <Timing frequency={frequency} today={today} debt />
          {!receivables && (
            <details>
              <summary>Interest and fees</summary>
              <div className="pair">
                <Field name="fee" type="money" label="Fee per payment" />
                <Field name="interest" type="money" label="Interest per payment" />
              </div>
            </details>
          )}
          <button className="primary">Save schedule</button>
        </form>
      </details>
      <p>
        After saving, open this screen to add principal. For existing entries use Edit in History to
        choose the linked account.
      </p>
    </>
  )
}
