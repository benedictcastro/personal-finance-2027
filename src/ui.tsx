import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type HTMLInputTypeAttribute,
} from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ChevronRight,
  Utensils,
  X,
  WalletMinimal,
  Bus,
  Receipt,
  BriefcaseBusiness,
  Eye,
  EyeOff,
} from 'lucide-react'
import { day, delta, inflows, walletName, type Wallet, type Entry, type DB } from './domain'
export type Panel = {
  name: string
  id?: string
  wallet?: string
  source?: string
  bill?: string
  file?: File
  kind?: Entry['kind']
  debt?: string
  amount?: number
}
type UI = {
  d: DB
  demo: boolean
  today: string
  period: string
  setPeriod: (v: string) => void
  hidden: boolean
  privacy: () => void
  fmt: (n: number) => string
  show: (p: Panel) => void
  close: () => void
  tab: (t: string) => void
  change: (event: string, fn: (draft: DB) => void, keep?: boolean) => Promise<boolean>
  warn: (s: string) => void
  saved: (ids: string[]) => void
  busy: boolean
}
export const Context = createContext<UI>(null!)
export const useApp = () => useContext(Context)
export function Sheet({
  title,
  children,
  back,
}: {
  title: string
  children: ReactNode
  back: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const origin = document.activeElement
    el.showModal()
    // Close before React detaches the node so the browser can return keyboard focus.
    return () => {
      el.close()
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        back()
      }}
      onClick={(e) => {
        if (e.target === ref.current) back()
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={back}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  )
}
export function Field({
  name,
  label,
  value = '',
  type = 'text',
  required = false,
  placeholder = '',
  onChange,
}: {
  name: string
  label: string
  value?: string
  type?: HTMLInputTypeAttribute | 'money'
  required?: boolean
  placeholder?: string
  onChange?: (s: string) => void
}) {
  return (
    <label>
      {label}
      <input
        type={type === 'money' ? 'text' : type}
        inputMode={type === 'money' ? 'decimal' : undefined}
        name={name}
        defaultValue={value}
        placeholder={placeholder}
        required={required}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </label>
  )
}
export function Select({
  name,
  label,
  items,
  value,
  onChange,
}: {
  name: string
  label: string
  items: (string | [string, string])[]
  value?: string
  onChange?: (v: string) => void
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value} onChange={(e) => onChange?.(e.target.value)}>
        {items.map((item) => {
          const [id, name] = typeof item === 'string' ? [item, item] : item
          return (
            <option key={id} value={id}>
              {name}
            </option>
          )
        })}
      </select>
    </label>
  )
}
export function Choose({
  name = 'wallet',
  label = 'Wallet',
  value = 'CASH',
  optional = false,
  onChange,
}: {
  name?: string
  label?: string
  value?: string
  optional?: boolean
  onChange?: (v: string) => void
}) {
  const { d } = useApp()
  const items: [string, string][] = d.wallets
    .filter((w) => !w.archived)
    .map((w) => [w.id, walletName(d, w.id)])
  if (optional) items.unshift(['', 'Any wallet'])
  return <Select name={name} label={label} value={value} items={items} onChange={onChange} />
}
export function Menu({
  title,
  sub,
  action,
  icon,
  end,
}: {
  title: string
  sub?: ReactNode
  action?: () => void
  icon?: ReactNode
  end?: ReactNode
}) {
  const content = (
    <>
      {icon}
      <span className="grow">
        {title}
        {sub !== undefined && <small>{sub}</small>}
      </span>
      {end}
      {action && <ChevronRight size={17} />}
    </>
  )
  return action ? (
    <button type="button" className="row" onClick={action}>
      {content}
    </button>
  ) : (
    <div className="row">{content}</div>
  )
}
const logos: Record<string, string> = {
  MARIBANK: 'maribank.png',
  GCASH: 'gcash.png',
  GOTYME: 'gotyme.png',
  METROBANK: 'metrobank.png',
  CASH: 'cash.svg',
}
export function Bank({ w }: { w: Wallet }) {
  const key = w.parent || w.id
  const logo = Object.hasOwn(logos, key) ? logos[key] : w.type === 'Cash' ? logos.CASH : undefined
  return (
    <span aria-hidden="true" className={'bank badge ' + (!w.icon && logo ? 'logo-' + key : '')}>
      {w.icon ? (
        <img src={w.icon} alt="" />
      ) : logo ? (
        <img src={'./logos/' + logo} alt="" />
      ) : (
        <WalletMinimal size={22} />
      )}
    </span>
  )
}
export function Capsule({
  children,
  className = '',
  label,
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <div className={'glass ' + className} role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  )
}
export function Segmented({ children, label }: { children: ReactNode; label: string }) {
  return (
    <Capsule className="switch" label={label}>
      {children}
    </Capsule>
  )
}
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={'card ' + className}>{children}</section>
}
export function StatTile({
  icon,
  label,
  value,
  hint,
  action,
}: {
  icon: ReactNode
  label: string
  value: string
  hint: string
  action: () => void
}) {
  return (
    <button onClick={action}>
      <span>
        {icon}
        {label}
      </span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </button>
  )
}
export function Activity({ t, w, status }: { t: Entry; w?: string; status?: string }) {
  const { d, fmt, show } = useApp()
  const plus = t.kind === 'Opening' ? t.amount >= 0 : w ? delta(t, w) > 0 : inflows.includes(t.kind)
  const transfer = t.kind === 'Transfer'
  const Icon = transfer
    ? ArrowLeftRight
    : t.category === 'Dining'
      ? Utensils
      : t.category === 'Salary'
        ? BriefcaseBusiness
        : t.category === 'Transport'
          ? Bus
          : t.bill
            ? Receipt
            : plus
              ? ArrowDownLeft
              : ArrowUpRight
  const title = (t.merchant || t.category)
    .replaceAll('_', ' ')
    .replace(/\b[A-Z]{3,}\b/g, (w) => w[0] + w.slice(1).toLowerCase())
  return (
    <button className="row" onClick={() => show({ name: 'Transaction', id: t.id })}>
      <span className={'badge ' + (plus ? 'positive' : transfer ? 'neutral' : '')}>
        <Icon size={20} />
      </span>
      <span className="grow">
        {title}
        {status && <small>{status}</small>}
        <small>
          {day(t)} · {t.kind === 'Loan opening' ? 'Noncash' : walletName(d, t.wallet)}
          {transfer ? ' → ' + walletName(d, t.to!) : ''}
        </small>
      </span>
      <b className={plus ? 'gain' : ''}>
        {t.kind === 'Loan opening' || (transfer && !w) ? '' : plus ? '+' : '−'}
        {fmt(Math.abs(t.amount))}
      </b>
    </button>
  )
}
export function See({
  title,
  action,
  label = 'See all',
}: {
  title: string
  action: () => void
  label?: string
}) {
  return (
    <div className="section">
      <h2>{title}</h2>
      <button onClick={action}>
        {label}
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
export function Period() {
  const { period, setPeriod, hidden, privacy } = useApp()
  return (
    <>
      <label className="period">
        {new Date(period + '-01T12:00Z').toLocaleDateString('en', {
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })}
        <ChevronRight size={16} />
        <input
          aria-label="Month"
          type="month"
          value={period}
          onChange={(e) => {
            if (/^\d{4}-\d\d$/.test(e.target.value)) setPeriod(e.target.value)
          }}
        />
      </label>
      <button className="eye" onClick={privacy} aria-label={hidden ? 'Show amounts' : 'Hide amounts'}>
        {hidden ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </>
  )
}
export function form(el: HTMLFormElement) {
  const fd = new FormData(el)
  return (name: string) => String(fd.get(name) ?? '').trim()
}
export function confirmAction(s: string) {
  return window.confirm(s)
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}
