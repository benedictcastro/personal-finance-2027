import { amount, loanState } from './loans'
import { useState } from 'react'
import {
  active,
  addDays,
  day,
  dueBills,
  decimal,
  difference,
  principal,
  report,
  walletName,
  type Entry,
} from './domain'
import { Empty, Menu, Period, useApp } from './ui'
import { budgetStatus, endMonth, summarize, salary } from './planning'
import { csvCell, exportCSV } from './Plans'
import { download } from './vault'
const colors = ['#358263', '#dc752f', '#4583bf', '#8e66be', '#c75271', '#388a9b', '#95834f']
export function Reports() {
  const { d, period, today, fmt } = useApp()
  const [range, choose] = useState('Month'),
    [account, wallet] = useState(''),
    [filter, category] = useState(''),
    [start, setStart] = useState(today),
    [finish, setFinish] = useState(today)
  const year = period.slice(0, 4)
  const from = range === 'Month' ? period + '-01' : range === 'Year' ? year + '-01-01' : start
  const end =
    range === 'Month'
      ? endMonth(period)
      : range === 'Year'
        ? year + '-12-31'
        : range === 'Week' && start
          ? addDays(start, 6)
          : finish
  const categories = [
    ...new Set(d.entries.flatMap((t) => [t.category, ...(t.split ? [t.split.category] : [])])),
  ].sort()
  const controls = (
    <>
      <div className="spread">
        <Period />
      </div>
      <div className="chips">
        {['Month', 'Week', 'Year', 'Custom'].map((r) => (
          <button key={r} aria-pressed={r === range} onClick={() => choose(r)}>
            {r}
          </button>
        ))}
      </div>
      <div className="filters">
        {['Custom', 'Week'].includes(range) && (
          <label>
            From
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
        )}
        {range === 'Custom' && (
          <label>
            Through
            <input type="date" value={finish} onChange={(e) => setFinish(e.target.value)} />
          </label>
        )}
        <label>
          Wallet
          <select value={account} onChange={(e) => wallet(e.target.value)}>
            <option value="">All wallets</option>
            {d.wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {walletName(d, w.id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select value={filter} onChange={(e) => category(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
    </>
  )
  if (!from || !end || end < from)
    return (
      <>
        {controls}
        <Empty>Choose a valid date range.</Empty>
      </>
    )
  const matches = (e: Entry) =>
    (!account || (e.kind !== 'Loan opening' && (account === e.wallet || account === e.to))) &&
    (!filter || filter === e.category || filter === e.split?.category)
  const entries = active(d).filter(matches)
  const slice = entries.filter((e) => day(e) >= from && day(e) <= end)
  const r = summarize(slice, account, filter),
    all = report(d, '', end)
  const spend = Array.from(r.categories).sort((a, b) => b[1] - a[1])
  const sum = spend.reduce((n, [, v]) => n + Math.max(v, 0), 0)
  let angle = 0
  const stops = spend.map(([, v], i) => {
    const before = angle
    angle += (Math.max(v, 0) / sum) * 360
    return colors[i % colors.length] + ' ' + before + 'deg ' + angle + 'deg'
  })
  const summary = { Income: r.income, Expenses: r.expense, Surplus: r.surplus }
  const blocks: { title: string; rows: [string, number][] }[] = []
  if (!filter)
    blocks.push({
      title: 'Cash flow',
      rows: [
        ['Operating', r.operating],
        ['Investing', r.investing],
        ['Financing', r.financing],
        ['Adjustments, transfers & clearing', r.other],
        ['Net cash flow', r.flow],
      ],
    })
  const daily = new Map<string, Entry[]>()
  for (const e of slice) {
    const date = day(e)
    const key = range === 'Year' ? date.slice(0, 7) : date
    if (!daily.has(key)) daily.set(key, [])
    daily.get(key)!.push(e)
  }
  function trend(key: string, group: Entry[]): [string, number][] {
    const v = summarize(group, account, filter)
    return [
      [key + ' income', v.income],
      [key + ' expenses', v.expense],
    ]
  }
  blocks.push({
    title: range === 'Year' ? 'Monthly trend' : 'Daily trend',
    rows: Array.from(daily.keys())
      .sort()
      .flatMap((k) => trend(k, daily.get(k)!)),
  })
  blocks.push({
    title: year + ' comparison · full year',
    rows: Array.from({ length: 12 }, (_, i) => {
      const k = year + '-' + String(i + 1).padStart(2, '0')
      return trend(
        k,
        entries.filter((t) => day(t).startsWith(k))
      )
    }).flat(),
  })
  if (!account && !filter) {
    blocks.push({
      title: 'Balance sheet · ' + end,
      rows: [
        ['Recorded funds', all.cash],
        ['Investments at cost', all.trial.Investments || 0],
        ['Receivables', all.trial.Receivable || 0],
        ['In transit', all.trial.Clearing || 0],
        ['Loans', all.trial.Loans || 0],
        ['Cards', all.trial.Cards || 0],
        ['Payable', all.trial.Payable || 0],
        ['Net worth', all.net],
      ],
    })
    blocks.push({
      title: 'Wallet distribution · ' + end,
      rows: d.wallets.map((w) => [walletName(d, w.id), all.trial['Wallet/' + w.id] || 0]),
    })
    blocks.push({ title: 'Trial balance · debit positive', rows: Object.entries(all.trial) })
    blocks.push({
      title: 'Budget remaining · full windows',
      rows: d.budgets
        .filter((b) => b.end >= from && b.date <= end)
        .map((b) => [b.name + ' · ' + b.date + ' – ' + b.end, budgetStatus(d, b).remaining]),
    })
    blocks.push({
      title: 'Bills outstanding · ' + end,
      rows: dueBills(d, end).map(({ bill, left }) => [bill.name + ' · ' + bill.end, left]),
    })
    blocks.push({
      title: 'Pay variance · actual minus expected',
      rows: d.pay
        .filter((b) => !b.skipped && b.date >= from && b.end <= end)
        .map((b) => [b.name + ' · ' + b.end, salary(d, b, end) - b.amount]),
    })
    blocks.push({
      title: 'Savings reserved · current',
      rows: d.goals.filter((g) => !g.archived).map((g) => [g.name, g.amount]),
    })
    blocks.push({
      title: 'Outstanding principal · ' + end,
      rows: d.debts.map((b) => [b.name, principal(d, b, end).open]),
    })
    blocks.push({
      title: 'Loan contracts · through ' + end,
      rows: d.debts.flatMap((b) => {
        if (!b.contract) return []
        const state = loanState(b.contract, end)
        if (!state.issued) return []
        return [
          [b.name + ' · Remaining contract', amount(state.remaining)],
          [b.name + ' · Principal paid', state.paid.principal],
          [b.name + ' · Interest paid', state.paid.interest],
          [b.name + ' · Fees paid', state.paid.fees + b.contract.upfront],
        ] as [string, number][]
      }),
    })
    blocks.push({
      title: 'Reconciliation differences',
      rows: d.statements
        .filter((s) => !s.opened && s.end <= end && s.closing !== undefined)
        .map((s) => [walletName(d, s.wallet) + ' · ' + s.start + ' – ' + s.end, difference(d, s)!]),
    })
  }
  const scope =
    from +
    ' – ' +
    end +
    ' · PHP · ' +
    (account ? walletName(d, account) : 'All wallets') +
    ' · ' +
    (filter || 'All categories')
  function csv() {
    if (!confirm('Save unencrypted financial data privately?')) return
    const rows = [['Ledger · ' + scope, 'Item', 'PHP']]
    for (const { title, rows: data } of [
      { title: 'Summary', rows: Object.entries(summary) },
      { title: 'Expenses', rows: spend },
      ...blocks,
    ])
      for (const [name, n] of data) rows.push([title, name, decimal(n)])
    download(
      'Summary.csv',
      '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'),
      'text/csv;charset=utf-8'
    )
  }
  return (
    <>
      {controls}
      <small>Ledger · {scope}</small>
      <h3>Income & expenses</h3>
      {Object.entries(summary).map(([name, n]) => (
        <div className="bar" key={name}>
          <div>
            {name}
            <strong>{fmt(n)}</strong>
          </div>
          <meter
            aria-label={name}
            min={0}
            max={Math.max(1, Math.abs(r.income), Math.abs(r.expense), Math.abs(r.surplus))}
            value={Math.abs(n)}
          />
        </div>
      ))}
      <p>
        Saving rate {r.income > 0 ? ((r.surplus / r.income) * 100).toFixed(1) + '%' : 'N/A'}. Bars show
        magnitude.
      </p>
      {sum > 0 && (
        <>
          <div
            className="ring"
            aria-hidden="true"
            style={{ background: 'conic-gradient(' + stops.join(',') + ')' }}
          />
          <small>
            Positive spending only · {spend[0][0]} makes up {Math.round((spend[0][1] / sum) * 100)}%.
          </small>
        </>
      )}
      {spend.length ? (
        spend.map(([name, n], i) => (
          <Menu
            title={name}
            key={name}
            icon={<i className="dot" style={{ background: colors[i % colors.length] }} />}
            end={fmt(n)}
          />
        ))
      ) : (
        <Empty>No spending in this range.</Empty>
      )}
      {blocks.map((b) => (
        <details key={b.title}>
          <summary>{b.title}</summary>
          {b.rows.length ? (
            b.rows.map(([name, n], i) => <Menu key={i} title={name} end={fmt(n)} />)
          ) : (
            <Empty>No records.</Empty>
          )}
        </details>
      ))}
      <button className="secondary" onClick={csv}>
        Export reports CSV
      </button>
      {filter && (
        <small>
          Summary includes matching lines. Journal includes full matching transactions for double-entry
          balance.
        </small>
      )}
      <button
        className="secondary"
        onClick={() =>
          exportCSV(
            { ...d, entries: d.entries.filter((t) => day(t) >= from && day(t) <= end && matches(t)) },
            'Journal'
          )
        }
      >
        Export journal CSV
      </button>
      <button onClick={() => window.print()}>Print report</button>
    </>
  )
}
