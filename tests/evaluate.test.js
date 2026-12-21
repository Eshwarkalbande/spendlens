import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { joinAnswers, predictStatement } from '../scripts/evaluate.js'
import { detectorDefaults } from '../src/core/detect-anomalies.js'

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
    assert.equal(anomalies[detectorDefaults.multiplier].flagged, injected)
    assert.equal(anomalies.amount.flagged, false)
  }
})

test('the evaluation command refuses other splits and extra arguments before reading files', () => {
  const script = fileURLToPath(new URL('../scripts/evaluate.js', import.meta.url))
  for (const args of [[], ['test'], ['dev', 'test'], ['validation', 'extra'], ['../test']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Only dev and validation scoring are enabled/)
    assert.equal(result.stdout, '')
  }
})
