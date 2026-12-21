import assert from 'node:assert/strict'
import test from 'node:test'
import { detectAnomalies } from '../src/core/detect-anomalies.js'

function payment(id, amount, description = 'Glowgrid Power', timestamp = `2026-01-0${id}T10:00:00Z`) {
  return { transaction_id: String(id), amount_paise: amount, description, timestamp, channel: 'UPI' }
}

const example = { minHistory: 3, multiplier: 3 }
const bills = [
  payment(1, 80000, 'UPI/Glowgrid Power'),
  payment(2, 90000, 'GLOWGRID PWR'),
  payment(3, 82000, 'CARD - Glowgrd Electricity #XYZ'),
]

test('recognized aliases share prior payments and a flag explains the amount, median, count and cutoff', () => {
  const rows = [...bills, payment(4, 345000)]
  const result = detectAnomalies(rows, example).at(-1)
  assert.equal(result.flagged, true)
  assert.equal(result.historyCount, 3)
  assert.equal(result.payee, 'glowgrid power')
  assert.equal(result.explanation, '₹3,450.00 exceeds ₹2,460.00 (3 × the median of ₹820.00 across 3 earlier payments).')
})

test('flag explanations group Indian rupees and keep exact fractional paise', () => {
  const rows = [payment(1, 12345678), payment(2, 12345679), payment(3, 40000000)]
  const flag = detectAnomalies(rows, { minHistory: 2, multiplier: 3 }).at(-1)
  assert.equal(flag.explanation,
    '₹4,00,000.00 exceeds ₹3,70,370.355 (3 × the median of ₹1,23,456.785 across 2 earlier payments).')
})

test('strictly above the cutoff flags, equality and one paisa below do not', () => {
  for (const amount of [245999, 246000, 246001]) {
    const result = detectAnomalies([...bills, payment(4, amount)], example).at(-1)
    assert.equal(result.flagged, amount === 246001)
  }
})

test('a 10,000-payment history stays fast and flags only the hundredfold spikes', () => {
  const rows = Array.from({ length: 10000 }, (_, i) => {
    const amount = 10000 + (i * 1709) % 9000
    const time = new Date(Date.UTC(2026, 0, 1, 0, i * 20)).toISOString()
    return payment(i + 1, (i + 1) % 100 === 0 ? amount * 100 : amount, 'Cafe', time)
  })
  const start = performance.now()
  const decisions = detectAnomalies(rows)
  const elapsed = performance.now() - start
  assert.deepEqual(decisions.filter(row => row.flagged).map(row => row.transaction_id),
    Array.from({ length: 100 }, (_, i) => String((i + 1) * 100)))
  assert.equal(decisions.at(-1).historyCount, rows.length - 1)
  // A generous regression limit for repeated full-history sorts, not a UI latency target.
  assert.ok(elapsed < 2000, `Detection took ${Math.round(elapsed)} ms`)
})

test('even medians, decimal multipliers and large amounts preserve exact boundaries', () => {
  const options = { minHistory: 2, multiplier: 2.5 }
  // 100.5 paise × 2.5 = 251.25 paise.
  const prior = [payment(1, 100), payment(2, 101)]
  assert.equal(detectAnomalies([...prior, payment(3, 251)], options).at(-1).flagged, false)
  const flag = detectAnomalies([...prior, payment(3, 252)], options).at(-1)
  assert.equal(flag.flagged, true)
  assert.match(flag.explanation, /₹2\.5125 .*₹1\.005/)
  const high = Number.MAX_SAFE_INTEGER
  const rows = [payment(1, high - 1), payment(2, high), payment(3, high)]
  assert.equal(detectAnomalies(rows, { minHistory: 2, multiplier: 1 }).at(-1).flagged, true)
})

