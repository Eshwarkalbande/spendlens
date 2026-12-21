import { normalizePayee } from './payees.js'
import { detectorDefaults } from './settings.js'

export { detectorDefaults }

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

class Heap {
  values = []

  constructor(before) {
    this.before = before
  }

  get size() { return this.values.length }
  get top() { return this.values[0] }

  push(value) {
    const values = this.values
    let i = values.length
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2)
      if (!this.before(value, values[parent])) break
      values[i] = values[parent]
      i = parent
    }
    values[i] = value
  }

  pop() {
    const values = this.values
    const top = values[0]
    const last = values.pop()
    if (!values.length) return top
    let i = 0
    while (2 * i + 1 < values.length) {
      let child = 2 * i + 1
      if (child + 1 < values.length && this.before(values[child + 1], values[child])) child++
      if (!this.before(values[child], last)) break
      values[i] = values[child]
      i = child
    }
    values[i] = last
    return top
  }
}

// The lower half holds the extra value for odd counts. Its maximum and the
// upper half's minimum give the middle pair without sorting history again.
class PayeeHistory {
  lower = new Heap((a, b) => a > b)
  upper = new Heap((a, b) => a < b)

  get length() { return this.lower.size + this.upper.size }

  push(amount) {
    const { lower, upper } = this
    if (!lower.size || amount <= lower.top) lower.push(amount)
    else upper.push(amount)
    if (lower.size > upper.size + 1) upper.push(lower.pop())
    else if (upper.size > lower.size) lower.push(upper.pop())
  }

  medianTenths() {
    const { lower, upper } = this
    const right = lower.size === upper.size ? upper.top : lower.top
    return (BigInt(lower.top) + BigInt(right)) * 5n
  }
}

// Only the current visible amount and this payee's strictly earlier amounts
// enter the comparison. Never round an even median or a fractional cutoff.
function assess(amount, earlier, settings) {
  const historyCount = earlier?.length ?? 0
  const { minHistory, multiplier, factor, places } = settings
  if (historyCount < minHistory) {
    return { historyCount, flagged: false, status: 'insufficient history', explanation: null }
  }

  // Tenths of a paisa represent half-paisa medians exactly. BigInt also
  // avoids overflow when adding two large but valid integer amounts.
  const median = earlier.medianTenths()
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
  const results = new Array(ordered.length)
  for (let start = 0; start < ordered.length;) {
    let end = start + 1
    while (end < ordered.length && compareInstant(ordered[start], ordered[end]) === 0) end++

    // Presentation can reverse the batches while preserving their internal ID order.
    const outputStart = options.newestFirst ? ordered.length - end : start
    for (let i = 0; i < end - start; i++) {
      const { transaction_id, description, amount_paise } = ordered[start + i].transaction
      const payee = normalizePayee(description)
      const decision = assess(amount_paise, history.get(payee), settings)
      results[outputStart + i] = { transaction_id, payee, ...decision }
    }
    for (let i = 0; i < end - start; i++) {
      const { payee } = results[outputStart + i]
      if (payee === null) continue
      if (!history.has(payee)) history.set(payee, new PayeeHistory())
      history.get(payee).push(ordered[start + i].transaction.amount_paise)
    }
    start = end
  }
  return results
}
