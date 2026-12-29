import { cents, check, manila, stamp, uid, walletName, type DB, type Source } from './domain'
import { bytes, digest } from './vault'
import { failed, sensitive, parseDate } from './imports'
import { receipt, receiptSender } from './receipts'
export const scope = 'https://www.googleapis.com/auth/gmail.readonly'
type Token = { access_token: string; expires_in: number; scope: string }
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (o: {
            client_id: string
            include_granted_scopes: boolean
            scope: string
            callback: (t: Token) => void
            error_callback: () => void
          }) => { requestAccessToken: () => void }
          revoke: (token: string, fn: () => void) => void
        }
      }
    }
  }
}
export function loadGIS() {
  if (window.google?.accounts.oauth2) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => resolve()
    script.onerror = () => reject(Error('Google sign-in unavailable. Check connectivity.'))
    document.head.append(script)
  })
}
export function connect(client_id: string) {
  return new Promise<{ token: string; expiry: number }>((resolve, reject) => {
    const fail = () =>
      reject(Error('Consent unavailable. Check origin, test user and popup permissions.'))
    if (!window.google) return fail()
    window.google.accounts.oauth2
      .initTokenClient({
        client_id,
        include_granted_scopes: false,
        scope,
        error_callback: fail,
        callback: (t) => {
          if (!t.access_token || !t.scope?.split(' ').includes(scope)) return fail()
          resolve({ token: t.access_token, expiry: Date.now() + t.expires_in * 1000 - 60000 })
        },
      })
      .requestAccessToken()
  })
}
export function validateSettings(s: DB['settings']) {
  check(
    /^[\w.-]+\.apps\.googleusercontent\.com$/.test(s.client) &&
      /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(s.sender) &&
      /^[\w/-]*$/.test(s.label),
    'Check the client ID, exact sender and optional label (no spaces).'
  )
}
type Part = {
  mimeType: string
  filename?: string
  headers?: { name: string; value: string }[]
  parts?: Part[]
  body?: { attachmentId?: string; data?: string; size?: number }
}
type Message = { id: string; internalDate: string; payload: Part }
type Page = { messages?: { id: string }[]; nextPageToken?: string }
export function decode(encoded: string) {
  return bytes(encoded.replaceAll('-', '+').replaceAll('_', '/'))
}
export function cleanHTML(html: string) {
  // Text only. No DOM parser, network requests, markup or entity execution.
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
export function eligible(p: Part, sender: string) {
  const header = (key: string) =>
    p.headers?.filter((h) => h.name.toLowerCase() === key).map((h) => h.value) || []
  const from = header('from')
  const address = (from[0]?.match(/<([^<>]+)>\s*$/)?.[1] || from[0] || '').trim().toLowerCase()
  const auth = header('authentication-results').find((h) => /^mx\.google\.com;/i.test(h))
  return (
    from.length === 1 &&
    address === sender.toLowerCase() &&
    !!auth &&
    /\bdmarc=pass\b/i.test(auth) &&
    !sensitive.test(header('subject').join(' ')) &&
    !failed.test(header('subject').join(' '))
  )
}
export async function request<T>(path: string, token: string, signal: AbortSignal): Promise<T> {
  for (let i = 0; i < 3; i++) {
    signal.throwIfAborted()
    let response: Response | undefined
    try {
      response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + path, {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
        redirect: 'error',
        signal,
      })
    } catch {
      signal.throwIfAborted()
    }
    if (response?.ok) return response.json()
    if (response?.status === 401) throw Error('Reconnect Gmail.')
    if (response?.status === 403 || response?.status === 429)
      throw Error('Permission or quota limit. Check settings and retry later.')
    if (response && response.status < 500) throw Error('Message unavailable. Retry later or use Files.')
    if (i < 2) await new Promise((r) => setTimeout(r, 500 * 2 ** i))
  }
  throw Error('Connection interrupted. Sync again to retry.')
}
// Explicit self-mail template. Free-form bank alerts never enter this path.
export function shortcut(body: string) {
  const match = body
    .trim()
    .match(/^PF2027\|(\d{4}-\d\d-\d\d)\|(IN|OUT)\|(\d+\.\d\d)\|([A-Za-z _-]{3,48})\|([\w-]{6,64})$/)
  if (!match || sensitive.test(body) || failed.test(body)) return
  const [, raw, direction, amount, description, reference] = match
  const date = parseDate(raw, 'MDY')
  if (!date || date > manila()) return
  try {
    return {
      date,
      direction,
      amount: cents(amount),
      description,
      reference,
      reason: '',
      type: 'SHORTCUT',
    }
  } catch {
    return
  }
}
export async function collect(d: DB, token: string, signal: AbortSignal, notify: (n: number) => void) {
  const { sender, label, wallet, synced } = d.settings
  validateSettings(d.settings)
  const start = stamp(),
    batch = uid(),
    rows: Source[] = [],
    files: File[] = [],
    fileIds: string[] = []
  let page = '',
    skipped = 0,
    count = 0,
    size = 0
  const after = synced ? Date.parse(synced) - 3 * 86400000 : Date.now() - 30 * 86400000
  const query =
    'from:' +
    sender +
    (label ? ' label:' + label : '') +
    ' after:' +
    Math.floor(after / 1000) +
    ' -category:promotions -subject:(OTP OR password OR verification OR failed)'
  const get = <T>(path: string) => request<T>(path, token, signal)
  do {
    const list = await get<Page>(
      'messages?' + new URLSearchParams({ q: query, maxResults: '50', pageToken: page })
    )
    for (const { id } of list.messages || []) {
      check(++count <= 500, 'Too many messages. Narrow the label or import from Files.')
      notify(count)
      const path = 'messages/' + encodeURIComponent(id)
      const meta = await get<Message>(
        path +
          '?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Authentication-Results'
      )
      if (!eligible(meta.payload, sender)) {
        skipped++
        continue
      }
      const subject =
        meta.payload.headers?.find((h) => h.name.toLowerCase() === 'subject')?.value.trim() || ''
      const expected = receiptSender(sender, subject)
      if (expected === false && /being processed|enrollment|appkey|device linking/i.test(subject)) {
        skipped++
        continue
      }
      const msg = await get<Message>(path + '?format=full')
      const text: string[] = [],
        html: string[] = [],
        attachments: Part[] = []
      async function content(p: Part) {
        size += p.body?.size || 0
        check(size <= 25000000, 'Sync too large. Narrow the label.')
        const data =
          p.body?.data ||
          (p.body?.attachmentId
            ? (
                await get<{ data: string }>(
                  path + '/attachments/' + encodeURIComponent(p.body.attachmentId)
                )
              ).data
            : '')
        return decode(data)
      }
      async function walk(p: Part) {
        if (p.filename && /\.(csv|xlsx|pdf)$/i.test(p.filename)) attachments.push(p)
        else if (!p.filename && ['text/plain', 'text/html'].includes(p.mimeType)) {
          const value = new TextDecoder().decode(await content(p))
          if (p.mimeType === 'text/plain') text.push(value)
          else html.push(cleanHTML(value))
        }
        for (const part of p.parts || []) await walk(part)
      }
      await walk(msg.payload)
      const body = (text.length ? text : html).join(' ')
      if (sensitive.test(body) || failed.test(body)) {
        skipped++
        continue
      }
      for (const [i, p] of attachments.entries()) {
        files.push(new File([await content(p)], p.filename!))
        fileIds.push(id + ':' + i)
      }
      const values = [...body.matchAll(/(?:PHP|₱)\s*([\d,]+(?:\.\d+)?)\b/gi)]
      let amount
      if (values.length === 1)
        try {
          amount = cents(values[0][1])
        } catch {
          /* review */
        }
      const credit = /credited|received|deposited/i.test(body),
        debit = /debited|spent|paid|withdrawn/i.test(body)
      const direction = credit !== debit ? (credit ? 'IN' : 'OUT') : ''
      const description = /bill due|amount due|due date/i.test(body)
        ? 'Bill notice'
        : attachments.length
          ? 'Statement attachment'
          : /payroll|salary/i.test(body)
            ? 'Payroll alert'
            : 'Email alert'
      const reference =
        body.match(/\bref(?:erence)?\.?(?: (?:no\.?|number))?[\s:#-]+([\w-]{4,48})/i)?.[1] || ''
      const date = manila(Number(msg.internalDate))
      const capture = expected
        ? receipt(sender, subject, body) || {
            description: 'Unrecognized receipt',
            amount: undefined,
            direction: '',
            reference: '',
            reason: 'Check receipt format and status',
          }
        : shortcut(body)
      rows.push({
        id: 'gmail:' + id,
        wallet,
        type: 'EMAIL',
        institution: walletName(d, wallet),
        date,
        amount,
        direction,
        description,
        reference,
        currency: 'PHP',
        reason:
          description === 'Email alert' && direction && amount && reference
            ? ''
            : description + ' · verify receipt date and fields',
        observedAt: start,
        hash: await digest(id + body),
        version: 1,
        batch,
        status: 'review',
        ...capture,
      })
    }
    page = list.nextPageToken || ''
  } while (page)
  return { rows, files, fileIds, skipped, start }
}
