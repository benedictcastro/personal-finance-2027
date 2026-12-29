import { useState, type FormEvent } from 'react'
import {
  active,
  balance,
  check,
  cents,
  day,
  decimal,
  difference,
  entriesFor,
  kinds,
  locked,
  opening,
  paid,
  post,
  reserved,
  reverse,
  stamp,
  uid,
  walletName,
  type DB,
  type Entry,
  type Kind,
} from './domain'
import { classify, link, newStatement } from './imports'
import { Activity, Bank, Choose, Empty, Field, Menu, Select, form, useApp, type Panel } from './ui'

function coverage(d: DB, id: string) {
  return d.statements
    .filter((s) => s.wallet === id && !s.opened)
    .sort((a, b) => b.end.localeCompare(a.end))
}
export function Wallets() {
  const { d, fmt, today, show } = useApp()
  return (
    <>
      <header>
        <h1>Wallets</h1>
        <button onClick={() => show({ name: 'New wallet' })}>New wallet</button>
      </header>
      <section className="card">
        {d.wallets.map((w) => {
          const last = coverage(d, w.id).find((s) => s.closing !== undefined && difference(d, s) === 0)
          const pending = d.sources.filter((s) => s.wallet === w.id && s.status === 'review').length
          return (
            <Menu
              key={w.id}
              icon={<Bank w={w} />}
              title={w.name}
              end={<b>{fmt(balance(d, w.id, today))}</b>}
              sub={
                (w.archived ? 'Archived' : last ? 'Verified ' + last.end : 'Unverified') +
                (pending ? ' · ' + pending + ' pending' : '')
              }
              action={() => show({ name: 'Wallet', id: w.id })}
            />
          )
        })}
      </section>
      <p>
        Recorded through {today}. Exclude pocket balances from the parent wallet. Verify each period
        against your statements or cash count.
      </p>
      <button className="primary" onClick={() => show({ name: 'Import' })}>
        Import statement
      </button>
    </>
  )
}
export function LedgerPanel({ p }: { p: Panel }) {
  const { d, change, fmt, today, show, hidden } = useApp()
  const w = d.wallets.find((x) => x.id === p.id)
  const t = d.entries.find((x) => x.id === p.id)
  if (p.name === 'Activity') return <History wallet={p.wallet} />
  if (p.name === 'Transaction' && t) {
    const evidence = d.sources.filter((s) => s.tx === t.id)
    return (
      <>
        <h1>{fmt(t.amount)}</h1>
        <p>
          {t.kind} · {t.category} · {walletName(d, t.wallet)} {t.to && ' → ' + walletName(d, t.to)}
        </p>
        <p>
          {t.merchant} {t.date} {t.posting && ' · Posted ' + t.posting}
        </p>
        {t.split && (
          <p>
            Includes {fmt(t.split.amount)} for {t.split.category}
          </p>
        )}
        {!hidden && (
          <>
            <p>
              {t.notes} {t.reference}
            </p>
            {t.receipt && <img alt="Receipt" src={t.receipt} />}
          </>
        )}
        <small>
          {locked(d, t)
            ? 'Verified period · reopen in Wallets before changing'
            : 'Recorded · unverified'}{' '}
          · {evidence.length} sources
        </small>
        {evidence.map((x) => (
          <Menu key={x.id} title={x.type} sub={x.reason + ' · ' + x.observedAt.slice(0, 10)} />
        ))}
        {t.kind !== 'Accrual' && (
          <>
            <button className="primary" onClick={() => show({ name: 'Edit', id: t.id })}>
              Edit
            </button>
            <button
              className="danger"
              onClick={() => {
                if (confirm('Reverse this entry and reopen its evidence?'))
                  void change('Reversed ' + t.id, (x) => reverse(x, t.id))
              }}
            >
              Reverse entry
            </button>
          </>
        )}
      </>
    )
  }
  if (p.name === 'New wallet')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          void change('Wallet added', (x) => {
            check(
              f('name') && !x.wallets.some((w) => w.name.toLowerCase() === f('name').toLowerCase()),
              'Choose a unique name.'
            )
            x.wallets.push({ id: uid(), name: f('name'), type: f('type'), parent: f('parent') })
          })
        }}
      >
        <Field name="name" label="Name" required />
        <Select name="type" label="Type" items={['Bank', 'E-wallet', 'Cash', 'Savings pocket']} />
        <Select
          name="parent"
          label="Parent (exclude this balance from parent)"
          items={[
            ['', 'None'],
            ...d.wallets.filter((w) => !w.parent).map((w) => [w.id, w.name] as [string, string]),
          ]}
        />
        <button className="primary">Add wallet</button>
      </form>
    )
  if (p.name === 'Wallet' && w) {
    const start = opening(d, w.id),
      cash = balance(d, w.id, today),
      held = reserved(d, w.id)
    const history = coverage(d, w.id)
    return (
      <>
        <Bank w={w} />
        <h2>{w.name}</h2>
        <h1>{fmt(cash)}</h1>
        <p>
          {fmt(cash - held)} available · {fmt(held)} reserved
        </p>
        <small>
          {w.type}
          {w.parent ? ' · Inside ' + walletName(d, w.parent) : ''} ·{' '}
          {d.sources.filter((x) => x.wallet === w.id && x.status === 'review').length} pending
        </small>
        <Menu
          title="Opening balance"
          sub={start ? start.date + ' · ' + fmt(start.amount) : 'Not provided'}
          action={() =>
            show(start ? { name: 'Transaction', id: start.id } : { name: 'Opening', wallet: w.id })
          }
        />
        <Menu
          title="Activity & balance history"
          action={() => show({ name: 'Activity', wallet: w.id })}
        />
        <Menu title="Import statement" action={() => show({ name: 'Import', wallet: w.id })} />
        <Menu
          title={w.type === 'Cash' ? 'Record cash count' : 'Reconcile'}
          action={() => show({ name: 'Reconcile', wallet: w.id })}
        />
        <h3>Statement coverage</h3>
        {!history.length && <p>No verified periods yet.</p>}
        {history.map((s, i) => {
          const diff = difference(d, s)
          return (
            <Menu
              key={s.id}
              title={s.start + ' – ' + s.end}
              sub={
                (diff === undefined
                  ? 'No closing balance'
                  : fmt(s.closing!) + ' · ' + (diff === 0 ? 'Verified' : 'Difference ' + fmt(diff))) +
                (history[i + 1] && Date.parse(s.start) - Date.parse(history[i + 1].end) > 86400000
                  ? ' · Gap before period'
                  : '')
              }
              action={() => {
                if (confirm('Reopen this period? Submit a new count to verify again.'))
                  void change('Reopened ' + s.id, (x) => {
                    x.statements.find((y) => y.id === s.id)!.opened = stamp()
                  })
              }}
            />
          )
        })}
        <button
          className="secondary"
          onClick={() =>
            void change('Archive toggled ' + w.id, (x) => {
              check(
                w.archived ||
                  (!cash &&
                    !held &&
                    w.id !== 'CASH' &&
                    entriesFor(d, w.id).every((t) => day(t) <= today)),
                'Only empty non-default wallets can be archived.'
              )
              x.wallets.find((y) => y.id === w.id)!.archived = !w.archived
            })
          }
        >
          {w.archived ? 'Unarchive' : 'Archive wallet'}
        </button>
      </>
    )
  }
  if (p.name === 'Reconcile')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          void change('Reconciliation ' + p.wallet, (x) => {
            check(f('end') <= today, 'Use a completed period.')
            newStatement(x, p.wallet!, f('start'), f('end'), cents(f('amount'), true))
          })
        }}
      >
        <p>
          Compare with the recorded closing balance. A match locks all earlier postings in this wallet.
          Differences stay in review.
        </p>
        <Field name="start" type="date" label="From" value={today} required />
        <Field name="end" type="date" label="Through" value={today} required />
        <Field name="amount" type="money" label="Actual balance (PHP)" required />
        <button className="primary">Compare & record</button>
      </form>
    )
  return <Editor page={p} old={t} />
}
function History({ wallet }: { wallet?: string }) {
  const { d, fmt } = useApp()
  const [q, search] = useState(''),
    [kind, filter] = useState('All'),
    [limit, more] = useState(60)
  const list = (wallet ? entriesFor(d, wallet) : active(d))
    .reverse()
    .filter(
      (e) =>
        (kind === 'All' || kind === e.kind) &&
        [e.category, e.merchant, e.reference, e.notes, e.date, walletName(d, e.wallet)]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase())
    )
    .sort((a, b) => day(b).localeCompare(day(a)))
  return (
    <>
      <input
        type="search"
        placeholder="Search transactions"
        aria-label="Search transactions"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="chips">
        {['All', ...new Set(active(d).map((e) => e.kind))].map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => filter(k)}>
            {k}
          </button>
        ))}
      </div>
      {list.slice(0, limit).map((e, i) => (
        <div key={e.id}>
          {(!i || day(e) !== day(list[i - 1])) && (
            <h3>
              {day(e)} {wallet && fmt(balance(d, wallet, day(e)))}
            </h3>
          )}
          <Activity t={e} w={wallet} />
        </div>
      ))}
      {!list.length && <Empty>No matching records.</Empty>}
      {list.length > limit && <button onClick={() => more(limit + 60)}>Show more</button>}
    </>
  )
}
export const categories = [
  'Food',
  'Dining',
  'Groceries',
  'Transport',
  'Housing',
  'Shopping',
  'Health',
  'Electricity',
  'Internet',
  'Water',
  'Mobile',
  'Subscriptions',
  'Gym',
  'Bank charges',
  'Interest',
  'Salary',
  'Bonus',
  'Allowance',
  'Reimbursement',
  'Other',
]
function Editor({ page, old }: { page: Panel; old?: Entry }) {
  const { d, change, warn, today, hidden, busy } = useApp()
  const s = d.sources.find((x) => x.id === page.source)
  const bill = d.bills.find((x) => x.id === (page.bill || old?.bill))
  const rule = s && classify(d, s)
  const [kind, setKind] = useState<Kind>(
    old?.kind ||
      (page.name === 'Opening'
        ? 'Opening'
        : bill?.accrual
          ? 'Bill clearance'
          : rule?.kind || (s?.direction === 'IN' ? 'Income' : 'Expense'))
  )
  const [chosen, choose] = useState(old?.wallet || page.wallet || s?.wallet || '')
  const [receipt, attach] = useState(old?.receipt)
  const [reading, setReading] = useState(false)
  const amount = old?.amount ?? s?.amount ?? (bill ? bill.amount - paid(d, bill.id) : undefined)
  const opening = kind === 'Opening'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = form(e.currentTarget)
    await change(old ? 'Edited ' + old.id : 'Added ' + kind, (x) => {
      const n = cents(f('amount'), opening)
      const date = f('date'),
        posting = f('posting') || undefined
      check(date <= today && (!posting || posting <= today), 'Use Bills or Payday for future plans.')
      const split = f('split') ? { category: f('second'), amount: cents(f('split')) } : undefined
      const sources = x.sources.filter((y) => (old && y.tx === old.id) || y.id === s?.id)
      if (old) reverse(x, old.id)
      if (kind === 'Bill clearance') check(f('bill'), 'Select an accrued bill.')
      const merchant = f('merchant')
      const matches = d.rules.filter(
        (r) =>
          merchant.toLowerCase().includes(r.pattern.toLowerCase()) &&
          r.kind === kind &&
          (!r.wallet || r.wallet === f('wallet'))
      )
      const category = opening
        ? 'Opening'
        : f('category') || (matches.length === 1 ? matches[0].category : 'Other')
      const id = post(x, {
        kind,
        date,
        posting,
        amount: n,
        wallet: f('wallet'),
        category,
        merchant,
        reference: f('reference'),
        notes: f('notes'),
        receipt,
        split,
        to: kind === 'Transfer' ? f('to') : undefined,
        bill: f('bill') || undefined,
        batch: old?.batch || s?.batch,
      })
      for (const item of sources) link(item, id, 'Confirmed by owner')
      if (f('fee'))
        post(x, {
          kind: 'Expense',
          date,
          posting,
          amount: cents(f('fee')),
          wallet: f('wallet'),
          category: kind === 'Principal repayment' ? 'Interest' : 'Bank charges',
          reference: '',
          merchant,
          notes: 'Linked to ' + id,
          batch: s?.batch || old?.batch,
        })
    })
  }
  if (hidden) return <Empty>Show amounts on Home before entering or editing values.</Empty>
  return (
    <form onSubmit={submit}>
      {!opening && (
        <>
          <div className="chips">
            {kinds.slice(0, 3).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k}
              </button>
            ))}
          </div>
          <details open={!['Income', 'Expense', 'Transfer'].includes(kind)}>
            <summary>More types</summary>
            <Select
              key={kind}
              label="Entry type"
              name="kind"
              items={kinds.filter((k) => !['Accrual', 'Opening'].includes(k))}
              value={kind}
              onChange={(v) => setKind(v as Kind)}
            />
          </details>
        </>
      )}
      <Field
        name="amount"
        label="Amount (PHP)"
        type="money"
        value={amount !== undefined ? decimal(amount) : ''}
        placeholder="0.00"
        required
      />
      <Choose
        key={kind}
        onChange={choose}
        value={chosen || (kind === 'Income' ? 'METROBANK' : 'CASH')}
      />
      {kind === 'Transfer' ? (
        <Choose name="to" label="To wallet" value={old?.to || 'GCASH'} />
      ) : (
        !opening && (
          <>
            <label>
              Category
              <input
                list="categories"
                name="category"
                placeholder="Auto or Other"
                defaultValue={old?.category || rule?.category || bill?.category}
              />
            </label>
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
          </>
        )
      )}
      {opening && <p>Start-of-day amount. Import only transactions after this opening snapshot.</p>}
      {(opening || s) && (
        <Field
          name="date"
          type="date"
          label="Date"
          value={old?.date || s?.date || (opening && today >= '2027-01-01' ? '2027-01-01' : today)}
          required
        />
      )}
      {s && (
        <p>
          Verify amount, direction, wallet and event date against the original. This creates a separate
          posting.
        </p>
      )}
      {!opening && (
        <details open={!!old || !!s || !!bill}>
          <summary>Details & options</summary>
          {!s && <Field name="date" type="date" label="Date" value={old?.date || today} required />}
          <Field name="posting" type="date" label="Posting date" value={old?.posting || s?.posting} />
          <Field
            name="merchant"
            label="Merchant or payee"
            value={old?.merchant || s?.description || bill?.name}
          />
          <Field name="reference" label="Reference" value={old?.reference || s?.reference} />
          <Field name="notes" label="Notes" value={old?.notes} />
          {['Transfer', 'Principal repayment'].includes(kind) && (
            <Field
              name="fee"
              type="money"
              label={kind === 'Transfer' ? 'Separate fee' : 'Separate interest'}
            />
          )}
          {['Expense', 'Bill clearance'].includes(kind) && (
            <Select
              label="Bill"
              name="bill"
              value={bill?.id}
              items={[
                ['', 'None'],
                ...d.bills
                  .filter((b) => !!b.accrual === (kind === 'Bill clearance'))
                  .map((b) => [b.id, b.name + ' · ' + b.period] as [string, string]),
              ]}
            />
          )}
          {kind === 'Expense' && (
            <>
              <Field
                name="split"
                type="money"
                label="Portion for second category"
                value={old?.split ? decimal(old.split.amount) : ''}
              />
              <Field name="second" label="Second category" value={old?.split?.category || 'Other'} />
            </>
          )}
          <label>
            Receipt image (up to 1 MB)
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > 1000000 || !['image/png', 'image/jpeg'].includes(file.type)) {
                  warn('Use a JPEG or PNG under 1 MB.')
                  e.target.value = ''
                  return
                }
                const r = new FileReader()
                setReading(true)
                r.onloadend = () => {
                  setReading(false)
                  if (typeof r.result === 'string') attach(r.result)
                }
                r.readAsDataURL(file)
              }}
            />
          </label>
          {receipt && (
            <button type="button" onClick={() => attach(undefined)}>
              Remove receipt
            </button>
          )}
        </details>
      )}
      <button disabled={reading || busy} className="primary">
        {old ? 'Save changes' : 'Save entry'}
      </button>
    </form>
  )
}
