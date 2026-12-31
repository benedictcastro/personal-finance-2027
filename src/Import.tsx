import { loanReview } from './loans'
import { useEffect, useState, useRef, type FormEvent } from 'react'
import {
  active,
  balance,
  cents,
  check,
  day,
  difference,
  kinds,
  total,
  uid,
  validate,
  walletName,
  type Source,
  type DB,
  type Kind,
} from './domain'
import {
  adapters,
  candidates,
  detect,
  fields,
  ingest,
  link,
  newStatement,
  normalize,
  undoBatch,
  type Mapping,
} from './imports'
import { Choose, Empty, Field, form, Menu, Select, useApp, type Panel } from './ui'
import { compute } from './worker'
type Preview = {
  prepared?: DB
  data: Source[]
  revision: number
  rows: Source[]
  added: number
  wallet: string
  start: string
  end: string
  closing?: number
  sum: number
  type: string
}
export function Importer({ file, wallet }: { file?: File; wallet?: string }) {
  const { d, change, warn, close, fmt, today, hidden } = useApp()
  const [encoding, encode] = useState('utf-8'),
    [progress, setProgress] = useState(''),
    [pdf, text] = useState(''),
    [rows, table] = useState<string[][]>([]),
    [preview, set] = useState<Preview>()
  const [saved, retain] = useState<Record<string, string>>({})
  const [limit, more] = useState(40)
  const ctrl = useRef<AbortController | null>(null)
  async function load(f: File) {
    ctrl.current?.abort()
    const abort = new AbortController()
    ctrl.current = abort
    retain({})
    warn('')
    text('')
    table([])
    set(undefined)
    setProgress('Reading locally…')
    try {
      check(f.size <= 15000000, 'File too large.')
      if (/\.pdf$/i.test(f.name)) {
        const { extract } = await import('./pdf')
        const body = await extract(f, setProgress, abort.signal)
        if (!abort.signal.aborted) text(body)
      } else {
        const worker = new Worker(new URL('./files.worker.ts', import.meta.url), { type: 'module' })
        abort.signal.addEventListener('abort', () => worker.terminate())
        const result = await new Promise<string[][]>((resolve, reject) => {
          worker.onmessage = (e) => (e.data.rows ? resolve(e.data.rows) : reject(Error(e.data.error)))
          worker.onerror = () => reject(Error('Could not parse the file.'))
          worker.postMessage({ file: f, encoding })
        })
        worker.terminate()
        table(result)
      }
    } catch {
      if (!abort.signal.aborted)
        warn(
          'Unsupported or locked file. Check the password, file size (15 MB), encoding, headers and column count. For scans, use manual entry.'
        )
    } finally {
      if (!abort.signal.aborted) setProgress('')
    }
  }
  useEffect(() => {
    if (file) void load(file)
    return () => ctrl.current?.abort()
  }, [file])
  const map = (adapters.find((a) => a.wallet === wallet)?.detect || detect)(rows[0] || [])
  async function prepare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    warn('')
    const f = form(e.currentTarget)
    setProgress('Checking transactions…')
    try {
      retain(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])))
      const wallet = f('wallet'),
        type = f('type'),
        batch = uid()
      const mapping: Mapping = Object.fromEntries(fields.map((k) => [k, Number(f(k))]))
      check(
        mapping.date !== -1 && (mapping.amount !== -1 || mapping.debit !== -1 || mapping.credit !== -1),
        'Map date and amount or debit/credit.'
      )
      const indexes = Object.values(mapping).filter((v) => v !== -1)
      check(new Set(indexes).size === indexes.length, 'Use a separate column for each mapped field.')
      const options = { batch, type, wallet, unit: f('unit'), format: f('format'), map: mapping }
      const large = rows.length + d.entries.length + d.sources.length >= 3000
      const result = large
        ? await compute<{ db: DB; added: number; sources: Source[] }>(
            { task: 'preview', rows: rows.slice(1), options, db: d },
            ctrl.current?.signal
          )
        : undefined
      const data = result?.sources || (await normalize(rows.slice(1), options, d))
      const dates = data
        .map((s) => s.posting || s.date)
        .filter(Boolean)
        .sort()
      const start = f('start') || dates[0],
        end = f('end') || dates.at(-1)
      check(
        start && end && end >= start && end <= today && dates.every((v) => v >= start && v <= end),
        'Check the date format and completed period.'
      )
      const sum = total(
        data
          .filter(
            (s) => s.status !== 'rejected' && s.currency === 'PHP' && ['IN', 'OUT'].includes(s.direction)
          )
          .map((s) => (s.amount || 0) * (s.direction === 'OUT' ? -1 : 1))
      )
      if (f('opening')) {
        const opened = active(d).find(
          (e) => e.kind === 'Opening' && e.wallet === wallet && day(e) === start
        )
        const previous = balance(
          d,
          wallet,
          new Date(Date.parse(start) - 86400000).toISOString().slice(0, 10)
        )
        check(
          previous + (opened?.amount || 0) === cents(f('opening'), true),
          'Opening control differs from recorded balance.'
        )
        if (f('closing'))
          check(
            cents(f('closing'), true) - cents(f('opening'), true) === sum,
            'Statement movement differs from the opening and closing controls.'
          )
      }
      if (f('net')) check(sum === cents(f('net'), true), 'Net movement control failed.')
      if (f('count')) check(Number(f('count')) === data.length, 'Row count control failed.')
      const next = result?.db || structuredClone(d)
      const added = result?.added ?? ingest(next, data, type)
      if (!result) validate(next)
      set({
        data: result ? [] : data,
        prepared: result?.db,
        revision: d.audit.length,
        rows: next.sources.filter((s) => s.batch === batch),
        added,
        start,
        end,
        type,
        wallet,
        sum,
        closing: f('closing') ? cents(f('closing'), true) : undefined,
      })
    } catch (e) {
      warn(e instanceof Error && e.name === 'Error' ? e.message : 'Invalid mapping. Check the file.')
    } finally {
      setProgress('')
    }
  }
  if (hidden) return <Empty>Show amounts to review evidence.</Empty>
  if (preview) {
    const { added, start, end, sum, closing, wallet, type } = preview
    return (
      <>
        <h3>
          {walletName(d, wallet)} · {type}
        </h3>
        <p>
          {start} – {end}
        </p>
        <p>
          {rows.length - 1} rows · net {fmt(sum)} including pending PHP rows · {added} new sources
        </p>
        <p>
          {preview.rows.filter((x) => x.status === 'linked').length} linked or ready ·{' '}
          {preview.rows.filter((x) => x.status === 'review').length} need review ·{' '}
          {preview.rows.filter((x) => x.status === 'rejected').length} rejected
        </p>
        {closing !== undefined && <p>Closing control {fmt(closing)}</p>}
        {preview.rows.slice(0, limit).map((s) => (
          <Menu
            key={s.id}
            title={s.description || 'Unnamed'}
            sub={s.date + ' · ' + s.status + ' · ' + s.reason}
            end={s.direction + ' ' + (s.amount ? fmt(s.amount) : '?')}
          />
        ))}
        {limit < added && <button onClick={() => more(limit + 40)}>Show more</button>}
        {added > 0 && (
          <button
            className="primary"
            onClick={() =>
              void change('Imported ' + type, (x) => {
                check(
                  x.audit.length === preview.revision &&
                    (preview.prepared || ingest(x, preview.data, type) === added),
                  'Data changed. Preview again.'
                )
                if (preview.prepared)
                  Object.assign(x, {
                    entries: preview.prepared.entries,
                    sources: preview.prepared.sources,
                    batches: preview.prepared.batches,
                  })
                if (type === 'STATEMENT')
                  newStatement(x, wallet, start, end, closing, preview.rows[0].batch)
              })
            }
          >
            Confirm import
          </button>
        )}
        <button onClick={() => set(undefined)}>Back to mapping</button>
        <button onClick={close}>Cancel</button>
      </>
    )
  }
  return (
    <>
      <p>
        Bank layouts are unverified. Map a header row or extract PDF text privately. Only import PHP
        transactions. Remove account numbers, OTPs and credentials.
      </p>
      <Select
        name="encoding"
        label="CSV encoding before choosing"
        items={['utf-8', 'windows-1252', 'utf-16le']}
        onChange={encode}
      />
      <input
        type="file"
        aria-label="Statement"
        accept=".csv,.pdf,.xlsx"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void load(f)
          e.target.value = ''
        }}
      />
      {progress && <p role="status">{progress}</p>}
      {pdf && (
        <>
          <p>
            Check the extracted text. Edit into CSV with a header, or cancel and enter manually. No
            automatic PDF posting.
          </p>
          <textarea aria-label="Extracted PDF" value={pdf} onChange={(e) => text(e.target.value)} />
          <button className="secondary" onClick={() => void load(new File([pdf], 'extracted.csv'))}>
            Map edited CSV
          </button>
        </>
      )}
      {rows.length > 0 && (
        <form onSubmit={prepare}>
          <Choose value={saved.wallet || wallet || 'MARIBANK'} />
          <Select
            name="type"
            label="Evidence"
            value={saved.type}
            items={['STATEMENT', 'SMS', 'EMAIL', 'MANUAL']}
          />
          <p>
            {rows.length - 1} rows · first row {rows[1].join(' / ')}
          </p>
          {fields.map((k) => (
            <Select
              name={k}
              label={k.replace('_', ' ')}
              key={k}
              items={[
                ['-1', 'Not mapped'],
                ...rows[0].map((x, i) => [String(i), x] as [string, string]),
              ]}
              value={saved[k] ?? String(map[k])}
            />
          ))}
          <Select
            name="format"
            value={saved.format}
            label="Date order (ISO also accepted)"
            items={['MDY', 'DMY']}
          />
          <Select
            name="unit"
            value={saved.unit}
            label="Decimal separator or unit"
            items={['Point', 'Comma', 'Centavos']}
          />
          <p>
            Without a direction column, signed amounts use negative for outflows. Omitted period dates
            use the earliest and latest valid rows.
          </p>
          <Field name="start" value={saved.start} type="date" label="From" />
          <Field name="end" value={saved.end} type="date" label="Through" />
          <Field name="opening" value={saved.opening} type="money" label="Opening balance control" />
          <Field name="closing" value={saved.closing} type="money" label="Statement closing balance" />
          <Field name="net" value={saved.net} type="money" label="Net movement control" />
          <Field name="count" value={saved.count} type="number" label="Expected row count" />
          <button className="primary" disabled={!!progress}>
            Preview
          </button>
        </form>
      )}
      <button onClick={close}>Cancel</button>
    </>
  )
}
export function Review({ p }: { p: Panel }) {
  const { d, show, change, fmt, hidden } = useApp()
  if (p.name === 'Rules')
    return (
      <>
        <p>
          Approve exact wallet and description fragments for statements. Overlapping rules stay in
          review. Ordinary email alerts require confirmation. A wallet-specific rule also posts matching
          PF2027 Shortcut messages.
        </p>
        {d.rules.map((r) => (
          <Menu
            key={r.id}
            title={r.pattern}
            sub={(r.wallet ? walletName(d, r.wallet) : 'All') + ' · ' + r.kind + ' · ' + r.category}
            action={() => {
              if (confirm('Remove rule?'))
                void change('Removed rule', (x) => {
                  x.rules = x.rules.filter((y) => y.id !== r.id)
                })
            }}
          />
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const f = form(e.currentTarget)
            void change('Approved rule', (x) => {
              check(
                f('pattern').length >= 3 && f('category'),
                'Specify a category and a pattern of at least three characters.'
              )
              x.rules.push({
                id: uid(),
                pattern: f('pattern'),
                kind: f('kind') as Kind,
                category: f('category'),
                wallet: f('wallet'),
              })
            })
          }}
        >
          <Field name="pattern" label="Description contains" required />
          <Choose optional value="" />
          <Select
            name="kind"
            label="Type"
            items={kinds.filter(
              (k) => !['Accrual', 'Transfer', 'Loan opening', 'Opening', 'Bill clearance'].includes(k)
            )}
          />
          <Field name="category" label="Category" required />
          <button className="primary">Approve rule</button>
        </form>
      </>
    )
  if (p.name === 'Import history')
    return (
      <>
        {!d.batches.length && <Empty>No imports yet.</Empty>}
        {d.batches
          .slice()
          .reverse()
          .map((b) => (
            <details key={b.id}>
              <summary>
                {b.name} · {b.date.slice(0, 10)} {b.undone && '· Undone'}
              </summary>
              {d.sources
                .filter((s) => s.batch === b.id)
                .map((s) => (
                  <Menu
                    key={s.id}
                    title={s.description || s.type}
                    sub={s.status + ' · ' + s.reason}
                    action={
                      s.tx
                        ? () => show({ name: 'Transaction', id: s.tx })
                        : () => show({ name: 'Review item', id: s.id })
                    }
                  />
                ))}
              {!b.undone && (
                <button
                  onClick={() => {
                    if (confirm('Reverse all postings from this batch?'))
                      void change('Undid ' + b.id, (x) => undoBatch(x, b.id))
                  }}
                >
                  Undo batch
                </button>
              )}
            </details>
          ))}
      </>
    )
  if (hidden) return <Empty>Show amounts to review evidence.</Empty>
  const source = d.sources.find((s) => s.id === p.id)
  if (source) {
    const s = source
    return (
      <>
        <h3>{s.description}</h3>
        <p>
          {s.type} · {walletName(d, s.wallet)} · {s.date} · {s.reference}
        </p>
        <h2>
          {s.direction} {s.currency === 'PHP' && s.amount ? fmt(s.amount) : 'Check amount and currency'}
        </h2>
        <p>{s.reason}</p>
        {s.status === 'review' && (
          <>
            {candidates(d, s).map((t) => (
              <Menu
                title={'Match ' + (t.merchant || t.category)}
                key={t.id}
                sub={day(t) + ' · ' + t.reference}
                action={() => {
                  if (confirm('Link as evidence without posting again?'))
                    void change('Matched ' + s.id, (x) =>
                      link(
                        x.sources.find((y) => y.id === s.id)!,
                        t.id,
                        'Manual match'
                      )
                    )
                }}
              />
            ))}
            <button className="primary" onClick={() => show({ name: 'Confirm entry', source: s.id })}>
              Edit & approve
            </button>
            {s.description === 'Bill notice' && (
              <button onClick={() => show({ name: 'Bills' })}>Create bill</button>
            )}
            <button
              onClick={() =>
                void change('Skipped ' + s.id, (x) => {
                  x.sources.find((y) => y.id === s.id)!.status = 'rejected'
                })
              }
            >
              Skip
            </button>
          </>
        )}
        {s.status === 'rejected' && s.reason !== 'Failed' && (
          <button
            onClick={() =>
              void change('Reopened ' + s.id, (x) => {
                x.sources.find((y) => y.id === s.id)!.status = 'review'
              })
            }
          >
            Reopen for review
          </button>
        )}
      </>
    )
  }
  const loans = loanReview(d)
  const pending = d.sources.filter((s) => s.status === 'review')
  const discrepancies = d.statements.filter((s) => !s.opened && difference(d, s))
  const clearing = active(d).filter((t) => t.kind === 'In transit' || t.kind === 'From transit')
  return (
    <>
      {!!loans.count && (
        <>
          <h3>Loan review · {loans.count}</h3>
          {loans.legacy.map((b) => (
            <Menu
              key={b.id}
              title={b.name}
              sub="Confirm the original terms and allocations"
              action={() => show({ name: 'Debts & cards' })}
            />
          ))}
          {loans.loose.map((t) => (
            <Menu
              key={t.id}
              title={t.kind + ' · ' + t.merchant}
              sub={t.date + ' · Unassigned. Match in Loans.'}
              end={fmt(t.amount)}
              action={() => show({ name: 'Debts & cards' })}
            />
          ))}
        </>
      )}
      {!loans.count && !pending.length && !discrepancies.length && (
        <Empty>No outstanding evidence or differences. Missing alerts may still leave gaps.</Empty>
      )}
      {discrepancies.map((s) => (
        <Menu
          key={s.id}
          title={walletName(d, s.wallet) + ' · ' + s.end}
          sub={'Difference ' + fmt(difference(d, s)!)}
          action={() => show({ name: 'Wallet', id: s.wallet })}
        />
      ))}
      {[...new Set(pending.map((s) => s.reason))].map((reason) => (
        <div key={reason}>
          <h3>{reason}</h3>
          {pending
            .filter((s) => s.reason === reason)
            .map((s) => (
              <Menu
                key={s.id}
                title={s.description || s.type}
                sub={s.date + ' · ' + walletName(d, s.wallet)}
                end={s.amount && s.currency === 'PHP' ? fmt(s.amount) : '?'}
                action={() => show({ name: 'Review item', id: s.id })}
              />
            ))}
        </div>
      ))}
      {!!clearing.length && <h3>Clearing history</h3>}
      {clearing.map((e) => (
        <Menu
          key={e.id}
          title={e.kind}
          sub={day(e)}
          end={fmt(e.amount)}
          action={() => show({ name: 'Transaction', id: e.id })}
        />
      ))}
    </>
  )
}
