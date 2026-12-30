import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, CloudUpload, SquarePlay, ArrowLeft } from 'lucide-react'
import {
  download,
  read,
  create,
  unlock,
  save,
  seal,
  type Session,
  type Envelope,
  type StoredVault,
} from './vault'
import { makePinLock, recoveryCode, verifyPin, validatePin, type PinLock } from './pin'
import { NewPin, PinField } from './PinFields'
import { compute } from './worker'
import { stamp, migrate, type DB } from './domain'
import { demo } from './demo'
import App from './App'
import './style.css'
import './v2.css'

const errorText = (e: unknown) =>
  e instanceof Error && e.name === 'Error'
    ? e.message
    : 'Could not save or read the vault. Check the file and device storage.'
function Root() {
  const [stored, setStored] = useState<StoredVault>(),
    [ready, setReady] = useState(false),
    [active, setActive] = useState<{ data: DB; session?: Session; code?: string }>()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [restore, setRestore] = useState(false),
    [visible, setVisible] = useState(false)
  const [update, setUpdate] = useState(false)
  const guard = useRef(false),
    epoch = useRef(0)
  useEffect(() => {
    read()
      .then((x) => {
        setStored(x)
        setReady(true)
      })
      .catch(() => setError('Local storage unavailable. Allow website data in Safari.'))
    if (import.meta.env.PROD && 'serviceWorker' in navigator)
      navigator.serviceWorker
        .register('./sw.js')
        .then((r) => {
          if (r.waiting) setUpdate(true)
          r.onupdatefound = () => {
            const w = r.installing
            if (w)
              w.onstatechange = () => {
                if (w.state === 'installed' && navigator.serviceWorker.controller) setUpdate(true)
              }
          }
        })
        .catch(() => setError('Offline installation failed. Reconnect and reload.'))
  }, [])
  function lock() {
    epoch.current++
    setActive(undefined)
    setError('')
    setVisible(false)
    setRestore(false)
    document.documentElement.removeAttribute('data-theme')
  }
  const minutes = active?.data.settings.timeout
  useEffect(() => {
    if (!minutes) return
    let last = Date.now()
    const check = () => {
      if (Date.now() - last >= minutes * 60000) {
        lock()
        return true
      }
    }
    const reset = () => {
      if (!check()) last = Date.now()
    }
    const interval = setInterval(check, 2000)
    window.addEventListener('pointerdown', reset, true)
    window.addEventListener('keydown', reset, true)
    document.addEventListener('visibilitychange', check, true)
    window.addEventListener('pagehide', lock)
    return () => {
      clearInterval(interval)
      window.removeEventListener('pointerdown', reset, true)
      window.removeEventListener('keydown', reset, true)
      document.removeEventListener('visibilitychange', check, true)
      window.removeEventListener('pagehide', lock)
    }
  }, [minutes])
  async function run(fn: () => Promise<void>) {
    if (guard.current) return false
    guard.current = true
    setBusy(true)
    setError('')
    try {
      await fn()
      return true
    } catch (e) {
      setError(errorText(e))
      return false
    } finally {
      setBusy(false)
      guard.current = false
    }
  }
  async function persist(data: DB, key: Session, binding?: PinLock) {
    const sealed =
      data.entries.length + data.sources.length >= 3000
        ? await compute<Envelope>({ task: 'seal', session: key, db: data })
        : await seal(key, migrate(data))
    const next = { ...sealed, pinId: binding?.iv ?? stored?.pinId }
    await save(stored?.iv, next, binding)
    setStored(next)
  }
  const openVault = (pass: string, file: Envelope) =>
    file.cipher?.length > 1000000
      ? compute<Awaited<ReturnType<typeof unlock>>>({ task: 'unlock', pass, file })
      : unlock(pass, file)
  const pinOnly = !!stored?.pinId && !restore
  const legacy = !!stored && !stored.pinId && !restore
  function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const pin = String(fd.get('pin'))
    void run(async () => {
      if (pinOnly && stored?.pinId) {
        const code = await verifyPin(pin, stored.pinId)
        const item = await openVault(code, stored)
        if (item.migrated) await persist(item.data, item.session)
        setActive({ ...item, code })
      } else {
        validatePin(pin, String(fd.get('confirmPin')))
        const pass = String(fd.get('pass'))
        let previous
        if (restore) {
          const file = fd.get('backup') as File
          previous = await openVault(pass, JSON.parse(await file.text()))
          if (
            stored &&
            !confirm('Replace this vault with the verified backup? Export your current vault first.')
          )
            return
        } else if (stored) {
          previous = await openVault(pass, stored)
        }
        const code = recoveryCode()
        const fresh = await create(code)
        const data = previous?.data ?? fresh.data
        data.settings.backup = ''
        const binding = await makePinLock(pin, code)
        await persist(data, fresh.session, binding)
        setActive({ session: fresh.session, data, code })
      }
      setVisible(false)
      setRestore(false)
    }).then((ok) => {
      if (!ok && pinOnly && form.isConnected) {
        const input = form.querySelector('input')
        if (input) {
          input.value = ''
          input.focus()
        }
      }
    })
  }
  const revision = epoch.current
  if (active)
    return (
      <App
        d={active.data}
        code={active.code}
        changePin={(current, pin, confirmation) =>
          run(async () => {
            validatePin(pin, confirmation)
            if (!stored?.pinId || !active.session || !active.code)
              throw Error('Unlock your vault first.')
            const code = await verifyPin(current, stored.pinId)
            if (code !== active.code || revision !== epoch.current) throw Error('Session ended.')
            const binding = await makePinLock(pin, code)
            if (revision !== epoch.current) throw Error('Session ended.')
            await persist(active.data, active.session, binding)
            lock()
          })
        }
        session={active.session}
        busy={busy}
        error={error}
        warn={setError}
        lock={lock}
        erase={() =>
          run(async () => {
            await save(stored?.iv)
            setStored(undefined)
            lock()
          })
        }
        commit={(event, fn) =>
          run(async () => {
            if (revision !== epoch.current) throw Error('Session ended.')
            const next = structuredClone(active.data)
            fn(next)
            next.audit.push({ event, at: stamp() })
            if (active.session) await persist(next, active.session)
            else migrate(next)
            if (revision === epoch.current) setActive({ ...active, data: next })
          })
        }
      />
    )

  return (
    <main className="welcome">
      <img className="art" src="./icon-180.png" alt="" />
      <section>
        <h1>
          Personal Finance <em>2027</em>
        </h1>
        {ready && (
          <p>
            {restore
              ? 'Choose your backup and enter its recovery code or original passphrase. Set a PIN for this device.'
              : legacy
                ? 'Enter your current passphrase once to switch this vault to a 4-digit PIN.'
                : pinOnly
                  ? 'Welcome back. Unlock your private vault.'
                  : 'Choose a 4-digit PIN for your private vault.'}
          </p>
        )}
        {update && <p>Update ready. Close all app windows and reopen.</p>}
        {error && <p role="alert">{error}</p>}
        {ready ? (
          <form key={String(restore)} onSubmit={start}>
            {stored && !restore && (
              <button
                className="link export"
                type="button"
                onClick={() => {
                  const { v, iterations, salt, iv, cipher } = stored
                  download(
                    legacy ? 'Finance-before-PIN.backup.json' : 'Finance.backup.json',
                    JSON.stringify({ v, iterations, salt, iv, cipher })
                  )
                }}
              >
                Export encrypted vault
              </button>
            )}
            {restore && <FieldFile />}
            {(legacy || restore) && (
              <div className="pass">
                <LockKeyhole size={21} />
                <input
                  aria-label={restore ? 'Recovery code or passphrase' : 'Current passphrase'}
                  name="pass"
                  autoComplete="current-password"
                  type={visible ? 'text' : 'password'}
                  placeholder={restore ? 'Code or passphrase' : 'Current passphrase'}
                  required
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={12}
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Hide credential' : 'Show credential'}
                >
                  {visible ? <EyeOff size={21} /> : <Eye size={21} />}
                </button>
              </div>
            )}
            {pinOnly ? (
              <PinField />
            ) : (
              <>
                <NewPin />
                <p className="pinTip">
                  Use a unique PIN. Save your backup and recovery code in Settings after setup.
                </p>
              </>
            )}
            <button disabled={busy} className="primary">
              {busy
                ? 'Please wait…'
                : restore
                  ? 'Restore vault'
                  : legacy
                    ? 'Set PIN and unlock'
                    : pinOnly
                      ? 'Unlock'
                      : 'Create vault'}
            </button>
          </form>
        ) : (
          <p>Checking storage…</p>
        )}
        {restore ? (
          <button
            disabled={busy}
            className="link"
            onClick={() => {
              setError('')
              setVisible(false)
              setRestore(false)
            }}
          >
            <ArrowLeft />
            Back
          </button>
        ) : (
          <>
            <button
              className="link"
              disabled={busy}
              onClick={() => run(async () => setActive({ data: await demo() }))}
            >
              <SquarePlay />
              Explore demo
            </button>
            <button
              className="link"
              disabled={busy || !ready}
              onClick={() => {
                setVisible(false)
                setRestore(true)
                setError('')
              }}
            >
              <CloudUpload />
              Restore backup
            </button>
          </>
        )}
      </section>
    </main>
  )
}
function FieldFile() {
  return (
    <label>
      Backup file
      <input type="file" name="backup" accept=".json" required />
    </label>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
