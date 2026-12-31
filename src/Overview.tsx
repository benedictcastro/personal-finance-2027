import { loanReview } from './loans'
import { useEffect, useRef, useState, useMemo } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ellipsis,
  LayoutGrid,
  List,
  Settings,
  Grip,
  CircleCheck,
  CircleDashed,
  Plus,
  Eye,
  Inbox,
  ChartPie,
  Receipt,
  Goal,
  HandCoins,
  ChartColumn,
  CalendarDays,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  ChevronRight,
} from 'lucide-react'
import {
  active,
  addDays,
  balance,
  check,
  day,
  difference,
  entriesFor,
  report,
  uid,
  walletName,
  type Wallet,
  type DB,
  names,
} from './domain'
import {
  Segmented,
  StatTile,
  Card,
  Activity,
  Bank,
  Empty,
  Field,
  form,
  Menu,
  Period,
  See,
  Select,
  useApp,
} from './ui'
import { summarize, endMonth, projection, nextPay, countdown, salary } from './planning'
import { base64 } from './vault'

const widgets = ['Quick actions', 'Wallets', 'Spending', 'Upcoming', 'Recent activity', 'Data status']
const pending = (d: DB) =>
  loanReview(d).count +
  d.sources.filter((s) => s.status === 'review').length +
  d.statements.filter((s) => !s.opened && difference(d, s)).length
