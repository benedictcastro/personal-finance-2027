import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronRight, Plus, Landmark } from 'lucide-react'
import { active, check, day, report, stamp, total, walletName, type Debt } from './domain'
import { Choose, Field, Menu, form, useApp } from './ui'
import { Frequency, rule, rhythmLabel } from './Recurrence'
import {
  candidates,
  Cutoffs,
  labelEntry,
  LoanSetup,
  LoanTotals,
  readParts,
  RowEditor,
  Components,
} from './LoanSetup'
import { RecordPayment } from './LoanPayment'
import {
  coverBill,
  reverseRecognition,
  amount,
  loanReview,
  loanState,
  recognize,
  restructure,
  reversePayment,
  schedule,
  sum,
  type State,
} from './loans'
import type { LoanRow } from './loanSchema'
import './loans.css'

type Route = {
  view: 'home' | 'existing' | 'new' | 'detail' | 'payment' | 'edit' | 'cards'
  id?: string
  index?: number
}
function status(b: Debt, s: State) {
  if (b.contract?.cancelled) return 'Cancelled'
  if (!s.issued) return 'Planned'
  if (!s.next) return 'Completed'
  if (s.overdue.length) return 'Overdue'
  return s.next.status === 'Due today' ? 'Due today' : 'Active'
}
export function Loans({ cards, initial }: { cards: ReactNode; initial?: string }) {
  const { d, fmt, today, warn } = useApp()
  const [route, move] = useState<Route>(initial ? { view: 'detail', id: initial } : { view: 'home' })
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    box.current?.closest('dialog')?.scrollTo(0, 0)
  }, [route])
  function go(view: Route['view'], id?: string, index?: number) {
    warn('')
    move({ view, id, index })
  }
  const view = route.view
  const loan = d.debts.find((b) => b.id === route.id)
  const contracts = d.debts
    .filter((b) => b.contract)
    .map((b) => ({ b, s: loanState(b.contract!, today) }))
  const funded = contracts.filter((x) => x.s.issued)
  const open = funded.filter((x) => x.s.next)
  const next = open
    .flatMap(({ b, s }) => s.rows.filter((r) => r.left).map((r) => ({ b, r })))
    .sort((a, b) => a.r.date.localeCompare(b.r.date))
  const review = loanReview(d)
  const ledger = report(d, '', today)
  const detail = (id?: string) => go('detail', id || loan?.id)
  const pay = (id: string, i: number) => go('payment', id, i)
  return (
    <div className="loans" ref={box}>
      {view !== 'home' && (
        <button
          className="loanBack"
          onClick={() => (view === 'payment' || view === 'edit' ? detail() : go('home'))}
        >
          <ArrowLeft size={17} />
          {view === 'payment' || view === 'edit' ? loan?.name : 'Loans'}
        </button>
      )}
      {view === 'cards' ? (
        cards
      ) : view === 'new' || view === 'existing' ? (
        <LoanSetup existing={view === 'existing'} legacy={loan} done={detail} />
      ) : loan?.contract && view !== 'home' ? (
        view === 'payment' ? (
          <RecordPayment loan={loan} index={route.index!} done={() => detail()} />
        ) : view === 'edit' ? (
          <EditLoan b={loan} done={() => detail()} />
        ) : (
          <Detail b={loan} pay={(i) => pay(loan.id, i)} edit={() => go('edit', loan.id)} />
        )
      ) : (
        <>
          <div className="loanHero">
            <div className="spread">
              <span>Outstanding loan principal</span>
              <Landmark size={20} />
            </div>
            <strong>{fmt(-(ledger.trial.Loans || 0))}</strong>
            <div className="loanStats">
              <span>
                Contract remaining<b>{fmt(total(open.map((x) => amount(x.s.remaining))))}</b>
              </span>
              <span>
                Interest paid<b>{fmt(total(funded.map((x) => x.s.paid.interest)))}</b>
              </span>
            </div>
            <div className="spread">
              <span>
                {open.length} active · {funded.length - open.length} completed
              </span>
              <span>{next.filter((x) => x.r.date < today).length} overdue</span>
            </div>
          </div>
          <div className="loanActions">
            <button className="secondary" onClick={() => go('existing')}>
              Existing loan
            </button>
            <button className="primary" onClick={() => go('new')}>
              <Plus size={17} />
              New loan
            </button>
          </div>
          {!!review.count && (
            <section className="loanInline">
              <strong>Review required · {review.count}</strong>
              <p>
                Principal includes all ledger entries. Contract totals exclude unconfirmed schedules and
                unassigned entries.
              </p>
              {review.legacy.map((b) => (
                <Menu
                  key={b.id}
                  title={b.name}
                  sub="Review old schedule"
                  action={() => go('existing', b.id)}
                />
              ))}
              {!!review.loose.length && (
                <small>
                  Match {review.loose.length} unassigned entries in Existing loan or Record payment.
                </small>
              )}
            </section>
          )}
          {!!next.length && (
            <>
              <h3>Payment queue</h3>
              {[true, false].map((late) => {
                const list = next.filter((x) => x.r.date < today === late)
                return (
                  !!list.length && (
                    <details className="loanInline" key={String(late)}>
                      <summary>
                        {late ? 'Overdue' : 'Upcoming'} · {list.length} ·{' '}
                        {fmt(total(list.map((x) => x.r.left)))}
                      </summary>
                      {list.map(({ b, r }) => (
                        <Menu
                          key={b.id + r.id}
                          title={b.name}
                          sub={'#' + r.number + ' · ' + r.date}
                          end={fmt(r.left)}
                          action={() => pay(b.id, r.number - 1)}
                        />
                      ))}
                    </details>
                  )
                )
              })}
            </>
          )}
          <h3>My loans</h3>
          {!contracts.length && (
            <p>
              Choose Existing loan to carry forward a balance, or New loan to plan and confirm a new
              receipt.
            </p>
          )}
          {contracts.map(({ b, s }) => (
            <section key={b.id} className="loanCard">
              <button className="loanTitle" onClick={() => detail(b.id)}>
                <strong>{b.name}</strong>
                <span data-late={!!s.overdue.length}>{status(b, s)}</span>
                <ChevronRight size={18} />
              </button>
              <small>
                {rhythmLabel(b)} ·{' '}
                {b.paused ? 'Paused' : !s.issued ? 'Planned' : s.next ? 'Active' : 'Completed'} ·{' '}
                {b.reminders === false ? 'Reminders off' : 'Reminders on'}
              </small>
              {!b.contract!.cancelled && (
                <>
                  <div className="loanStats">
                    <span>
                      Original principal<b>{fmt(b.contract!.original)}</b>
                    </span>
                    <span>
                      Total paid<b>{fmt(amount(s.paid))}</b>
                    </span>
                    <span>
                      Outstanding<b>{fmt(s.issued - s.paid.principal)}</b>
                    </span>
                    <span>
                      Remaining contract<b>{fmt(amount(s.remaining))}</b>
                    </span>
                  </div>
                  <progress aria-label={b.name + ' repayment'} max={100} value={s.progress} />
                  <div className="spread">
                    <small>
                      {s.complete} of {b.count} paid
                    </small>
                    <small>{s.progress}%</small>
                  </div>
                  {s.next && (
                    <small>
                      Next due · {s.next.date} · {fmt(s.next.left)}
                    </small>
                  )}
                  <div className="loanActions">
                    <button onClick={() => detail(b.id)}>View details</button>
                    {s.issued && s.next ? (
                      <button className="secondary" onClick={() => pay(b.id, s.next!.number - 1)}>
                        Record payment
                      </button>
                    ) : !s.issued ? (
                      <button className="secondary" onClick={() => detail(b.id)}>
                        Review receipt
                      </button>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          ))}
          <Menu
            title="Credit cards"
            sub="Accounts, statements & payments"
            end={fmt(-(ledger.trial.Cards || 0))}
            action={() => go('cards')}
          />
          {!!review.legacy.length && (
            <details>
              <summary>Original schedules &amp; links</summary>
              {cards}
            </details>
          )}
        </>
      )}
    </div>
  )
}
function Detail({ b, pay, edit }: { b: Debt; pay: (i: number) => void; edit: () => void }) {
  const { d, today, fmt, change, show, busy } = useApp()
  const c = b.contract!,
    s = loanState(c, today)
  const [match, pick] = useState('')
  const matches = candidates(d).filter(
    (t) => t.kind === 'Loan received' && t.amount === c.original && day(t) === b.start
  )
  const link = (id: string) => {
    const t = d.entries.find((t) => t.id === id)!
    return (
      <Menu
        key={id}
        title={t.kind}
        sub={
          day(t) +
          (t.kind === 'Loan opening' ? ' · Noncash' : ' · ' + walletName(d, t.wallet)) +
          (t.reversed ? ' · Reversed' : '')
        }
        end={fmt(t.amount)}
        action={() => show({ name: 'Transaction', id })}
      />
    )
  }
  function update(event: string, fn: (loan: Debt) => void) {
    void change(event + ' · ' + b.id, (x) => fn(x.debts.find((v) => v.id === b.id)!), true)
  }
  return (
    <>
      <h2>{b.name}</h2>
      <p>
        {status(b, s)} · {rhythmLabel(b)} · {walletName(d, b.wallet!)}
      </p>
      <small>
        {c.mode} loan · {fmt(c.original)} · {b.start} ·{' '}
        {c.method === 'Flat' ? c.rate! / 100 + '% whole term' : c.method + ' interest'}
      </small>
      {b.notes && <p>{b.notes}</p>}
      {c.cancelled ? (
        <p>Cancelled · No active principal or scheduled payments.</p>
      ) : (
        <>
          {!s.issued ? (
            <section className="loanInline">
              <h3>Awaiting proceeds</h3>
              <p>
                Receive {fmt(c.original - (c.feeMode === 'Withheld' ? c.upfront : 0))} in{' '}
                {walletName(d, c.receiving)} on {b.start}.{' '}
                {c.upfront ? 'Fee ' + fmt(c.upfront) + ' · ' + c.feeMode : ''}
              </p>
              {!!matches.length && (
                <label>
                  Match receipt
                  <select value={match} onChange={(e) => pick(e.target.value)}>
                    <option value="">Select existing entry</option>
                    {matches.map((t) => (
                      <option value={t.id} key={t.id}>
                        {labelEntry(d, t)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                className="primary"
                disabled={busy || b.start! > today}
                onClick={() => {
                  if (
                    confirm(
                      match
                        ? 'Link this existing receipt?'
                        : 'Confirm actual receipt and post principal and any fees?'
                    )
                  )
                    void change(
                      'Confirmed proceeds · ' + b.id,
                      (x) =>
                        recognize(
                          x,
                          x.debts.find((v) => v.id === b.id)!,
                          today,
                          match
                        ),
                      true
                    )
                }}
              >
                {match ? 'Link receipt' : 'Confirm receipt'}
              </button>
              <button
                onClick={() => {
                  if (confirm('Cancel this unposted plan?'))
                    update('Cancelled plan', (v) => (v.contract!.cancelled = stamp()))
                }}
              >
                Cancel plan
              </button>
            </section>
          ) : (
            <>
              <LoanTotals state={s} />
              {s.next && (
                <button className="primary" onClick={() => pay(s.next!.number - 1)}>
                  Record payment
                </button>
              )}
            </>
          )}
          {s.issued > 0 &&
            d.bills
              .filter(
                (v) =>
                  !v.accrual &&
                  !v.skipped &&
                  !active(d).some((t) => t.bill === v.id) &&
                  c.rows.some((r) => r.date === v.end && amount(r) === v.amount)
              )
              .map((v) => (
                <div className="loanInline" key={v.id}>
                  <strong>Possible duplicate bill</strong>
                  <p>
                    {v.name} · {v.end} · {fmt(v.amount)}
                  </p>
                  <button
                    onClick={() =>
                      void change(
                        'Replaced duplicate bill · ' + v.id,
                        (x) =>
                          coverBill(
                            x,
                            x.debts.find((item) => item.id === b.id)!,
                            v.id
                          ),
                        true
                      )
                    }
                  >
                    Use loan schedule only
                  </button>
                </div>
              ))}
          {d.bills
            .filter((v) => v.coveredBy === b.id)
            .map((v) => (
              <button
                key={v.id}
                onClick={() =>
                  void change(
                    'Restored separate bill · ' + v.id,
                    (x) => {
                      const bill = x.bills.find((y) => y.id === v.id)!
                      bill.skipped = false
                      delete bill.coveredBy
                    },
                    true
                  )
                }
              >
                Restore separate bill · {v.name} · {v.end}
              </button>
            ))}
          <details open>
            <summary>Payment schedule · {s.rows.length}</summary>
            {s.rows.map((r, i) => (
              <div key={r.id} className="loanInline">
                <div className="spread">
                  <b>
                    #{r.number} · {r.date}
                  </b>
                  <small data-late={!!s.issued && !!r.left && r.date < today}>{r.status}</small>
                </div>
                <strong>{fmt(r.total)}</strong>
                <small>
                  Principal {fmt(r.principal)} · Interest {fmt(r.interest)} · Fees {fmt(r.fees)}
                </small>
                <small>
                  Paid {fmt(amount(r.paid))} · Remaining {fmt(r.left)}
                </small>
                {r.payments.map((p) => (
                  <details key={p.id}>
                    <summary>
                      {p.date || 'Opening summary'} ·{' '}
                      {fmt(amount(p.allocations.find((a) => a.row === r.id)!))}
                    </summary>
                    {p.reference} {p.notes}
                    {p.links.map(link)}
                  </details>
                ))}
                {!!s.issued && !!r.left && <button onClick={() => pay(i)}>Record payment</button>}
              </div>
            ))}
          </details>
          <details>
            <summary>Payments &amp; linked records</summary>
            {c.receipt && link(c.receipt)}
            {c.feeEntry && link(c.feeEntry)}
            {c.payments.map((p) => (
              <section key={p.id} className="loanInline">
                <b>
                  {p.date || 'Opening summary'} · {fmt(p.total)}
                </b>
                <small>
                  {p.mode} {p.reversed ? ' · Reversed' : ''} · {p.reference} {p.notes}
                </small>
                <small>
                  Principal {fmt(p.principal)} · Interest {fmt(p.interest)} · Fees {fmt(p.fees)}
                </small>
                {p.links.map(link)}
                {!p.reversed && ['posted', 'matched'].includes(p.mode) && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          p.mode === 'posted'
                            ? 'Reverse all linked payment entries?'
                            : 'Remove the match and keep original transactions?'
                        )
                      )
                        void change(
                          'Correct loan payment · ' + p.id,
                          (x) =>
                            reversePayment(
                              x,
                              x.debts.find((v) => v.id === b.id)!,
                              p.id
                            ),
                          true
                        )
                    }}
                  >
                    {p.mode === 'posted' ? 'Reverse payment' : 'Unlink match'}
                  </button>
                )}
              </section>
            ))}
          </details>
          {b.legacyTerms && (
            <details>
              <summary>Original terms before review</summary>
              <p>
                {b.legacyTerms.name} · {b.legacyTerms.count} installments from {b.legacyTerms.due} ·{' '}
                {rhythmLabel(b.legacyTerms)}
              </p>
              <small>
                Old estimate per installment · Principal{' '}
                {b.legacyTerms.installment ? fmt(b.legacyTerms.installment) : 'Automatic'} · Interest{' '}
                {fmt(b.legacyTerms.interest)} · Fees {fmt(b.legacyTerms.fee)}
              </small>
            </details>
          )}
          {c.revisions.map((v, i) => (
            <details key={i}>
              <summary>Restructured · {v.at.slice(0, 10)}</summary>
              {v.reason}
              {v.rows.map((r) => (
                <p key={r.id}>
                  {r.date} · {fmt(amount(r))} · Restructured
                </p>
              ))}
            </details>
          ))}
          <button className="secondary" onClick={edit}>
            Edit loan &amp; schedule
          </button>
          <div className="spread">
            <button
              onClick={() =>
                update('Schedule reminders', (v) => (v.paused = b.paused ? undefined : today))
              }
            >
              {b.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              onClick={() => update('Upcoming reminders', (v) => (v.reminders = b.reminders === false))}
            >
              {b.reminders === false ? 'Enable reminders' : 'Mute reminders'}
            </button>
          </div>
          <small>Pausing reminders keeps all outstanding obligations in the forecast.</small>
          {c.effective && !c.matched && (
            <details>
              <summary>Correct loan recognition</summary>
              <p>
                Reverse payments and unlink matches first. This cancels the loan, reverses its opening or
                receipt and upfront fees, and restores any replaced bills. The audit history stays
                intact.
              </p>
              <button
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (confirm('Reverse the original recognition and cancel this agreement?'))
                    void change(
                      'Reversed loan · ' + b.id,
                      (x) =>
                        reverseRecognition(
                          x,
                          x.debts.find((v) => v.id === b.id)!
                        ),
                      true
                    )
                }}
              >
                Reverse loan recognition
              </button>
            </details>
          )}
        </>
      )}
    </>
  )
}
function EditLoan({ b, done }: { b: Debt; done: () => void }) {
  const { today, change, warn, busy } = useApp()
  const c = b.contract!,
    s = loanState(c, today)
  const first = s.rows.findLastIndex((r) => r.date < today || r.payments.length > 0) + 1
  const [from, pick] = useState(first)
  const [freq, set] = useState<string>(b.frequency || 'monthly')
  const [rows, replace] = useState<LoanRow[]>()
  const [days, setDays] = useState<[number, number]>()
  const [reason, note] = useState('')
  const rest = sum(c.rows.slice(from))
  const apply = (event: string, fn: (b: Debt) => void) =>
    void change(event + ' · ' + b.id, (x) => fn(x.debts.find((v) => v.id === b.id)!), true).then(
      (ok) => {
        if (ok) done()
      }
    )
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = form(e.currentTarget)
          apply('Edited loan', (item) => {
            check(f('name'), 'Enter the loan name.')
            item.name = f('name')
            item.wallet = f('wallet')
            item.notes = f('notes')
          })
        }}
      >
        <Field name="name" label="Loan name or lender" value={b.name} required />
        <Choose label="Default repayment wallet" value={b.wallet} />
        <Field name="notes" label="Notes" value={b.notes} />
        <button className="secondary">Save loan details</button>
      </form>
      {first < c.rows.length && (
        <>
          <h3>Restructure future installments</h3>
          <p>
            Only untouched future dates can change. Principal stays fixed. Confirm any revised interest
            or fees against the new agreement.
          </p>
          <form
            hidden={!!rows}
            className="loanForm"
            onSubmit={(e) => {
              e.preventDefault()
              try {
                const f = form(e.currentTarget),
                  parts = readParts(f)
                check(parts.principal === rest.principal, 'Preserve the remaining scheduled principal.')
                const list = schedule(rule(f), f('due'), +f('count'), parts)
                setDays(rule(f).daysOfMonth)
                note(f('reason'))
                replace(list)
                warn('')
              } catch (err) {
                warn((err as Error).message)
              }
            }}
          >
            <label>
              Replace from
              <select value={from} onChange={(e) => pick(+e.target.value)}>
                {s.rows.slice(first).map((r) => (
                  <option value={r.number - 1} key={r.id}>
                    #{r.number} · {r.date}
                  </option>
                ))}
              </select>
            </label>
            <div key={from}>
              <Field
                type="date"
                name="due"
                label="First revised date"
                value={c.rows[from].date}
                required
              />
              <Field
                type="number"
                name="count"
                label="New installment count"
                value={String(c.rows.length - from)}
                required
              />
              <Components values={rest} />
            </div>
            <Frequency value={freq} onChange={set} />
            {freq === 'twice_monthly' && <Cutoffs days={b.daysOfMonth} />}
            <Field name="reason" label="Agreement reference or reason" required />
            <button className="secondary">Preview revision</button>
          </form>
          {rows && (
            <>
              <RowEditor rows={rows} onRows={replace} />
              <button className="secondary" onClick={() => replace(undefined)}>
                Change terms
              </button>
              <button
                className="primary loanConfirm"
                disabled={busy}
                onClick={() =>
                  apply('Restructured · ' + reason, (item) => {
                    restructure(item, from, rows, reason, today)
                    item.frequency = freq as Debt['frequency']
                    item.daysOfMonth = days
                  })
                }
              >
                Confirm restructure
              </button>
            </>
          )}
        </>
      )}
    </>
  )
}
