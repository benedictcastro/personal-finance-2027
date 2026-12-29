import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, CloudUpload, SquarePlay, ArrowLeft } from 'lucide-react'
import { download, read, create, unlock, save, seal, type Session, type Envelope } from './vault'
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
  const [stored, setStored] = useState<Envelope>(),
    [ready, setReady] = useState(false),
    [active, setActive] = useState<{ data: DB; session?: Session }>()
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
  async function persist(data: DB, key: Session) {
    const sealed =
      data.entries.length + data.sources.length >= 3000
        ? await compute<Envelope>({ task: 'seal', session: key, db: data })
        : await seal(key, migrate(data))
    await save(stored?.iv, sealed)
    setStored(sealed)
  }
  const openVault = (pass: string, file: Envelope) =>
    file.cipher?.length > 1000000
      ? compute<Awaited<ReturnType<typeof unlock>>>({ task: 'unlock', pass, file })
      : unlock(pass, file)
  function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget),
      pass = String(fd.get('pass'))
    void run(async () => {
      let item
      if (restore) {
        const file = fd.get('backup') as File
        item = await openVault(pass, JSON.parse(await file.text()))
        if (
          stored &&
          !confirm('Replace this vault with the verified backup? Export the current vault first.')
        )
          return
        await persist(item.data, item.session)
      } else if (stored) {
        item = await openVault(pass, stored)
        if (item.migrated) await persist(item.data, item.session)
      } else {
        item = await create(pass)
        await persist(item.data, item.session)
      }
      setActive(item)
      setVisible(false)
      setRestore(false)
    })
  }
  const revision = epoch.current
  if (active)
    return (
      <App
        d={active.data}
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
  const creating = !stored && !restore
  return (
    <main className="welcome">
      <img className="art" src="./terraces.webp" alt="" />
      <section>
        <h1>
          Personal Finance <em>2027</em>
        </h1>
        <p>
          {restore ? (
            'Select an encrypted backup and enter its original passphrase.'
          ) : stored ? (
            'Welcome back. Unlock your private vault.'
          ) : (
            <>
              A private, offline finance tracker for your iPhone.
              <br />
              Your data stays encrypted on this device.
            </>
          )}
        </p>
        {update && <p>Update ready. Close all app windows and reopen.</p>}
        {error && <p role="alert">{error}</p>}
        {ready ? (
          <form key={String(restore)} onSubmit={start}>
            {stored && !restore && (
              <>
                <small>Before the first v2 unlock, keep an encrypted copy for recovery.</small>
                <button
                  className="link"
                  type="button"
                  onClick={() => download('Finance-before-unlock.backup.json', JSON.stringify(stored))}
                >
                  Export encrypted vault
                </button>
              </>
            )}
            {restore && <FieldFile />}
            <div className="pass">
              <LockKeyhole size={21} />
              <input
                aria-label="Passphrase"
                name="pass"
                autoComplete={creating ? 'new-password' : 'current-password'}
                type={visible ? 'text' : 'password'}
                placeholder={creating ? 'Create a passphrase' : 'Passphrase'}
                required
                minLength={12}
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? 'Hide passphrase' : 'Show passphrase'}
              >
                {visible ? <EyeOff size={21} /> : <Eye size={21} />}
              </button>
            </div>
            {creating && <small>12+ characters · No password recovery</small>}
            <button disabled={busy} className="primary">
              {busy ? 'Please wait…' : restore ? 'Restore vault' : stored ? 'Unlock' : 'Create vault'}
            </button>
          </form>
        ) : (
          <p>Checking storage…</p>
        )}
        {restore ? (
          <button
            className="link"
            onClick={() => {
              setError('')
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
