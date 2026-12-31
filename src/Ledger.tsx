import { ownerOf } from './loans'
import { useMemo, useState, type FormEvent } from 'react'
import {
  active,
  principalKinds,
  delta,
  total,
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
import { History } from './History'
import { parseDraft, type Draft } from './draft'
import { theme } from './Overview'
import { Delete } from 'lucide-react'
import { classify, link, newStatement } from './imports'
import { Activity, Bank, Choose, Empty, Field, Menu, Select, form, useApp, type Panel } from './ui'

function coverage(d: DB, id: string) {
  return d.statements
    .filter((s) => s.wallet === id && !s.opened)
    .sort((a, b) => b.end.localeCompare(a.end))
}
export function LedgerPanel({ p }: { p: Panel }) {
  const { d, change, fmt, today, show, hidden, period } = useApp()
  const w = d.wallets.find((x) => x.id === p.id)
  const t = d.entries.find((x) => x.id === p.id)
  if (p.name === 'Activity') return <History wallet={p.wallet} />
  if (p.name === 'Transaction' && t) {
    const loan = ownerOf(d, t.id)
    const evidence = d.sources.filter((s) => s.tx === t.id)
    return (
      <>
        <h1>{fmt(t.amount)}</h1>
        <p>
          {t.kind} · {t.category} · {t.kind === 'Loan opening' ? 'Noncash' : walletName(d, t.wallet)}{' '}
          {t.to && ' → ' + walletName(d, t.to)}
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
          {locked(d, t) ? 'Verified period · reopen in Wallet before changing' : 'Recorded · unverified'}{' '}
          · {evidence.length} sources
        </small>
        {evidence.map((x) => (
          <Menu key={x.id} title={x.type} sub={x.reason + ' · ' + x.observedAt.slice(0, 10)} />
        ))}
        {t.previous && (
          <Menu title="Original record" action={() => show({ name: 'Transaction', id: t.previous })} />
        )}
        {t.reversed && <p>Reversed · {t.reversed}</p>}
        {t.kind === 'Opening' && entriesFor(d, t.wallet).length > 1 && (
          <p>Opening locked after activity. Record an adjustment with a reference to correct it.</p>
        )}
        {loan && (
          <Menu
            title={loan.name}
            sub="View loan & correct payments"
            action={() => show({ name: 'Debts & cards', id: loan.id })}
          />
        )}
        {!loan &&
          !t.reversed &&
          t.kind !== 'Accrual' &&
          !(t.kind === 'Opening' && entriesFor(d, t.wallet).length > 1) && (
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
    const recent = entriesFor(d, w.id)
      .filter((t) => day(t) <= today)
      .reverse()
      .sort((a, b) => day(b).localeCompare(day(a)))
    const flows = recent
      .filter((t) => day(t).startsWith(period) && t.kind !== 'Opening')
      .map((t) => delta(t, w.id))
    const actual = history.find((s) => s.closing !== undefined)
    return (
      <>
        <section className={theme(w) + ' detail'}>
          <div className="spread">
            <Bank w={w} />
            <h2>{walletName(d, w.id)}</h2>
            <button
              onClick={() => show({ name: 'Wallet options', id: w.id })}
              aria-label="Wallet options"
            >
              •••
            </button>
          </div>
          <small>Recorded through {today}</small>
          <h1>{recent.length ? fmt(cash) : 'Not set'}</h1>
          <small>
            {actual
              ? 'Actual ' +
                fmt(actual.closing!) +
                ' on ' +
                actual.end +
                ' · Difference ' +
                fmt(difference(d, actual)!)
              : 'No verified balance'}
          </small>
        </section>
        {!w.archived && (
          <div className="chips">
            {kinds.slice(0, 3).map((kind) => (
              <button key={kind} onClick={() => show({ name: 'Add', wallet: w.id, kind })}>
                {kind}
              </button>
            ))}
          </div>
        )}
        {w.rate && (
          <small>
            {w.rate}% annual from {w.effective} · reference only
          </small>
        )}
        <h3>{period} · Wallet flow</h3>
        <div className="spread">
          <b>In {fmt(total(flows.filter((n) => n > 0)))}</b>
          <b>Out {fmt(-total(flows.filter((n) => n < 0)))}</b>
        </div>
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
        {recent.slice(0, 3).map((e) => (
          <Activity t={e} w={w.id} key={e.id} />
        ))}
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
  const { d, change, warn, today, hidden, busy, saved, show } = useApp()
  const [operation] = useState(uid)
  const [draft, setDraft] = useState<Draft>()
  const [text, setText] = useState('')
  const [newCategory, quick] = useState(false)
  const s = d.sources.find((x) => x.id === page.source)
  const bill = d.bills.find((x) => x.id === (page.bill || old?.bill))
  const rule = s && classify(d, s)
  const [kind, setKind] = useState<Kind>(
    old?.kind ||
      page.kind ||
      (page.name === 'Opening'
        ? 'Opening'
        : bill?.accrual
          ? 'Bill clearance'
          : rule?.kind || (s?.direction === 'IN' ? 'Income' : 'Expense'))
  )
  const [chosen, choose] = useState(old?.wallet || page.wallet || s?.wallet || '')
  const [receipt, attach] = useState(old?.receipt)
  const [reading, setReading] = useState(false)
  const initial =
    page.amount ?? old?.amount ?? s?.amount ?? (bill ? bill.amount - paid(d, bill.id) : undefined)
  const [amount, update] = useState(initial === undefined ? '' : decimal(initial))
  const [category, select] = useState(
    old?.category ||
      rule?.category ||
      bill?.category ||
      d.debts.find((b) => b.id === page.debt && principalKinds[b.kind][1] === kind)?.category ||
      ''
  )
  const [refund, linkRefund] = useState(old?.refundOf || '')
  const wallet =
    chosen ||
    (kind === 'Income' && d.wallets.some((w) => w.id === 'METROBANK' && !w.archived)
      ? 'METROBANK'
      : 'CASH')
  const recent = useMemo(
    () =>
      active(d)
        .filter(
          (t) => ['Expense', 'Transfer', 'Income'].includes(t.kind) && !t.split && !t.bill && !t.debt
        )
        .reverse(),
    [d]
  )
  const quickCategories = useMemo(
    () =>
      [
        ...new Set([
          ...recent.filter((t) => t.kind === kind).map((t) => t.category),
          ...(kind === 'Income' ? ['Salary', 'Bonus', 'Interest'] : categories),
        ]),
      ]
        .filter((c) => !d.categories.some((x) => x.archived && x.name === c))
        .slice(0, 3),
    [recent, d, kind]
  )
  function apply(a: Draft) {
    warn('')
    setDraft(a)
    setKind(a.kind)
    choose(a.wallet)
    update(a.amount)
    select(a.category)
    quick(false)
  }
  function repeat(t?: Entry) {
    if (!t || t.reversed || d.wallets.some((w) => w.archived && (w.id === t.wallet || w.id === t.to)))
      return warn('Original was reversed or wallet archived.')
    apply({ ...t, amount: decimal(t.amount) })
  }
  const opening = kind === 'Opening'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = form(e.currentTarget)
    const ids: string[] = []
    const ok = await change(old ? 'Edited ' + old.id : 'Added ' + kind, (x) => {
      const n = cents(f('amount'), opening)
      const date = f('date'),
        posting = f('posting') || undefined
      check(date <= today && (!posting || posting <= today), 'Use Bills or Payday for future plans.')
      const split = f('split') ? { category: f('second'), amount: cents(f('split')) } : undefined
      if (s && s.amount && s.type === 'EMAIL' && s.description.startsWith('GCash') && f('fee'))
        check(
          n + cents(f('fee')) === s.amount,
          'The GCash total includes the fee. Enter principal plus fee to match it.'
        )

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
      const original = kind === 'Refund' && refund ? x.entries.find((t) => t.id === refund) : undefined
      if (newCategory && f('category')) {
        check(!x.categories.some((c) => c.name === f('category')), 'Category already exists.')
        x.categories.push({ id: uid(), name: f('category'), parent: '', archived: false })
      }
      const category = opening
        ? 'Opening'
        : kind === 'Transfer'
          ? 'Transfer'
          : original?.category || f('category') || (matches.length === 1 ? matches[0].category : 'Other')
      const id = post(x, {
        kind,
        operation,
        previous: old?.id,
        debt: f('debt') || undefined,
        refundOf: original?.id,
        categoryId:
          old?.category === category && old.categoryId
            ? old.categoryId
            : x.categories.find((c) => c.name === category)?.id,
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
      ids.push(id)
      if (f('template')) x.templates.push({ entry: id, name: merchant || category, id: uid() })
      for (const item of sources) link(item, id, 'Confirmed by owner')
      for (const charge of ['fee', 'interest'])
        if (f(charge))
          ids.push(
            post(x, {
              kind: 'Expense',
              date,
              posting,
              amount: cents(f(charge)),
              wallet: f('wallet'),
              category: charge === 'interest' ? 'Interest' : 'Bank charges',
              reference: '',
              merchant,
              notes: 'Linked to ' + id,
              batch: s?.batch || old?.batch,
            })
          )
    })
    if (ok) saved(old ? [] : ids)
  }
  if (hidden) return <Empty>Show amounts on Home before entering or editing values.</Empty>
  return (
    <form className="editor" onSubmit={submit}>
      {!old && !opening && !bill && !s && !page.debt && (
        <details>
          <summary>Type a sentence or repeat</summary>
          <label>
            Local draft
            <input
              placeholder="Lunch 150 cash"
              value={text}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  try {
                    apply(parseDraft(text, d))
                  } catch (error) {
                    warn((error as Error).message)
                  }
                }
              }}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              try {
                apply(parseDraft(text, d))
              } catch (e) {
                warn((e as Error).message)
              }
            }}
          >
            Preview draft
          </button>
          {recent.length > 0 && (
            <button type="button" onClick={() => repeat(recent[0])}>
              Repeat last · {recent[0].category}
            </button>
          )}
          {d.templates.map((t) => (
            <div key={t.id} className="spread">
              <button type="button" onClick={() => repeat(d.entries.find((e) => e.id === t.entry))}>
                {t.name}
              </button>
              {d.entries.some((e) => e.id === t.entry && e.kind === 'Expense' && !e.reversed) && (
                <button type="button" onClick={() => show({ name: 'Recurring', id: t.entry })}>
                  Schedule
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void change(
                    'Removed template',
                    (x) => {
                      x.templates = x.templates.filter((a) => a.id !== t.id)
                    },
                    true
                  )
                }
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
      {draft && (
        <small role="status">Draft only · check amount, wallet, category and fees before saving.</small>
      )}
      {!opening && (
        <>
          <div className="chips">
            {kinds.slice(0, 3).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k)
                  if (!old && !bill && !s) select(k === 'Income' ? 'Salary' : '')
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </>
      )}
      <label className="amount">
        <span>{kind} · Amount (PHP)</span>
        <input
          autoComplete="off"
          name="amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => update(e.target.value)}
          placeholder="0.00"
          required
        />
      </label>
      {!opening && (
        <div className="keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'Delete'].map((k) => (
            <button
              type="button"
              key={k}
              aria-label={k}
              onClick={() =>
                update((v) => {
                  if (k === 'Delete') return v.slice(0, -1)
                  const value = (v || (k === '.' ? '0' : '')) + k
                  return /^\d{0,14}(\.\d{0,2})?$/.test(value) ? value : v
                })
              }
            >
              {k === 'Delete' ? <Delete size={22} /> : k}
            </button>
          ))}
        </div>
      )}
      <div className="spread">
        <Bank w={d.wallets.find((w) => w.id === wallet) || d.wallets[0]} />
        <div className="grow">
          <Choose key={wallet} value={wallet} onChange={choose} />
        </div>
        <button type="button" onClick={() => update('')}>
          Clear
        </button>
      </div>
      {kind === 'Refund' && (
        <Select
          label="Original purchase"
          name="refund"
          value={refund}
          onChange={linkRefund}
          items={[
            ['', 'Unlinked'],
            ...active(d)
              .filter((t) => ['Expense', 'Card purchase'].includes(t.kind) && !t.split)
              .reverse()
              .map(
                (t) =>
                  [t.id, t.date + ' · ' + (t.merchant || t.category) + ' · ' + decimal(t.amount)] as [
                    string,
                    string,
                  ]
              ),
          ]}
        />
      )}
      {['Loan received', 'Principal repayment'].includes(kind) && (
        <button type="button" className="secondary" onClick={() => show({ name: 'Debts & cards' })}>
          Manage loans &amp; split payments
        </button>
      )}
      {d.debts.some((b) => !b.contract && principalKinds[b.kind].some((k) => k === kind)) && (
        <Select
          key={kind}
          name="debt"
          label="Linked account"
          value={old?.debt || page.debt}
          items={[
            ['', 'Unallocated'],
            ...d.debts
              .filter((b) => !b.contract && principalKinds[b.kind].some((k) => k === kind))
              .map((b) => [b.id, b.name] as [string, string]),
          ]}
        />
      )}
      {kind === 'Transfer' ? (
        <Choose name="to" key={draft?.to} label="To wallet" value={draft?.to || old?.to || 'GCASH'} />
      ) : (
        !opening &&
        !(kind === 'Refund' && refund) && (
          <>
            <div className="chips">
              {quickCategories.map((c) => (
                <button
                  type="button"
                  aria-pressed={category === c}
                  key={c}
                  onClick={() => {
                    select(c)
                    quick(false)
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <label>
              {newCategory ? 'New category' : 'Category'}
              <input
                list="categories"
                name="category"
                placeholder="Auto or Other"
                value={category}
                onChange={(e) => select(e.target.value)}
              />
            </label>
            <datalist id="categories">
              {[
                ...new Set([
                  ...categories,
                  ...d.categories.filter((a) => !a.archived).map((a) => a.name),
                ]),
              ].map((c) => (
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
          GCash totals include fees. Verify principal, fees, wallet and date against the original. This
          creates a separate posting.
        </p>
      )}
      {!opening && (
        <>
          <Field key={draft?.notes} name="notes" label="Notes" value={draft?.notes || old?.notes} />

          <details open={!['Income', 'Expense', 'Transfer'].includes(kind)}>
            <summary>More types</summary>
            <Select
              key={kind}
              label="Entry type"
              name="kind"
              items={kinds.filter((k) => !['Accrual', 'Loan opening', 'Opening'].includes(k))}
              value={kind}
              onChange={(v) => setKind(v as Kind)}
            />
          </details>

          <details
            open={!!old || !!s || !!bill || !!draft?.fee || !!page.debt}
            key={JSON.stringify(draft)}
          >
            <summary>Details & options</summary>
            {!s && <Field name="date" type="date" label="Date" value={old?.date || today} required />}
            <Field name="posting" type="date" label="Posting date" value={old?.posting || s?.posting} />
            <Field
              name="merchant"
              label="Merchant or payee"
              value={draft?.merchant || old?.merchant || s?.description || bill?.name}
            />
            <Field name="reference" label="Reference" value={old?.reference || s?.reference} />
            {kind !== 'Transfer' && (
              <label className="check">
                <input type="checkbox" checked={newCategory} onChange={(e) => quick(e.target.checked)} />
                Save as new category
              </label>
            )}
            {['Expense', 'Income', 'Transfer'].includes(kind) && (
              <label className="check">
                <input name="template" type="checkbox" />
                Keep as a repeat template
              </label>
            )}
            {['Principal repayment', 'Card payment'].includes(kind) && (
              <Field name="interest" type="money" label="Separate interest" />
            )}
            {['Transfer', 'Card payment', 'Loan received', 'Principal repayment'].includes(kind) && (
              <Field name="fee" type="money" label="Separate fee" value={draft?.fee} />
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
            <small>Manual attachment only. Read the receipt and enter its details before saving.</small>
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
        </>
      )}
      <div className="submit">
        <button disabled={reading || busy} className="primary">
          {old ? 'Save changes' : 'Save entry'}
        </button>
      </div>
    </form>
  )
}
