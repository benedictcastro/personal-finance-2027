import { cents, check, decimal, type DB, type Kind } from './domain'
export type Draft = {
  kind: Kind
  wallet: string
  amount: string
  category: string
  merchant: string
  to?: string
  fee?: string
  notes?: string
}
const words: Record<string, string> = {
  lunch: 'Dining',
  dinner: 'Dining',
  breakfast: 'Dining',
  pagkain: 'Food',
  food: 'Food',
  pamasahe: 'Transport',
  transport: 'Transport',
  salary: 'Salary',
  sahod: 'Salary',
  groceries: 'Groceries',
  kuryente: 'Electricity',
  tubig: 'Water',
  bonus: 'Bonus',
}
const aliases: Record<string, string> = {
  pera: 'CASH',
  mari: 'MARIBANK',
  metro: 'METROBANK',
  gt: 'GOTYME',
}
export function parseDraft(input: string, d: DB): Draft {
  const [word, value, from, prep, destination, feeWord, fee, ...rest] = input
    .toLowerCase()
    .trim()
    .split(/\s+/)
  const error = 'Check the type, amount and wallet. Enter unfamiliar details by hand.'
  const account = (s: string) => {
    const wallets = d.wallets.filter(
      (w) =>
        !w.archived &&
        [
          w.label?.toLowerCase(),
          w.name.toLowerCase(),
          w.id.toLowerCase(),
          aliases[s]?.toLowerCase() === w.id.toLowerCase() ? s : '',
        ].includes(s)
    )
    check(s && wallets.length === 1, error)
    return wallets[0].id
  }
  const amount = (s: string) => {
    check(/^\d+(\.\d{1,2})?k?$/.test(s), error)
    const n = cents(s.replace(/k$/, '')) * (s.endsWith('k') ? 1000 : 1)
    check(Number.isSafeInteger(n), error)
    return decimal(n)
  }
  check(value && from && !rest.length, error)
  const base = { amount: amount(value), wallet: account(from) }
  if (['transfer', 'lipat'].includes(word)) {
    check(['to', 'sa'].includes(prep) && destination && (!feeWord || (feeWord === 'fee' && fee)), error)
    const to = account(destination)
    check(to !== base.wallet, error)
    return {
      ...base,
      kind: 'Transfer',
      merchant: '',
      category: 'Transfer',
      to,
      fee: fee ? amount(fee) : undefined,
    }
  }
  check(!prep && Object.hasOwn(words, word), error)
  const category = words[word]
  return {
    ...base,
    kind: ['Salary', 'Bonus'].includes(category) ? 'Income' : 'Expense',
    category,
    merchant: word[0].toUpperCase() + word.slice(1),
  }
}
