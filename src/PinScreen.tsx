import { useEffect, useRef, useState } from 'react'
import { CircleHelp, Delete, X, ChevronLeft } from 'lucide-react'
import './pinScreen.css'

type Props = {
  returning: boolean
  submit: (pin: string, confirmation?: string) => Promise<boolean>
  busy: boolean
  error: string
  clearError: () => void
  update: boolean
  onRestore: () => void
  onExport: () => void
  onDemo: () => void
}

export default function PinScreen({
  returning,
  submit,
  busy,
  error,
  clearError,
  update,
  onRestore,
  onExport,
  onDemo,
}: Props) {
  const [digits, setDigits] = useState('')
  const [first, setFirst] = useState('')
  const [forgot, setForgot] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  function reset() {
    setDigits('')
    setFirst('')
    clearError()
  }
  function help(recovery: boolean) {
    reset()
    setForgot(recovery)
    dialog.current?.showModal()
  }
  function enter(key: string) {
    if (busy || dialog.current?.open) return
    if (key === 'Backspace') {
      setDigits(digits.slice(0, -1))
      return
    }
    if (!/^[0-9]$/.test(key) || digits.length >= 4) return
    clearError()
    const next = digits + key
    setDigits(next)
    if (next.length !== 4) return
    if (!returning && !first) {
      setFirst(next)
      setDigits('')
      return
    }
    void submit(first || next, first ? next : undefined).then((ok) => {
      if (!ok) {
        setDigits('')
        setFirst('')
      }
    })
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || dialog.current?.open) return
      if (e.key === 'Backspace' || /^[0-9]$/.test(e.key)) {
        e.preventDefault()
        enter(e.key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <main className="pinScreen">
      <div className="pinTop">
        <div className="pinTools">
          {first && (
            <button disabled={busy} onClick={reset}>
              <ChevronLeft size={18} />
              Back
            </button>
          )}
          <button disabled={busy} onClick={() => help(false)}>
            <CircleHelp size={18} />
            Need help?
          </button>
        </div>
        <h1 className="pinBrand">
          <img className="art" src="./icon-180.png" alt="" />
          <span>
            Personal Finance <b>2027</b>
          </span>
        </h1>
        <h2>{returning ? 'Welcome back' : 'Welcome'}</h2>
        <div className="pinPrompt">
          <p aria-live="polite">
            {busy
              ? returning
                ? 'Unlocking…'
                : 'Creating vault…'
              : returning
                ? 'Enter your PIN'
                : first
                  ? 'Confirm your PIN'
                  : 'Create a 4-digit PIN'}
          </p>
          <div className="pinDots" role="status" aria-label="PIN entry">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={digits.length > i ? 'filled' : ''} />
            ))}
            <span>{digits.length} of 4 digits entered</span>
          </div>
          <div className="pinNote">
            {error ? (
              <p role="alert">{error}</p>
            ) : update ? (
              <p>Update ready. Close all app windows and reopen.</p>
            ) : first ? (
              <p>After setup, save your recovery code in Settings.</p>
            ) : null}
          </div>
        </div>
      </div>
      <div className="pinLower">
        <div role="group" aria-label="Number pad" className="pinKeys">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n) => (
            <button key={n} disabled={busy} onClick={() => enter(n)}>
              {n}
            </button>
          ))}
          <button
            aria-label="Delete digit"
            disabled={busy || !digits}
            onClick={() => enter('Backspace')}
          >
            <Delete size={25} />
          </button>
        </div>
        <div className="pinLinks">
          <button disabled={busy} onClick={onDemo}>
            Explore demo
          </button>
          <button disabled={busy} onClick={returning ? () => help(true) : onRestore}>
            {returning ? 'Forgot PIN?' : 'Restore backup'}
          </button>
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby="pinHelpTitle">
        <article>
          <header>
            <h2 id="pinHelpTitle">{forgot ? 'Forgot your PIN?' : 'PIN help'}</h2>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </header>
          {returning ? (
            <>
              <p>
                To set a new PIN, export this vault and restore it with the recovery code you saved from
                Settings. You can also restore a previous backup with its matching code or original
                passphrase.
              </p>
              <p>
                Restoring replaces the current vault. Keep your encrypted copy and website data. There is
                no PIN reset service.
              </p>
              <button className="link" onClick={onExport}>
                Export encrypted vault
              </button>
            </>
          ) : (
            <>
              <p>
                Choose a unique PIN for Personal Finance and enter it twice. Never use your bank or
                wallet PIN.
              </p>
              <p>
                After setup, open Settings → Encrypted backup. Save the file and recovery code
                separately.
              </p>
              <p>
                Already have a vault? Check your original browser or Home Screen app before creating
                another one.
              </p>
            </>
          )}
          <button className="primary" onClick={onRestore}>
            Restore backup
          </button>
        </article>
      </dialog>
    </main>
  )
}
