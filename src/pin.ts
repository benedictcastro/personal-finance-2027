import { check } from './domain'
import { base64, bytes, db } from './vault'

const text = new TextEncoder()
export type PinLock = {
  device: CryptoKey
  salt: string
  iv: string
  cipher: string
}
export function validatePin(pin: string, confirmation?: string) {
  check(/^[0-9]{4}$/.test(pin), 'Enter exactly four digits.')
  check(confirmation === undefined || confirmation === pin, 'The PINs do not match.')
}

// The portable vault uses this independent 160-bit secret, never the short PIN.
export function recoveryCode() {
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => alphabet[n & 31])
    .join('')
    .match(/.{4}/g)!
    .join('-')
}

async function wrappingKey(pin: string, device: CryptoKey, salt: string) {
  validatePin(pin)
  const material = await crypto.subtle.sign('HMAC', device, text.encode('PF2027:pin:v1:' + pin))
  const input = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: bytes(salt), iterations: 600000, hash: 'SHA-256' },
    input,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function makePinLock(pin: string, code: string): Promise<PinLock> {
  const device = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256', length: 256 }, false, [
    'sign',
  ])
  const salt = base64(crypto.getRandomValues(new Uint8Array(16)))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await wrappingKey(pin, device, salt)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, text.encode(code))
  return { device, salt, iv: base64(iv), cipher: base64(new Uint8Array(cipher)) }
}

export async function unwrapCode(pin: string, lock: PinLock) {
  const key = await wrappingKey(pin, lock.device, lock.salt)
  try {
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(lock.iv) },
      key,
      bytes(lock.cipher)
    )
    return new TextDecoder().decode(raw)
  } catch {
    throw Error('Incorrect PIN. Try again.')
  }
}

export function delayAfter(attempts: number) {
  return attempts < 5 ? 0 : Math.min(900, 30 * 2 ** (attempts - 5))
}

// Count attempts before asynchronous verification, including concurrent tabs and reloads.
export async function verifyPin(pin: string, pinId: string) {
  validatePin(pin)
  const storage = await db()
  const tx = storage.transaction('sealed', 'readwrite')
  const done = tx.done
  void done.catch(() => {})
  const lock: PinLock | undefined = await tx.store.get('pin')
  check(
    lock && lock.iv === pinId,
    'Device key unavailable. Reopen the original installation or restore a backup.'
  )
  const last = await tx.store.get('attempts')
  const now = Date.now()
  const wait = Math.ceil(((last?.until || 0) - now) / 1000)
  check(wait <= 0, 'Too many attempts. Try again in ' + wait + ' seconds.')
  const count = (last?.count || 0) + 1
  const seconds = delayAfter(count)
  await tx.store.put({ count, until: now + seconds * 1000 }, 'attempts')
  await done
  let code: string
  try {
    code = await unwrapCode(pin, lock)
  } catch (error) {
    if (seconds) throw Error('Incorrect PIN. Try again in ' + seconds + ' seconds.', { cause: error })
    throw error
  }
  const reset = storage.transaction('sealed', 'readwrite')
  const resetDone = reset.done
  void resetDone.catch(() => {})
  const current = await reset.store.get('pin')
  check(current?.iv === pinId, 'PIN changed. Reopen the app.')
  await reset.store.delete('attempts')
  await resetDone
  return code
}
