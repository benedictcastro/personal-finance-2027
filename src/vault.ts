import { generate } from './planning'
import { openDB } from 'idb'
import { z } from 'zod'
import { manila, blank, check, migrate, type DB } from './domain'
const encoder = new TextEncoder()
const envelope = z.object({
  v: z.literal(1),
  salt: z.string().length(24),
  iterations: z.number().int().min(600000).max(3000000),
  iv: z.string().length(16),
  cipher: z.string(),
})
export type Envelope = z.infer<typeof envelope>
type Params = Pick<Envelope, 'v' | 'salt' | 'iterations'>
export type Session = Params & { key: CryptoKey }
export const base64 = (bytes: Uint8Array) => {
  let str = ''
  for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(str)
}
export const bytes = (s: string) => {
  const raw = atob(s)
  const result = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) result[i] = raw.charCodeAt(i)
  return result
}
export const digest = async (s: string) =>
  base64(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s))))
const random = (n: number) => base64(crypto.getRandomValues(new Uint8Array(n)))
async function derive(p: string, { v, salt, iterations }: Params): Promise<Session> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(p), 'PBKDF2', false, [
    'deriveKey',
  ])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: bytes(salt), hash: 'SHA-256', iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
  return { key, v, salt, iterations }
}
export async function create(p: string) {
  check(p.trim().length >= 12, 'Use at least 12 characters.')
  const salt = random(16),
    start = performance.now()
  const session = await derive(p, { v: 1, salt, iterations: 600000 })
  const iterations = Math.min(3000000, Math.round((600000 * 400) / (performance.now() - start)))
  return {
    session: iterations > 600000 ? await derive(p, { ...session, iterations }) : session,
    data: blank(),
  }
}
export async function seal({ key, ...params }: Session, data: DB): Promise<Envelope> {
  const iv = random(12)
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: bytes(iv) },
    key,
    encoder.encode(JSON.stringify(data))
  )
  return { ...params, iv, cipher: base64(new Uint8Array(cipher)) }
}
export async function unlock(p: string, raw: unknown) {
  try {
    const file = envelope.parse(raw),
      session = await derive(p, file)
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(file.iv) },
      session.key,
      bytes(file.cipher)
    )
    const original = JSON.parse(new TextDecoder().decode(plain))
    const data = migrate(original)
    const initial = data.bills.length + data.pay.length
    let changed = false
    const today = manila()
    for (const s of data.series) {
      const conflict = s.conflict
      generate(data, s, today, true)
      if (conflict !== s.conflict) changed = true
    }
    const migrated =
      changed || original.version !== data.version || initial !== data.bills.length + data.pay.length
    return { session, data: migrated ? migrate(data) : data, migrated }
  } catch {
    throw Error('Incorrect recovery code, passphrase or invalid backup. Nothing changed.')
  }
}
export const db = () =>
  openDB('personal-finance-2027', 1, {
    upgrade(store) {
      store.createObjectStore('sealed')
    },
  })
export type StoredVault = Envelope & { pinId?: string }
export async function read(): Promise<StoredVault | undefined> {
  return (await db()).get('sealed', 'owner')
}
export async function save(
  previous: string | undefined,
  next?: StoredVault,
  lock?: import('./pin').PinLock
) {
  const t = (await db()).transaction('sealed', 'readwrite')
  const done = t.done
  void done.catch(() => {})
  try {
    const current = await t.store.get('owner')
    check(current?.iv === previous, 'Vault changed in another window. Reload before editing.')
    if (next) {
      if (lock) {
        check(next.pinId === lock.iv, 'Incorrect PIN binding.')
        await t.store.put(lock, 'pin')
        const stored = await t.store.get('pin')
        check(
          stored?.device?.extractable === false &&
            stored.device.type === 'secret' &&
            stored.iv === lock.iv &&
            stored.salt === lock.salt &&
            stored.cipher === lock.cipher,
          'Device key storage failed. Nothing changed.'
        )
        await t.store.delete('attempts')
      } else check(next.pinId === current?.pinId, 'PIN changed. Reopen the app.')
      await t.store.put(next, 'owner')
    } else {
      await t.store.delete('owner')
      await t.store.delete('pin')
      await t.store.delete('attempts')
    }
    const copy = await t.store.get('owner')
    check(
      next
        ? copy && Object.keys(next).every((key) => copy[key] === next[key as keyof StoredVault])
        : copy === undefined,
      'Vault verification failed. Nothing changed.'
    )
    await done
  } catch (error) {
    try {
      t.abort()
    } catch {
      /* The browser already aborted the transaction. */
    }
    await done.catch(() => {})
    if (error instanceof DOMException)
      throw Error('Save failed. Free device storage and retry. Keep your existing vault and backup.', {
        cause: error,
      })
    throw error
  }
}
export function download(name: string, content: string, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