export const theme = (w: Wallet) => 'brand ' + (w.theme || w.id)
function WalletCard({ w, mini = false }: { w: Wallet; mini?: boolean }) {
  const { d, fmt, show, today } = useApp()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    start = useRef([0, 0]),
    held = useRef(false)
  const cancel = () => clearTimeout(timer.current)
  useEffect(() => {
    window.addEventListener('scroll', cancel, true)
    return () => {
      cancel()
      window.removeEventListener('scroll', cancel, true)
    }
  }, [])
  const options = () => show({ name: 'Wallet options', id: w.id })
  const last = d.statements
    .filter((s) => s.wallet === w.id && !s.opened && difference(d, s) === 0)
    .map((s) => s.end)
    .sort()
    .at(-1)
  const name = walletName(d, w.id)
  const amount = entriesFor(d, w.id).some((t) => day(t) <= today)
    ? fmt(balance(d, w.id, today))
    : 'Not set'
  const status = last ? 'Verified ' + last : 'Unverified'
  return (
    <div className={theme(w)}>
      <button
        className="face"
        aria-label={name + ' ' + status + ' ' + amount}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          cancel()
          held.current = false
          if (mini || e.button !== 0) return
          start.current = [e.clientX, e.clientY]
          timer.current = setTimeout(() => {
            held.current = true
            options()
          }, 430)
        }}
        onPointerMove={(e) => {
          if (Math.hypot(e.clientX - start.current[0], e.clientY - start.current[1]) > 8) cancel()
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onClick={(e) => {
          if (!held.current || !e.detail) show({ name: 'Wallet', id: w.id })
          held.current = false
        }}
      >
        <Bank w={w} />
        <span className="identity">
          {name}
          <small>{w.parent ? 'Pocket' : w.type} · PHP</small>
        </span>
        <span className="value">
          {!mini && (
            <small title={status}>
              {last ? <CircleCheck /> : <CircleDashed />}
              {status}
            </small>
          )}
          <strong>{amount}</strong>
        </span>
      </button>
      {!mini && (
        <button className="more" onClick={options} aria-label={name + ' options'}>
          <Ellipsis size={21} />
        </button>
      )}
    </div>
  )
}
function Daily({ spending = false }: { spending?: boolean }) {
  const { d, today, fmt, period } = useApp()
  const end = spending && period !== today.slice(0, 7) ? endMonth(period) : today
  const earliest = active(d).reduce((n, e) => (day(e) < n ? day(e) : n), '9999-12-31')
  const data = useMemo(() => {
    const from = addDays(end, -6)
    const groups = new Map<string, DB['entries']>()
    for (const t of d.entries)
      if (!t.reversed && day(t) >= from && day(t) <= end) {
        let group = groups.get(day(t))
        if (!group) {
          group = []
          groups.set(day(t), group)
        }
        group.push(t)
      }
    let cash = spending ? 0 : report(d, '', addDays(from, -1)).cash
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(from, i),
        rows = groups.get(date) || [],
        summary = summarize(rows)
      if (!spending)
        cash += summary.flow + rows.reduce((n, t) => n + (t.kind === 'Opening' ? t.amount : 0), 0)
      return { date, n: date < earliest ? null : spending ? summary.expense : cash }
    })
  }, [d, end, earliest, spending])
  const values = data.map((p) => p.n).filter((v) => v !== null)
  if (!values.length) return <Empty>Add an opening balance or an entry to see the trend.</Empty>
  const min = Math.min(...values, 0),
    max = Math.max(...values, 0),
    range = max - min || 1
  const change = values.at(-1)! - values[0]
  return (
    <div className="card chart">
      <div>
        <strong>{spending ? 'Daily spending' : 'Daily balance'}</strong>
        <small>
          {data[0].date.slice(5)} – {end.slice(5)}
        </small>
        <b>
          {spending
            ? fmt(values.reduce((a, b) => a + b, 0))
            : values.length === 7
              ? (change > 0 ? '+' : '') + fmt(change)
              : 'Partial week'}
        </b>
        <small>{spending ? 'Net expenses' : '7-day change'}</small>
      </div>
      <div
        className="spark"
        role="img"
        aria-label={data.map((p) => p.date + ' ' + (p.n === null ? 'unknown' : fmt(p.n))).join(', ')}
      >
        {data.map(({ date, n }) => (
          <span key={date} aria-hidden="true">
            <span>
              {n !== null && (
                <i
                  className={n < 0 ? 'negative' : ''}
                  style={{
                    height: (Math.abs(n) / range) * 100 + '%',
                    bottom: ((Math.min(n, 0) - min) / range) * 100 + '%',
                  }}
                />
              )}
            </span>
            {n === null ? '–' : date.slice(-2)}
          </span>
        ))}
      </div>
    </div>
  )
}
export function Wallets() {
  const { d, fmt, today, privacy, show, change, tab } = useApp()
  const r = report(d, '', today),
    list = d.settings.view === 'list',
    grouped = d.settings.grouped
  const accounts = d.wallets.filter((w) => !w.archived)
  const groups = grouped ? Array.from(new Set(accounts.map((w) => w.group || w.type))) : ['']
  const [liabilities, toggle] = useState(false)
  const owing = ['Loans', 'Cards', 'Payable'].filter((k) => r.trial[k])
  return (
    <>
      <header>
        <div className="grow">
          <h1>Wallet</h1>
          <small>
            <span className="dateIntro">Ledger through </span>
            {today}
          </small>
        </div>
        <button className="round" aria-label="Hide amounts" onClick={privacy}>
          <Eye />
        </button>
        <button className="round" aria-label="Settings" onClick={() => tab('Settings')}>
          <Settings />
        </button>
        <button
          className="round solid"
          aria-label="New wallet"
          onClick={() => show({ name: 'New wallet' })}
        >
          <Plus />
        </button>
      </header>
      <button className="band" onClick={() => show({ name: 'Reports' })}>
        <span>
          Recorded funds<b>{d.entries.length ? fmt(r.cash) : 'Not set'}</b>
        </span>
        <span>
          Net worth<b>{fmt(r.net)}</b>
        </span>
        <ChevronRight size={18} />
      </button>
      {!!owing.length && (
        <div className="chips">
          {['Cash & banks', 'Liabilities'].map((name, i) => (
            <button key={name} aria-pressed={!!i === liabilities} onClick={() => toggle(!!i)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {liabilities ? (
        <section className="card">
          {owing.map((k) => (
            <Menu
              key={k}
              title={k}
              end={fmt(-r.trial[k])}
              action={() => show({ name: k === 'Payable' ? 'Bills' : 'Debts & cards' })}
            />
          ))}
        </section>
      ) : (
        <>
          <div className="section walletTools">
            <h2>Accounts</h2>
            <button
              className="inbox"
              aria-label={'Review · ' + pending(d)}
              onClick={() => show({ name: 'Needs review' })}
            >
              <Inbox size={18} />
              {pending(d)}
            </button>
            <button
              className="groupToggle"
              aria-pressed={!!grouped}
              onClick={() =>
                void change('Grouping', (x) => {
                  x.settings.grouped = !grouped
                })
              }
            >
              Group
            </button>
            <Segmented label="Wallet layout">
              {(['grid', 'list'] as const).map((v, i) => (
                <button
                  key={v}
                  aria-label={i ? 'List view' : 'Grid view'}
                  aria-pressed={!!i === list}
                  onClick={() =>
                    void change('Wallet layout', (x) => {
                      x.settings.view = v
                    })
                  }
                >
                  {i ? <List size={19} /> : <LayoutGrid size={19} />}
                </button>
              ))}
            </Segmented>
          </div>
          {groups.map((g) => (
            <section key={g}>
              {!!g && <h3>{g}</h3>}
              <div className={'accounts ' + (list ? 'list' : '')}>
                {accounts
                  .filter((w) => !g || (w.group || w.type) === g)
                  .map((w) => (
                    <WalletCard key={w.id} w={w} />
                  ))}
              </div>
            </section>
          ))}
          <small className="hold">
            <Grip size={16} />
            Hold a card to reorder or use its menu.
          </small>
          {!!d.entries.length && <Daily />}
          {!d.entries.length && (
            <Menu
              title="Set an opening balance"
              sub="Choose a wallet above. Exclude any separate pockets from its balance."
            />
          )}
          {d.wallets
            .filter((w) => w.archived)
            .map((w) => (
              <Menu
                key={w.id}
                title={walletName(d, w.id)}
                sub="Archived"
                action={() => show({ name: 'Wallet', id: w.id })}
              />
            ))}
        </>
      )}
      <button className="secondary" onClick={() => show({ name: 'Import' })}>
        Import statement
      </button>
      <p>Email receipts, statement files and manual records only. No direct bank API.</p>
    </>
  )
}
export function WalletMenu({ id }: { id: string }) {
  const { d, show, change, warn } = useApp(),
    index = d.wallets.findIndex((w) => w.id === id),
    w = d.wallets[index]
  const move = (by: number) =>
    void change(
      'Reordered wallets',
      (x) => {
        x.wallets.splice(index + by, 0, ...x.wallets.splice(index, 1))
      },
      true
    )
  return (
    <>
      <Menu
        icon={<Bank w={w} />}
        title={walletName(d, id)}
        sub={'Position ' + (index + 1) + ' of ' + d.wallets.length}
      />
      <div className="chips">
        <button disabled={!index} onClick={() => move(-1)}>
          <ArrowUp size={18} />
          Move up
        </button>
        <button disabled={index === d.wallets.length - 1} onClick={() => move(1)}>
          <ArrowDown size={18} />
          Move down
        </button>
      </div>
      <Menu title="Details & archive" action={() => show({ name: 'Wallet', id })} />
      {['Reconcile', 'Import'].map((name) => (
        <Menu key={name} title={name} action={() => show({ name, wallet: id })} />
      ))}
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const f = form(e.currentTarget),
            file = new FormData(e.currentTarget).get('icon') as File
          let icon = f('reset') ? undefined : w.icon
          if (file.size) {
            try {
              check(
                file.size <= 250000 && /^image\/(png|jpeg|webp)$/.test(file.type),
                'Choose a PNG, JPEG or WebP up to 250 kB.'
              )
              const image = await createImageBitmap(file)
              image.close()
              icon = 'data:' + file.type + ';base64,' + base64(new Uint8Array(await file.arrayBuffer()))
            } catch {
              return warn('Use a readable PNG, JPEG or WebP up to 250 kB.')
            }
          }
          void change('Wallet presentation', (x) => {
            check(
              !f('rate') || (/^\d+(\.\d{1,5})?$/.test(f('rate')) && f('effective')),
              'Enter an annual percentage and effective date.'
            )
            check(
              !x.wallets.some(
                (v) =>
                  v.id !== id &&
                  walletName(x, v.id).toLowerCase() === (f('label') || w.name).toLowerCase()
              ),
              'Choose a unique label.'
            )
            Object.assign(
              x.wallets.find((v) => v.id === id)!,
              {
                label: f('label'),
                theme: f('theme'),
                group: f('group'),
                icon,
                rate: f('rate'),
                effective: f('effective') || undefined,
              }
            )
          })
        }}
      >
        <Field name="label" label="Display name" placeholder={w.name} value={w.label} />
        <Field name="group" label="Group" value={w.group} />
        <Select
          name="theme"
          label="Color theme"
          value={w.theme || w.id}
          items={names.map((n) => [n.toUpperCase(), n] as [string, string])}
        />
        <label>
          Local icon · up to 250 kB
          <input type="file" name="icon" accept="image/png,image/jpeg,image/webp" />
        </label>
        {w.icon && (
          <label className="check">
            <input name="reset" type="checkbox" />
            Remove icon
          </label>
        )}
        <Field name="rate" label="Annual rate % · for reference only" value={w.rate} />
        <Field name="effective" label="Effective date" type="date" value={w.effective} />
        <button className="primary">Save wallet</button>
      </form>
    </>
  )
}
const actions = ['Budgets', 'Bills', 'Savings', 'Debts & cards', 'Reports', 'Needs review']
const icons = [ChartPie, Receipt, Goal, HandCoins, ChartColumn, Inbox]
function FundsHero({
  cash,
  income,
  expense,
  count,
}: {
  cash: number
  income: number
  expense: number
  count: number
}) {
  const { fmt, show } = useApp()
  return (
    <section className="hero">
      <div className="spread">
        <strong>Recorded funds</strong>
        <Period />
      </div>
      <h1>{fmt(cash)}</h1>
      <div className="cols">
        <div>
          Income
          <b>
            <ArrowDownLeft color="#a8e7ae" />
            {fmt(income)}
          </b>
        </div>
        <div>
          Expenses
          <b>
            <ArrowUpRight color="#ffb067" />
            {fmt(expense)}
          </b>
        </div>
      </div>
      <div className="health">
        <button onClick={() => show({ name: 'Reports' })}>
          <ChartColumn size={17} />
          View reports <ChevronRight size={15} />
        </button>
        <button onClick={() => show({ name: 'Needs review' })}>
          <Inbox size={17} /> Needs review · {count}
        </button>
      </div>
    </section>
  )
}
export function Home({ status, sync }: { status: string; sync: string }) {
  const { d, fmt, today, period, tab, show, demo } = useApp()
  const month = report(d, period + '-01', endMonth(period)),
    pay = nextPay(d, today)
  const horizon = endMonth(today.slice(0, 7)),
    r = projection(d, today, horizon)
  const items = active(d)
    .filter((t) => !['Opening', 'Loan opening'].includes(t.kind) && day(t).startsWith(period))
    .reverse()
    .sort((a, b) => day(b).localeCompare(day(a)))
  const last = d.statements
    .filter((s) => !s.opened && difference(d, s) === 0)
    .map((s) => s.end)
    .sort()
    .at(-1)
  const hour = demo ? 9 : new Date(Date.now() + 28800000).getUTCHours()
  const count = pending(d)
  const upcoming = r.payments.filter((p) => p.remind)
  return (
    <>
      <header>
        <div className="grow">
          <small>
            {new Date(today + 'T00:00Z').toLocaleDateString('en-PH', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              timeZone: 'UTC',
            })}
          </small>
          <h1>Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}</h1>
        </div>
        <button className="round" aria-label="Settings" onClick={() => tab('Settings')}>
          <Settings size={22} />
        </button>
      </header>
      <FundsHero cash={r.cash} income={month.income} expense={month.expense} count={count} />
      {!d.entries.length && (
        <Menu
          title="Set opening balances"
          sub="Add known amounts to start your ledger"
          action={() => tab('Wallet')}
        />
      )}
      <div className="tiles">
        <StatTile
          label="Safe to spend"
          icon={<ShieldCheck />}
          action={() => show({ name: 'Forecast' })}
          value={d.entries.length ? fmt(r.safe) : 'Not set'}
          hint={
            'Through ' +
            new Date(horizon + 'T00:00Z').toLocaleDateString('en', {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })
          }
        />
        <StatTile
          label="Next payday"
          icon={<CalendarDays />}
          action={() => show({ name: 'Payday' })}
          value={pay ? fmt(pay.amount - salary(d, pay, today)) : 'Set payday'}
          hint={pay ? countdown(today, pay.date) + ' · expected' : 'Plan your income'}
        />
      </div>
      {(d.settings.order || widgets)
        .filter((w) => (d.settings.widgets || widgets).includes(w))
        .map((w) => (
          <section key={w}>
            {w === 'Quick actions' ? (
              <div className="actions">
                {actions.map((name, i) => {
                  const Icon = icons[i]
                  return (
                    <button key={name} onClick={() => show({ name })}>
                      <Icon size={21} />
                      {['Budget', 'Bills', 'Goals', 'Debts', 'Reports', 'Review'][i]}
                    </button>
                  )
                })}
              </div>
            ) : w === 'Wallets' ? (
              <>
                <See title="Wallets" action={() => tab('Wallet')} />
                <Card className="accounts mini">
                  {d.wallets
                    .filter((w) => !w.archived)
                    .slice(0, 2)
                    .map((w) => (
                      <WalletCard key={w.id} w={w} mini />
                    ))}
                </Card>
              </>
            ) : w === 'Spending' ? (
              <>
                <See title="Spending" label="Breakdown" action={() => show({ name: 'Reports' })} />
                <Daily spending />
              </>
            ) : w === 'Upcoming' ? (
              <>
                <See title="Upcoming" action={() => tab('Plan')} />
                <section className="card">
                  {upcoming.length ? (
                    upcoming
                      .slice(0, 3)
                      .map((p, i) => (
                        <Menu
                          key={i}
                          title={p.name}
                          sub={p.date + ' · ' + countdown(today, p.date)}
                          end={fmt(p.amount)}
                          action={() => show({ name: p.route })}
                        />
                      ))
                  ) : (
                    <Empty>No reminders through {horizon}.</Empty>
                  )}
                </section>
              </>
            ) : w === 'Recent activity' ? (
              <>
                <See title="Recent activity" action={() => tab('History')} />
                <section className="card recent">
                  {items.length ? (
                    items.slice(0, 3).map((t) => <Activity key={t.id} t={t} />)
                  ) : (
                    <Empty>No entries this month.</Empty>
                  )}
                </section>
              </>
            ) : (
              <>
                <small>
                  Local ledger · {today} ·{' '}
                  {last ? 'Last verified through ' + last : 'No verified statements'}. Coverage may be
                  incomplete.
                </small>
                <Menu
                  title="Email receipts"
                  sub={demo ? 'Offline demo' : status || sync}
                  action={() => show({ name: 'Gmail' })}
                />
              </>
            )}
          </section>
        ))}
      {!demo && (!d.settings.backup || Date.now() - Date.parse(d.settings.backup) > 604800000) && (
        <button className="link" onClick={() => tab('Settings')}>
          Save an encrypted backup
        </button>
      )}
      <button className="link" onClick={() => show({ name: 'Customize Home' })}>
        Customize Home
      </button>
    </>
  )
}
export function Organize({ categories }: { categories: boolean }) {
  const { d, change } = useApp()
  const order = d.settings.order || widgets,
    shown = d.settings.widgets || widgets
  if (!categories)
    return (
      <>
        {order.map((item, i) => (
          <div key={item} className="spread">
            <label className="check">
              <input
                type="checkbox"
                checked={shown.includes(item)}
                onChange={() =>
                  void change(
                    'Home visibility',
                    (x) => {
                      x.settings.widgets = shown.includes(item)
                        ? shown.filter((w) => w !== item)
                        : [...shown, item]
                    },
                    true
                  )
                }
              />
              {item}
            </label>
            <button
              disabled={!i}
              aria-label={'Move up ' + item}
              onClick={() =>
                void change(
                  'Home order',
                  (x) => {
                    const list = order.slice()
                    list.splice(i - 1, 0, ...list.splice(i, 1))
                    x.settings.order = list
                  },
                  true
                )
              }
            >
              <ArrowUp />
            </button>
          </div>
        ))}
      </>
    )
  return (
    <>
      <p>Custom categories keep the name recorded at posting. Renaming affects new entries.</p>
      {d.categories.map((c) => (
        <div key={c.id}>
          <Menu
            title={c.name}
            sub={c.parent + (c.archived ? ' · Archived' : '')}
            action={() => {
              const name = prompt('New category name', c.name)?.trim()
              if (name)
                void change(
                  'Renamed category',
                  (x) => {
                    check(
                      !x.categories.some((v) => v.name === name && v.id !== c.id),
                      'Name already used.'
                    )
                    x.categories.find((v) => v.id === c.id)!.name = name
                  },
                  true
                )
            }}
          />
          <button
            onClick={() =>
              void change(
                'Category visibility',
                (x) => {
                  x.categories.find((v) => v.id === c.id)!.archived = !c.archived
                },
                true
              )
            }
          >
            {c.archived ? 'Restore' : 'Archive'}
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          void change('Added category', (x) => {
            check(f('name') && !x.categories.some((c) => c.name === f('name')), 'Use a unique name.')
            x.categories.push({ id: uid(), name: f('name'), parent: f('parent'), archived: false })
          })
        }}
      >
        <Field label="New category" name="name" required />
        <Field label="Parent category" name="parent" />
        <button className="primary">Save category</button>
      </form>
    </>
  )
}
