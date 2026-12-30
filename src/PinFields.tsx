import { LockKeyhole } from 'lucide-react'

export function PinField({ name = 'pin', label = '4-digit PIN' }: { name?: string; label?: string }) {
  return (
    <label className="pinLabel">
      {label}
      <span className="pass pinInput">
        <LockKeyhole size={19} aria-hidden="true" />
        <input
          type="password"
          name={name}
          inputMode="numeric"
          pattern="[0-9]{4}"
          minLength={4}
          maxLength={4}
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="••••"
          title="Enter exactly four digits"
        />
      </span>
    </label>
  )
}
export function NewPin() {
  return (
    <>
      <PinField label="New 4-digit PIN" />
      <PinField name="confirmPin" label="Confirm PIN" />
    </>
  )
}
