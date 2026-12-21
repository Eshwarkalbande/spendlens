import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { familiarityScores, joinAnswers, predictStatement } from '../scripts/evaluate.js'
import { amountCutoffINR, detectorDefaults } from '../src/core/settings.js'
import { analyzeStatement } from '../src/core/statement.js'

const predictions = [{ transaction_id: 'a' }, { transaction_id: 'b' }]
const answers = [
  { transaction_id: 'b', true_category: 'Other', is_anomaly: false },
  { transaction_id: 'a', true_category: 'Travel', is_anomaly: true },
]

test('join by ID within a statement, independently of row order', () => {
  const rows = joinAnswers(predictions, answers)
  assert.deepEqual(rows.map(row => row.actual), ['Travel', 'Other'])
  assert.deepEqual(rows.map(row => row.injected), [true, false])
  const separate = joinAnswers([predictions[0]], [{ transaction_id: 'a', true_category: 'Food', is_anomaly: false }])
  assert.equal(separate[0].actual, 'Food')
})

test('reject duplicate, missing, extra and invalid answers and repeated prediction IDs', () => {
  assert.throws(() => joinAnswers(predictions, [...answers, answers[0]]), /Duplicate/)
  assert.throws(() => joinAnswers(predictions, [answers[0]]), /Missing/)
  assert.throws(() => joinAnswers([predictions[0]], answers), /Unmatched/)
  assert.throws(() => joinAnswers(predictions, [answers[0], { transaction_id: 'a' }]), /Unknown/)
  assert.throws(() => joinAnswers(predictions, [answers[0], { ...answers[1], is_anomaly: 'false' }]), /anomaly label/)
  assert.throws(() => joinAnswers([predictions[0], predictions[0]], answers), /repeated/)
})

test('out-of-order payments retain the correct predictions before joining shuffled labels', () => {
  const rows = [4, 1, 3, 2].map(day => ({
    transaction_id: String(day),
    timestamp: `2026-01-0${day}T09:00:00+05:30`,
    description: 'UPI/Glowgrid Power',
    channel: 'UPI',
    amount_paise: day === 4 ? 350000 : 100000,
  }))
  const forecasts = predictStatement(rows)
  const key = rows.toReversed().map(({ transaction_id }) => ({
    transaction_id, true_category: 'Bills', is_anomaly: transaction_id === '4',
  }))
  const joined = joinAnswers(forecasts, key)
  for (const { transaction_id, injected, anomalies } of joined) {
    assert.equal(injected, transaction_id === '4')
    assert.equal(anomalies.median.flagged, injected)
    assert.equal(anomalies.amount.flagged, injected)
  }
})

test('frozen predictions match the app at three prior payments and both exact cutoffs', () => {
  assert.deepEqual(detectorDefaults, { minHistory: 3, multiplier: 3 })
  assert.ok(Object.isFrozen(detectorDefaults))
  assert.equal(amountCutoffINR, 2000)
  const payments = [100000, 100000, 100000, 300000, 300001, 200000, 200001].map((amount_paise, i) => ({
    transaction_id: String(i),
    timestamp: `2026-01-0${i + 1}T12:00Z`,
    description: 'Glowgrid Power',
    channel: 'UPI',
    amount_paise,
  }))
  const csv = ['transaction_id,timestamp,description,channel,amount_inr',
    ...payments.map(row => [row.transaction_id, row.timestamp, row.description, row.channel,
      (row.amount_paise / 100).toFixed(2)].join(',')),
  ].join('\n')
  const app = analyzeStatement(csv).rows.toReversed()
  const predictions = predictStatement(payments)
  for (const [i, { anomalies, rules }] of predictions.entries()) {
    assert.deepEqual(Object.keys(anomalies).sort(), ['amount', 'median'])
    assert.equal(anomalies.median.status, app[i].status)
    assert.equal(anomalies.median.flagged, i === 4)
    assert.equal(anomalies.median.status === 'insufficient history', i < 3)
    assert.equal(anomalies.amount.flagged, payments[i].amount_paise > 200000)
    assert.equal(rules.category, app[i].category)
  }
})

test('familiarity uses joined identities even when descriptions and predicted payees match', () => {
  const rows = ['a', 'b'].map(transaction_id => ({
    transaction_id, timestamp: '2026-01-01T12:00Z', description: 'Glowgrid Power',
    channel: 'UPI', amount_paise: 10000,
  }))
  const forecasts = predictStatement(rows)
  assert.ok(forecasts.every(row => !('underlyingPayee' in row)))
  const joined = joinAnswers(forecasts, [
    { transaction_id: 'b', true_category: 'Food', is_anomaly: false, underlying_payee: 'New shop' },
    { transaction_id: 'a', true_category: 'Bills', is_anomaly: false, underlying_payee: 'Known shop' },
  ])
  const known = new Set(['Known shop'])
  const scores = familiarityScores(joined, known)
  assert.deepEqual(scores.map(s => [s.group, s.method, s.correct]), [
    ['Familiar', 'rules', 1], ['Familiar', 'majority', 0], ['Familiar', 'keywords', 1],
    ['Unfamiliar', 'rules', 0], ['Unfamiliar', 'majority', 1], ['Unfamiliar', 'keywords', 0],
  ])
  assert.ok(scores.every(s => s.total === 1 && s.macroF1 === null))
  assert.equal(familiarityScores(joined.slice(0, 1), known).at(-1).accuracy, null)
  assert.throws(() => familiarityScores(forecasts, known), /Missing underlying payee/)
})

test('the evaluation command refuses other splits and extra arguments before reading files', () => {
  const script = fileURLToPath(new URL('../scripts/evaluate.js', import.meta.url))
  for (const args of [[], ['unknown'], ['dev', 'extra'], ['validation', 'extra'], ['../test']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Choose exactly one split/)
    assert.equal(result.stdout, '')
  }
})
