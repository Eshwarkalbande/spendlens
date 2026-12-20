import { normalizePayee } from './payees.js'

// Placeholders only. Choose both on validation data in the test stage.
export const detectorDefaults = Object.freeze({ minHistory: 3, multiplier: 3 })

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

function orderKey(transaction) {
  // Compare instants, including fractional seconds beyond Date's millisecond
  // precision. Removing trailing zeroes makes .1 and .100 the same instant.
  const { timestamp } = transaction
  const fraction = (timestamp.match(/\.(\d+)/)?.[1] ?? '').replace(/0+$/, '')
  const whole = timestamp.replace(/\.\d+/, '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2')
  return { transaction, time: Date.parse(whole), fraction }
}

function compareInstant(a, b) {
  return a.time - b.time || compareText(a.fraction, b.fraction)
}

function rupees(paise, extraDigits = 0) {
  const places = 2 + extraDigits
  const digits = String(paise).padStart(places + 1, '0')
  const fraction = digits.slice(-places)
  return '₹' + digits.slice(0, -places) + '.' + fraction.slice(0, 2) + fraction.slice(2).replace(/0+$/, '')
}

function settingsFor({ minHistory = detectorDefaults.minHistory, multiplier = detectorDefaults.multiplier }) {
  if (!Number.isSafeInteger(minHistory) || minHistory < 1) {
    throw new RangeError('minHistory must be a positive integer.')
  }
  if (!Number.isFinite(multiplier) || multiplier < 1 || multiplier > Number.MAX_SAFE_INTEGER) {
    throw new RangeError('multiplier must be a finite number between 1 and the safe integer limit.')
  }
  const [whole, fraction = ''] = String(multiplier).split('.')
  return { minHistory, multiplier, factor: BigInt(whole + fraction), places: fraction.length }
}

// Only the current visible amount and this payee's strictly earlier amounts
// enter the comparison. Never round an even median or a fractional cutoff.
function assess(amount, earlier, settings) {
  const historyCount = earlier.length
  const { minHistory, multiplier, factor, places } = settings
  if (historyCount < minHistory) {
    return { historyCount, flagged: false, status: 'insufficient history', explanation: null }
  }

  const sorted = earlier.toSorted((a, b) => a - b)
  const lower = sorted[Math.floor((historyCount - 1) / 2)]
  const upper = sorted[Math.floor(historyCount / 2)]
  // Tenths of a paisa represent half-paisa medians exactly. BigInt also
  // avoids overflow when adding two large but valid integer amounts.
  const median = (BigInt(lower) + BigInt(upper)) * 5n
  const cutoff = median * factor
  const flagged = BigInt(amount) * 10n ** BigInt(places + 1) > cutoff
  const explanation = flagged
    ? rupees(amount) + ' exceeds ' + rupees(cutoff, places + 1) + ' (' + multiplier +
      ' × the median of ' + rupees(median, 1) + ' across ' + historyCount +
      (historyCount === 1 ? ' earlier payment).' : ' earlier payments).')
    : null
  return { historyCount, flagged, status: flagged ? 'flagged' : 'not flagged', explanation }
}

// One call per parsed statement. Order ties by opaque ID for display only.
// Score the entire group before adding any tied amounts to history.
export function detectAnomalies(transactions, options = {}) {
  const settings = settingsFor(options)
  const ordered = transactions.map(orderKey).sort((a, b) =>
    compareInstant(a, b) || compareText(a.transaction.transaction_id, b.transaction.transaction_id))
  const history = new Map()
  const results = []
  for (let start = 0; start < ordered.length;) {
    let end = start + 1
    while (end < ordered.length && compareInstant(ordered[start], ordered[end]) === 0) end++

    for (let i = start; i < end; i++) {
      const { transaction_id, description, amount_paise } = ordered[i].transaction
      const payee = normalizePayee(description)
      const decision = assess(amount_paise, history.get(payee) ?? [], settings)
      results.push({ transaction_id, payee, ...decision })
    }
    for (let i = start; i < end; i++) {
      const { payee } = results[i]
      if (payee === null) continue
      if (!history.has(payee)) history.set(payee, [])
      history.get(payee).push(ordered[i].transaction.amount_paise)
    }
    start = end
  }
  return results
}
