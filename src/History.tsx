import { loanReview } from './loans'
import { installments } from './domain'
import { Menu } from './ui'
import { useMemo, useState, useDeferredValue } from 'react'
import { CalendarDays, List, Inbox, Download, SlidersHorizontal } from 'lucide-react'
import { balance, day, decimal, delta, difference, kinds, total, walletName, type Entry } from './domain'
import { Segmented, Activity, Empty, Period, useApp } from './ui'
import { endMonth } from './planning'
import { exportCSV } from './Plans'
export function History({ wallet = '' }: { wallet?: string }) {
  const { d, period, fmt, show, today } = useApp()
  const initial = {
    wallet,
    kind: '',
    category: '',
    from: '',
    end: '',
    status: '',
    source: '',
    query: '',
  }
  const [options, filter] = useState(initial),
    [limit, more] = useState(50),
    [calendar, view] = useState(false),
    [date, select] = useState('')
  const f = useDeferredValue(options)
  const sources = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const s of d.sources) if (s.tx) map.set(s.tx, [...(map.get(s.tx) || []), s.type])
    return map
  }, [d])
  const coverage = useMemo(() => {
    const ends = new Map<string, string>()
    for (const st of d.statements)
      if (!st.opened && difference(d, st) === 0 && st.end > (ends.get(st.wallet) || ''))
        ends.set(st.wallet, st.end)
    return ends
  }, [d])
  const { rows, days } = useMemo(() => {
    const q = f.query.toLowerCase().trim()
    const days = new Map<string, { count: number; flow: number }>()
    const rows = d.entries
      .filter((t) => {
        const date = day(t)
        if (
          (f.status !== 'Audit' && !!t.reversed !== (f.status === 'Reversed')) ||
          (f.status === 'Locked' &&
            date > (coverage.get(t.wallet) || '') &&
            date > (coverage.get(t.to || '') || '')) ||
          (f.status === 'Corrected' && !t.previous) ||
          (f.kind && t.kind !== f.kind) ||
          (f.wallet && (t.kind === 'Loan opening' || (t.wallet !== f.wallet && t.to !== f.wallet))) ||
          (f.category && t.category !== f.category && t.split?.category !== f.category) ||
          date < f.from ||
          (f.end && date > f.end) ||
          (calendar && !date.startsWith(period))
        )
          return false
        if (f.source && !(sources.get(t.id) || ['Manual']).includes(f.source)) return false
        if (
          q &&
          ![
            t.category,
            t.split?.category,
            t.merchant,
            t.notes,
            t.reference,
            t.date,
            date,
            walletName(d, t.wallet),
            t.to && walletName(d, t.to),
            decimal(t.amount),
            /^[₱,0-9.−-]+$/.test(q) && fmt(t.amount),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
          return false
        const stats = days.get(date) || { count: 0, flow: 0 }
        stats.count++
        if (!t.reversed && t.kind !== 'Opening')
          stats.flow = total([stats.flow, f.wallet ? delta(t, f.wallet) : t.to ? 0 : delta(t, t.wallet)])
        days.set(date, stats)
        return true
      })
      .reverse()
      .sort((a, b) => day(b).localeCompare(day(a)))
    return { rows, days }
  }, [d, f, calendar, period, sources, coverage, fmt])
  const selected = calendar && date.startsWith(period) ? date : ''
  const list = selected ? rows.filter((t) => day(t) === selected) : rows
  const set = (k: string, v: string) => {
    filter({ ...options, [k]: v })
    more(50)
    select('')
  }
  const choice = (key: keyof typeof initial, name: string, items: string[]) => (
    <label>
      {name}
      <select value={options[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">{key === 'status' ? 'All active' : 'All ' + name.toLowerCase()}</option>
        {items.map((i) => (
          <option value={i} key={i}>
            {key === 'wallet' ? walletName(d, i) : i}
          </option>
        ))}
      </select>
    </label>
  )
  const planned = calendar
    ? d.debts
        .filter((b) => b.contract && (!f.wallet || b.wallet === f.wallet))
        .flatMap((b) => installments(d, b, today).filter((i) => i.date.startsWith(period)))
        .sort((a, b) => a.date.localeCompare(b.date))
    : []
  const n =
    loanReview(d).count +
    d.sources.filter((s) => s.status === 'review').length +
    d.statements.filter((s) => !s.opened && difference(d, s)).length
  const label = (t: Entry) =>
    (t.reversed
      ? 'Reversed'
      : day(t) <= (coverage.get(t.wallet) || '') || day(t) <= (coverage.get(t.to || '') || '')
        ? 'Locked'
        : t.previous
          ? 'Corrected'
          : 'Recorded') +
    ' · ' +
    (sources.get(t.id)?.join(', ') || 'Manual')
  return (
    <>
      {!wallet && (
        <header>
          <h1>History</h1>
          <button
            className="round"
            onClick={() => show({ name: 'Needs review' })}
            aria-label={'Review ' + n}
          >
            <Inbox size={20} /> {n}
          </button>
          <button
            className="round"
            aria-label="Export results"
            onClick={() => exportCSV({ ...d, entries: list }, 'Journal')}
          >
            <Download size={20} />
          </button>
        </header>
      )}
      <input
        type="search"
        placeholder="Search transactions"
        aria-label="Search transactions"
        value={options.query}
        onChange={(e) => set('query', e.target.value)}
      />
      <div className="section">
        <Segmented label="History view">
          <button aria-pressed={!calendar} onClick={() => view(false)}>
            <List size={18} />
            List
          </button>
          <button aria-pressed={calendar} onClick={() => view(true)}>
            <CalendarDays size={18} />
            Calendar
          </button>
        </Segmented>
        <button
          aria-label="Clear filters"
          onClick={() => {
            filter(initial)
            select('')
            more(50)
          }}
        >
          Clear
        </button>
      </div>
      <details>
        <summary>
          <SlidersHorizontal size={18} />
          Filters · {list.length} entries
        </summary>
        <div className="filters">
          {!wallet &&
            choice(
              'wallet',
              'Wallet',
              d.wallets.map((w) => w.id)
            )}
          {choice('kind', 'Type', [...kinds])}
          {choice('category', 'Category', [
            ...new Set(
              d.entries.flatMap((t) => (t.split ? [t.category, t.split.category] : [t.category]))
            ),
          ])}
          {choice('source', 'Source', ['Manual', ...new Set(d.sources.map((s) => s.type))])}
          {choice('status', 'Status', ['Locked', 'Corrected', 'Reversed', 'Audit'])}
          {(['from', 'end'] as const).map((k) => (
            <label key={k}>
              {k === 'from' ? 'From' : 'Through'}
              <input type="date" value={options[k]} onChange={(e) => set(k, e.target.value)} />
            </label>
          ))}
        </div>
        <button onClick={() => show({ name: 'Needs review' })}>Pending review · {n}</button>
      </details>
      {calendar && (
        <>
          <div className="spread">
            <Period />
            <button onClick={() => select('')}>All days</button>
          </div>
          <div className="calendar">
            {'SMTWTFS'.split('').map((x, i) => (
              <small key={i}>{x}</small>
            ))}
            {Array.from({ length: new Date(period + '-01T00:00Z').getUTCDay() }, (_, i) => (
              <span key={'pad' + i} />
            ))}
            {Array.from({ length: Number(endMonth(period).slice(-2)) }, (_, i) => {
              const day = period + '-' + String(i + 1).padStart(2, '0'),
                stats = days.get(day),
                due = planned.filter((i) => i.date === day)
              return (
                <button
                  key={day}
                  aria-pressed={day === selected}
                  aria-label={
                    day +
                    ' ' +
                    (stats ? stats.count + ' entries · net ' + fmt(stats.flow) : 'Empty') +
                    (due.length ? ' · Loan due ' + fmt(total(due.map((i) => i.amount))) : '')
                  }
                  onClick={() => select(selected === day ? '' : day)}
                >
                  {i + 1}
                  {stats && <i />}
                  {!!due.length && <i className="dueDot" />}
                </button>
              )
            })}
          </div>
        </>
      )}
      {planned.some((i) => !selected || i.date === selected) && (
        <>
          <h3>Scheduled loan payments</h3>
          {planned
            .filter((i) => !selected || i.date === selected)
            .map((i) => (
              <Menu
                key={i.debt.id + i.date}
                title={i.debt.name}
                sub={i.date + ' · Unpaid'}
                end={fmt(i.amount)}
                action={() => show({ name: 'Debts & cards', id: i.debt.id })}
              />
            ))}
        </>
      )}
      {!list.length ? (
        <Empty>No matching entries{selected ? ' on ' + selected : ''}.</Empty>
      ) : (
        list.slice(0, limit).map((t, i) => {
          const date = day(t),
            stats = days.get(date)!
          return (
            <div key={t.id}>
              {(!i || day(list[i - 1]) !== date) && (
                <div className="section">
                  <strong>
                    {date} · {stats.count}
                  </strong>
                  <small>Net {fmt(stats.flow)}</small>
                  {f.wallet && <small>Closing {fmt(balance(d, f.wallet, date))}</small>}
                </div>
              )}
              <Activity w={f.wallet} t={t} status={label(t)} />
            </div>
          )
        })
      )}
      {list.length > limit && (
        <button className="secondary" onClick={() => more(limit + 50)}>
          Show more
        </button>
      )}
    </>
  )
}
