import csv from '../fixtures/source_records.csv?raw'
import Papa from 'papaparse'
import opening from '../fixtures/opening_balances.json'
import bills from '../fixtures/bills.json'
import { blank, validate } from './domain'
import { example, ingest } from './imports'
export async function demo() {
  const d = blank()
  d.bills = bills.bills.map((x) => ({
    name: x.name,
    id: x.id,
    amount: x.amountMinor,
    date: x.period + '-01',
    end: x.due,
    category: x.name,
    period: x.period,
    wallet: '',
  }))
  const rows = await example(
    d,
    Papa.parse<string[]>(csv, { header: false, skipEmptyLines: true }).data.slice(1),
    opening.accounts
  )
  ingest(d, rows, 'Fictional demo')
  validate(d)
  return d
}