test('changing, adding or removing later payments cannot affect earlier decisions', () => {
  const prefix = [...bills, payment(4, 345000)]
  const expected = detectAnomalies(prefix, example)
  for (const later of [payment(5, 1), payment(5, 99999999), payment(5, 300, 'Other shop')]) {
    const shuffled = [later, prefix[3], prefix[1], prefix[0], prefix[2]]
    assert.deepEqual(detectAnomalies(shuffled, example).slice(0, 4), expected)
    assert.equal(shuffled[0], later)
  }
})

test('equivalent offsets tie, IDs order output only, and later rows see the entire batch', () => {
  const rows = [
    payment('z', 10000, 'Glowgrid Power', '2026-01-01T10:00:00.1Z'),
    payment('a', 100, 'GLOWGRID PWR', '2026-01-01T15:30:00.100+0530'),
    payment('b', 500, 'Glowgrid Power', '2026-01-01T10:00:00.1001Z'),
    payment('c', 20000, 'Glowgrid Power', '2026-01-01T10:00:00.10010Z'),
  ]
  const options = { minHistory: 1, multiplier: 2 }
  const decisions = detectAnomalies(rows, options)
  assert.deepEqual(decisions, detectAnomalies(rows.toReversed(), options))
  assert.deepEqual(decisions.map(row => [row.transaction_id, row.historyCount, row.flagged]), [
    ['a', 0, false], ['z', 0, false], ['b', 2, false], ['c', 2, true],
  ])
  assert.match(decisions[3].explanation, /₹50\.50/)
})

test('Card Palace cannot borrow the history of Palace', () => {
  const rows = [
    payment(1, 1000, 'Palace'), payment(2, 1000, 'UPI/Palace'),
    payment(3, 1000, 'Palace'), payment(4, 5000, 'Card Palace'),
    payment(5, 5000, 'UPI/Card Palace'), payment(6, 5000, 'Palace'),
  ]
  const decisions = detectAnomalies(rows)
  assert.deepEqual(decisions.map(row => row.historyCount), [0, 1, 2, 0, 1, 3])
  assert.equal(decisions[3].status, 'insufficient history')
  assert.deepEqual(decisions.filter(row => row.flagged).map(row => row.transaction_id), ['6'])
})

test('short histories, one-off payees and missing names cannot flag or borrow other histories', () => {
  const rows = [
    ...bills, payment(4, 9000000, 'Sparkfern Energy'), payment(5, 10, 'CARD/#123'),
    payment(6, 5000000, 'UPI/#456'), payment(7, 8000000, 'Glowgrid'),
  ]
  const results = detectAnomalies(rows, example)
  assert.deepEqual(results.map(row => row.historyCount), [0, 1, 2, 0, 0, 0, 0])
  assert.ok(results.every(row => !row.flagged && row.status === 'insufficient history'))
  assert.equal(detectAnomalies([payment(1, 9000000)], example)[0].historyCount, 0)
  assert.equal(detectAnomalies(rows, { minHistory: 1 })[5].historyCount, 0)
})

test('the detector only reads visible fields and includes earlier flagged amounts in history', () => {
  const rows = [payment(1, 100), payment(2, 1000), payment(3, 900)]
  for (const row of rows) {
    for (const field of ['is_anomaly', 'original_amount_inr', 'underlying_payee', 'reason', 'true_category']) {
      Object.defineProperty(row, field, { get() { assert.fail('Read hidden field ' + field) } })
    }
  }
  const results = detectAnomalies(rows, { minHistory: 1, multiplier: 2 })
  assert.deepEqual(results.map(row => row.flagged), [false, true, false])
  assert.equal(results[2].historyCount, 2)
})

test('reject invalid detector settings before processing a statement', () => {
  for (const minHistory of [0, -1, 2.5, NaN]) {
    assert.throws(() => detectAnomalies([], { minHistory }), /minHistory/)
  }
  for (const multiplier of [0, -1, Infinity, NaN, '3']) {
    assert.throws(() => detectAnomalies([], { multiplier }), /multiplier/)
  }
})
