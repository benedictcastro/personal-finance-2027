import { useState, type FormEvent } from 'react'
import { cents, day, decimal, validate, type Debt } from './domain'
import {
  amount,
  classify,
  keys,
  loanState,
  matchedInput,
  payment,
  suggest,
  type PaymentInput,
} from './loans'
import { candidates, labelEntry, Matches, readParts, selected } from './LoanSetup'
import { Choose, Field, form, useApp } from './ui'

export function RecordPayment({
  loan: b,
  index,
  done,
}: {
  loan: Debt
  index: number
  done: () => void
}) {
  const { d, fmt, today, change, warn, busy } = useApp()
  const s = loanState(b.contract!, today)
  const [from, setFrom] = useState(index)
  const [match, setMatch] = useState(false)
  const [value, setValue] = useState(decimal(s.rows[index].left))
  const [parts, assign] = useState(() => asText(s.rows[index].remaining))
  const [confirmation, set] = useState<PaymentInput>()
  const [replace, select] = useState('')
  const available = candidates(d),
    list = available.filter((t) => classify(t))
  const source = match ? available.find((t) => t.id === replace) : undefined
  function asText(p: typeof s.paid) {
    return { principal: decimal(p.principal), interest: decimal(p.interest), fees: decimal(p.fees) }
  }
  function update(text: string, start = from) {
    setValue(text)
    try {
      assign(asText(suggest(s, start, cents(text))))
    } catch {
      /* Keep incomplete decimal input editable. */
    }
  }
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      const f = form(e.currentTarget)
      const input: PaymentInput = source
        ? {
            mode: 'posted',
            total: source.amount,
            ...readParts(f),
            wallet: source.wallet,
            date: day(source),
            reference: source.reference,
            notes: source.notes || '',
            replace: source.id,
            from,
          }
        : match
          ? { ...matchedInput(selected(e.currentTarget, list)), from }
          : {
              mode: 'posted',
              total: cents(value),
              ...readParts(f),
              wallet: f('wallet'),
              date: f('date'),
              notes: f('notes'),
              reference: f('ref'),
              from,
            }
      const copy = structuredClone(d)
      payment(
        copy,
        copy.debts.find((v) => v.id === b.id)!,
        input,
        today
      )
      validate(copy)
      warn('')
      set(input)
      e.currentTarget.closest('dialog')?.scrollTo(0, 0)
    } catch (err) {
      warn((err as Error).message)
      e.currentTarget.closest('dialog')?.scrollTo(0, 0)
    }
  }
  const p = confirmation
  let excess = 0
  try {
    excess = cents(value) - amount(suggest(s, from, cents(value)))
  } catch {
    /* Editing */
  }
  return (
    <>
      <h2>Record payment</h2>
      <p>
        {b.name} · {fmt(amount(s.remaining))} remaining
      </p>
      <form hidden={!!p} className="loanForm" onSubmit={review}>
        <label>
          Apply from installment
          <select
            value={from}
            onChange={(e) => {
              const n = Number(e.target.value)
              setFrom(n)
              update(decimal(s.rows[n].left), n)
            }}
          >
            {s.rows.map(
              (r, i) =>
                r.left > 0 && (
                  <option value={i} key={r.id}>
                    #{i + 1} · {r.date} · {fmt(r.left)}
                  </option>
                )
            )}
          </select>
        </label>
        <div className="loanToggle">
          {['New payment', 'Match ledger'].map((title, i) => (
            <button
              type="button"
              key={title}
              aria-pressed={match === !!i}
              onClick={() => {
                setMatch(!!i)
                warn('')
              }}
            >
              {title}
            </button>
          ))}
        </div>
        {match && (
          <label>
            Ledger action
            <select
              value={replace}
              onChange={(e) => {
                select(e.target.value)
                const t = available.find((t) => t.id === e.target.value)
                if (t) update(decimal(t.amount))
              }}
            >
              <option value="">Match classified entries</option>
              {available
                .filter(
                  (t) => !t.bill && !t.split && ['Expense', 'Principal repayment'].includes(t.kind)
                )
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    Split debit · {labelEntry(d, t)}
                  </option>
                ))}
            </select>
          </label>
        )}
        {match && !source ? (
          <>
            <p>
              Select entries from the same wallet and posting date. Principal, interest and fees are
              matched by ledger classification.
            </p>
            <Matches list={list} />
          </>
        ) : (
          <>
            {source ? (
              <p>
                Reverse and split this combined debit of {decimal(source.amount)}. Net wallet movement is
                zero. Linked evidence returns to review.
              </p>
            ) : (
              <>
                <Choose label="Repayment wallet" value={b.wallet} />
                <Field name="date" type="date" label="Actual payment date" value={today} required />
                <label>
                  Total payment
                  <input
                    name="total"
                    inputMode="decimal"
                    value={value}
                    required
                    onChange={(e) => update(e.target.value)}
                  />
                </label>
                <div className="chips">
                  <button
                    type="button"
                    onClick={() => {
                      const n = s.rows.findIndex((r) => r.left)
                      setFrom(n)
                      update(decimal(amount(s.remaining)), n)
                    }}
                  >
                    Pay all remaining
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const n = s.rows.findIndex((r) => r.left)
                      setFrom(n)
                      setValue(decimal(s.remaining.principal))
                      assign(asText({ principal: s.remaining.principal, interest: 0, fees: 0 }))
                    }}
                  >
                    Principal only
                  </button>
                </div>
              </>
            )}
            <small>
              Suggested split pays fees, interest, then principal on each installment. Edit the split to
              match your receipt. Each component carries forward from the selected date.
            </small>
            <div className="loanSplit">
              {keys.map((k) => (
                <label key={k}>
                  {k[0].toUpperCase() + k.slice(1)}
                  <input
                    name={k}
                    inputMode="decimal"
                    value={parts[k]}
                    onChange={(e) => assign({ ...parts, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            {excess > 0 && (
              <p role="alert">
                Excess of {fmt(excess)}. Verify the lender statement, choose an earlier installment or
                correct the agreement before posting.
              </p>
            )}
            {!source && (
              <>
                <Field label="Reference" name="ref" />
                <Field label="Notes" name="notes" />
              </>
            )}
          </>
        )}
        <button className="primary">Review payment</button>
      </form>
      {p && (
        <ConfirmPayment
          input={p}
          loan={b}
          back={() => set(undefined)}
          save={() =>
            void change(
              'Loan payment · ' + b.id,
              (x) =>
                payment(
                  x,
                  x.debts.find((v) => v.id === b.id)!,
                  p,
                  today
                ),
              true
            ).then((ok) => {
              if (ok) done()
            })
          }
          busy={busy}
        />
      )}
    </>
  )
}
function ConfirmPayment({
  input,
  loan,
  back,
  save,
  busy,
}: {
  input: PaymentInput
  loan: Debt
  back: () => void
  save: () => void
  busy: boolean
}) {
  const { d, fmt, today } = useApp()
  const draft = structuredClone(d)
  const b = draft.debts.find((v) => v.id === loan.id)!
  const p = payment(draft, b, input, today)
  const w = input.wallet || d.entries.find((t) => t.id === input.links?.[0])?.wallet
  return (
    <>
      <div className="loanInline">
        <h2>{fmt(p.total)}</h2>
        <p>
          {p.date} · {d.wallets.find((v) => v.id === w)?.name} · {p.reference}
        </p>
        {p.allocations.map((a) => {
          const i = b.contract!.rows.findIndex((r) => r.id === a.row)
          return (
            <div key={a.row} className="plan">
              <b>
                #{i + 1} · {b.contract!.rows[i].date} · {fmt(amount(a))}
              </b>
              <small>
                Principal {fmt(a.principal)} · Interest {fmt(a.interest)} · Fees {fmt(a.fees)}
              </small>
            </div>
          )
        })}
        <p>
          {input.replace
            ? 'Reverse and reclassify this debit. Net wallet movement is zero.'
            : input.mode === 'matched'
              ? 'Link existing entries without another debit.'
              : 'The wallet will decrease by ' + fmt(p.total) + '.'}
        </p>
        <button className="primary" disabled={busy} onClick={save}>
          {input.replace
            ? 'Confirm correction'
            : input.mode === 'matched'
              ? 'Confirm match'
              : 'Confirm payment'}
        </button>
        <button className="secondary" disabled={busy} onClick={back}>
          Edit payment
        </button>
      </div>
    </>
  )
}
