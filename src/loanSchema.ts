import { z } from 'zod'
const id = z.string().min(1),
  date = z.iso.date(),
  n = z.number().int().nonnegative()
const parts = { principal: n, interest: n, fees: n }
const row = z.strictObject({ id, date, ...parts })
const payment = z.strictObject({
  id,
  ...parts,
  total: n.positive(),
  date: date.optional(),
  reference: z.string(),
  notes: z.string(),
  mode: z.enum(['summary', 'history', 'matched', 'posted']),
  allocations: z.array(z.strictObject({ row: id, ...parts })).min(1),
  links: id.array(),
  reversed: id.optional(),
})
export const contractSchema = z.strictObject({
  mode: z.enum(['Existing', 'New']),
  original: n.positive(),
  method: z.enum(['Free', 'Fixed', 'Flat', 'Manual']),
  rate: n.optional(),
  receiving: id,
  upfront: n,
  feeMode: z.enum(['Withheld', 'Separate']),
  feeWallet: id,
  effective: date.optional(),
  receipt: id.optional(),
  feeEntry: id.optional(),
  matched: z.boolean(),
  rows: row.array().min(1).max(600),
  payments: payment.array(),
  revisions: z.array(z.strictObject({ at: id, reason: id, rows: row.array(), from: n })),
  cancelled: id.optional(),
})
export type Contract = z.infer<typeof contractSchema>
export type LoanRow = Contract['rows'][number]
export type Payment = Contract['payments'][number]
export type Parts = Pick<LoanRow, 'principal' | 'interest' | 'fees'>
