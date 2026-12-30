import { useState } from 'react'
import { addDays, addMonths, frequencyOf, occurrence, type Rhythm } from './dates'
import { check, cents, uid, type DB, type Series } from './domain'
import { generate } from './planning'
import { Field, Select } from './ui'

const labels = {
  daily: 'Daily',
  weekly: 'Weekly',
  twice_monthly: 'Bi-monthly (twice a month)',
  monthly: 'Monthly',
}
export function rhythmLabel(r: Rhythm) {
  const frequency = frequencyOf(r)
  if (frequency === 'interval') return 'Every ' + r.step + ' ' + r.unit
  if (frequency === 'twice_monthly') return 'Twice monthly · ' + r.daysOfMonth!.join(' & ')
  return labels[frequency]
}

type Values = (name: string) => string
export function rule(f: Values) {
  const choice = f('frequency')
  const frequency: keyof typeof labels | 'interval' = Object.hasOwn(labels, choice)
    ? (choice as keyof typeof labels)
    : 'interval'
  const daysOfMonth: [number, number] | undefined =
    frequency === 'twice_monthly' ? [+f('day1'), +f('day2')] : undefined
  return { frequency, daysOfMonth, notes: f('notes'), reminders: !!f('reminders') }
}
export function saveSeries(x: DB, f: Values, today: string, pay = false) {
  const choice = f('frequency')
  const timing = rule(f)
  const firstDue = f('due') || f('start')
  const rolling = !f('until')
  const s: Series = {
    ...timing,
    id: uid(),
    kind: pay ? 'pay' : 'bills',
    name: f('name'),
    category: f('category') || f('name'),
    wallet: f('wallet'),
    amount: cents(f('amount')),
    start: f('start'),
    firstDue,
    rolling,
    until: f('until') || addMonths(firstDue > today ? firstDue : today, 12),
    paused: f('status') === 'paused' ? (f('start') < today ? f('start') : today) : undefined,
    unit: ['daily', 'weekly', 'custom_days'].includes(choice) ? 'days' : 'months',
    step:
      choice === 'weekly'
        ? 7
        : choice === 'yearly'
          ? 12
          : choice === 'quarterly'
            ? 3
            : choice.startsWith('custom')
              ? Number(f('step'))
              : 1,
  }
  check(s.name && s.category, 'Enter a name and category.')
  check(
    !rolling || firstDue >= addMonths(today, -6),
    'Choose a fixed end for a schedule starting over six months ago.'
  )
  generate(x, s, today)
  x.series.push(s)
}

export function Frequency({
  value,
  onChange,
  once = false,
  advanced = false,
}: {
  value: string
  onChange: (v: string) => void
  once?: boolean
  advanced?: boolean
}) {
  const items = Object.entries(labels) as [string, string][]
  if (once) items.unshift(['once', 'One time'])
  if (advanced)
    items.push(
      ['quarterly', 'Quarterly'],
      ['yearly', 'Yearly'],
      ['custom_days', 'Custom days'],
      ['custom_months', 'Custom months']
    )
  return (
    <Select name="frequency" label="Payment frequency" items={items} value={value} onChange={onChange} />
  )
}

export function Timing({
  frequency,
  today,
  debt = false,
  firstLabel = 'Start date',
}: {
  frequency: string
  today: string
  debt?: boolean
  firstLabel?: string
}) {
  const [start, begin] = useState(today)
  const [due, setDue] = useState(debt ? addDays(today, 30) : '')
  const [day1, setDay1] = useState('15'),
    [day2, setDay2] = useState('30')
  const twice = frequency === 'twice_monthly'
  let next = ''
  if (twice && (due || start)) {
    try {
      next = occurrence({ frequency: 'twice_monthly', daysOfMonth: [+day1, +day2] }, due || start, 0)
    } catch {
      next = ''
    }
  }
  return (
    <>
      {frequency.startsWith('custom') && <Field name="step" type="number" label="Interval" required />}
      <div className="pair">
        <Field name="start" label={firstLabel} type="date" value={today} onChange={begin} required />
        <Field
          name="due"
          label={twice ? 'Due on or after' : debt ? 'First due date' : 'Next due date'}
          type="date"
          value={debt ? addDays(today, 30) : ''}
          onChange={setDue}
          required={debt}
        />
      </div>
      {!debt && <small>Leave the due date blank to start on the first date.</small>}
      {twice && (
        <fieldset className="monthlyDays">
          <legend>Days of the month</legend>
          <div className="pair">
            <Field type="number" name="day1" label="First day" value="15" onChange={setDay1} required />
            <Field type="number" name="day2" label="Second day" value="30" onChange={setDay2} required />
          </div>
          <small aria-live="polite">
            {next
              ? 'Next due ' + next + '. Short months use the last available days.'
              : 'Enter two days in ascending order from 1 to 31.'}
          </small>
        </fieldset>
      )}
      {!debt && (
        <>
          <Field name="until" label="Repeat through (optional)" type="date" />
          <small>
            Leave blank to keep a year of dates ahead. Fixed schedules allow up to 600 dates.
          </small>
        </>
      )}
      <Select
        name="status"
        label="Schedule status"
        items={[
          ['active', 'Active'],
          ['paused', 'Paused'],
        ]}
      />
      <label className="check">
        <input type="checkbox" name="reminders" defaultChecked />
        Show upcoming reminders
      </label>
      <Field name="notes" label="Notes (optional)" />
    </>
  )
}
