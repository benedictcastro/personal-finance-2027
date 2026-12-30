export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10)
export function addMonths(anchor: string, n: number) {
  const dt = new Date(anchor + 'T00:00:00Z')
  const first = Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + n, 1)
  const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + n + 1, 0)).getUTCDate()
  return new Date(first + (Math.min(dt.getUTCDate(), last) - 1) * 86400000).toISOString().slice(0, 10)
}

export const frequencies = ['daily', 'weekly', 'twice_monthly', 'monthly', 'interval'] as const
export type Frequency = (typeof frequencies)[number]
export type Rhythm = {
  frequency?: Frequency
  daysOfMonth?: [number, number]
  step?: number
  unit?: 'days' | 'months'
}

export function frequencyOf(r: Rhythm): Frequency {
  if (r.frequency) return r.frequency
  if (r.unit === 'days') return r.step === 1 ? 'daily' : r.step === 7 ? 'weekly' : 'interval'
  return (r.step ?? 1) === 1 ? 'monthly' : 'interval'
}

// Keep both payments distinct even when the selected days are 30 and 31 in February.
function pair(month: string, days: [number, number]) {
  const last = Number(addDays(addMonths(month, 1), -1).slice(-2))
  const second = Math.min(days[1], last)
  return [Math.min(days[0], second - 1), second].map(
    (day) => month.slice(0, 8) + String(day).padStart(2, '0')
  )
}

// All dates are indexed from the original boundary, never from a clamped prior date.
export function occurrence(r: Rhythm, anchor: string, index: number): string {
  switch (frequencyOf(r)) {
    case 'daily':
      return addDays(anchor, index)
    case 'weekly':
      return addDays(anchor, 7 * index)
    case 'monthly':
      return addMonths(anchor, index)
    case 'interval':
      return r.unit === 'months' ? addMonths(anchor, index * r.step!) : addDays(anchor, index * r.step!)
    case 'twice_monthly': {
      const days = r.daysOfMonth
      if (!days || !days.every(Number.isInteger) || days[0] < 1 || days[1] > 31 || days[0] >= days[1])
        throw Error('Choose two days from 1 to 31, earlier day first.')
      const month = anchor.slice(0, 7) + '-01'
      const position = index + pair(month, days).filter((date) => date < anchor).length
      return pair(addMonths(month, Math.floor(position / 2)), days)[position % 2]
    }
  }
}
