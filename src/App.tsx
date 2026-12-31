import { useCallback, useState, useEffect, useRef } from 'react'
import {
  House,
  Wallet,
  Plus,
  CalendarRange,
  History as Past,
  ArrowLeft,
  Settings,
  CloudOff,
  RefreshCw,
  FileUp,
  ShieldCheck,
  Mail,
  LockKeyhole,
  BookOpen,
  Palette,
  Undo2,
  Download,
  Trash2,
  ListChecks,
  SlidersHorizontal,
} from 'lucide-react'
import { Capsule, Context, Menu, Sheet, Empty, Select, Choose, Field, form, type Panel } from './ui'
import { reverse, manila, money, stamp, walletName, type DB, check } from './domain'
import { NewPin, PinField } from './PinFields'
import { download, seal, type Session } from './vault'
import { collect, connect, loadGIS, validateSettings } from './gmail'
import { ingest } from './imports'
import { Wallets, WalletMenu, Home, Organize } from './Overview'
import { History } from './History'
import { Reports } from './Reports'
import { LedgerPanel } from './Ledger'
import { Insights, PlanPanel, exportCSV } from './Plans'
import { Importer, Review } from './Import'
type Props = {
  d: DB
  session?: Session
  code?: string
  changePin: (current: string, pin: string, confirm: string) => Promise<boolean>
  error: string
  warn: (s: string) => void
  busy: boolean
  lock: () => void
  erase: () => void
  commit: (event: string, fn: (d: DB) => void) => Promise<boolean>
}
const tabs = ['Home', 'Wallet', 'Plan', 'History']
const icons = [House, Wallet, CalendarRange, Past]
export default function App({
  d,
  session,
  code,
  changePin,
  error,
  warn,
  busy,
  lock,
  erase,
  commit,
}: Props) {
  const demo = !session
  const [now, setNow] = useState(manila())
  useEffect(() => {
    const timer = setInterval(() => setNow(manila()), 30000)
    return () => clearInterval(timer)
  }, [])
  const today = demo ? '2027-01-23' : now
  const [current, setCurrent] = useState('Home'),
    [period, setPeriod] = useState(today.slice(0, 7)),
    [hidden, hide] = useState(false)
  const [stack, setStack] = useState<Panel[]>([])
  const p = stack.at(-1)
  const [auth, setAuth] = useState<{ token: string; expiry: number }>(),
    [status, setStatus] = useState(''),
    [files, setFiles] = useState<Array<{ file: File; wallet: string; id: string }>>([]),
    [ready, setReady] = useState(false)
  const [toast, saved] = useState<string[]>([])
  const [offline, setOffline] = useState(!navigator.onLine)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    if (toast.length) {
      const timer = setTimeout(() => saved([]), 8000)
      return () => clearTimeout(timer)
    }
  }, [toast])
  const ctrl = useRef<AbortController | null>(null)
  const currentCommit = useRef(commit)
  currentCommit.current = commit
  const s = d.settings
  const connected = !!auth && auth.expiry > Date.now()
  const health = demo
    ? 'Demo · Offline'
    : !s.client
      ? 'Not configured'
      : connected
        ? 'Connected'
        : 'Reconnect required'
  const syncTime = s.synced
    ? new Date(s.synced).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })
    : 'Never synced'
  const show = (page: Panel) => {
    warn('')
    setStack((old) => [...old, page])
  }
  const close = () => {
    warn('')
    setStack([])
  }
  const tab = (t: string) => {
    if (t === 'Add') show({ name: 'Add' })
    else {
      close()
      setCurrent(t)
      window.scrollTo(0, 0)
    }
  }
  const change = async (event: string, fn: (d: DB) => void, keep = false) => {
    const ok = await currentCommit.current(event, fn)
    if (ok && !keep) close()
    return ok
  }
  const fmt = useCallback((n: number) => (hidden ? '••••' : money(n)), [hidden])
  useEffect(() => {
    document.documentElement.dataset.theme = s.theme
  }, [s.theme])
  useEffect(() => () => ctrl.current?.abort(), [])
  useEffect(() => {
    if (!auth) return
    const id = setTimeout(() => setAuth(undefined), Math.max(0, auth.expiry - Date.now()))
    return () => clearTimeout(id)
  }, [auth])
  async function sync(token = auth?.token) {
    if (!token || ctrl.current || busy) return
    const controller = new AbortController()
    ctrl.current = controller
    setStatus('Checking mail…')
    try {
      const result = { start: stamp(), files: [] as typeof files, skipped: 0 }
      if (
        !(await change(
          'Gmail sync attempted',
          (x) => {
            x.settings.attempt = result.start
          },
          true
        ))
      ) {
        setStatus('Could not start sync. Retry.')
        return
      }
      const groups: DB['sources'][] = []
      for (const filter of [s, ...(s.extra || [])]) {
        const part = await collect(
          { ...d, settings: { ...s, ...filter } },
          token,
          controller.signal,
          (n) => setStatus(walletName(d, filter.wallet) + ' · message ' + n)
        )
        groups.push(part.rows)
        result.files.push(
          ...part.files.map((file, i) => ({ file, wallet: filter.wallet, id: part.fileIds[i] }))
        )
        result.skipped += part.skipped
      }
      controller.signal.throwIfAborted()
      let added = 0
      const ok = await change(
        'Gmail sync · ' + result.skipped + ' skipped, ' + result.files.length + ' files',
        (x) => {
          for (const rows of groups) added += ingest(x, rows, 'Gmail')
          x.settings.synced = result.start
        },
        true
      )
      if (ok && !controller.signal.aborted) {
        setStatus(
          added + ' new · ' + result.skipped + ' skipped · ' + result.files.length + ' attachments'
        )
        setFiles((previous) => [
          ...previous,
          ...result.files.filter((a) => !previous.some((b) => a.id === b.id)),
        ])
      } else if (!controller.signal.aborted) setStatus('Sync incomplete. Retry.')
    } catch (e) {
      if (controller.signal.aborted) return
      const msg = e instanceof Error && e.name === 'Error' ? e.message : 'Sync interrupted. Retry later.'
      if (msg.includes('Reconnect')) setAuth(undefined)
      setStatus(msg)
    } finally {
      ctrl.current = null
    }
  }
  const latest = useRef(() => {})
  latest.current = () => {
    if (
      document.visibilityState === 'visible' &&
      connected &&
      !busy &&
      navigator.onLine &&
      Date.now() - Date.parse(s.synced || '1970') > 60000
    )
      void sync()
  }
  useEffect(() => {
    const resume = () => latest.current()
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('online', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('online', resume)
    }
  }, [])
  async function backup() {
    if (
      session &&
      (await change(
        'Requested backup',
        (x) => {
          x.settings.backup = stamp()
        },
        true
      ))
    ) {
      try {
        download('Finance-' + today + '.backup.json', JSON.stringify(await seal(session, d)))
      } catch {
        warn('Backup creation failed. Try again.')
      }
    }
  }
  const alert = error && (
    <button className="error" role="alert" onClick={() => warn('')}>
      {error}
    </button>
  )
  const settings = (
    <>
      <header>
        <button aria-label="Back to Home" onClick={() => tab('Home')}>
          <ArrowLeft />
        </button>
        <h1>Settings</h1>
      </header>
      <section className="card">
        <Menu
          icon={<Mail />}
          title="Gmail"
          sub={health + ' · ' + syncTime}
          action={() => show({ name: 'Gmail' })}
        />
        <Menu
          icon={<RefreshCw />}
          title="Sync now"
          sub={status || 'Read-only · while unlocked'}
          action={() => {
            show({ name: 'Gmail' })
            if (connected) void sync()
          }}
        />
        <Menu
          icon={<FileUp />}
          title="Import statement"
          sub="CSV, XLSX or PDF"
          action={() => show({ name: 'Import' })}
        />
        <Menu icon={<Undo2 />} title="Import history" action={() => show({ name: 'Import history' })} />
      </section>
      <section className="card">
        {!demo && (
          <Menu
            icon={<ShieldCheck />}
            title="Encrypted backup"
            sub={
              s.backup
                ? 'Last requested ' + s.backup.slice(0, 10)
                : 'Save a copy before clearing site data'
            }
            action={() => show({ name: 'Encrypted backup' })}
          />
        )}
        {!demo && (
          <Menu icon={<LockKeyhole />} title="Change PIN" action={() => show({ name: 'Change PIN' })} />
        )}
        <Menu
          icon={<Palette />}
          title="Appearance & preferences"
          sub={s.theme}
          action={() => show({ name: 'Preferences' })}
        />
        <Menu icon={<ListChecks />} title="Needs review" action={() => show({ name: 'Needs review' })} />
        <Menu
          icon={<SlidersHorizontal />}
          title="Category rules"
          action={() => show({ name: 'Rules' })}
        />
        <Menu icon={<House />} title="Customize Home" action={() => show({ name: 'Customize Home' })} />
        <Menu icon={<Wallet />} title="Manage wallets" action={() => tab('Wallet')} />
        <Menu icon={<Settings />} title="Categories" action={() => show({ name: 'Categories' })} />
        <Menu icon={<BookOpen />} title="Audit history" action={() => show({ name: 'Audit history' })} />
        <Menu
          icon={<Download />}
          title="Export records"
          sub="Plaintext CSV"
          action={() => exportCSV(d, 'Journal')}
        />
      </section>
      <section className="card">
        <Menu icon={<LockKeyhole />} title={demo ? 'Exit demo' : 'Lock now'} action={lock} />
        {!demo && (
          <Menu
            icon={<Trash2 />}
            title="Erase local vault"
            action={() => {
              if (
                prompt(
                  'This deletes all local records. Save a backup first. Type ERASE to continue.'
                ) === 'ERASE'
              )
                erase()
            }}
          />
        )}
      </section>
      <details>
        <summary>Data sources & recovery</summary>
        <p>
          MariBank and GoTyme accept manual entries and statement files. GCash and Metrobank also support
          selected email receipts for review. Count physical cash manually. Direct bank APIs are
          unavailable.
        </p>
        <p>
          Save the backup file and its recovery code separately. Older backups use their original
          passphrase. Lock the vault to restore.
        </p>
        <p>
          Adjust text size and reduced motion on your device. Use the eye to mask amounts or Lock now to
          end this session.
        </p>
      </details>
      <p>Personal Finance 2027 · v2.3 · PHP · Manila</p>
    </>
  )
  function panel(page: Panel) {
    switch (page.name) {
      case 'Change PIN':
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const fields = new FormData(e.currentTarget)
              void changePin(
                String(fields.get('current')),
                String(fields.get('pin')),
                String(fields.get('confirmPin'))
              )
            }}
          >
            <PinField label="Current PIN" name="current" />
            <NewPin />
            <p>Changing the PIN locks the app. Your backup code stays the same.</p>
            <button disabled={busy} className="primary">
              Save PIN
            </button>
          </form>
        )
      case 'Encrypted backup':
        return (
          code && (
            <>
              <p>
                Save this recovery code separately from the backup file. You need both to restore your
                data if you forget your PIN or change devices.
              </p>
              <code className="recoveryCode" aria-label="Recovery code">
                {code}
              </code>
              <button className="primary" disabled={busy} onClick={backup}>
                Download encrypted backup
              </button>
              <p>Each new vault or restore gets its own code. Keep older codes with your records.</p>
            </>
          )
        )
      case 'Import':
        return <Importer file={page.file} wallet={page.wallet} />
      case 'Import history':
      case 'Needs review':
      case 'Review item':
      case 'Rules':
        return <Review p={page} />
      case 'Bills':
      case 'Payday':
      case 'Savings':
      case 'Budgets':
      case 'Forecast':
      case 'Debts & cards':
      case 'Receivables':
      case 'Notes':
      case 'Recurring':
        return <PlanPanel p={page} />
      case 'Reports':
        return <Reports />
      case 'Wallet options':
        return <WalletMenu id={page.id!} />
      case 'Categories':
      case 'Customize Home':
        return <Organize categories={page.name === 'Categories'} />
      case 'Preferences':
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const f = form(e.currentTarget)
              void change('Preferences updated', (x) => {
                const timeout = Number(f('timeout')),
                  days = Number(f('days'))
                check(
                  Number.isInteger(timeout) &&
                    timeout >= 1 &&
                    timeout <= 60 &&
                    Number.isInteger(days) &&
                    days >= 0 &&
                    days <= 30,
                  'Enter whole numbers within the suggested ranges.'
                )
                Object.assign(x.settings, { timeout, days, theme: f('theme') })
              })
            }}
          >
            <Select label="Theme" name="theme" items={['system', 'light', 'dark']} value={s.theme} />
            <Field
              name="timeout"
              label="Lock after idle minutes (1–60)"
              value={String(s.timeout)}
              type="number"
              required
            />
            <Field
              name="days"
              label="Matching window in days (0–30)"
              value={String(s.days)}
              type="number"
              required
            />
            <button className="primary">Save preferences</button>
          </form>
        )
      case 'Audit history':
        return (
          <>
            {!d.audit.length && <Empty>Changes will appear here.</Empty>}
            {d.audit
              .slice()
              .reverse()
              .map((x, i) => (
                <Menu key={i} title={x.event} sub={x.at} />
              ))}
          </>
        )
      case 'Gmail':
        return demo ? (
          <Empty>Gmail is disabled in demo. Use a personal vault to configure it.</Empty>
        ) : (
          <>
            <strong>{health}</strong>
            <p>Last success · {syncTime}</p>
            <small>
              Last attempt ·{' '}
              {s.attempt
                ? new Date(s.attempt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })
                : 'None'}{' '}
              · {d.sources.filter((x) => x.type === 'EMAIL' && x.status === 'review').length} to review
            </small>
            <p role="status">{status}</p>
            {s.client &&
              (!connected ? (
                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      if (!ready) {
                        await loadGIS()
                        setReady(true)
                        return
                      }
                      const a = await connect(s.client)
                      setAuth(a)
                      await sync(a.token)
                    } catch (e) {
                      setStatus((e as Error).message)
                    }
                  }}
                >
                  {ready ? 'Connect Gmail' : 'Load Google sign-in'}
                </button>
              ) : (
                <>
                  <button className="primary" onClick={() => void sync()}>
                    Sync now
                  </button>
                  <button
                    onClick={() => {
                      ctrl.current?.abort()
                      window.google?.accounts.oauth2.revoke(auth.token, () =>
                        setStatus('Check Google Account to confirm revocation.')
                      )
                      setAuth(undefined)
                      setStatus('Disconnected. Confirm revocation in Google Account.')
                    }}
                  >
                    Disconnect & request revocation
                  </button>
                </>
              ))}
            {files.map(({ file, wallet }, i) => (
              <Menu
                key={i}
                title={'Import attachment ' + (i + 1)}
                sub={file.name.split('.').pop()?.toUpperCase() + ' · held until lock'}
                action={() => show({ name: 'Import', file, wallet })}
              />
            ))}
            <p>
              1. Enable Gmail API in Google Cloud. Create a web client for {location.origin} and add
              yourself as a test user.
            </p>
            <p>
              2. Approve a sender and wallet per filter. Google grants mailbox-wide read access. This app
              filters the last 30 days, then overlaps 3 days. Alerts need review. Import attachments
              before locking.
            </p>
            <p>
              3. Save filters, load Google sign-in and consent to the restricted read-only scope. Connect
              while online. Review each new receipt before recording.
            </p>
            <Menu title="Needs review" action={() => show({ name: 'Needs review' })} />
            {s.extra?.map((item) => (
              <Menu
                key={item.sender}
                title={item.sender}
                sub={walletName(d, item.wallet) + ' · Tap to remove'}
                action={() => {
                  if (confirm('Remove this sender?'))
                    void change('Removed sender', (x) => {
                      check(!ctrl.current, 'Wait for sync to finish.')
                      x.settings.extra = x.settings.extra?.filter((y) => y.sender !== item.sender)
                    })
                }}
              />
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = form(e.currentTarget)
                void change(
                  'Mail filter changed',
                  (x) => {
                    check(!ctrl.current, 'Wait for sync to finish.')
                    const sender = f('sender').toLowerCase()
                    const others = (s.extra || []).filter((y) => y.sender !== sender)
                    if (s.sender && s.sender !== sender)
                      others.push({ sender: s.sender, label: s.label, wallet: s.wallet })
                    check(others.length < 8, 'Use up to eight distinct senders.')
                    Object.assign(x.settings, {
                      extra: others,
                      client: f('client'),
                      sender,
                      label: f('label'),
                      wallet: f('wallet'),
                      synced: '',
                      attempt: '',
                    })
                    validateSettings(x.settings)
                  },
                  true
                ).then((ok) => {
                  if (ok) {
                    setAuth(undefined)
                    setStatus('Saved. Connect to start.')
                    setFiles([])
                  }
                })
              }}
            >
              <Field name="client" label="OAuth client ID" value={s.client} required />
              <Field name="sender" label="Exact sender" type="email" value={s.sender} required />
              <Field name="label" label="Optional Gmail label" value={s.label} />
              <Choose value={s.wallet || 'METROBANK'} />
              <button className="secondary">Add or update sender & reset sync</button>
            </form>
            {s.client && (
              <button
                onClick={() => {
                  ctrl.current?.abort()
                  setAuth(undefined)
                  setFiles([])
                  setStatus('')
                  void change('Removed Gmail settings', (x) =>
                    Object.assign(x.settings, {
                      extra: [],
                      client: '',
                      label: '',
                      sender: '',
                      synced: '',
                      attempt: '',
                      wallet: '',
                    })
                  )
                }}
              >
                Forget settings
              </button>
            )}
            <p>
              Revoke access at{' '}
              <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">
                Google Account
              </a>
              . Offline or quota limited? Use Settings → Import statement.
            </p>
          </>
        )
      default:
        return <LedgerPanel p={page} />
    }
  }
  return (
    <Context.Provider
      value={{
        d,
        demo,
        today,
        period,
        setPeriod,
        hidden,
        fmt,
        privacy: () => {
          close()
          hide(!hidden)
        },
        show,
        close,
        tab,
        change,
        warn,
        busy,
        saved,
      }}
    >
      <main className="shell">
        {demo && (
          <button className="demo" onClick={lock}>
            Fictional demo · Exit
          </button>
        )}
        {!p && alert}
        {!p && busy && <small aria-live="polite">Saving locally…</small>}
        {offline && (
          <small>
            <CloudOff size={15} /> Offline · local ledger
          </small>
        )}
        {hidden ? (
          <>
            <header>
              <h1>{current}</h1>
              <button className="eye" onClick={() => hide(false)}>
                Show amounts
              </button>
            </header>
            <div className="hero">
              <strong>Amounts hidden</strong>
              <h1>••••</h1>
              <p>Show amounts to continue.</p>
            </div>
            <button className="secondary" onClick={lock}>
              {demo ? 'Exit demo' : 'Lock now'}
            </button>
          </>
        ) : current === 'Home' ? (
          <Home status={status} sync={syncTime} />
        ) : current === 'Wallet' ? (
          <Wallets />
        ) : current === 'Plan' ? (
          <Insights />
        ) : current === 'History' ? (
          <History />
        ) : (
          settings
        )}
      </main>
      {!p && !hidden && !!toast.length && (
        <aside className="toast" role="status">
          Entry saved
          <button
            onClick={() =>
              void change('Undo entry', (x) => {
                for (const id of toast) reverse(x, id)
                x.templates = x.templates.filter((t) => !toast.includes(t.entry))
              }).then((ok) => {
                if (ok) saved([])
              })
            }
          >
            Undo
          </button>
        </aside>
      )}
      <nav aria-label="Main">
        <Capsule>
          {tabs.map((t, i) => {
            const Icon = icons[i]
            return (
              <button key={t} aria-current={t === current ? 'page' : undefined} onClick={() => tab(t)}>
                <Icon size={22} />
                {t}
              </button>
            )
          })}
        </Capsule>
        <button className="add" aria-label="Add" disabled={hidden} onClick={() => tab('Add')}>
          <Plus size={30} />
        </button>
      </nav>
      {p && (
        <Sheet
          key={stack.length + p.name}
          title={p.name}
          back={() => {
            warn('')
            setStack((old) => old.slice(0, -1))
          }}
        >
          {alert}
          {busy && <small aria-live="polite">Saving locally…</small>}
          {panel(p)}
        </Sheet>
      )}
    </Context.Provider>
  )
}
