import { cents, manila } from './domain'
import { parseDate } from './imports'

const metro = 'ebanking@metrobank.com.ph'
const bills = 'no-reply@gcash.com'
const transfer = 'noreply-banktransfer@gcash.com'

export function receiptSender(sender: string, subject: string) {
  if (sender === metro) return /^Your (Instapay|Send Money) transaction is successful$/i.test(subject)
  if (sender === bills) return /^GCash Bills Pay Receipt$/i.test(subject)
  if (sender === transfer) return /^GCash Bank Transfer$/i.test(subject)
  return undefined
}

function gcashDate(body: string, bill: boolean) {
  const match = body.match(
    bill ? /Date\/Time (\d{1,2}) ([A-Za-z]+) (\d{4}) / : /Transfer Date (\d{1,2}) ([A-Za-z]+) (\d{4}),/
  )
  if (!match) return ''
  const month =
    'January February March April May June July August September October November December'
      .split(' ')
      .indexOf(match[2]) + 1
  return parseDate([match[1], month, match[3]].join('/'), 'DMY')
}

// Use the receipt total, including fees. Never infer ownership from a destination bank.
export function receipt(sender: string, subject: string, text: string) {
  if (!receiptSender(sender, subject)) return
  const body = text.replace(/\s+/g, ' ').trim()
  if (/\b(pending|reversed|reversal|refunded|processing|unsuccessful|failed)\b/i.test(body)) return
  try {
    let date, reference, amount, description
    if (sender === metro) {
      if (!/your (Instapay|Send Money) transaction is successful\./i.test(body)) return
      const refs = [...body.matchAll(/Reference Number: (\d{6,32}) /g)]
      const values = [...body.matchAll(/Amount: PHP ([\d,]+\.\d\d)(?= |$)/g)]
      if (refs.length !== 1 || values.length !== 1) return
      reference = refs[0][1]
      amount = cents(values[0][1])
      date = parseDate(body.match(/Date and Time: (\d{4}-\d\d-\d\d) /)?.[1] || '', 'MDY')
      description = 'Metrobank transfer'
    } else {
      const bill = sender === bills
      if (!bill && !/Successfully Transferred!/i.test(body)) return
      const refs = new Set([...body.matchAll(/\bRef\.? No\. (\d{6,32})\b/g)].map((m) => m[1]))
      if (refs.size !== 1) return
      reference = [...refs][0]
      date = gcashDate(body, bill)
      const totals = [
        ...body.matchAll(
          bill
            ? /Total Amount PHP ([\d,]+\.\d\d) Amount Paid PHP ([\d,]+\.\d\d) Fee PHP ([\d,]+\.\d\d)(?= |$)/g
            : /Transfer Amount ([\d,]+\.\d\d) \+Fee ([\d,]+\.\d\d) Total ([\d,]+\.\d\d)(?= |$)/g
        ),
      ]
      if (totals.length !== 1) return
      const parts = totals[0]
      amount = cents(parts[bill ? 1 : 3])
      if (amount !== cents(parts[bill ? 2 : 1]) + cents(parts[bill ? 3 : 2], true)) return
      description = bill ? 'GCash bill payment' : 'GCash bank transfer'
    }
    if (!date || date > manila()) return
    return { date, amount, reference, description, direction: 'OUT', reason: '' }
  } catch {
    return
  }
}
