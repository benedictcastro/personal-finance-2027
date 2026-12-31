import { useState, type FormEvent } from 'react'
import Papa from 'papaparse'
import {
  active,
  addDays,
  cents,
  check,
  day,
  decimal,
  uid,
  walletName,
  type Entry,
  type Debt,
  type DB,
} from './domain'
import { Frequency, rule } from './Recurrence'
import { Choose, Field, form, Select, useApp } from './ui'
import {
  amount,
  classify,
  flatInterest,
  keys,
  loanState,
  matchedInput,
  ownerOf,
  register,
  schedule,
  sum,
  type PaymentInput,
} from './loans'
import type { LoanRow, Contract, Parts } from './loanSchema'

type Read = (s: string) => string
export const minor = (value: string) => {
  const n = cents(value || '0', true)
  check(n >= 0, 'Negative payments and charges are not allowed.')
  return n
}
export const readParts = (f: Read, prefix = '') => ({
  principal: minor(f(prefix + 'principal')),
  interest: minor(f(prefix + 'interest')),
  fees: minor(f(prefix + 'fees')),
})
export function parseBatch(text: string): PaymentInput[] {
  if (!text.trim()) return []
  const parsed = Papa.parse<string[]>(text.trim(), { skipEmptyLines: 'greedy', delimiter: ',' })
  check(!parsed.errors.length, 'Check the CSV formatting.')
  return parsed.data.map((row, i) => {
    check(
      row.length >= 4 && row.length <= 7,
      'Check payment row ' + (i + 1) + '. Use date, total, principal, interest, fees, reference, notes.'
    )
    const [date, value, p, interest, fee, reference = '', notes = ''] = row.map((s) => s.trim())
    return {
      mode: 'history',
      date,
      total: cents(value),
      principal: minor(p),
      interest: minor(interest),
      fees: minor(fee),
      reference,
      notes,
    }
  })
}
export function labelEntry(d: DB, t: Entry) {
  return [
    day(t),
    walletName(d, t.wallet),
    t.kind === 'Expense' ? t.category : t.kind,
    decimal(t.amount),
    t.merchant,
    t.reference,
  ]
    .filter(Boolean)
    .join(' · ')
}
export function candidates(d: DB, id?: string) {
  return active(d).filter((t) => (!t.debt || t.debt === id) && !ownerOf(d, t.id))
}
export function Matches({ list, initial }: { list: Entry[]; initial?: string }) {
  const { d } = useApp()
  return (
    <div className="matchList">
      {list.map((t) => (
        <label key={t.id} className="check">
          <input
            type="checkbox"
            name="matches"
            value={t.id}
            defaultChecked={!!initial && t.debt === initial}
          />
          {labelEntry(d, t)}
        </label>
      ))}
    </div>
  )
}
export function selected(el: HTMLFormElement, list: Entry[]) {
  const ids = new Set(new FormData(el).getAll('matches'))
  return list.filter((t) => ids.has(t.id))
}
export function Components({ prefix = '', values }: { prefix?: string; values?: Parts }) {
  return (
    <div className="loanSplit">
      {keys.map((k) => (
        <Field
          key={k}
          name={prefix + k}
          label={k[0].toUpperCase() + k.slice(1)}
          type="money"
          placeholder="0.00"
          value={values ? decimal(values[k]) : ''}
        />
      ))}
    </div>
  )
}
export function Cutoffs({ days = [15, 31] }: { days?: number[] }) {
  return (
    <>
      <div className="pair">
        <Field name="day1" label="First day" type="number" value={String(days[0])} required />
        <Field name="day2" label="Second day" type="number" value={String(days[1])} required />
      </div>
      <small>Use 31 for the last day of every month.</small>
    </>
  )
}
export function RowEditor({ rows, onRows }: { rows: LoanRow[]; onRows: (r: LoanRow[]) => void }) {
  const { fmt, warn } = useApp()
  const [edit, set] = useState(-1)
  const totals = sum(rows)
  return (
    <>
      <div className="loanStats">
        <span>
          Principal<b>{fmt(totals.principal)}</b>
        </span>
        <span>
          Interest<b>{fmt(totals.interest)}</b>
        </span>
        <span>
          Fees<b>{fmt(totals.fees)}</b>
        </span>
        <span>
          Total payable<b>{fmt(amount(totals))}</b>
        </span>
      </div>
      <small>Select any installment to change its date or allocation.</small>
      <div className="loanRows">
        {rows.map((r, i) =>
          edit === i ? (
            <form
              className="loanInline"
              key={r.id}
              onSubmit={(e) => {
                e.preventDefault()
                const f = form(e.currentTarget)
                try {
                  const next = rows.slice()
                  next[i] = { id: r.id, date: f('date'), ...readParts(f) }
                  onRows(next)
                  set(-1)
                  warn('')
                } catch (err) {
                  warn((err as Error).message)
                }
              }}
            >
              <Field label={'Due date · ' + (i + 1)} name="date" type="date" value={r.date} required />
              <Components values={r} />
              <div className="spread">
                <button type="button" onClick={() => set(-1)}>
                  Cancel
                </button>
                <button>Apply changes</button>
              </div>
            </form>
          ) : (
            <button className="row" key={r.id} onClick={() => set(i)}>
              <span className="grow">
                #{i + 1} · {r.date}
                <small>
                  Principal {fmt(r.principal)} · Interest {fmt(r.interest)} · Fees {fmt(r.fees)}
                </small>
              </span>
              <b>{fmt(amount(r))}</b>
            </button>
          )
        )}
      </div>
      {edit >= 0 && <small role="alert">Apply changes before saving the schedule.</small>}
    </>
  )
}
export function LoanSetup({
  existing,
  legacy,
  done,
}: {
  existing: boolean
  legacy?: Debt
  done: (id: string) => void
}) {
  const { d, today, fmt, change, warn, busy } = useApp()
  const list = existing ? candidates(d, legacy?.id) : []
  const receipts = list.filter((t) => t.kind === 'Loan received')
  const original = receipts.find((t) => t.debt && t.debt === legacy?.id)
  const [method, setMethod] = useState('Fixed')
  const [frequency, setFrequency] = useState(legacy?.frequency || 'monthly')
  const [feeMode, setFeeMode] = useState('Withheld')
  const [prior, setPrior] = useState('None')
  const [dates, setDates] = useState([uid()])
  const [match, setMatch] = useState(original?.id || '')
  const [preview, setPreview] = useState<{
    b: Debt
    opening?: string
    history: PaymentInput[]
    match?: string
  }>()
  const [receive, setReceive] = useState(false)
  const [id] = useState(legacy?.id || uid)
  function prepare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      const f = form(e.currentTarget),
        count = Number(f('count')),
        start = f('start'),
        due = f('due')
      const original = cents(f('original')),
        rate = method === 'Flat' ? minor(f('rate')) : undefined
      const interest =
        rate !== undefined ? flatInterest(original, rate) : method === 'Free' ? 0 : minor(f('interest'))
      const fees = minor(f('fees'))
      const timing = rule(f)
      const rows = schedule(
        timing,
        due,
        count,
        { principal: original, interest, fees },
        f('installment') ? cents(f('installment')) : undefined,
        !!f('monthEnd')
      )
      check(
        rows[0].date === due,
        'First due date must fall on one of your cutoff days. Next cutoff is ' + rows[0].date + '.'
      )
      const wallet = f('wallet')
      const contract: Contract = {
        mode: existing ? 'Existing' : 'New',
        method: method as Contract['method'],
        original,
        rate,
        rows,
        receiving: f('receiving') || wallet,
        feeWallet: f('feeWallet') || wallet,
        feeMode: feeMode as Contract['feeMode'],
        upfront: minor(f('upfront')),
        payments: [],
        revisions: [],
        matched: false,
      }
      const b: Debt = {
        ...legacy,
        ...timing,
        kind: 'Loan',
        id,
        name: f('name'),
        due,
        start,
        count,
        wallet,
        contract,
        paused: f('pause') ? today : undefined,
        interest: 0,
        fee: 0,
        review: false,
        installment: undefined,
      }
      const history: PaymentInput[] = []
      if (existing) {
        if (!match) {
          if (prior === 'Batch') history.push(...parseBatch(f('batch')))
          if (prior === 'Summary' || prior === 'Dated')
            for (const key of prior === 'Summary' ? ['summary'] : dates) {
              history.push({
                ...readParts(f, key),
                total: cents(f(key + 'total')),
                mode: prior === 'Summary' ? 'summary' : 'history',
                date: f(key + 'date') || undefined,
                notes: f(key + 'notes'),
                reference: f(key + 'ref'),
              })
            }
        }
        for (const entry of selected(e.currentTarget, list)) history.push(matchedInput([entry]))
      }
      check(start <= today || !existing, 'Existing loans must already have been received.')
      check(start <= due, 'First due date must be on or after receipt.')
      check(
        !legacy || active(d).filter((t) => t.debt === id && t.kind === 'Loan received').length <= 1,
        'Multiple receipts need individual review in History before conversion.'
      )
      const options = { b, history, opening: f('opening'), match }

      setPreview(options)
      warn('')
      e.currentTarget.closest('dialog')?.scrollTo(0, 0)
    } catch (err) {
      warn((err as Error).message)
      e.currentTarget.closest('dialog')?.scrollTo(0, 0)
    }
  }
  const c = preview?.b.contract
  let resulting: ReturnType<typeof loanState> | undefined
  let problem = ''
  if (preview && c) {
    try {
      const b = structuredClone(preview.b)
      register(structuredClone(d), b, today, { ...preview, receive })
      resulting = loanState(b.contract!, today)
    } catch (err) {
      problem = (err as Error).message
    }
  }
  return (
    <>
      <form onSubmit={prepare} hidden={!!preview} className="loanForm">
        <h2>{legacy ? 'Review existing loan' : existing ? 'Existing loan' : 'New loan'}</h2>
        {legacy && (
          <p>
            Preserve linked principal entries. Confirm the actual contract and match interest or fees
            separately. Old estimates are not payments.
          </p>
        )}
        <Field name="name" label="Loan name or lender" required value={legacy?.name} />
        <Field
          name="original"
          label="Original principal"
          type="money"
          required
          value={original ? decimal(original.amount) : ''}
        />
        <Field
          name="start"
          label="Loan received date"
          type="date"
          value={original ? day(original) : legacy?.start || today}
          required
        />
        {!existing && <Choose name="receiving" label="Receiving wallet" />}
        <Choose label="Default repayment wallet" value={legacy?.wallet || 'CASH'} />
        <h3>Contract terms</h3>
        <Select
          name="method"
          label="Interest calculation"
          onChange={setMethod}
          items={[
            ['Fixed', 'Fixed total interest'],
            ['Free', 'Interest-free'],
            ['Flat', 'Flat rate for entire term'],
            ['Manual', 'Manual lender schedule'],
          ]}
        />
        {method === 'Flat' ? (
          <Field key="rate" name="rate" type="money" label="Whole-term rate (%)" required />
        ) : (
          method !== 'Free' && (
            <Field
              key="interest"
              name="interest"
              type="money"
              label="Total interest"
              required={method === 'Fixed'}
              placeholder="0.00"
            />
          )
        )}
        {method === 'Manual' && (
          <small>
            Enter provisional totals, then edit the dated principal, interest and fees in preview. The
            final rows define the contract.
          </small>
        )}
        <div className="pair">
          <Field
            name="count"
            type="number"
            label="Installments"
            required
            value={String(legacy?.count || '')}
          />
          <Field name="installment" type="money" label="Per installment" placeholder="Auto" />
        </div>
        <Frequency value={frequency} onChange={(v) => setFrequency(v as typeof frequency)} />
        {frequency === 'twice_monthly' && <Cutoffs days={legacy?.daysOfMonth} />}
        <Field
          name="due"
          label="First due date"
          type="date"
          value={legacy?.due || addDays(today, 30)}
          required
        />
        {frequency === 'monthly' && (
          <label className="check">
            <input type="checkbox" name="monthEnd" />
            Always due on the last day of the month
          </label>
        )}
        <details>
          <summary>Fees &amp; charges</summary>
          <Field name="fees" type="money" label="Total fees in installments" placeholder="0.00" />
          {!existing && (
            <>
              <Field name="upfront" type="money" label="One-time fee at receipt" placeholder="0.00" />
              <Select
                name="feeMode"
                label="Fee treatment"
                items={[
                  ['Withheld', 'Withheld from proceeds'],
                  ['Separate', 'Paid separately'],
                ]}
                onChange={setFeeMode}
              />
              {feeMode === 'Separate' && <Choose name="feeWallet" label="Fee wallet" />}
            </>
          )}
        </details>
        {existing && (
          <>
            <h3>Opening liability</h3>
            {!!receipts.length && (
              <Select
                name="match"
                label="Principal recognition"
                value={match}
                onChange={setMatch}
                items={[
                  ['', 'Carry forward an opening liability'],
                  ...receipts.map((t) => [t.id, 'Match ' + labelEntry(d, t)] as [string, string]),
                ]}
              />
            )}
            {!match ? (
              <>
                <Field name="opening" type="date" label="Ledger opening date" required value={today} />
                <small>
                  Use the first day covered by your ledger. Prior payments affect the opening liability
                  only.
                </small>
                <Select
                  name="prior"
                  label="Previous payments"
                  onChange={setPrior}
                  items={[
                    ['None', 'None before opening'],
                    ['Dated', 'Individual dated payments'],
                    ['Batch', 'Paste multiple payments'],
                    ['Summary', 'Opening summary · dates unknown'],
                  ]}
                />
                {prior === 'Batch' && (
                  <label>
                    Payments · one per line
                    <textarea
                      name="batch"
                      required
                      rows={5}
                      placeholder="2026-01-15,1050,1000,50,0,REF,Notes"
                    />
                    <small>
                      Date (YYYY-MM-DD), total, principal, interest, optional fees, reference and notes.
                      No header or thousands separators.
                    </small>
                  </label>
                )}
                {['Dated', 'Summary'].includes(prior) &&
                  (prior === 'Summary' ? ['summary'] : dates).map((key, i) => (
                    <section className="loanInline" key={key}>
                      <strong>
                        {prior === 'Summary' ? 'Accumulated payments' : 'Payment ' + (i + 1)}
                      </strong>
                      {prior === 'Dated' && (
                        <Field name={key + 'date'} type="date" required label="Actual payment date" />
                      )}
                      <Field name={key + 'total'} type="money" required label="Total payment" />
                      <Components prefix={key} />
                      <Field name={key + 'ref'} label="Reference" />
                      <Field name={key + 'notes'} label="Payment notes" />
                      {prior === 'Dated' && dates.length > 1 && (
                        <button type="button" onClick={() => setDates(dates.filter((k) => k !== key))}>
                          Remove payment
                        </button>
                      )}
                    </section>
                  ))}
                {prior === 'Dated' && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setDates([...dates, uid()])}
                  >
                    Add another payment
                  </button>
                )}
              </>
            ) : (
              <p>
                Use the receipt date and gross principal from the linked entry. Match later payments
                below.
              </p>
            )}
            <details open={!!legacy}>
              <summary>Match ledger payments</summary>
              <small>
                Choose existing principal, interest or fee entries. No new wallet deductions. Use History
                to correct misclassified amounts first.
              </small>
              <Matches list={list.filter((t) => classify(t))} initial={legacy?.id} />
            </details>
          </>
        )}
        <details>
          <summary>Notes &amp; reminders</summary>
          <Field name="notes" label="Notes" value={legacy?.notes} />
          <label className="check">
            <input name="reminders" type="checkbox" defaultChecked={legacy?.reminders !== false} />
            Upcoming reminders
          </label>
          <label className="check">
            <input name="pause" type="checkbox" defaultChecked={!!legacy?.paused} />
            Pause reminders
          </label>
        </details>
        <button className="primary">Preview schedule</button>
      </form>
      {preview && c && (
        <>
          <button
            onClick={() => {
              setPreview(undefined)
              setReceive(false)
              warn('')
            }}
          >
            Edit setup
          </button>
          <h2>{preview.b.name}</h2>
          <p>
            {c.rows.length} installments ·{' '}
            {c.method === 'Flat'
              ? String(c.rate! / 100) + '% flat'
              : c.method === 'Free'
                ? 'Interest-free'
                : c.method + ' interest'}
          </p>
          <RowEditor
            rows={c.rows}
            onRows={(rows) =>
              setPreview({
                ...preview,
                b: { ...preview.b, due: rows[0].date, contract: { ...c, rows } },
              })
            }
          />
          {problem && <p role="alert">{problem}</p>}
          {existing && resulting && (
            <>
              <h3>After previous payments</h3>
              <LoanTotals state={resulting} />
              <p>
                {match
                  ? 'Uses the matched receipt.'
                  : 'Opening liability ' +
                    fmt(
                      c.original - sum(preview.history.filter((p) => p.mode !== 'matched')).principal
                    ) +
                    ' · No wallet movement.'}
              </p>
            </>
          )}
          {!existing && (
            <>
              <p>
                On receipt · {fmt(c.original - (c.feeMode === 'Withheld' ? c.upfront : 0))} to{' '}
                {walletName(d, c.receiving)}
                {c.upfront ? ' · Fee ' + fmt(c.upfront) + ' ' + c.feeMode.toLowerCase() : ''}
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={preview.b.start! > today}
                  checked={receive}
                  onChange={(e) => setReceive(e.target.checked)}
                />
                I received the proceeds. Post receipt now.
              </label>
              {!receive && <small>Saving this plan does not post any transactions.</small>}
            </>
          )}
          <button
            className="primary loanConfirm"
            disabled={busy || !!problem}
            onClick={() =>
              void change(
                'Loan setup · ' + id,
                (x) => register(x, structuredClone(preview.b), today, { ...preview, receive }),
                true
              ).then((ok) => {
                if (ok) done(id)
              })
            }
          >
            {existing ? 'Save existing loan' : receive ? 'Confirm receipt & save' : 'Save plan only'}
          </button>
        </>
      )}
    </>
  )
}
export function LoanTotals({ state: s }: { state: ReturnType<typeof loanState> }) {
  const { fmt } = useApp()
  return (
    <div className="loanStats">
      <span>
        Total paid<b>{fmt(amount(s.paid))}</b>
      </span>
      <span>
        Principal paid<b>{fmt(s.paid.principal)}</b>
      </span>
      <span>
        Interest paid<b>{fmt(s.paid.interest)}</b>
      </span>
      <span>
        Fees paid<b>{fmt(s.paid.fees)}</b>
      </span>
      <span>
        Principal left<b>{fmt(s.remaining.principal)}</b>
      </span>
      <span>
        Interest left<b>{fmt(s.remaining.interest)}</b>
      </span>
      <span>
        Remaining payments<b>{fmt(amount(s.remaining))}</b>
      </span>
      <span>
        Installments left<b>{s.rows.length - s.complete}</b>
      </span>
      <span>
        Next unpaid<b>{s.next?.date || 'None'}</b>
      </span>
      <span>
        Complete<b>{s.progress}%</b>
      </span>
    </div>
  )
}
