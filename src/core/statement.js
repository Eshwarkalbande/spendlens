import { categories, categorize } from './categorize.js'
import { detectAnomalies } from './detect-anomalies.js'
import { parseStatement } from './parse-statement.js'

const grouping = new Intl.NumberFormat('en-IN')

export function formatINR(paise) {
  const value = BigInt(paise)
  return '₹' + grouping.format(value / 100n) + '.' + String(value % 100n).padStart(2, '0')
}

export function analyzeStatement(input) {
  const parsed = parseStatement(input)
  if (!parsed.ok) return parsed

  const byId = new Map(parsed.transactions.map(row => [row.transaction_id, row]))
  const totals = new Map(categories.map(category => [
    category, { category, amount: 0n, guessed: 0n, count: 0 },
  ]))
  let total = 0n
  let insufficient = 0
  // Reverse the detector's chronological ordering, including its ID tie-break.
  const rows = detectAnomalies(parsed.transactions).reverse().map(decision => {
    const row = byId.get(decision.transaction_id)
    const suggestion = categorize(row.description)
    const bucket = totals.get(suggestion.category)
    const amount = BigInt(row.amount_paise)
    total += amount
    bucket.count++
    bucket.amount += amount
    if (suggestion.needsReview) bucket.guessed += amount
    if (decision.status === 'insufficient history') insufficient++
    return { ...row, ...suggestion, ...decision }
  })

  const breakdown = [...totals.values()].sort((a, b) => Number(b.amount - a.amount))
  const flags = rows.filter(row => row.flagged)
  return { ok: true, rows, total, breakdown, flags, insufficient }
}

export function filterRows(rows, { category = '', status = '', search = '' }) {
  const query = search.trim().toLowerCase()
  return rows.filter(row => {
    if (category && row.category !== category) return false
    if (status === 'guesses' ? !row.needsReview : status && row.status !== status) return false
    return !query || [row.description, row.payee, row.transaction_id, row.channel]
      .some(text => text?.toLowerCase().includes(query))
  })
}
