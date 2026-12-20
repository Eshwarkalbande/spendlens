import assert from 'node:assert/strict'
import test from 'node:test'
import { amountCutoffINR, amountOnly, scoreAnomalies } from '../scripts/anomaly-metrics.js'

test('amount-only baseline has a strict fixed cutoff with no history requirement', () => {
  const cutoff = amountCutoffINR * 100
  assert.equal(amountOnly(cutoff - 1).flagged, false)
  assert.equal(amountOnly(cutoff).flagged, false)
  assert.equal(amountOnly(cutoff + 1).flagged, true)
})

test('insufficient history counts toward both coverage and missed injections', () => {
  const scores = scoreAnomalies([
    { injected: true, flagged: true },
    { injected: false, flagged: true },
    { injected: true, flagged: false },
    { injected: true, flagged: false, status: 'insufficient history' },
    { injected: false, flagged: false, status: 'insufficient history' },
  ])
  assert.deepEqual(scores, {
    total: 5, injections: 3, flags: 2, trueFlags: 1, falseFlags: 1, missed: 2,
    insufficient: 2, missedWithInsufficientHistory: 1, insufficientShare: 2 / 5,
    precision: 1 / 2, recall: 1 / 3,
  })
})

test('distinguish zero from undefined and reject invalid scores', () => {
  const noFlags = scoreAnomalies([{ injected: true, flagged: false }])
  assert.equal(noFlags.precision, null)
  assert.equal(noFlags.recall, 0)
  const noInjections = scoreAnomalies([{ injected: false, flagged: true }])
  assert.equal(noInjections.precision, 0)
  assert.equal(noInjections.recall, null)
  assert.equal(scoreAnomalies([]).insufficientShare, null)
  assert.throws(() => scoreAnomalies([{ injected: 'false', flagged: true }]), /boolean/)
  assert.throws(() => scoreAnomalies([{ injected: true, flagged: true, status: 'insufficient history' }]),
    /insufficient history/)
})
