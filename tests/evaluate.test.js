import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { joinAnswers } from '../scripts/evaluate.js'

const predictions = [{ transaction_id: 'a' }, { transaction_id: 'b' }]
const answers = [
  { transaction_id: 'b', true_category: 'Other' },
  { transaction_id: 'a', true_category: 'Travel' },
]

test('join by ID within a statement, independently of row order', () => {
  const rows = joinAnswers(predictions, answers)
  assert.deepEqual(rows.map(row => row.actual), ['Travel', 'Other'])
  const separate = joinAnswers([predictions[0]], [{ transaction_id: 'a', true_category: 'Food' }])
  assert.equal(separate[0].actual, 'Food')
})

test('reject duplicate, missing, extra and invalid answers and repeated prediction IDs', () => {
  assert.throws(() => joinAnswers(predictions, [...answers, answers[0]]), /Duplicate/)
  assert.throws(() => joinAnswers(predictions, [answers[0]]), /Missing/)
  assert.throws(() => joinAnswers([predictions[0]], answers), /Unmatched/)
  assert.throws(() => joinAnswers(predictions, [answers[0], { transaction_id: 'a' }]), /Unknown/)
  assert.throws(() => joinAnswers([predictions[0], predictions[0]], answers), /repeated/)
})

test('the evaluation command refuses other splits and extra arguments before reading files', () => {
  const script = fileURLToPath(new URL('../scripts/evaluate.js', import.meta.url))
  for (const args of [['validation'], ['test'], ['dev', 'test']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Only development scoring is enabled/)
    assert.equal(result.stdout, '')
  }
})
